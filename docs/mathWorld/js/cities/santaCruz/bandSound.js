/**
 * The band as heard from where you stand: louder and clearer near the stage, muffled out on the street, silent beyond.
 * The loop is computed the first time someone comes near after clicking or pressing a key (browsers require that).
 * Sound stops by itself when the game pauses, the tab is hidden, or the player travels elsewhere, because it only
 * plays while `update` keeps being called.
 */
import { TUNES } from './jam.js';

const KEY = 'mathWorld.bandMuted', REACH = 130, GESTURES = ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'], read = () => { try { return localStorage.getItem(KEY) === '1'; } catch { return false; } };

export class BandSound {
    constructor(x, z, tune = 'garden') { this.x = x; this.z = z; this.tune = tune; this.seen = -1e9; this.volume = 0; }
    /** One switch for every stage: whoever mutes one band has muted them all. */
    static muted = read();
    toggle() { BandSound.muted = !BandSound.muted; try { localStorage.setItem(KEY, BandSound.muted ? '1' : '0'); } catch { /* private window */ } return BandSound.muted; }
    /** Loudness from 0 to 1 at a distance in meters. */
    static loudness(d) { return d > REACH ? 0 : Math.min(1, 9 / Math.max(9, d)) * Math.min(1, (REACH - d) / 40); }
    start() {
        if (this.started) return; const Context = globalThis.AudioContext || globalThis.webkitAudioContext; if (!Context || typeof Worker === 'undefined' || !(globalThis.navigator?.userActivation?.hasBeenActive ?? true)) return; this.started = true;
        const fail = e => { console.warn('The band could not be heard:', e?.message || e); this.dispose(); this.started = true; }; try {
            const c = this.context = new Context(); this.gain = c.createGain(); this.gain.gain.value = 0; this.filter = c.createBiquadFilter(); this.filter.type = 'lowpass'; this.filter.frequency.value = 9000; this.pan = c.createStereoPanner?.() || c.createGain(); this.gain.connect(this.filter).connect(this.pan).connect(c.destination);
            const w = this.worker = new Worker(new URL('./jamWorker.js', import.meta.url), { type: 'module' }); w.onerror = fail; w.onmessage = ({ data }) => { w.terminate(); this.worker = null; if (!this.context) return; const b = c.createBuffer(2, data.left.length, data.rate); b.copyToChannel(data.left, 0); b.copyToChannel(data.right, 1); const s = this.source = c.createBufferSource(); s.buffer = b; s.loop = true; s.connect(this.gain); this.zero = c.currentTime + .05; s.start(this.zero); }; w.postMessage(this.tune);
            // Safari starts sound only from inside a click or key press, so every one of those is a chance to begin.
            this.wake = () => { if (this.context && this.context.state !== 'running' && this.volume > .002 && performance.now() - this.seen < 400) this.context.resume().catch(() => {}); }; for (const e of GESTURES) addEventListener(e, this.wake, { capture: true, passive: true });
            this.timer = setInterval(() => this.watch(), 150);
        } catch (e) { fail(e); }
    }
    /** Fade out and rest once the game stops asking for sound. */
    watch() { const c = this.context; if (!c) return; const stale = performance.now() - this.seen > 400 || document.hidden, quiet = stale || this.volume < .002; if (stale) this.gain.gain.setTargetAtTime(0, c.currentTime, .06); if (quiet && c.state === 'running') { if ((this.idle = (this.idle || 0) + 1) > 5) c.suspend(); } else if (!quiet) { this.idle = 0; if (c.state !== 'running') c.resume().catch(() => {}); } }
    update(eye, yaw) {
        const dx = this.x - eye.x, dz = this.z - eye.z, d = Math.hypot(dx, dz); this.seen = performance.now(); this.volume = BandSound.muted ? 0 : BandSound.loudness(d); if (!this.volume && !this.context) return; if (d > 3 * REACH && this.context) return this.dispose(); if (!this.context) return this.start();
        const t = this.context.currentTime; this.gain.gain.setTargetAtTime(this.volume * .55, t, .12); this.filter.frequency.setTargetAtTime(Math.max(700, 14000 / (1 + Math.max(0, d - 14) / 14)), t, .15); if (yaw !== undefined && this.pan.pan) this.pan.pan.setTargetAtTime(.75 * Math.min(1, d / 6) * (dx * Math.cos(yaw) - dz * Math.sin(yaw)) / (d || 1), t, .1);
    }
    /** Beat of the music now, so that everyone moves in time; runs on the game clock while there is no sound. */
    beat(time) { const c = this.context, { bpm, bars } = TUNES[this.tune]; return c && this.source && c.state === 'running' ? Math.max(0, c.currentTime - this.zero) * bpm / 60 % (bars * 256) : time * bpm / 60; }
    dispose() { clearInterval(this.timer); if (this.wake) for (const e of GESTURES) removeEventListener(e, this.wake, { capture: true }); this.worker?.terminate(); try { this.source?.stop(); } catch { /* not started */ } this.context?.close().catch(() => {}); this.context = this.source = this.worker = null; this.started = false; }
}
