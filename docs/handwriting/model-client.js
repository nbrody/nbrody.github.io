/* Returns one array of absolute pen points per line; lift is after the point. */
window.generateHandwriting = function generateHandwriting(text, options = {}) {
  return new Promise((resolve, reject) => {
    const model = options.model ?? 'lecture';
    const worker = new Worker(model === 'lecture' ? 'lecture-worker.js?v=1' : 'inference-worker.js?v=5');
    worker.onmessage = ({data}) => {
      if (data.type === 'done') { worker.terminate(); resolve(data.lines); }
      else if (data.type === 'error') { worker.terminate(); reject(new Error(data.message)); }
      else if (data.type === 'repair') { if (options.onRepair) options.onRepair(data); }
      else if (options.onProgress) options.onProgress(data);
    };
    worker.onerror = (event) => { worker.terminate(); reject(new Error(event.message || 'Could not start the handwriting model.')); };
    if (model === 'lecture') {
      worker.postMessage({text, seed: options.seed, variation: options.variation});
    } else {
      worker.postMessage({text, bias: options.bias, model, repairLeadingE: options.repairLeadingE === true});
    }
  });
};
