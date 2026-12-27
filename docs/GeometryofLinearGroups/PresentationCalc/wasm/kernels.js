/**
 * wasm/kernels.js — JS bindings and loader for PresentationCalc's standalone
 * WebAssembly compute kernels (Todd–Coxeter coset enumeration and Knuth–Bendix
 * string rewriting / relator pruning).
 *
 * Design constraints:
 *  • NO top-level await: module Web Workers register `self.onmessage` at eval
 *    time and `await kernelsReady` before handling messages so initial
 *    messages are never dropped.
 *  • Synchronous load in Node.js (using `process.getBuiltinModule('node:fs')`),
 *    non-blocking streaming load in Browser / Web Workers.
 *  • Zero cached TypedArray views across WASM calls (memory growth detaches old
 *    ArrayBuffers).
 *  • Automatic recovery from WebAssembly OOM traps by re-instantiating.
 */

const WASM_URL = new URL('./kernels.wasm', import.meta.url);

let compiledModule = null;
let instance = null;
let exports = null;
let instEpoch = 0;

function makeImports() {
    return {
        env: {
            now_ms: () => Date.now(),
            emscripten_notify_memory_growth: () => { },
        },
    };
}

function bindInstance(inst) {
    instance = inst;
    exports = inst.exports;
    instEpoch++;
    if (typeof exports._initialize === 'function') {
        exports._initialize();
    }
}

function resetInstance() {
    instance = null;
    exports = null;
    if (compiledModule) {
        try {
            bindInstance(new WebAssembly.Instance(compiledModule, makeImports()));
            return true;
        } catch {
            return false;
        }
    }
    return false;
}

const isNode = typeof process !== 'undefined'
    && process.versions != null
    && typeof process.versions.node === 'string'
    && typeof process.getBuiltinModule === 'function';

let readyPromise;

if (isNode) {
    let ok = false;
    try {
        const fs = process.getBuiltinModule('node:fs');
        const bytes = fs.readFileSync(WASM_URL);
        compiledModule = new WebAssembly.Module(bytes);
        bindInstance(new WebAssembly.Instance(compiledModule, makeImports()));
        ok = true;
    } catch {
        instance = null;
        exports = null;
        ok = false;
    }
    readyPromise = Promise.resolve(ok);
} else {
    readyPromise = (async () => {
        try {
            const imports = makeImports();
            if (typeof WebAssembly.instantiateStreaming === 'function') {
                try {
                    const res = await WebAssembly.instantiateStreaming(fetch(WASM_URL), imports);
                    compiledModule = res.module;
                    bindInstance(res.instance);
                    return true;
                } catch {
                    // Fallback if MIME type is not application/wasm (e.g., certain static servers)
                }
            }
            const resp = await fetch(WASM_URL);
            if (!resp.ok) return false;
            const bytes = await resp.arrayBuffer();
            const mod = await WebAssembly.compile(bytes);
            compiledModule = mod;
            bindInstance(new WebAssembly.Instance(mod, imports));
            return true;
        } catch {
            instance = null;
            exports = null;
            return false;
        }
    })();
}

/** Resolves to true once kernels.wasm is loaded and ready, or false if unavailable. Never rejects. */
export const kernelsReady = readyPromise;

/** Synchronous check: true iff WASM is loaded and not disabled via globalThis.__DISABLE_COSET_WASM__. */
export function isWasmReady() {
    return Boolean(exports) && !globalThis.__DISABLE_COSET_WASM__;
}

// ───────────────────────── Memory & Finalization Helpers ─────────────────────────

function writeFlatLists(lists) {
    const count = lists.length;
    let total = 0;
    for (let i = 0; i < count; i++) total += lists[i].length;
    const offBytes = (count + 1) * 4;
    const dataBytes = Math.max(4, total * 4);
    const offPtr = exports.wasm_alloc(offBytes);
    const dataPtr = exports.wasm_alloc(dataBytes);
    try {
        const buf = exports.memory.buffer;
        const offView = new Int32Array(buf, offPtr, count + 1);
        const dataView = new Int32Array(buf, dataPtr, total);
        let cur = 0;
        offView[0] = 0;
        for (let i = 0; i < count; i++) {
            const w = lists[i];
            for (let j = 0; j < w.length; j++) dataView[cur++] = w[j] | 0;
            offView[i + 1] = cur;
        }
        return { offPtr, dataPtr };
    } catch (e) {
        exports.wasm_free(offPtr);
        exports.wasm_free(dataPtr);
        throw e;
    }
}

