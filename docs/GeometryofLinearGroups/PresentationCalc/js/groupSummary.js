// A mathematical description separate from the presentation and its proof.
// Text between dollar signs is TeX. The same source supplies the clipboard.
const Z = '\\mathbb Z',
    G = '\\Gamma';
const group = (ring, special = false) => '\\mathrm{P' + (special ? 'S' : 'G') + 'L}_2(' + ring + ')';
const rationalRing = (ps) => Z + (ps.length ? '[1/' + ps.reduce((a, p) => a * BigInt(p), 1n) + ']' : '');
const matrix = ([a, b, c, d]) => '\\begin{pmatrix}' + a + '&' + b + '\\\\' + c + '&' + d + '\\end{pmatrix}';
const identity = (M) => !M || (String(M[0]) === String(M[3]) && String(M[1]) === '0' && String(M[2]) === '0');
function coordinates(s, M, sub = G) {
    if (identity(M)) return sub;
    s.notes.push('Use the basis given by the columns of $C=' + matrix(M) + '$.');
    return 'C^{-1}' + sub + ' C';
}
const summary = () => ({ title: '', notes: [], rules: [], proof: '', facts: [] });
function indexed(s, sub, ambient, index) {
    s.title = sub + (Number(index) === 1 ? ' = ' : ' \\le ') + ambient;
    s.ambient = ambient;
    s.subgroup = sub;
    s.index = String(index);
}

