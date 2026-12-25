// Lecture Ink III returns ordered pen points with a lift flag at each stroke end.
window.generateHandwriting = function generateHandwriting(text, {seed, variation} = {}) {
  return new Promise((resolve, reject) => {
    const worker = new Worker('lecture-worker.js?v=4');
    worker.onmessage = ({data}) => {
      worker.terminate();
      if (data.type === 'done') resolve(data.lines);
      else reject(new Error(data.message || 'Could not generate handwriting.'));
    };
    worker.onerror = (event) => {
      worker.terminate();
      reject(new Error(event.message || 'Could not start the handwriting model.'));
    };
    worker.postMessage({text, seed, variation});
  });
};
