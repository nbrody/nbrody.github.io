/** Computes a tune off the main thread; see jam.js. */
import { renderTune } from './jam.js';
self.onmessage = ({ data: name }) => { const { left, right, rate } = renderTune(name); postMessage({ left, right, rate }, [left.buffer, right.buffer]); };