function writeInt32Array(arr) {
    const len = arr.length;
    const ptr = exports.wasm_alloc(Math.max(4, len * 4));
    if (len > 0) {
        const view = new Int32Array(exports.memory.buffer, ptr, len);
        for (let i = 0; i < len; i++) view[i] = arr[i] | 0;
    }
    return ptr;
}

function readCString(ptr) {
    if (!ptr) return '';
    const u8 = new Uint8Array(exports.memory.buffer);
    let end = ptr;
    while (u8[end] !== 0) end++;
    let s = '';
    for (let i = ptr; i < end; i++) s += String.fromCharCode(u8[i]);
    return s;
}

function readFlatTable(ptr, rows, cols) {
    const view = new Int32Array(exports.memory.buffer, ptr, rows * cols);
    const T = new Array(rows);
    for (let c = 0; c < rows; c++) {
        const row = new Array(cols);
        const base = c * cols;
        for (let x = 0; x < cols; x++) row[x] = view[base + x];
        T[c] = row;
    }
    return T;
}

function readInt32Slice(ptr, len) {
    if (len <= 0) return [];
    const view = new Int32Array(exports.memory.buffer, ptr, len);
    const out = new Array(len);
    for (let i = 0; i < len; i++) out[i] = view[i];
    return out;
}

const STATUS_MSG = {
    1: 'cosets',
    2: 'time',
    3: 'memory',
    5: 'labels',
};

function tcResultFromWasm(cols) {
    const status = exports.tc_res_status();
    const defined = exports.tc_res_defined();
    if (status === 0) {
        const index = exports.tc_res_index();
        const ptr = exports.tc_res_table_ptr();
        return {
            index,
            defined,
            table: readFlatTable(ptr, index, cols),
        };
    }
    if (status === 4) {
        const msg = readCString(exports.tc_res_msg_ptr());
        return { limit: `verification: ${msg}`, defined };
    }
    return { limit: STATUS_MSG[status] || 'limit', defined };
}

function runPlainTc(fnName, firstArg, cols, relators, subgroupWords, maxCosets, seconds) {
    const maxMs = Number.isFinite(seconds) ? Math.max(0, 1000 * seconds) : -1;
    let relBufs = null, subBufs = null;
    try {
        relBufs = writeFlatLists(relators);
        subBufs = writeFlatLists(subgroupWords);
        exports[fnName](
            firstArg | 0,
            relators.length | 0,
            relBufs.offPtr,
            relBufs.dataPtr,
            subgroupWords.length | 0,
            subBufs.offPtr,
            subBufs.dataPtr,
            maxCosets | 0,
            maxMs,
        );
        return tcResultFromWasm(cols);
    } catch (e) {
        if (e instanceof WebAssembly.RuntimeError) {
            resetInstance();
            return { limit: 'memory', defined: 0 };
        }
        throw e;
    } finally {
        if (exports) {
            if (relBufs) {
                try { exports.wasm_free(relBufs.offPtr); } catch {}
                try { exports.wasm_free(relBufs.dataPtr); } catch {}
            }
            if (subBufs) {
                try { exports.wasm_free(subBufs.offPtr); } catch {}
                try { exports.wasm_free(subBufs.dataPtr); } catch {}
            }
        }
    }
}

// ───────────────────────── Plain Todd–Coxeter Wrappers ─────────────────────────

export function wasmEnumerateFelsch(nGens, relators, subgroupWords, { maxCosets = 1500000, seconds = 5 } = {}) {
    return runPlainTc('tc_felsch_general', nGens, 2 * nGens, relators, subgroupWords, maxCosets, seconds);
}

export function wasmEnumerateGeneral(nGens, relators, subgroupWords, { maxCosets = 400000, seconds = 5 } = {}) {
    return runPlainTc('tc_hlt_general', nGens, 2 * nGens, relators, subgroupWords, maxCosets, seconds);
}

export function wasmEnumerateInvolutionsFelsch(W, relators, subgroupWords, { maxCosets = 200000, seconds = 5 } = {}) {
    return runPlainTc('tc_felsch_involutions', W, W, relators, subgroupWords, maxCosets, seconds);
}

export function wasmEnumerateInvolutionsHLT(W, relators, subgroupWords, { maxCosets = 200000, seconds = 5 } = {}) {
    return runPlainTc('tc_hlt_involutions', W, W, relators, subgroupWords, maxCosets, seconds);
}

// ───────────────────────── Augmented Felsch Wrapper ─────────────────────────

const augRegistry = typeof FinalizationRegistry === 'function'
    ? new FinalizationRegistry(({ epoch, handle }) => {
        if (exports && epoch === instEpoch) {
            try { exports.tc_aug_free(handle); } catch {}
        }
    })
    : null;

