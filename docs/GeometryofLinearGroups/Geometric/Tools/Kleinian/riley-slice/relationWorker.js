importScripts('researchCore.js');
const core = researchCore();
onmessage = ({ data: { f, depth, id } }) => {
  postMessage({ id, word: core.relation(f, depth) });
};
