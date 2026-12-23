/**
 * Browsers can take the graphics processor away from a page, most often while a large place is
 * loading on a busy machine. Textures drop their images once uploaded, so the scene cannot be
 * rebuilt in place. Instead the page reloads, reopens where the player was, and uses a lighter
 * version of the graphics for the rest of the visit.
 */
const KEY = 'mathWorld.recovery', WINDOW = 180000, MOST = 2;

function defaultStore() { try { return globalThis.sessionStorage || null; } catch { return null; } }
function read(store) { try { return JSON.parse(store?.getItem(KEY)) || null; } catch { return null; } }
function write(store, value) { try { store.setItem(KEY, JSON.stringify(value)); return true; } catch { return false; } }

/** What the last page left behind: the place to reopen (handed out once) and whether to go light. */
export function takeRecovery(store = defaultStore()) {
    const saved = read(store); if (!saved) return { id: null, lite: false };
    const { id = null, ...rest } = saved; write(store, rest);
    return { id, lite: true };
}

/** Note a crash at a place. False when reloading again would not help. */
export function noteCrash(id, store = defaultStore(), now = Date.now()) {
    const crashes = (read(store)?.crashes || []).filter(t => now - t < WINDOW);
    if (crashes.length >= MOST) return false;
    return write(store, { id, crashes: [...crashes, now] });
}

/** Watch a canvas; `place` names where the player is or is heading. */
export function watchGraphics(canvas, { place, onCrash, onGiveUp, reload = () => location.reload(), store }) {
    let handled = false;
    canvas.addEventListener('webglcontextlost', event => {
        event.preventDefault(); if (handled) return; handled = true;
        if (!noteCrash(place(), store)) { onGiveUp(); return; }
        onCrash();
        const go = () => setTimeout(reload, 1200);
        if (document.visibilityState !== 'hidden') go();
        else document.addEventListener('visibilitychange', go, { once: true });
    });
}