export function wasmEnumerateFelschAugmented(
    nGens,
    relators,
    subgroupWords,
    { maxCosets = 500000, seconds = 10, maxNodes = 8000000 } = {},
) {
    const W = 2 * nGens;
    const maxMs = Number.isFinite(seconds) ? Math.max(0, 1000 * seconds) : -1;
    let relBufs = null, subBufs = null;
    let handle = -1;
    try {
        relBufs = writeFlatLists(relators);
        subBufs = writeFlatLists(subgroupWords);
        handle = exports.tc_felsch_augmented(
            nGens | 0,
            relators.length | 0,
            relBufs.offPtr,
            relBufs.dataPtr,
            subgroupWords.length | 0,
            subBufs.offPtr,
            subBufs.dataPtr,
            maxCosets | 0,
            maxMs,
            maxNodes | 0,
        );
    } catch (e) {
        if (e instanceof WebAssembly.RuntimeError) {
            resetInstance();
            return { limit: 'memory', defined: 0 };
        }
        throw e;
    } finally {
        if (exports) {
            if (relBufs) {
                try { exports.wasm_free(relBufs.offPtr); } catch {}
                try { exports.wasm_free(relBufs.dataPtr); } catch {}
            }
            if (subBufs) {
                try { exports.wasm_free(subBufs.offPtr); } catch {}
                try { exports.wasm_free(subBufs.dataPtr); } catch {}
            }
        }
    }

    if (handle < 0) {
        const status = exports.tc_aug_last_status();
        const defined = exports.tc_aug_last_defined();
        if (status === 4) {
            const msg = readCString(exports.tc_aug_last_msg_ptr());
            return { limit: `verification: ${msg}`, defined };
        }
        return { limit: STATUS_MSG[status] || 'limit', defined };
    }

    const epoch = instEpoch;
    const owner = {};
    if (augRegistry) augRegistry.register(owner, { epoch, handle });

    const index = exports.tc_aug_index(handle);
    const defined = exports.tc_aug_defined(handle);
    const nodes = exports.tc_aug_nodes(handle);
    const table = readFlatTable(exports.tc_aug_table_ptr(handle), index, W);
    const labels = readFlatTable(exports.tc_aug_labels_ptr(handle), index, W);
    const live = readInt32Slice(exports.tc_aug_live_ptr(handle), index);

    const ensureAlive = () => {
        void owner;
        if (!exports || epoch !== instEpoch) {
            throw new Error('WASM augmented table is no longer active');
        }
    };

    const length = (n0) => {
        ensureAlive();
        return exports.tc_aug_length(handle, n0 | 0);
    };

    const expand = (n0, maxLength = 1e6) => {
        ensureAlive();
        const cap = Math.min(0x7fffffff, Math.max(0, Math.floor(maxLength)));
        const len = exports.tc_aug_expand(handle, n0 | 0, cap | 0);
        if (len < 0) return null;
        return readInt32Slice(exports.tc_aug_word_ptr(handle), len);
    };

    const traceWord = (c, w, maxLength = 1e6) => {
        ensureAlive();
        const cap = Math.min(0x7fffffff, Math.max(0, Math.floor(maxLength)));
        const wPtr = writeInt32Array(w);
        try {
            const len = exports.tc_aug_trace_word(handle, c | 0, wPtr, w.length | 0, cap | 0);
            if (len < 0) return { word: null, end: -1 };
            const end = exports.tc_aug_trace_end(handle);
            const word = readInt32Slice(exports.tc_aug_word_ptr(handle), len);
            return { word, end };
        } finally {
            exports.wasm_free(wPtr);
        }
    };

    const out = {
        index,
        table,
        labels,
        live,
        expand,
        traceWord,
        length,
        nodes,
        defined,
    };

    Object.defineProperty(out, 'defs', {
        enumerable: true,
        configurable: true,
        get() {
            ensureAlive();
            const dp = new Int32Array(exports.memory.buffer, exports.tc_aug_def_parent_ptr(handle), defined);
            const dl = new Int32Array(exports.memory.buffer, exports.tc_aug_def_letter_ptr(handle), defined);
            const arr = new Array(defined);
            arr[0] = null;
            for (let i = 1; i < defined; i++) arr[i] = [dp[i], dl[i]];
            Object.defineProperty(out, 'defs', { value: arr, enumerable: true, writable: true, configurable: true });
            return arr;
        },
    });

    return out;
}

// ───────────────────────── Knuth–Bendix Wrappers ─────────────────────────

const kbRegistry = typeof FinalizationRegistry === 'function'
    ? new FinalizationRegistry(({ epoch, handle }) => {
        if (exports && epoch === instEpoch) {
            try { exports.kb_free(handle); } catch {}
        }
    })
    : null;

