import { compactSummary, drawSummary } from './groupSummary.js';
import { indexedRules } from './indexedRules.js';

const json = (data) => JSON.stringify(data, (_, v) => (typeof v === 'bigint' ? String(v) : v), 2);
function download(name, text) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}

// One Tietze generator per circuit product. Even GAP never has to
// expand a binary exponent when constructing the presentation.
export function integralGAP(P) {
    const definitions = [],
        names = [0];
    const def = (xs) => {
        definitions.push(xs);
        return P.inputCount + definitions.length;
    };
    const read = (i) => (i < 0 ? -names[-i] : names[i]);
    for (const node of P.inputNodes.slice(1)) {
        if (node.letter) names.push(node.letter);
        else if (node.args) names.push(def(node.args.map(read)));
        else {
            let n = BigInt(node.exp),
                base = read(node.base),
                v = 0;
            while (n) {
                if (n & 1n) v = v ? def([v, base]) : base;
                n >>= 1n;
                if (n) base = def([base, base]);
            }
            names.push(v);
        }
    }
    const rules = definitions.map((w, i) => [-(P.inputCount + i + 1), ...w]);
    for (const r of P.relators) rules.push([read(r)]);
    return `# The first ${P.inputCount} generators are the input matrices in order.
pcF := FreeGroup(${P.inputCount + definitions.length});;
pcX := GeneratorsOfGroup(pcF);;
pcRead := w -> Product(List(w, i -> pcX[AbsInt(i)]^SignInt(i)), One(pcF));;
pcRelators := List(${JSON.stringify(rules)},pcRead);;
pcGroup := pcF/pcRelators;;
pcInputs := GeneratorsOfGroup(pcGroup){[1..${P.inputCount}]};;
pcBasisWords := List(${JSON.stringify(P.basis.map((i) => [read(i)]))},pcRead);;
`;
}
function ref(i, k, prefix = 'g', name = 'h') {
    if (!i) return '1';
    const j = Math.abs(i);
    return (j <= k ? prefix + j : name + (j - k)) + (i < 0 ? '⁻¹' : '');
}
function definitions(nodes, k, prefix = 'g', name = 'h') {
    const r = (i) => ref(i, k, prefix, name);
    return nodes
        .slice(k + 1)
        .map((x, i) => name + (i + 1) + ' = ' + (x.args ? x.args.map(r).join(' ') : '(' + r(x.base) + ')^' + x.exp))
        .join('\n');
}
function marking(P) {
    const rows = P.states.slice(1).map((w, i) => 't' + (i + 1) + ' = ' + w.map((x) => 'g' + x).join(' '));
    rows.push(...P.basis.map((v, i) => 'f' + (i + 1) + ' = ' + ref(v, P.inputCount)));
    for (const t of P.transitions.filter((t) => t.q === 0)) {
        const lift = t.r ? 't' + t.r : '';
        rows.push('g' + (t.i + 1) + ' = ' + (t.word || !lift ? ref(t.word, P.rank, 'f', 'u') + ' ' : '') + lift);
    }
    rows.push(definitions(P.inputNodes, P.inputCount), definitions(P.freeNodes, P.rank, 'f', 'u'));
    return rows.filter(Boolean).join('\n');
}
const asWord = (w) => w.map(([i, n]) => 'g' + i + (n === 1n ? '' : '^(' + n + ')')).join(' ') || '1';
export function relationText(P, i) {
    if (P.kind !== 'integral') return asWord(P.relator(i));
    const r = P.relators[Number(i)],
        node = P.inputNodes[Math.abs(r)];
    if (node.args) {
        const args =
            r > 0
                ? node.args
                : node.args
                      .slice()
                      .reverse()
                      .map((x) => -x);
        return args.map((x) => ref(x, P.inputCount)).join(' ');
    }
    return ref(r, P.inputCount);
}
export function showCompact(el, data, rows, more) {
    const integral = data.kind === 'integral';
    const P = integral ? data : { ...data, ...indexedRules(data) };
    const summary = compactSummary(P,rows);
    const count = BigInt(P.count);
    const display = (n) => n.toLocaleString('en-US');
    const noun = count === 1n ? 'relation' : 'relations';
    let title, description, why, detail;
    if (integral) {
        title = P.free
            ? 'Free of rank ' + P.generators
            : P.rank === 0
              ? 'Finite of order ' + P.order
              : P.order === 1
                ? 'Free of rank ' + P.rank
                : P.rank === 1
                  ? 'Virtually cyclic'
                  : 'Virtually free';
        description =
            'Index in PGL₂(ℤ) is ' +
            (P.index ?? 'infinite') +
            '. The determinant sign and reduction modulo 2 give the quotient ' +
            P.quotient +
            ' with free kernel of rank ' +
            P.rank +
            '.';
        why =
            'We fold the Schreier generators inside the free group Γ(2), keeping long powers intact. Each transition gives an equality between a word in the inputs and a word in a free basis. The t words lift the finite quotient. The letters h are abbreviations for products of the inputs. The letters u abbreviate products of the free basis f.';
        if (P.free)
            why +=
                ' The free kernel has the full Schreier rank for this many inputs, so the original generators freely generate.';
        detail =
            'The folded graph uses ' +
            P.stats.vertices +
            ' vertices and ' +
            P.stats.edges +
            ' edges. The first phase took ' +
            P.stats.rounds +
            ' rounds, with an upper bound of ' +
            display(P.stats.roundBound) +
            ' from the initial graph. The algorithm takes polynomial time in the total input bit length with words stored as products and powers.';
    } else {
        why = 'We invert ' + P.primes.join(', ') +
            ' in order. At each prime p we glue two copies of the preceding group along the subgroup with lower left entry divisible by p. A relation number specifies a vertex relation or a gluing relation.';
        if (P.quotient.length)
            why += ' The extra determinant classes have independent representatives ' + P.quotient.join(', ') + '.';
        detail =
            'After factoring the denominator, each relation can be computed in polynomial time in the input bit length. The download has ' +
            display(count) +
            ' indexed entries. In Node, import count and relator from the module. The first relation is relator(0n) and the last is relator(count - 1n).';
    }
    el.hidden = false;
    el.innerHTML =
        '<h2></h2><p></p><div class="compact-tools"></div><pre aria-live="polite"></pre><details><summary>How is this a presentation?</summary><p></p><p></p></details><div class="compact-tools"></div>';
    const [head, desc, browse, word, explain, actions] = el.children;
    if (summary) {
        const box = document.createElement('div');
        head.replaceWith(box);
        drawSummary(box, summary);
        desc.hidden = true;
        if (integral) why = description + ' ' + why;
    } else {
        head.textContent = title;
        desc.textContent = description;
    }
    const ps = explain.querySelectorAll('p');
    ps[0].textContent = why;
    ps[1].textContent = detail;
    function button(at, label, f) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'quiet';
        b.textContent = label;
        b.addEventListener('click', f);
        at.append(b);
        return b;
    }
    if (count) {
        const input = document.createElement('input');
        input.type = 'text';
        input.value = '1';
        input.inputMode = 'numeric';
        input.setAttribute('aria-label', 'Relation number');
        const render = () => {
            if (!/^\d+$/.test(input.value) || BigInt(input.value) < 1n || BigInt(input.value) > count) {
                word.textContent = 'Enter a number from 1 to ' + display(count) + '.';
                return;
            }
            word.textContent = relationText(P, BigInt(input.value) - 1n) + ' = 1';
        };
        const go = (n) => () => {
            input.value = String(n);
            render();
        };
        browse.append('Relation ', input, ' of ' + display(count));
        input.oninput = render;
        const now = () => (/^\d+$/.test(input.value) && BigInt(input.value) <= count ? BigInt(input.value) : 1n);
        button(browse, 'Previous', () => go(now() <= 1n ? count : now() - 1n)());
        button(browse, 'Next', () => go(now() >= count ? 1n : now() + 1n)());
        button(browse, 'Last', go(count));
        render();
    } else {
        browse.textContent = 'No defining relations are needed.';
        word.hidden = true;
    }
    if (integral) {
        const defs = document.createElement('details');
        defs.innerHTML = '<summary>Generator changes and abbreviations</summary><pre></pre>';
        defs.ontoggle = () => {
            if (defs.open) defs.lastChild.textContent = marking(P);
        };
        el.insertBefore(defs, explain);
        button(actions, 'Download GAP', () => download('integral.g', integralGAP(P)));
    } else {
        const b = button(actions, 'Download indexed presentation', async () => {
            try {
                const res = await fetch(new URL('./indexedRules.js', import.meta.url));
                if (!res.ok) throw Error('Module unavailable');
                const src = await res.text();
                download(
                    'presentation.mjs',
                    src +
                        '\nexport const data = ' +
                        json({ ...data, rows }) +
                        ';\nexport const {count,relator}=indexedRules(data);\n',
                );
            } catch {
                b.textContent = 'Download failed. Retry';
            }
        });
    }
    button(actions, 'Download data', () => download('presentation.json', json({ ...data, rows })));
    button(actions, 'Run the other calculations', (e) => {
        e.currentTarget.disabled = true;
        more();
    });
    return { source: 'Exact presentation', count: display(count), noun, first: count ? relationText(P, 0n) : '' };
}
