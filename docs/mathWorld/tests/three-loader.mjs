// Test the same locally vendored Three.js module used by the browser import map.
// The application is browser-native and intentionally has no package.json.
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const root = new URL('../', import.meta.url);
const three = new URL('../vendor/three/three.module.min.js', import.meta.url);

export async function resolve(specifier, context, nextResolve) {
    if (specifier === 'three') return { url: three.href, shortCircuit: true };
    return nextResolve(specifier, context);
}

export async function load(url, context, nextLoad) {
    if (url.startsWith(root.href) && url.endsWith('.js')) {
        return { format: 'module', source: await readFile(fileURLToPath(url), 'utf8'), shortCircuit: true };
    }
    return nextLoad(url, context);
}