export class WasmRewritingSystem {
    constructor(m, { maxRules = 3000, maxLen = 40, maxWork = Infinity, deadline = Infinity } = {}) {
        if (!exports) throw new Error('WASM not initialized');
        this.m = m;
        const wLimit = Number.isFinite(maxWork) ? maxWork : -1;
        const dl = Number.isFinite(deadline) ? deadline : -1;
        this._handle = exports.kb_create(m | 0, maxRules | 0, maxLen | 0, wLimit, dl);
        if (this._handle < 0) throw new Error('failed to allocate WASM RewritingSystem');
        this._epoch = instEpoch;
        if (kbRegistry) kbRegistry.register(this, { epoch: this._epoch, handle: this._handle });
    }

    _check() {
        if (!exports || this._epoch !== instEpoch) {
            throw new Error('WASM RewritingSystem is no longer active');
        }
    }

    get work() { this._check(); return exports.kb_work(this._handle); }
    get live() { this._check(); return exports.kb_live(this._handle); }
    get truncated() { this._check(); return exports.kb_truncated(this._handle) !== 0; }

    reduce(w) {
        this._check();
        const wPtr = writeInt32Array(w);
        try {
            const len = exports.kb_reduce(this._handle, wPtr, w.length | 0);
            if (len < 0) throw new Error('internal: rewriting does not terminate');
            return readInt32Slice(exports.kb_word_ptr(this._handle), len);
        } finally {
            exports.wasm_free(wPtr);
        }
    }

    equate(u, v) {
        this._check();
        const uPtr = writeInt32Array(u);
        const vPtr = writeInt32Array(v);
        try {
            const rc = exports.kb_equate(this._handle, uPtr, u.length | 0, vPtr, v.length | 0);
            if (rc < 0) throw new Error('internal: rewriting does not terminate');
        } finally {
            exports.wasm_free(uPtr);
            exports.wasm_free(vPtr);
        }
    }

    addRelator(r) {
        this._check();
        const rPtr = writeInt32Array(r);
        try {
            const rc = exports.kb_add_relator(this._handle, rPtr, r.length | 0);
            if (rc < 0) throw new Error('internal: rewriting does not terminate');
        } finally {
            exports.wasm_free(rPtr);
        }
    }

    complete() {
        this._check();
        const rc = exports.kb_complete(this._handle);
        if (rc < 0) throw new Error('internal: rewriting does not terminate');
        return rc === 1;
    }

    kills(r) {
        this._check();
        const rPtr = writeInt32Array(r);
        try {
            const rc = exports.kb_kills(this._handle, rPtr, r.length | 0);
            if (rc < 0) throw new Error('internal: rewriting does not terminate');
            return rc === 1;
        } finally {
            exports.wasm_free(rPtr);
        }
    }
}

export function wasmPruneRelators(m, relators, { work = 3e7, seconds = 30, maxRules = 10000, maxLen = 0 } = {}) {
    const t0 = Date.now();
    const maxMs = Number.isFinite(seconds) ? Math.max(0, 1000 * seconds) : -1;
    const wLimit = Number.isFinite(work) ? work : Number.POSITIVE_INFINITY;
    let relBufs = null;
    try {
        relBufs = writeFlatLists(relators);
        const rc = exports.kb_prune_relators(
            m | 0,
            relators.length | 0,
            relBufs.offPtr,
            relBufs.dataPtr,
            wLimit,
            maxMs,
            maxRules | 0,
            maxLen | 0,
        );
        if (rc < 0) throw new Error('internal: rewriting does not terminate');
        const count = exports.kb_prune_count();
        const dropped = exports.kb_prune_dropped();
        const offPtr = exports.kb_prune_offsets_ptr();
        const dataPtr = exports.kb_prune_data_ptr();
        const buf = exports.memory.buffer;
        const offs = new Int32Array(buf, offPtr, count + 1);
        const total = offs[count];
        const data = new Int32Array(buf, dataPtr, total);
        const out = new Array(count);
        for (let i = 0; i < count; i++) {
            const s0 = offs[i], s1 = offs[i + 1];
            const row = new Array(s1 - s0);
            for (let j = s0; j < s1; j++) row[j - s0] = data[j];
            out[i] = row;
        }
        return { relators: out, dropped, ms: Date.now() - t0 };
    } catch (e) {
        if (e instanceof WebAssembly.RuntimeError) {
            resetInstance();
            throw e;
        }
        throw e;
    } finally {
        if (exports && relBufs) {
            try { exports.wasm_free(relBufs.offPtr); } catch {}
            try { exports.wasm_free(relBufs.dataPtr); } catch {}
        }
    }
}
