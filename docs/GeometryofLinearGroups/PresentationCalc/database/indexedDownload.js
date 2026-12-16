import { indexedSchreier } from '../js/indexedSchreier.js';

export async function standalone(data) {
    const url = new URL('../js/indexedSchreier.js', import.meta.url);
    const response = await fetch(url);
    if (!response.ok) throw Error('Could not load the rewriting code');
    return (
        (await response.text()) +
        '\nexport const data = ' +
        JSON.stringify(data) +
        ';\nexport const { nGenerators, nRelators, gamma, relator, generatorMatrix } = indexedSchreier(data);\n'
    );
}

// GAP uses one-based indices. Keep the array flat and let users inspect a
// single relator before deciding whether to construct a very large fp group.
export function indexedGAP(data) {
    const { table, tree, m, nGenerators, nRelators, gamma, extra } = indexedSchreier(data);
    const { lambda, pres } = data;
    const chunks = [
        '# pcRelator(1) through pcRelator(pcCount) are signed generator lists.\n' +
            '# pcInputs expresses the input matrices in these generators.\n' +
            '# To materialize the group use pcGroup := pcBuild();;\n',
    ];
    function list(name, arr, offset) {
        chunks.push(name + ' := [];;\n');
        for (let i = 0; i < arr.length; i += 8192) {
            const part = arr.slice(i, i + 8192);
            if (offset) for (let j = 0; j < part.length; j++) part[j] += offset;
            chunks.push('Append(' + name + ',[' + part.join(',') + ']);;\n');
        }
    }
    list('pcTable', table, 1);
    list('pcTree', tree, 0);
    chunks.push(
        'pcWidth := ' +
            m +
            ';;\npcIndex := ' +
            pres.index +
            ';;\npcRank := ' +
            nGenerators +
            ';;\n' +
            'pcCount := ' +
            nRelators +
            ';;\npcRules := ' +
            JSON.stringify(lambda.relators) +
            ';;\n' +
            'pcInputs := ' +
            JSON.stringify(gamma) +
            ';;\npcExtra := ' +
            JSON.stringify(extra) +
            ';;\n',
    );
    chunks.push(GAP_RULES);
    if (nRelators <= 50000) chunks.push('pcGroup := pcBuild();;\n');
    return chunks;
}

const GAP_RULES = `pcRelator := function(k)
  local i,x,r,w;
  if k < 1 or k > pcCount then Error("No such relator"); fi;
  if k <= Length(pcTree) then return [pcTree[k]]; fi;
  k := k - Length(pcTree) - 1;
  i := QuoInt(k,Length(pcRules));
  if i >= pcIndex then return pcExtra[k - pcIndex*Length(pcRules) + 1]; fi;
  w := pcRules[1 + k mod Length(pcRules)];
  r := [];
  for x in w do
    Add(r,i*pcWidth+x);
    i := pcTable[i*pcWidth+x]-1;
  od;
  return r;
end;;
pcBuild := function()
  local F,X,word;
  F := FreeGroup(pcRank);
  X := GeneratorsOfGroup(F);
  word := w -> Product(List(w,i -> X[AbsInt(i)]^SignInt(i)),One(F));
  return F / List([1..pcCount],i -> word(pcRelator(i)));
end;;
`;
