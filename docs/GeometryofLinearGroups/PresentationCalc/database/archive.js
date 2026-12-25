import { schreierGAP } from '../js/schreierGAP.js';

// A preview can have a valid generator list and still be missing most of
// its relators. For a table the complete rewriting instructions are essential.
export function complete(data) {
    const p = data?.pres;
    if (!p || p.error) return false;
    if (p.route === 'indexed') {
        const m=data.lambda?.gens?.length, a=p.action, e=p.extension;
        return !!m && Array.isArray(data.lambda.relators) && Array.isArray(p.inputWords)
            && !!a?.moves?.length && a.moves.every(row=>row.length===m)
            && Array.isArray(a.factors) && p.kernelIndex===(e?2:1)
            && p.nGenerators===p.index*m+(e?1:0)
            && p.nRelators===p.index*(data.lambda.relators.length+1)-1+(e?1+e.pairs.length:0);
    }
    if (p.route === 'table') {
        const m = data.lambda?.gens?.length;
        return !!m && Array.isArray(data.lambda.relators) && Array.isArray(p.inputWords) &&
            p.table?.length === p.index && p.table.every(row => row.length === 2 * m) &&
            p.nGenerators === m * p.index && p.nRelators === (data.lambda.relators.length + 1) * p.index - 1;
    }
    return Array.isArray(p.gens) && Array.isArray(p.relators) && p.relators.length === p.nRelators;
}

// A later timeout should not hide the last complete presentation.
export function preferred(previous, next) {
    if (complete(next) || complete(next.alternate)) return next;
    return complete(previous) || complete(previous?.alternate) ? previous : next;
}

export function gapFile({ lambda, pres: p }) {
    if (p.route === 'table') return schreierGAP(lambda, p);
    return [
        '# Signed letters refer to the generators in this order.',
        ...p.gens.map((g, i) => '# ' + (i + 1) + ' = ' + g.name),
        'pcF := FreeGroup(' + p.gens.length + ');;',
        'pcX := GeneratorsOfGroup(pcF);;',
        'pcWord := w -> Product(List(w,i -> pcX[AbsInt(i)]^SignInt(i)),One(pcF));;',
        'pcRels := [' + p.relators.map(w => JSON.stringify(w)).join(',\n') + '];;',
        'pcGroup := pcF / List(pcRels,pcWord);;',
        ...(p.gamma?.every(Array.isArray) ? ['pcInputWords := List(' + JSON.stringify(p.gamma) + ',pcWord);;'] : []),
        '',
    ].join('\n');
}

export async function readArchive(response, key) {
    if (!response.ok) throw Error('HTTP ' + response.status);
    const body = await response.blob();
    // Some servers deliver .gz with Content-Encoding already decoded.
    const magic = new Uint8Array(await body.slice(0, 2).arrayBuffer());
    const json = magic[0] === 31 && magic[1] === 139
        ? await new Response(body.stream().pipeThrough(new DecompressionStream('gzip'))).json()
        : JSON.parse(await body.text());
    const data = json.find(x => x.key === key);
    if (!complete(data)) throw Error('No complete presentation in this file');
    return data;
}
