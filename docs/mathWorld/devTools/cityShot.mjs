#!/usr/bin/env node
/**
 * Screenshots of a city from the command line, in a private headless Chrome.
 *   node devTools/cityShot.mjs <city> <outDir> "name:lat,lon[,eyeHeight,heading,pitch,fov]" …
 * or "name:Street Name[,fraction,turn,pitch,fov]" to stand in the middle of a mapped street.
 * eyeHeight is meters above the surface; heading is a compass bearing; prints one line of statistics per shot.
 * --game  shoots destinations in the real game instead: node devTools/cityShot.mjs --game yes game <outDir> downtownSC montRoyal …  (`atlas` as an id opens the map from the place before it)
 * --eval "js"  runs an expression in the page after the shots and prints it; --before "js" runs one before them.  --size 1280x720
 * Needs puppeteer-core: set PUPPETEER_DIR to a folder whose node_modules contains it.
 */
import { createServer } from 'node:http'; import { readFile, mkdir } from 'node:fs/promises'; import { createRequire } from 'node:module'; import { extname, join, normalize } from 'node:path'; import { fileURLToPath } from 'node:url';
const puppeteer = createRequire(join(process.env.PUPPETEER_DIR || process.cwd(), 'x.js'))('puppeteer-core');
const args = process.argv.slice(2), opt = n => { const i = args.indexOf(n); return i < 0 ? null : args.splice(i, 2)[1]; }, code = opt('--eval'), before = opt('--before'), game = opt('--game'), [W, H] = (opt('--size') || '1280x720').split('x').map(Number), [city, out, ...shots] = args;
const root = fileURLToPath(new URL('..', import.meta.url)), T = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg' };
const server = createServer(async (q, r) => { try { if (q.url === '/favicon.ico') { r.writeHead(204); return r.end(); } const p = join(root, normalize(decodeURIComponent(q.url.split('?')[0]))); if (!p.startsWith(root)) throw 0; const b = await readFile(p); r.writeHead(200, { 'content-type': T[extname(p)] || 'application/octet-stream', 'cache-control': 'no-store' }); r.end(b); } catch { r.writeHead(404); r.end(); } }).listen(0, '127.0.0.1'); await new Promise(r => server.once('listening', r));
const b = await puppeteer.launch({ executablePath: process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', `--window-size=${W},${H}`, '--no-first-run'], defaultViewport: { width: W, height: H } });
let failed = 0;
try {
    const p = await b.newPage(); p.setDefaultTimeout(120000); const seen = new Map(); const say = s => { const n = (seen.get(s) || 0) + 1; seen.set(s, n); if (n === 1) console.log(s.slice(0, 1500)); };
    p.on('console', m => { if (['error', 'warn', 'warning'].includes(m.type())) say(`[${m.type()}] ${m.text()}`); }); p.on('pageerror', e => { failed = 1; say(`[pageerror] ${e.stack || e}`); }); p.on('requestfailed', r => say(`[failed] ${r.url()}`));
    const url = `http://127.0.0.1:${server.address().port}/`, until = async (f, what) => { for (let i = 0; !await p.evaluate(f); i++) { if (failed) throw new Error('page error while ' + what); if (i > 300) throw new Error(what + ' timed out'); await new Promise(r => setTimeout(r, 200)); } };
    if (out) await mkdir(out, { recursive: true });
    if (game) {
        await p.goto(url + 'index.html'); await until(() => !!window.mathWorld?.vr && document.getElementById('loading-screen').classList.contains('hidden'), 'booting'); await p.evaluate(() => { document.getElementById('start-screen').classList.add('hidden'); mathWorld.requestPointerLock = () => {}; mathWorld.beginPlay({ requestLock: false }); });
        for (const id of shots) { if (id === 'atlas') { await p.evaluate(() => mathWorld.atlas.open()); await new Promise(r => setTimeout(r, 4000)); await p.screenshot({ path: join(out, `atlas-${shots.indexOf(id)}.jpg`), type: 'jpeg', quality: 86 }); console.log('atlas', await p.evaluate(() => mathWorld.atlas.currentNode + ': ' + mathWorld.atlas.getCurrentChildrenIds().join(' '))); await p.evaluate(() => mathWorld.atlas.close()); continue; }
            const r = await p.evaluate(async id => { const t = performance.now(); await mathWorld.teleportTo(id); const load = Math.round(performance.now() - t); let n = 0; const s = performance.now(); await new Promise(d => { const f = () => ++n < 60 ? requestAnimationFrame(f) : d(); f(); }); const q = mathWorld.player.localPosition; return { load, fps: Math.round(60000 / (performance.now() - s)), y: +q.y.toFixed(2), region: mathWorld.currentRegion, looking: mathWorld.player.interactTarget?.userData?.name }; }, id); await p.screenshot({ path: join(out, id + '.jpg'), type: 'jpeg', quality: 86 }); console.log(id.padEnd(16), JSON.stringify(r)); }
    } else {
        await p.goto(`${url}devTools/cityViewer.html?shot&city=${city}&dpr=1`); await until(() => !!window.ready, 'loading'); console.log('loaded', JSON.stringify(await p.evaluate(() => window.ready)));
        if (before) console.log(JSON.stringify(await p.evaluate(before)));
        for (const s of shots) { const [name, v] = s.split(':'), a = v.split(','), n = a.map((q, i) => i || !isNaN(q) ? Number(q) : q), r = await p.evaluate(a => typeof a[0] === 'string' ? stand(...a) : view(...a), n); await p.screenshot({ path: join(out, name + '.jpg'), type: 'jpeg', quality: 86 }); console.log(name.padEnd(16), JSON.stringify(r)); }
    }
    if (code) console.log(JSON.stringify(await p.evaluate(code)));
} catch (e) { failed = 1; console.error(String(e.stack || e)); } finally { await b.close(); server.close(); }
process.exit(failed);
