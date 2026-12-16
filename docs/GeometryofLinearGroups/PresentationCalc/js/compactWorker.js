import { integralPresentation } from './integralPresentation.js';
import { arithmeticPresentation } from './indexedArithmetic.js';
import { det, babs } from './mat2.js';

self.onmessage = ({ data: rows }) => {
    try {
        if (rows.every((m) => babs(det(m)) === 1n)) {
            self.postMessage({ result: integralPresentation(rows).presentation });
        } else {
            const group = arithmeticPresentation(rows);
            if (!group) return self.postMessage({ result: null });
            const { relator, ...result } = group;
            self.postMessage({ result });
        }
    } catch (error) {
        self.postMessage({ error: String(error.message) });
    }
};
