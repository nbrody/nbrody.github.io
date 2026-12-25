import { indexedGAP } from './indexedDownload.js';
self.onmessage = ({ data }) => {
    try {
        self.postMessage({ file: new Blob(indexedGAP(data), { type: 'text/plain' }) });
    } catch (e) {
        self.postMessage({ error: e.message });
    }
};