// The SL2 orbit sizes are the counts of primitive vectors, lines and
// oriented bases modulo n, respectively. Divide by the central sign
// for vectors and bases at n>2. Containment plus equal index suffices.
export function modularName(rows, index) {
    if (!Number.isSafeInteger(index) || index < 1) return null;
    const positive = rows.every(([a, b, c, d]) => a * d - b * c === 1n);
    if (index === 1) return { name: group(Z) };
    if (!positive || index % 2) return null;
    if (index === 2) return { name: group(Z, true) };
    const m = index / 2;
    for (let n = 2; n <= Math.min(4096, m); n++) {
        let lines = n,
            vectors = n * n,
            k = n;
        for (let p = 2; p <= k; p++)
            if (k % p === 0) {
                lines = (lines / p) * (p + 1);
                vectors = (vectors / (p * p)) * (p * p - 1);
                do {
                    k /= p;
                } while (k % p === 0);
            }
        const v = vectors / (n === 2 ? 1 : 2),
            N = BigInt(n);
        if (m !== lines && m !== v && m !== v * n) continue;
        const upper = rows.every((M) => M[2] % N === 0n),
            lower = rows.every((M) => M[1] % N === 0n);
        const signed = upper && rows.every(([a]) => (a - 1n) % N === 0n || (a + 1n) % N === 0n);
        const suffix = '(' + n + ')',
            mod = '\\pmod{' + n + '}';
        if (signed && lower && v * n === m) return { name: G + suffix, test: 'g\\equiv ' + (n === 2 ? '' : '\\pm ') + 'I' + mod };
        if (lines === m && (upper || lower))
            return { name: G + (upper ? '_0' : '^0') + suffix, test: (upper ? 'c' : 'b') + '\\equiv 0' + mod };
        if (signed && v === m) return { name: G + '_1' + suffix, test: 'c\\equiv0,\\ a\\equiv d\\equiv\\pm1' + mod };
    }
    return null;
}
export function compactSummary(P, rows) {
    const s = summary();
    if (P.kind === 'integral') {
        const folded = 'Match the determinant sign and reduction modulo $2$ with a lift $t$ in the group. ' +
            'If there is no match, $g$ lies outside the group. Otherwise read $gt^{-1}$ in the folded graph of the kernel. ' +
            'Membership means that the path closes at the base vertex.';
        if (P.abelian) s.h1 = abelian(P.abelian);
        if (P.index == null) {
            indexed(s, G, group(Z), 'infinite');
            s.membership = folded;
            s.indexIn = group(Z);
            s.title = P.free || P.order === 1 ? G + '\\cong F_{' + (P.free ? P.generators : P.rank) + '}' :
                P.rank === 0 ? G + '\\cong ' + P.quotient.replaceAll('×', '\\times ').replaceAll('₂','_2').replaceAll('₃','_3').replaceAll('₆','_6') :
                '1\\to F_{' + P.rank + '}\\to ' + G + '\\to Q\\to 1';
            if (P.free) s.notes.push('The given generators form a free basis.');
            else if (P.rank && P.order !== 1) s.notes.push('The quotient Q is ' + P.quotient + '.');
            return s;
        }
        const named = modularName(rows, P.index);
        indexed(s, G, group(Z), P.index);
        if (named) {
            s.title = G + ' = ' + named.name;
            if (s.index) s.indexIn = group(Z);
            if (!named.test && P.index === 2) s.rules.push('Take the elements of positive determinant.');
            if (named.test)
                s.rules.push(
                    'These are the matrices $g=\\left(\\begin{smallmatrix}a&b\\\\c&d\\end{smallmatrix}\\right)$ in $' +
                        group(Z, true) +
                        '$ with $' +
                        named.test +
                        '$.',
                );
            s.proof =
                'Every generator lies in $' +
                named.name +
                '$. Folding gives index $' +
                P.index +
                '$ in $' +
                group(Z) +
                '$, exactly the index of $' +
                named.name +
                '$.';
        }
        if (!named) s.membership = folded;
        if (!named && P.order !== 1 && !P.free)
            s.notes.push(
                'The determinant sign and reduction modulo $2$ give a quotient of order $' +
                    P.order +
                    '$ with free kernel of rank $' +
                    P.rank +
                    '$.',
            );
        if (P.free || P.order === 1)
            s.facts.push(
                '$' + G + '\\cong F_{' + (P.free ? P.generators : P.rank) + '}$' + (P.free ? ' on the given generators' : ''),
            );
        return s;
    }
    const ring = rationalRing(P.primes),
        sub = coordinates(s, P.frame),
        ambient = group(ring);
    indexed(s, sub, ambient, P.index);
    if (!P.quotient.length) {
        s.title = sub + ' = ' + group(ring, true);
        s.rules.push('The determinant is a square in $' + ring + '$.');
        s.indexIn = ambient;
    } else if (BigInt(P.index) > 1n) {
        const reps = P.quotient.map(String);
        if (reps.length === 1)
            s.rules.push(
                'Take exactly the matrices whose determinant is a square or $' + reps[0] + '$ times a square in $' + ring + '$.',
            );
        else
            s.rules.push(
                'The allowed determinant classes are $\\langle ' +
                    reps.join(', ') +
                    '\\rangle$ in $R^\\times/(R^\\times)^2$, where $R=' +
                    ring +
                    '$.',
            );
    }
    const [i, j] = P.pair;
    s.proof =
        'In these coordinates $g_{' +
        i +
        '}$ and $g_{' +
        j +
        '}$ generate $' +
        group(ring, true) +
        '$. This is the kernel of the determinant modulo squares. The unit square classes are generated independently by $-1,' +
        P.primes.join(',') +
        '$.';
    if (P.quotient.length) s.proof += ' The generators contribute $' + P.quotient.length + '$ independent classes.';
    return s;
}
const signed = ({ p, r }) => (r > p / 2 ? r - p : r);
const at = (t) => 'Modulo $' + t.p + '$' + (t.r == null ? '' : ', with $w=' + signed(t) + '$') + ', ';
const point = (x, p) => (x === p ? '\\infty' : x);
const set = (xs, p) => '\\{' + xs.map((x) => point(x, p)).join(',') + '\\}';
function character(f) {
    switch (f.kind) {
        case 'normSign':
            return '\\operatorname{sgn}N_{k/\\mathbb Q}(\\det g)';
        case 'sign':
            return '\\operatorname{sgn}(\\det g)';
        case 'valuation':
            return '(-1)^{v_{' + f.p + '}(\\det g)}';
        case 'square':
            return '\\left(\\frac{\\det g\\vert_{w=' + signed(f) + '}}{' + f.p + '}\\right)';
    }
}
export function ruleText(t) {
    const x = t.start,
        p = t.p;
    switch (t.kind) {
        case 'point':
            return at(t) + '$g$ fixes $' + point(x[0], p) + '$.';
        case 'set':
            return at(t) + '$g$ preserves $' + set(x, p) + '$ as a set.';
        case 'pairs':
            return at(t) + '$g$ permutes the pairs ' + x.map((a) => '$' + set(a, p) + '$').join(', ') + '.';
        case 'identity':
            return at(t) + '$g$ is scalar.';
        case 'commute':
            return at(t) + '$g$ is a linear combination of $I$ and $' + matrix(x) + '$.';
        case 'character': {
            const [a, b] = t.factors;
            if (!b) {
                if (a.kind === 'sign') return '$\\det g>0$.';
                if (a.kind === 'normSign') return '$N_{k/\\mathbb Q}(\\det g)>0$.';
                if (a.kind === 'valuation') return 'The $' + a.p + '$-adic valuation of $\\det g$ is even.';
                return at(a) + '$\\det g$ is a square.';
            }
            if (a.kind === 'normSign' && b.kind === 'square' && t.factors.length === 2)
                return at(b) + '$\\det g$ is a square precisely when $N_{k/\\mathbb Q}(\\det g)>0$.';
            return '$' + t.factors.map(character).join('\\,') + '=1$.';
        }
    }
}
function abelian(A) {
    const factors = A.torsion.map((n) => '\\mathbb Z/' + n);
    if (A.rank) factors.unshift(Z + (A.rank === 1 ? '' : '^{' + A.rank + '}'));
    return '$H_1(\\Gamma,\\mathbb Z)\\cong ' + (factors.join('\\oplus ') || '0') + '$';
}
function rationalSpecial(E) {
    // For R = Z[1/S], sign and the S-valuations are all unit class bits.
    const rules = E.description?.rules;
    return rules?.length === new Set(E.S.map(String)).size + 1 && rules.every((t) => t.kind === 'character');
}
function standard(s, E, poly) {
    if (E.ring) {
        const w = E.bianchiRoot || { 1: 'i', 2: '\\sqrt{-2}', 3: '(1+\\sqrt{-3})/2' }[E.ring];
        s.notes.push(
            'Take $w=' +
                w +
                '$ and invert ' +
                E.S.map((x) => '$' + String(x).replaceAll('−', '-') + '$').join(', ') +
                ' in $\\mathbb Z[w]$ to get $R$.',
        );
        return group('R');
    }
    if (E.numberRing || E.localized) {
        s.notes.push('Let $k=\\mathbb Q(w)$, where $' + poly + '=0$.');
        if (!E.localized) return group('\\mathcal O_k');
        s.notes.push('$S=\\{' + E.generators.map((x) => '(' + x + ')').join(',\\,') + '\\}$.');
        return group('\\mathcal O_{k,S}');
    }
    return group(rationalRing(E.S));
}
export function arithmeticSummary(E, poly, A, label) {
    // If the primitive element was -w, put the result back in w throughout,
    // including each residue map and every ideal generator.
    if (label?.reflected) {
        const reflect = (t) => ({
            ...t,
            ...(t.r != null && { r: (t.p - t.r) % t.p }),
            ...(t.factors && { factors: t.factors.map(reflect) }),
        });
        const neg = (x) => (x === '-w' ? 'w' : x === 'w' ? '-w' : x.replaceAll('w', '(-w)'));
        return arithmeticData(
            {
                ...E,
                frame: E.frame?.map(neg),
                generators: E.generators?.map(neg),
                description: E.description && { ...E.description, rules: E.description.rules.map(reflect) },
            },
            label.reflected,
            A,
        );
    }
    const s = arithmeticData(E?.ring && label ? { ...E, bianchiRoot: label.value } : E, poly, A);
    if (!s || !label) return s;
    const rename = (text) => text.replace(/\$[^$]+\$/g, (math) => math.replace(/(?<![a-zA-Z\\])w(?![a-zA-Z])/g, label.symbol));
    s.notes = s.notes.map(rename);
    s.rules = s.rules.map(rename);
    if (!E.ring) s.notes.unshift('Write $' + label.symbol + '=' + label.value + '$.');
    return s;
}
function arithmeticData(E, poly, A) {
    if (!E?.index || E.skipped) return null;
    const s = summary();
    const k = E.kernelIndex ?? E.evenIndex ?? E.c ?? 1,
        sub = k > 1 ? 'K' : G;
    if (k > 1) {
        s.notes.push(
            E.groupTex && !E.quaternion
                ? 'Put $K=\\Gamma\\cap ' + E.groupTex + '$.'
                : 'Let $K$ consist of the elements of $\\Gamma$ whose ' +
                      (E.quaternion ? 'reduced norms' : 'determinants') +
                      ' have even valuation ' +
                      (E.numberRing ? 'at every finite prime' : E.bad?.length ? 'at $' + E.bad.join(', ') + '$' : 'outside $S$') +
                      '.',
        );
        s.facts.push('$[\\Gamma:K]=' + k + '$');
    }
    const lhs = coordinates(s, E.frame, sub);
    const ambient = E.groupTex || standard(s, E, poly);
    indexed(s, lhs, ambient, E.index);
    if (A?.torsion && (k === 1 || E.presentedExtension)) s.h1 = abelian(A);
    if (E.quaternion) {
        s.notes.push(E.orderText);
        if (E.level && String(E.level.N) !== '1')
            s.notes.push(
                '$' + sub + '$ contains the kernel of the conjugation action on $\\mathcal O/' + E.level.N + '\\mathcal O$.',
            );
        return s;
    }
    if (!E.description || E.description.sizes.at(-1) !== E.index) return s;
    const { rules, sizes } = E.description;
    if (!E.numberRing && !E.ring && !E.localized && !E.groupTex && rationalSpecial(E)) {
        s.title = lhs + ' = ' + group(rationalRing(E.S), true);
        s.membership = 'The determinant is a square in $' + rationalRing(E.S) + '$.';
        s.indexIn = ambient;
    } else {
        s.lead = 'Which elements $g$ belong to $' + lhs + '$? Exactly those satisfying all ' + rules.length + ' conditions.';
        s.rules = rules.map(ruleText);
        if (rules.length === 1) {
            const t = rules[0],
                f = t.factors?.[0];
            s.lead = '';
            if (f?.kind === 'sign' && t.factors.length === 1) {
                s.title = lhs + ' = ' + ambient.replace('}_2(', '}_2^{+}(');
                s.indexIn = ambient;
                s.rules = ['These are exactly the elements with positive determinant.'];
            } else if (f?.kind === 'square' && t.factors.length === 1) {
                s.rules = [
                    'Reduce modulo $' +
                        f.p +
                        '$ with $w=' +
                        signed(f) +
                        '$. Then $g\\in ' +
                        lhs +
                        '$ if and only if $\\det g$ is a square in $\\mathbb F_{' +
                        f.p +
                        '}$.',
                ];
            } else s.lead = 'There is one condition on $g$.';
        }
    }
    s.proof = 'The generators of $' + lhs + '$ satisfy ' + (rules.length > 1 ? 'all these conditions' : 'this condition') + '. ';
    if (!s.rules.length) {
        s.proof =
            'Every generator has square determinant. The sign and the valuation parities at the inverted primes give exactly $' +
            E.index +
            '$ square classes, so the determinant-one subgroup has the index we computed.';
        return s;
    }
    if (rules.some((t) => t.kind === 'character'))
        s.proof += 'For each determinant test we keep track of a sign, starting at $+1$. ';
    if (rules.some((t) => t.kind === 'commute'))
        s.proof += 'The span of the two matrices is the centralizer of the second one, so we act on that matrix by conjugation. ';
    s.proof +=
        sizes.length === 1
            ? 'The orbit under the ambient group has size $' + E.index + '$. '
            : 'Adding one condition at a time, the joint orbit under the ambient group grows as $' + sizes.join(' \\to ') + '$. ';
    s.proof +=
        'So the subgroup we just described has index $' +
        E.index +
        '$. Counting cosets independently gives the same index for $' +
        lhs +
        '$, proving equality.';
    return s;
}

