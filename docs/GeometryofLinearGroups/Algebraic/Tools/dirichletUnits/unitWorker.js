/* Runs unitEngine off the main thread.
 * Messages in:
 *   { id, type: 'primes', f, primes }
 *   { id, type: 'analyze', f, primes, selected, elem }
 *   { id, type: 'decompose', f, selected, elem }
 */
importScripts('../numberRings/ringEngine.js', 'unitEngine.js');

self.onmessage = (e) => {
    const { id, type, f, primes, selected, elem } = e.data;
    let result;
    try {
        if (type === 'primes') {
            result = self.DirichletUnitEngine.primesForField(f, primes);
        } else if (type === 'decompose') {
            result = self.DirichletUnitEngine.decomposeElement(f, selected || [], elem);
        } else {
            result = self.DirichletUnitEngine.analyze(f, selected || [], { elem });
        }
    } catch (err) {
        result = { ok: false, error: err && err.message ? err.message : String(err) };
    }
    self.postMessage({ id, type: type || 'analyze', result });
};
