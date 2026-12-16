import { embeddings } from './embeddings.js';
import { experiment } from './experiment.js';

self.onmessage = ({data}) => {
    try {
        self.postMessage({result:data.field ? embeddings(data.field) : experiment(data)});
    } catch (e) { self.postMessage({error:e.message}); }
};