function indexText(s) {
    return s.index ? 'Index ' + s.index + (s.indexIn ? ' in $' + s.indexIn + '$' : '') : '';
}
export function summaryLatex(s) {
    return [
        '$' + s.title + '$',
        indexText(s),
        s.h1,
        s.membership,
        ...s.notes,
        s.lead,
        s.rules.length === 1
            ? s.rules[0]
            : s.rules.length
              ? '\\begin{enumerate}\n' + s.rules.map((x) => '\\item ' + x).join('\n') + '\n\\end{enumerate}'
              : '',
        ...s.facts,
    ]
        .filter(Boolean)
        .join('\n\n');
}
export function drawSummary(el, s) {
    const key = s ? JSON.stringify(s) : '';
    if (el.summaryKey === key) return;
    el.summaryKey = key;
    el.hidden = !s;
    el.replaceChildren();
    if (!s) return;
    el.className = 'group-summary';
    function add(parent, tag, cls, text) {
        const child = document.createElement(tag);
        child.className = cls;
        if (text) child.textContent = text.replace(/\$([^$]*)\$/g, '\\($1\\)');
        parent.append(child);
        return child;
    }
    const row = add(el, 'div', 'group-heading');
    add(row, 'div', 'group-title', '$' + s.title + '$');
    const data = add(el, 'dl', 'group-data');
    function field(label, value) {
        const cell = add(data, 'div', '');
        add(cell, 'dt', '', label);
        add(cell, 'dd', '', value);
    }
    if (s.ambient) field('Ambient group', '$' + s.ambient + '$');
    if (s.index) field(s.subgroup?.includes('K') ? 'Index of K' : 'Index', s.index);
    if (s.h1) field('Abelianization', s.h1);
    if (s.facts.length) field('Structure', s.facts.join('  ·  '));
    if (s.notes.length) add(el, 'p', 'group-notes', s.notes.join(' '));
    if (s.rules.length || s.membership || s.index === '1')
        add(el, 'div', 'group-label', s.subgroup?.includes('K') ? 'Membership in K' : 'Membership');
    if (s.membership) add(el, 'p', '', s.membership);
    else if (s.index === '1') add(el, 'p', '', 'Every element of the ambient group belongs.');
    else if (s.rules.length === 1) add(el, 'p', '', [s.lead, s.rules[0]].filter(Boolean).join(' '));
    else if (s.rules.length) {
        add(el, 'p', 'group-lead', s.lead);
        const list = add(el, 'ol', 'group-rules');
        for (const t of s.rules) add(list, 'li', '', t);
    }
    const tools = add(el, 'div', 'group-tools');
    if (s.proof) {
        const d = add(tools, 'details', '');
        add(d, 'summary', '', 'Why is this enough?');
        add(d, 'p', '', s.proof);
    }
    const b = add(tools, 'button', 'quiet', 'Copy LaTeX');
    b.type = 'button';
    b.onclick = async () => {
        try {
            await navigator.clipboard.writeText(summaryLatex(s));
            b.textContent = 'Copied';
            setTimeout(() => (b.textContent = 'Copy LaTeX'), 1600);
        } catch {
            const raw = el.querySelector('textarea') || add(el, 'textarea', '');
            raw.readOnly = true;
            raw.setAttribute('aria-label', 'LaTeX description');
            raw.value = summaryLatex(s);
            raw.select();
        }
    };
}
