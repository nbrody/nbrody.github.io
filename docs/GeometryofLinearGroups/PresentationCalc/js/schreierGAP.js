// Compact Reidemeister–Schreier presentation. Each positive edge has a
// generator. A negative edge reads the inverse at its destination.
export function schreierGAP(lambda, pres) {
    const rows = pres.table.map((row) => '[' + row.map((x) => x + 1).join(',') + ']');
    return `# Right cosets, columns p1, p1^-1, p2, p2^-1, ...
pcTable := [${rows.join(',\n')}];;
pcRels := ${JSON.stringify(lambda.relators)};;
pcInputs := ${JSON.stringify(pres.inputWords)};;
pcBuild := function(tab, rels, inputs)
  local n,m,F,X,Q,seen,R,edge,walk,i,j,x,y,r,H;
  n := Length(tab);
  m := Length(tab[1])/2;
  F := FreeGroup(n*m);
  X := GeneratorsOfGroup(F);
  Q := [1];
  seen := List([1..n],i->false);
  seen[1] := true;
  R := [];
  edge := function(i,x)
    if x > 0 then return X[(i-1)*m+x]; fi;
    return X[(tab[i][-2*x]-1)*m-x]^-1;
  end;
  walk := function(i,w)
    local v,x;
    v := One(F);
    for x in w do
      v := v * edge(i,x);
      if x>0 then i := tab[i][2*x-1]; else i := tab[i][-2*x]; fi;
    od;
    return v;
  end;
  for j in [1..n] do
    i := Q[j];
    for x in [1..2*m] do
      y := tab[i][x];
      if not seen[y] then
        seen[y] := true;
        Add(Q,y);
        if x mod 2 = 1 then Add(R,edge(i,(x+1)/2));
        else Add(R,edge(i,-x/2)); fi;
      fi;
    od;
    for r in rels do Add(R,walk(i,r)); od;
  od;
  H := F/R;
  return rec(group:=H, inputWords:=List(inputs,w->walk(1,w)));
end;;
pcResult := pcBuild(pcTable,pcRels,pcInputs);;
pcGroup := pcResult.group;;
# pcResult.inputWords are words in the free group of this presentation.
`;
}

// No subgroup index is asserted. The input words define the subgroup in Lambda.
export function ambientGAP({ basis, relators, inputWords }) {
    return `# Ambient presentation. The subgroup index is unknown.
# Matrices of the generators in row-major order (TeX).
${basis.map((M, i) => '# p' + (i + 1) + ' = ' + M.join(', ')).join('\n')}
pcF := FreeGroup(${basis.length});;
pcRead := function(gens, w)
  local a,x;
  a := One(gens[1]);
  for x in w do
    if x>0 then a := a*gens[x]; else a := a*gens[-x]^-1; fi;
  od;
  return a;
end;;
pcRels := [${relators.map((w) => JSON.stringify(w)).join(',\n')}];;
pcAmbient := pcF / List(pcRels,w->pcRead(GeneratorsOfGroup(pcF),w));;
pcInputWords := ${JSON.stringify(inputWords)};;
pcSubgroup := Subgroup(pcAmbient,List(pcInputWords,w->pcRead(GeneratorsOfGroup(pcAmbient),w)));;
`;
}
