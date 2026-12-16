// The lab shares the explorer's canvas, exact polynomial worker and group selection.
window.RileyLab = (() => {
  'use strict';
  const C = researchCore(),
    $ = (id) => document.getElementById(id);
  const fmt = (p) => fmtC(...p, 6),
    txt = (id, s) => ($(id).textContent = s);
  const button = (box, title, fn, note = '', on = false) => {
    const b = document.createElement('button');
    b.className = 'lab-choice' + (on ? ' active' : '');
    b.textContent = title;
    b.onclick = fn;
    if (note) {
      const small = document.createElement('small');
      small.textContent = note;
      b.append(small);
    }
    box.append(b);
    return b;
  };
  const point = (s) => [s.x, s.y],
    lift = (s) => [s.zx, s.zy];
  const form = (f) =>
    polyTerms(f, (i) => (i === 0 ? '' : i === 1 ? 'x' : 'x^' + i))
      .map((t, k) => (t.neg ? '-' : k ? '+' : '') + t.s)
      .join('');
  const showTab = (t) => document.querySelector('[data-tab="' + t + '"]').click();
  const mode = (m) => {
    for (const b of $('labModes').children) {
      b.classList.toggle('active', b.dataset.lab === m);
      $('lab-' + b.dataset.lab).hidden = b.dataset.lab !== m;
    }
  };
  for (const b of $('labModes').children)
    b.onclick = () => {
      if (b.dataset.lab !== 'wall' && (wall || picking)) {
        stopWall();
        draw();
      }
      mode(b.dataset.lab);
    };
  let groups = [],
    generation = 0,
    worker = null,
    base = null,
    active = null,
    ready = false;
  let wall = null,
    picking = false,
    drag = false,
    dyn = null;
  const setPlane = (p) => {
    if (plane !== p) document.querySelector('[data-plane="' + p + '"]').click();
  };
  const nearest = (pts, want) => pts.reduce((a, b) => (C.dist(b, want) < C.dist(a, want) ? b : a));
  function center(points) {
    let x = Math.max(...points.map((p) => Math.abs(p[0]))),
      y = Math.max(...points.map((p) => Math.abs(p[1])));
    const [w, h] = extents(),
      width = canvas.clientWidth,
      free = width > 720 ? width - 402 : width;
    const px = Math.min(
      free / (2 * Math.max(0.5, x) * 1.18),
      canvas.clientHeight / (2 * Math.max(0.5, y) * 1.23),
    );
    const unit = Math.min(width / (2 * w), canvas.clientHeight / (2 * h));
    view = { cx: 0, cy: 0, scale: Math.min(3, px / unit) };
    view.cx = (width - free) / 2 / (view.scale * unit);
    scheduleFord(100);
    draw();
  }
  function clear() {
    generation++;
    worker?.terminate();
    worker = null;
    groups = [];
    active = null;
    base = null;
    if (sel) {
      delete sel.lab;
      delete sel.index;
    }
    $('orbitBox').hidden = true;
    txt('labStatus', '');
    txt('orbitList', '');
  }
  $('clearOrbit').onclick = () => {
    clear();
    proofs();
    draw();
  };
  function preview() {
    pvSetPinned(true);
    if (C.norm(point(sel)) < 1e-7) {
      pv.current = null;
      pvClear();
      txt('pvMsg', 'At or near the degenerate parameter');
      txt('pvFoot', 'ρ ≈ 0');
      return;
    }
    pvRequest(selTarget(), true);
  }
  function select(s) {
    stopPresentationCalc();
    sel = s;
    describeSelection();
    preview();
    if (sel.exact && sel.kind !== 'origin') startPresentationCalc(sel);
    updateTrack();
    draw();
  }
  function choose(g, i, keep = false) {
    active = g;
    g.i = i;
    const [x, y] = g.points[i],
      [zx, zy] = g.z[i];
    if (!keep) {
      const s = {
        kind: x || y ? 'algebraic' : 'origin',
        x,
        y,
        zx,
        zy,
        lab: g,
        index: i,
        exact: { F: g.f, deg: g.f.length - 1, x, y },
      };
      if (g.cusps[i]) Object.assign(s, g.cusps[i], { kind: 'cusp' });
      select(s);
    } else {
      sel.lab = g;
      sel.index = i;
      proofs();
    }
    orbitList();
    draw();
  }
  function orbitList() {
    const box = $('orbitList');
    box.replaceChildren();
    $('orbitBox').hidden = !groups.length;
    $('switchCover').textContent = plane === 'rho' ? 'Lift to z' : 'Project to ρ';
    for (const [j, g] of groups.entries()) {
      const hd = document.createElement('div');
      hd.className = 'lab-factor' + (g === active ? ' active' : '');
      hd.innerHTML =
        String.fromCharCode(65 + (j % 26)) + ' · ' + polyHTML(g.original, plane === 'sqrt' ? 'z' : 'ρ');
      box.append(hd);
      g.points.forEach((p, i) => {
        const note = g.cusps[i]
          ? 'Cusp ' + g.cusps[i].p + '/' + g.cusps[i].q
          : g.disks[i]?.outer
            ? 'Outer'
            : g.disks[i]?.inner && C.norm(p)
              ? '|ρ| < 1'
              : '';
        button(box, fmt(plane === 'sqrt' ? g.z[i] : p), () => choose(g, i), note, g === active && g.i === i);
      });
    }
  }
  function classify(f, points) {
    const disks = points.map((p) => C.isolate(f, p)),
      cusps = points.map(() => null);
    const uniq = points.filter((p, i) => !points.slice(0, i).some((q) => C.dist(q, p) < 1e-10));
    if (
      uniq.length !== f.length - 1 ||
      disks.some((d) => !d) ||
      points.some((a, i) =>
        points.some((b, j) => j < i && C.dist(a, b) > 1e-10 && C.dist(a, b) <= disks[i].r + disks[j].r),
      )
    )
      throw Error('Root isolation failed. Try a smaller or better separated factor.');
    for (const [p, q] of fareyFractions) {
      if (q > 24 && q !== sel?.q) continue;
      if (q < f.length - 1 || !C.divides(exactPolyFor({ p, q }), f)) continue;
      const [a, b] = FordCore.cuspOf(p, q);
      points.forEach(([x, y], i) => {
        if (Math.hypot(x - a, Math.abs(y) - b) < 1e-8) cusps[i] = { p, q };
      });
    }
    return { disks, cusps };
  }
  function analyze() {
    worker?.terminate();
    let depth = +$('relDepth').value;
    worker = new Worker('relationWorker.js');
    worker.onmessage = ({ data: { id, word } }) => {
      const g = groups[id];
      if (g) {
        g.pending = false;
        g.word = word;
        proofs();
      }
    };
    worker.onerror = () => {
      for (const g of groups)
        if (g.pending) {
          g.pending = false;
          g.failed = true;
        }
      proofs();
    };
    groups.forEach((g, id) => {
      g.depth = depth;
      g.pending = true;
      g.failed = false;
      g.word = null;
      if (g.f.length === 2) g.saved = C.checkWord(rileyRelators[-g.f[0] + '/' + g.f[1]], g.f);
      worker.postMessage({ id, f: g.f, depth });
    });
    proofs();
  }
  $('relDepth').onchange = () => {
    if (groups.length) analyze();
  };
  async function load(f, variable = 'rho', want = null, keep = false, fit = true) {
    if (f.length > 97) throw Error('Degree above 96. Reduce the number of iterates.');
    clear();
    const token = generation;
    base = { f, variable };
    const lifting = variable === 'rho' && plane === 'sqrt';
    const input = lifting ? f.flatMap((x) => [x, 0n]).slice(0, -1) : f;
    if (input.length > 97) {
      base = null;
      throw Error('Lift exceeds degree 96. Use the ρ plane.');
    }
    txt('labStatus', 'Factoring and isolating roots…');
    const factors = await factorOverQ(input);
    if (token !== generation) return;
    const result = [];
    for (let original of factors) {
      original = C.primitive(original);
      let roots = C.roots(original, newtonStep);
      if (roots.some((p) => C.norm(p) > 1e6)) throw Error('Root outside the supported display range.');
      let z = roots,
        points = roots,
        poly = original;
      if (plane === 'sqrt' || variable === 'sqrt') {
        poly = C.squareImage(original);
        points = z.map(C.sq);
        if (plane === 'rho') {
          points = points.filter((p, i) => !points.slice(0, i).some((q) => C.dist(q, p) < 1e-10));
          z = points.map((p) => csqrt(...p));
          original = poly;
          if (result.some((g) => String(g.f) === String(poly))) continue;
        }
      } else z = points.map((p) => csqrt(...p));
      const info = classify(poly, points);
      result.push({ original, f: poly, points, z, ...info });
    }
    if (!result.length) throw Error('No factors returned.');
    if (lifting) result.sort((a, b) => Number((b.original.at(-2) || 0n) - (a.original.at(-2) || 0n)));
    groups = result;
    const coords = groups.flatMap((g) => (plane === 'sqrt' ? g.z : g.points));
    const target = want ? nearest(coords, want) : coords[0];
    const g = groups.find((g) => (plane === 'sqrt' ? g.z : g.points).includes(target));
    const i = (plane === 'sqrt' ? g.z : g.points).indexOf(target);
    if (keep && C.dist(target, want) > 1e-6) {
      clear();
      throw Error('Selected embedding could not be matched.');
    }
    txt(
      'labStatus',
      groups.length + ' orbit' + (groups.length === 1 ? '' : 's') + ' · ' + coords.length + ' distinct roots',
    );
    if (keep && sel?.kind === 'heckoid' && sel.n >= 2) g.torsion = sel.n;
    if (keep && sel?.kind === 'cusp') g.cusps[i] = { p: sel.p, q: sel.q };
    choose(g, i, keep);
    analyze();
    if (fit) center(coords);
  }
  function fail(e) {
    if (e.message === 'superseded') return;
    if (!groups.length) {
      base = null;
      draw();
    }
    txt('labStatus', e.message);
  }
  function attach(s) {
    if (!s?.exact) return;
    const f = s.exact.F;
    $('polynomial').value = form(f);
    $('variable').value = 'rho';
    load(f, 'rho', plane === 'sqrt' ? lift(s) : point(s), true, false).catch(fail);
  }
  function planeChanged() {
    if (plane !== 'rho') {
      if (wall || picking) stopWall();
      hideMap();
    }
    if (base)
      load(
        base.f,
        base.variable,
        sel ? (plane === 'sqrt' ? lift(sel) : point(sel)) : null,
        !!sel,
        true,
      ).catch(fail);
  }
  $('switchCover').onclick = () => setPlane(plane === 'rho' ? 'sqrt' : 'rho');
  $('openLab').onclick = () => {
    if (wall || picking) stopWall();
    showTab('lab');
    mode('orbit');
    if (!groups.length) {
      if (sel?.exact) attach(sel);
      else submit();
    }
  };
  function submit() {
    try {
      if (!ready) throw Error('Wait for initialization.');
      const f = C.parse($('polynomial').value),
        v = $('variable').value;
      stopWall();
      hideMap();
      clear();
      setPlane(v);
      load(f, v).catch(fail);
    } catch (e) {
      fail(e);
    }
  }
  $('polyForm').onsubmit = (e) => {
    e.preventDefault();
    submit();
  };
  $('examples').onchange = () => {
    $('variable').value = 'rho';
    $('polynomial').value = $('examples').value;
    submit();
  };
  let page = 0;
  const records = rileyFrontier.map(([a, n, t]) => ({ p: form(a.map(BigInt)), degree: a.length - 1, n, t }));
  function cases() {
    const q = $('findCase').value.replace(/\s+/g, '').toLowerCase();
    const list = records.filter((r) => r.p.includes(q) || ('degree' + r.degree).includes(q));
    const offset = page * 8;
    txt(
      'caseCount',
      list.length
        ? offset + 1 + '–' + Math.min(offset + 8, list.length) + ' of ' + list.length
        : 'No matches',
    );
    $('prevCases').disabled = !page;
    $('nextCases').disabled = offset + 8 >= list.length;
    const box = $('caseList');
    box.replaceChildren();
    for (const r of list.slice(offset, offset + 8))
      button(
        box,
        r.p,
        () => {
          $('polynomial').value = r.p;
          $('variable').value = 'rho';
          submit();
          document.querySelector('.panel-content').scrollTop = 0;
        },
        r.n + ' runs · ' + r.t + ' s',
      );
  }
  $('prevCases').onclick = () => {
    page--;
    cases();
  };
  $('nextCases').onclick = () => {
    page++;
    cases();
  };
  $('findCase').oninput = () => {
    page = 0;
    cases();
  };
  cases();

  function proofs() {
    if (!sel) return;
    const g = sel.lab,
      i = sel.index,
      disk = g?.disks[i],
      m = C.norm(point(sel)),
      w = sel.witness;
    const ac = sel.pc?.rows?.find((r) => r.name === 'Arithmetic');
    let discrete = [
      'unknown',
      'A finite face search or the approximate lens alone cannot decide discreteness.',
    ];
    let free = ['unknown', 'No relation or discrete faithful conjugate has been identified.'];
    let arith = ['unknown', 'Select an exact root of degree ≤ 32 to run PresentationCalc.'];
    const cusp = g?.cusps[i],
      outer = disk?.outer || (!sel.exact && m > 4.000000001);
    if (!m) {
      discrete = ['yes', 'Y = I. The remaining translations form a cyclic discrete group.'];
      free = ['no', 'Y = I is a relation in the marked pair.'];
    } else if (outer) {
      discrete = ['yes', '|ρ| > 4. The standard ping-pong domains separate.'];
      free = ['yes', discrete[1]];
    } else if (cusp || sel.kind === 'cusp') {
      const c = cusp || sel;
      discrete = free = [
        'yes',
        'The ' +
          c.p +
          '/' +
          c.q +
          ' pleating ray lands at a discrete faithful cusp. The branch match is numerical.',
      ];
    } else if (disk?.inner || (!sel.exact && m < 0.999999999)) {
      discrete = [
        'no',
        'Y has c = ρ and 0 < |ρ| < 1. Shimizu rules out discreteness.' +
          (disk
            ? ' The root disk lies strictly inside the unit circle.'
            : ' This test uses the displayed numerical parameter.'),
      ];
    } else if (w && g && C.verifyShimizu(w.word, g.points[i], disk)) {
      discrete = [
        'no',
        'Shimizu witness ' +
          name(w.word) +
          '. Integer ball arithmetic on the isolated root disk gives 0 < |c| < 1 in the index ≤ 2 extension.',
      ];
    } else if (w)
      discrete = [
        'unknown',
        'Numerical Shimizu candidate ' +
          name(w.word) +
          ' has |c| ≈ ' +
          (1 / w.r).toPrecision(6) +
          '. No exact bound established.',
      ];
    else if (
      g &&
      g.f.at(-1) === 1n &&
      (g.f.length === 2 || (g.f.length === 3 && g.f[1] ** 2n < 4n * g.f[0]))
    ) {
      discrete = ['yes', 'The entries lie in ℤ or an imaginary quadratic integer ring, discrete in ℂ.'];
    }
    if (sel.kind === 'heckoid' && sel.n >= 2 && sel.exact)
      free = [
        'no',
        'The indicated Farey word has finite projective order ' +
          sel.n +
          '. Its power of exponent ' +
          2 * sel.n +
          ' is I.',
      ];
    if (g && m) {
      const j = g.disks.findIndex((d, k) => d.outer || g.cusps[k]);
      if (g.torsion)
        free = [
          'no',
          'A conjugate has a Farey word of projective order ' +
            g.torsion +
            '. Its power of exponent ' +
            2 * g.torsion +
            ' is the identity at every embedding.',
        ];
      else if (g.saved)
        free = [
          'no',
          'Saved relator verified by exact matrix multiplication (projective identity). ' + g.saved,
        ];
      else if (g.transfer) free = ['no', g.transfer];
      else if (g.word)
        free = [
          'no',
          'W = ' +
            g.word +
            ' has lower-left entry zero modulo ' +
            form(g.f) +
            '. Thus [W X W⁻¹, X] = I. W contains Y, so the commutator is nontrivial in the free group.',
        ];
      else if (j >= 0 && free[0] === 'unknown')
        free = [
          'yes',
          'Conjugate ρ = ' +
            fmt(g.points[j]) +
            ' ' +
            (g.disks[j].outer
              ? 'has |ρ| > 4 by root isolation.'
              : 'matches a discrete faithful cusp numerically.') +
            ' A relation would hold at every embedding.',
        ];
      else if (free[0] === 'unknown')
        free[1] = g.failed
          ? 'Search unavailable.'
          : g.pending
            ? 'Checking exact word entries…'
            : 'No triangular word through length ' + g.depth + '. This bounded search cannot prove freeness.';
    }
    if (sel.exact?.deg > 32) arith = ['unknown', 'PresentationCalc supports degrees up to 32.'];
    if (sel.pc) {
      const el = document.createElement('div');
      el.innerHTML = ac?.text || '';
      arith = ac?.verdict
        ? [ac.verdict, 'PresentationCalc · S-arithmeticity. ' + el.textContent]
        : ['unknown', sel.pc.error || el.textContent || 'Waiting for PresentationCalc.'];
    }
    for (const id of ['groupProofs', 'labProofs']) {
      const box = $(id),
        vals = [discrete, free, arith];
      box.className = 'proofs';
      if (!box.children.length)
        for (const n of ['Discrete', 'Free', 'Arithmetic']) {
          const el = document.createElement('details');
          el.innerHTML = '<summary>' + n + '<span></span></summary><div class="hint"></div>';
          box.append(el);
        }
      [...box.children].forEach((el, k) => {
        const b = el.querySelector('span');
        b.textContent = vals[k][0];
        b.dataset.v = vals[k][0];
        el.lastChild.textContent = vals[k][1];
      });
    }
  }
  const name = (w) => FordCore.gammaName(w).replace(/A/g, 'X').replace(/B/g, 'Y');
  // Wall crossings are edges in a graph of sampled signatures, never inferred
  // through a failed closure. Each edge stores its own numerical bracket.
  function stopWall() {
    $('labProofs').hidden = false;
    wall = null;
    picking = false;
    drag = false;
    $('wallT').disabled = true;
    txt('wallStatus', '');
    txt('wallNow', '');
    txt('wallEq', '');
    txt('wallGraph', 'Choose a path to compare face sets.');
    if (sel) preview();
    else pvSetPinned(false);
  }
  function prepareWall() {
    hideMap();
    stopWall();
    setPlane('rho');
    $('labProofs').hidden = true;
    document.querySelector('[data-engine="ext"]').click();
    if (pvEl.hidden) pvOpenBtn.click();
    pvSetMode('poly');
    pvSetPinned(true);
  }
  $('wallOff').onclick = () => {
    stopWall();
    draw();
  };
  $('wallPick').onclick = () => {
    prepareWall();
    picking = true;
    txt('wallStatus', 'Click the first endpoint.');
    draw();
  };
  $('wallDemo').onclick = () => path([1, 4.3], [1, 1.52], 0.27);
  const between = (a, b, t) => a.map((x, i) => x + t * (b[i] - x));
  function path(a, b, t = 0.5, fit = true) {
    prepareWall();
    const state = (wall = { a, b, t, edges: [], marks: new Set() }),
      at = (u) => between(a, b, u);
    if (fit) center([a, b]);
    const graph = $('wallGraph');
    graph.replaceChildren();
    $('wallT').disabled = false;
    const nodes = new Map();
    function sample(u) {
      const p = at(u);
      if (C.norm(p) < 0.99) return null;
      const fd = FordCore.fordDomain(...p, { stabTol: 1e-7, maxLength: 50, maxFaces: 36 });
      if (!fd.complete || fd.nondiscrete) return null;
      const key = FordCore.signature(fd.faces);
      if (!nodes.has(key)) nodes.set(key, 'R' + (1 + nodes.size));
      return { u, key, words: new Map(fd.faces.map((f) => [f.word.join(), f.word])), label: nodes.get(key) };
    }
    function edge(l, r) {
      const added = [...r.words].filter(([k]) => !l.words.has(k)).map(([, w]) => w);
      const lost = [...l.words].filter(([k]) => !r.words.has(k)).map(([, w]) => w);
      const u = (l.u + r.u) / 2,
        p = at(u),
        change = added.concat(lost);
      const desc = [...added.map((w) => '+ ' + name(w)), ...lost.map((w) => '− ' + name(w))].join('  ');
      const e = { u, p, change, desc, l, r };
      state.edges.push(e);
      e.btn = button(
        graph,
        l.label + ' (' + l.words.size + ') → ' + r.label + ' (' + r.words.size + ')',
        () => scrub(u),
        desc,
      );
    }
    let budget = 1000,
      gaps = false;
    function cross(l, r, depth) {
      if (!l || !r) {
        gaps = true;
        return;
      }
      if (l.key === r.key) return;
      if (depth >= 18) {
        edge(l, r);
        return;
      }
      if (--budget < 0) {
        gaps = true;
        return;
      }
      const mid = sample((l.u + r.u) / 2);
      cross(l, mid, depth + 1);
      cross(mid, r, depth + 1);
    }
    let j = 1,
      prev = sample(0);
    function chunk() {
      if (state !== wall) return;
      const end = performance.now() + 14;
      while (j <= 96 && performance.now() < end) {
        const next = sample(j++ / 96);
        cross(prev, next, 0);
        prev = next;
      }
      if (j <= 96) {
        txt('wallStatus', 'Scanning ' + Math.round((j * 100) / 96) + '%');
        requestAnimationFrame(chunk);
        return;
      }
      txt(
        'wallStatus',
        fmt(a) +
          ' → ' +
          fmt(b) +
          ' · ' +
          nodes.size +
          ' signatures' +
          (gaps ? ' · unresolved gaps omitted' : ''),
      );
      if (!state.edges.length) txt('wallGraph', 'No resolved wall crossings on this path.');
      scrub(state.t);
    }
    scrub(t);
    chunk();
  }
  function scrub(t) {
    if (!wall) return;
    const { a, b, edges } = wall;
    wall.t = Math.min(1, Math.max(0, t));
    $('wallT').value = wall.t * 10000;
    const p = (wall.p = between(a, b, wall.t));
    const e = edges.slice().sort((x, y) => Math.abs(x.u - wall.t) - Math.abs(y.u - wall.t))[0];
    wall.marks = new Set(e?.change.map((w) => w.join()) || []);
    edges.forEach((x) => x.btn.classList.toggle('active', x === e));
    if (e && C.norm(p) > 1e-6) {
      const [x, y] = e.p,
        r = C.norm(e.p);
      let eq =
        Math.abs(r - 4) < 1e-5
          ? '|ρ| = 4'
          : Math.abs(r * r - 2 * r - 2 * Math.abs(x)) < 1e-5
            ? '|ρ|² = 2|ρ| + 2|Re ρ|'
            : Math.abs(Math.hypot(Math.abs(x) - 2, y) - 2) < 1e-5
              ? x < 0
                ? '|ρ + 2| = 2'
                : '|ρ − 2| = 2'
              : '';
      const w = name(e.change[0]);
      const [bottomC, bottomI, bottomD, bottomJ] = FordCore.wordMatrix(e.change[0], ...p).slice(4);
      const c2 = bottomC ** 2 + bottomI ** 2;
      const center = [
        -(bottomD * bottomC + bottomJ * bottomI) / c2,
        (bottomD * bottomI - bottomJ * bottomC) / c2,
      ];
      txt(
        'wallEq',
        'At ρ ≈ ' +
          fmt(e.p) +
          '  ·  ' +
          e.desc +
          '. ' +
          (eq ? 'Matching wall: ' + eq + '. ' : '') +
          'At the marker, ' +
          w +
          ' has center ' +
          fmt(center) +
          ' and radius ' +
          (1 / Math.sqrt(c2)).toPrecision(5) +
          '. Implicit visibility equation for ' +
          w +
          ': maxᵤ min(Pw(u), minᵥ(Pw(u) − Pv(u))) = 0. Here Pw(u) = |c|⁻² − |u + d/c|² for bottom row (c,d). Compare all other sampled faces and translates.',
      );
    }
    txt('wallNow', 'ρ ≈ ' + fmt(p));
    if (C.norm(p) > 0.000001) {
      pv.lastKey = '';
      pvRequest({ x: p[0], y: p[1], src: 'wall' }, false);
    } else {
      pv.current = null;
      pvClear();
      txt('pvMsg', 'Degenerate parameter');
    }
    draw();
  }
  $('wallT').oninput = () => scrub(+$('wallT').value / 10000);
  function project(e) {
    const { x, y } = screenToParam(e.clientX, e.clientY),
      { a, b } = wall,
      dx = b[0] - a[0],
      dy = b[1] - a[1];
    return ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1);
  }
  function startDrag(e) {
    if (!wall) return false;
    const p = screenToParam(e.clientX, e.clientY);
    if (C.dist(wall.p, point(p)) * p.s > 21 * devicePixelRatio) return false;
    drag = true;
    canvas.setPointerCapture(e.pointerId);
    return true;
  }
  function moveDrag(e) {
    if (!drag || !wall) return false;
    scrub(project(e));
    return true;
  }
  function endDrag(e) {
    if (!drag) return false;
    drag = false;
    canvas.releasePointerCapture(e.pointerId);
    return true;
  }
  canvas.addEventListener('pointercancel', () => {
    drag = false;
    dragging = null;
    stage.classList.remove('dragging');
  });

  // Subgroup maps in the normalized X=U(1), Y=L(rho) convention.
  function hideMap() {
    dyn = null;
    txt('mapTrack', '');
    txt('pullResult', '');
  }
  function mapLabel() {
    txt('mapCount', $('mapN').value);
    $('mapWords').innerHTML = 'Generators &nbsp; <b>' + C.maps[$('subMap').value].word + '</b>';
  }
  function updateTrack() {
    if (!dyn) return;
    const { k, n } = dyn,
      box = $('mapTrack');
    box.replaceChildren();
    let z = sel ? point(sel) : [0.45, 0.3];
    dyn.track = [];
    for (let i = 0; i <= n; i++) {
      const p = z;
      dyn.track.push(p);
      button(
        box,
        (i ? 'f' + '⁰¹²³⁴⁵⁶'[i] + '(ρ)' : 'ρ') + ' ≈ ' + fmt(p),
        () => {
          pvSetPinned(true);
          if (pvEl.hidden) pvOpenBtn.click();
          if (!C.norm(p)) {
            pv.current = null;
            pvClear();
            txt('pvMsg', 'Y = I');
            return;
          }
          pvRequest({ x: p[0], y: p[1], src: 'orbit' }, true);
        },
        'Preview',
      );
      z = C.iterate(z, k);
      if (C.norm(z) > 1e4) {
        if (i < n) box.append('Orbit escaped the display range.');
        break;
      }
    }
    if (dyn.cycles.length) {
      const d = document.createElement('details'),
        summary = document.createElement('summary');
      summary.textContent = 'Periodic parameters · ' + dyn.cycles.length;
      d.append(summary);
      for (const p of dyn.cycles) {
        button(
          d,
          fmt(p),
          () => {
            const [x, y] = p,
              [zx, zy] = csqrt(x, y);
            clear();
            select({ x, y, zx, zy, kind: x || y ? 'point' : 'origin' });
          },
          C.dist(C.iterate(p, k), p) < 1e-7 ? 'Fixed' : 'Period 2',
        );
      }
      box.append(d);
    }
  }
  let boundary;
  function explore(fit = true) {
    if (wall || picking) stopWall();
    setPlane('rho');
    mapLabel();
    if (!sel) select({ kind: 'point', x: 0.45, y: 0.3, zx: csqrt(0.45, 0.3)[0], zy: csqrt(0.45, 0.3)[1] });
    const k = $('subMap').value,
      n = +$('mapN').value;
    dyn = { k, n, dots: [], cycles: [] };
    if ($('mapBoundary').checked) {
      boundary ??= FordCore.sliceBoundary(28);
      let a = boundary.concat(boundary.map(([x, y]) => [x, -y]));
      for (let i = 0; i < n; i++) {
        if (a.length > 16000) a = a.filter((v, j) => j % Math.ceil(a.length / 16000) === 0);
        a = a.flatMap((z) => C.inverse(z, k));
      }
      dyn.dots = a;
    }
    if ($('mapPeriodic').checked) {
      // Roots of f²(x)−x. Remove the repeated parabolic zero of the cubic.
      let f = C.plus(C.pullback(C.maps[k].coeff.map(BigInt), k), [0n, 1n], -1n);
      while (f.length > 2 && !f[0] && !f[1]) f = f.slice(1);
      // pullback normalizes leading sign, f² for −x² has negative leading term
      if (k === 'square') f = [0n, 1n, 0n, 0n, 1n];
      dyn.cycles = C.roots(f, newtonStep);
    }
    updateTrack();
    if (fit) center([[4, 2.15]]);
    else draw();
  }
  for (const id of ['subMap', 'mapN', 'mapBoundary', 'mapPeriodic', 'mapBasins'])
    $(id).onchange = () => {
      mapLabel();
      txt('pullResult', '');
      if (dyn) explore(false);
    };
  mapLabel();
  $('mapN').oninput = mapLabel;
  $('mapOn').onclick = () => explore();
  $('mapOff').onclick = () => {
    hideMap();
    draw();
  };
  $('pullRelation').onclick = async () => {
    try {
      let f = C.parse($('targetPoly').value),
        word = C.relation(f, Math.min(10, +$('relDepth').value));
      const n = +$('mapN').value,
        k = $('subMap').value;
      if ((f.length - 1) * (C.maps[k].coeff.length - 1) ** n > 96)
        throw Error('Degree above 96. Reduce iterates.');
      for (let j = 0; j < n; j++) f = C.pullback(f, k);
      explore(false);
      $('variable').value = 'rho';
      $('polynomial').value = form(f);
      txt('pullResult', 'Factoring preimages…');
      await load(f);
      if (!base || String(f) !== String(base.f)) return;
      transfer(f, k, n, word);
    } catch (e) {
      txt('pullResult', e.message);
    }
  };
  function transfer(f, k, n, word) {
    if (!dyn || dyn.k !== k || dyn.n !== n) return;
    dyn.pulled = true;
    const rel = word === 'Y = I' ? word : 'W = ' + word + ', [W X W⁻¹, X] = I';
    const msg = word
      ? 'Target relation: ' +
        rel +
        '. Apply X ↦ X and Y ↦ ' +
        C.maps[k].word.split(', ')[1] +
        ' recursively ' +
        n +
        ' time(s). If a pair becomes commuting earlier, its commutator gives a relation.'
      : 'No short triangular target witness found. Inspect individual factors under Orbits.';
    if (word) for (const g of groups) if (C.divides(f, g.f)) g.transfer = msg;
    txt('pullResult', form(f) + ' · ' + msg);
    proofs();
  }
  function basins(k) {
    const cnv = document.createElement('canvas');
    cnv.width = 540;
    cnv.height = 320;
    const ctx = cnv.getContext('2d'),
      data = ctx.createImageData(540, 320);
    for (let j = 0; j < 320; j++)
      for (let i = 0; i < 540; i++) {
        let x = (i - 269.5) / 60,
          y = (159.5 - j) / 60;
        for (let t = 0; t < 80; t++) {
          const r = x * x + y * y;
          if (r > 16) break;
          if (r < 0.000144) {
            data.data.set([0, 195, 163, 105 - t * 0.65], 4 * (540 * j + i));
            break;
          }
          if (k === 'square') {
            x = r;
            y = 0;
            continue;
          }
          const a = (1 - x) ** 2 - y * y,
            b = -2 * y * (1 - x);
          [x, y] = [x * a - y * b, x * b + y * a];
        }
      }
    ctx.putImageData(data, 0, 0);
    return cnv;
  }
  function hit(p) {
    const z = point(p);
    if (picking) {
      if (picking === true) {
        picking = z;
        txt('wallStatus', 'A = ' + fmt(z) + ' · Click the second endpoint.');
        draw();
      } else path(picking, z, 0, false);
      return true;
    }
    if (wall) {
      scrub(
        project({
          clientX: canvas.clientWidth / 2 + ((z[0] - view.cx) * p.s) / devicePixelRatio,
          clientY: canvas.clientHeight / 2 - ((z[1] - view.cy) * p.s) / devicePixelRatio,
        }),
      );
      return true;
    }
    if (groups.length) {
      const v = plane === 'sqrt' ? lift(p) : z;
      let best = (14 * devicePixelRatio) / p.s,
        match;
      for (const g of groups)
        (plane === 'sqrt' ? g.z : g.points).forEach((q, i) => {
          if (C.dist(v, q) < best) {
            best = C.dist(v, q);
            match = [g, i];
          }
        });
      if (match) {
        choose(...match);
        return true;
      }
    }
    if (dyn) {
      const c = dyn.cycles.find((q) => C.dist(z, q) * p.s < 12 * devicePixelRatio);
      const [x, y] = c || z,
        [zx, zy] = csqrt(x, y);
      clear();
      select({ kind: x || y ? 'point' : 'origin', x, y, zx, zy });
      return true;
    }
    return false;
  }
  function paint(g, X, Y, d) {
    g.save();
    const mark = ([x, y], color, r = 5, ring = false) => {
      g.beginPath();
      g.arc(X(x), Y(y), r * d, 0, 2 * Math.PI);
      g.lineWidth = d * 3;
      g.strokeStyle = '#122036';
      g.stroke();
      if (!ring) {
        g.fillStyle = color;
        g.fill();
      }
      g.lineWidth = d * 1.5;
      g.strokeStyle = ring ? color : '#fff';
      g.stroke();
    };
    const line = (pts) => {
      g.beginPath();
      for (const [x, y] of pts) g.lineTo(X(x), Y(y));
      g.strokeStyle = '#212138';
      g.lineWidth = 4 * d;
      g.stroke();
      g.strokeStyle = '#ffc443';
      g.lineWidth = 2 * d;
      g.stroke();
    };
    if (dyn) {
      if ($('mapBasins').checked && dyn.k !== 'double') {
        dyn.basin ??= basins(dyn.k);
        g.drawImage(dyn.basin, X(-4.5), Y(8 / 3), X(4.5) - X(-4.5), Y(-8 / 3) - Y(8 / 3));
      }
      g.fillStyle = '#00b8da';
      for (const [x, y] of dyn.dots) g.fillRect(X(x) - d, Y(y) - d, 2 * d, 2 * d);
      line(dyn.track);
      for (const p of dyn.track) mark(p, '#ffbe20', 4);
      for (const p of dyn.cycles) mark(p, '#ff5094', 8, true);
    }
    if (picking && picking !== true) mark(picking, '#ffbb30');
    if (wall) {
      line([wall.a, wall.b]);
      for (const p of [wall.a, wall.b]) mark(p, '#63cbff');
      for (const e of wall.edges) mark(e.p, '#fff', 3);
      if (wall.p) mark(wall.p, '#ffbd16', 7);
    }
    if (!wall && !picking)
      for (const h of groups) {
        for (const p of plane === 'sqrt' ? h.z : h.points)
          mark(p, h === active ? '#ffbd16' : '#409dff', h === active ? 5 : 4);
      }
    g.restore();
  }
  function snapshot() {
    const controls = {};
    for (const [id, el] of Object.entries(ui)) controls[id] = el.type === 'checkbox' ? el.checked : el.value;
    for (const id of [
      'subMap',
      'mapN',
      'mapBasins',
      'mapPeriodic',
      'mapBoundary',
      'relDepth',
      'targetPoly',
    ]) {
      const el = $(id);
      controls[id] = el.type === 'checkbox' ? el.checked : el.value;
    }
    return {
      v: 1,
      plane,
      view,
      controls,
      engine: fordEngine,
      regionMode,
      tab: document.querySelector('.tab-btn.active').dataset.tab,
      section: $('labModes').querySelector('.active').dataset.lab,
      preview: pv.mode,
      hidden: pvEl.hidden,
      pinned: pv.pinned,
      big: pvEl.classList.contains('big'),
      camera: PolyGL.cam,
      wall: wall && [wall.a, wall.b, wall.t],
      dyn: !!dyn,
      pulled: !!dyn?.pulled,
      selected: sel && [...point(sel), ...lift(sel)],
      poly: base ? [form(base.f), base.variable] : sel?.exact ? [form(sel.exact.F), 'rho'] : null,
      slope: sel?.p !== undefined ? [sel.p, sel.q, sel.n || 0, sel.kind, sel.i || 0] : null,
    };
  }
  for (const b of document.querySelectorAll('.share-view'))
    b.onclick = async () => {
      const u = new URL(location.href);
      u.searchParams.set('theme', isLight() ? 'light' : 'dark');
      u.hash = 'riley=' + encodeURIComponent(JSON.stringify(snapshot()));
      history.replaceState(null, '', u);
      try {
        await navigator.clipboard.writeText(u.href);
        b.textContent = 'Link copied';
      } catch {
        b.textContent = 'Link in address bar';
        window.prompt('Copy experiment link', u.href);
      }
      setTimeout(() => (b.textContent = 'Copy link'), 2200);
    };
  function boot() {
    ready = true;
    if (!location.hash.startsWith('#riley=')) return;
    try {
      const s = JSON.parse(decodeURIComponent(location.hash.slice(7)));
      const ok = (p, k = 2) =>
        Array.isArray(p) && p.length === k && p.every((x) => Number.isFinite(x) && Math.abs(x) <= 1e6);
      if (s.v !== 1 || !ok([s.view.cx, s.view.cy, s.view.scale], 3) || s.view.scale < 0 || s.view.scale > 200)
        throw Error('Invalid saved view.');
      for (const id of [
        ...Object.keys(ui),
        'subMap',
        'mapN',
        'mapBasins',
        'mapPeriodic',
        'mapBoundary',
        'relDepth',
        'targetPoly',
      ]) {
        const el = $(id),
          v = s.controls[id];
        if (v === undefined) continue;
        if (el.type === 'checkbox') el.checked = v === true;
        else if (el.tagName !== 'SELECT' || [...el.options].some((o) => o.value === v)) el.value = v;
        const out = document.querySelector('[data-out="' + id + '"]');
        if (out) out.textContent = el.value;
      }
      setPlane(s.plane === 'rho' ? 'rho' : 'sqrt');
      document.querySelector('[data-engine="' + (s.engine === 'alg' ? 'alg' : 'ext') + '"]').click();
      $('regionModeSeg')
        .querySelector('[data-mode="' + (s.regionMode === 'sig' ? 'sig' : 'level') + '"]')
        .click();
      onRegionPalette();
      mapLabel();
      if (['orbit', 'wall', 'maps'].includes(s.section)) mode(s.section);
      if (['group', 'view', 'info', 'lab'].includes(s.tab)) showTab(s.tab);
      pvSetMode(s.preview === 'poly' ? 'poly' : 'limit');
      for (const key of ['el', 'az', 'zoom'])
        if (Number.isFinite(s.camera?.[key]) && Math.abs(s.camera[key]) < 1000)
          PolyGL.cam[key] = s.camera[key];
      if (s.big !== pvEl.classList.contains('big')) $('pvBig').click();
      pvEl.hidden = !!s.hidden;
      pvOpenBtn.hidden = !pvEl.hidden;
      view = { cx: s.view.cx, cy: s.view.cy, scale: s.view.scale };
      const restoreWall = s.wall && ok(s.wall[0]) && ok(s.wall[1]) && Number.isFinite(s.wall[2]);
      {
        if (ok(s.selected, 4)) {
          const [x, y, zx, zy] = s.selected;
          if (C.dist(C.sq([zx, zy]), [x, y]) > 1e-5) throw Error('Inconsistent coordinates.');
          const a = { x, y, zx, zy, kind: x || y ? 'point' : 'origin' };
          if (s.slope) {
            const [p, q, n, kind] = s.slope;
            if (
              Number.isInteger(p) &&
              Number.isInteger(q) &&
              q <= 128 &&
              q >= 1 &&
              p >= 0 &&
              p <= q &&
              polyZ.has(p + '/' + q) &&
              Number.isInteger(n) &&
              n >= 0 &&
              n <= 200
            ) {
              const ev = evaluator(p, q)(x, y);
              if (Math.hypot(ev[0] + (n ? 2 * Math.cos(Math.PI / n) : 2), ev[1]) < 1e-6)
                Object.assign(a, { p, q, kind: n ? 'point' : 'root', i: 0 });
            }
          }
          select(a);
        }
        if (s.dyn) explore(false);
        if (s.poly) {
          const [input, v] = s.poly;
          const f = C.parse(input);
          $('variable').value = v === 'sqrt' ? 'sqrt' : 'rho';
          $('polynomial').value = input;
          load(f, $('variable').value, sel ? (plane === 'sqrt' ? lift(sel) : point(sel)) : null, false, false)
            .then(() => {
              if (!base || String(base.f) !== String(f)) return;
              if (sel && s.slope) {
                const [p, q, n, kind, index] = s.slope;
                if (
                  Number.isInteger(p) &&
                  Number.isInteger(q) &&
                  q >= 1 &&
                  q <= 128 &&
                  p >= 0 &&
                  p <= q &&
                  polyZ.has(p + '/' + q) &&
                  Number.isInteger(n) &&
                  n >= 0 &&
                  n <= 200
                ) {
                  const exact = exactPolyFor({ kind: n ? 'heckoid' : 'root', p, q, n });
                  const tr = evaluator(p, q)(sel.x, sel.y);
                  if (
                    C.divides(exact, sel.exact.F) &&
                    Math.hypot(tr[0] + (n ? 2 * Math.cos(Math.PI / n) : 2), tr[1]) < 1e-6
                  ) {
                    const cusp = sel.kind === 'cusp';
                    Object.assign(sel, {
                      p,
                      q,
                      n,
                      kind: cusp ? 'cusp' : n ? 'heckoid' : 'root',
                      i: Number.isInteger(index) ? index : 0,
                    });
                    if (n >= 2 && sel.lab) sel.lab.torsion = n;
                    describeSelection();
                    startPresentationCalc(sel);
                  }
                }
              }
              if (s.pulled && dyn) {
                const target = C.parse($('targetPoly').value);
                const { k, n } = dyn;
                let t = target;
                for (let j = 0; j < n && t.length <= 97; j++) t = C.pullback(t, k);
                if (String(t) === String(f))
                  transfer(f, k, n, C.relation(target, Math.min(10, +$('relDepth').value)));
              }
              if (restoreWall) path(...s.wall.slice(0, 3), false);
              else pvSetPinned(!!s.pinned);
            })
            .catch(fail);
        }
        if (restoreWall && !s.poly) path(...s.wall.slice(0, 3), false);
        else pvSetPinned(!!s.pinned);
      }
      draw();
      scheduleFord(100);
    } catch (e) {
      showTab('lab');
      fail(e);
    }
  }
  window.addEventListener('hashchange', () => {
    if (location.hash.startsWith('#riley=')) location.reload();
  });
  return {
    boot,
    paint,
    hit,
    clear,
    attach,
    proofs,
    planeChanged,
    startDrag,
    moveDrag,
    endDrag,
    changed: (w) => wall?.marks.has(w.join()),
    wallActive: () => !!wall,
    snapshot,
  };
})();
