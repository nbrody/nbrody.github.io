/**
 * Control Panel UI module
 * Handles all UI interactions for the Kleinian group visualizer
 */

import * as THREE from 'three';

// Color palettes for the polyhedron faces.
// A palette is either a list of hex `colors` (pairing class k takes color k;
// made in the Design Studio, /designStudio/palettes/) or a classic cosine
// palette: mode 0 = cosine, 1 = monochrome, with a vec3 phase `offset` and a
// frequency `freq`.
export const colorPalettes = {
    // Real palettes adapted for faces on the dark ball (mid-to-light, all
    // distinct) by the Design Studio's engine: designStudio/palettes, fromCorpus(id, 8, 'poincare').
    hiroshige: { name: 'Hiroshige', source: 'MetBrewer', colors: ['#a2d2d6', '#e88542', '#376794', '#f5a03e', '#6eb5cd', '#ffd88e', '#e65a4c', '#ffc335'] },
    // From a photo of a pixelated water-lily pond: OKLab clusters, one color per hue, brightened a little
    lilyPatch: { name: 'Lily Patch', source: 'photo', colors: ['#886bee', '#68ba40', '#2d8dd0', '#d55759', '#b6d752', '#c75ae7', '#e9893c', '#5bcbb4'] },
    tiepolo: { name: 'Tiepolo', source: 'MetBrewer', colors: ['#b23624', '#eb7f45', '#25689d', '#f6daa9', '#f2af57', '#818e4e', '#63aec6', '#3e7a70'] },
    hokusai: { name: 'Hokusai', source: 'MetBrewer', colors: ['#d8d97a', '#9fcf75', '#7bd3cd', '#6eafdc', '#427fc6', '#1f63b0', '#58ae76', '#8ef3ed'] },
    morgenstern: { name: 'Morgenstern', source: 'MetBrewer', colors: ['#db8872', '#ffc680', '#a56457', '#dfbbc8', '#ffb178', '#c7a2b6', '#b08ba5', '#98768e'] },
    monet: { name: 'Monet', source: 'MetBrewer', colors: ['#749e89', '#c399a2', '#7d87b2', '#abccbe', '#e3cacf', '#c2cae3', '#4e6d58', '#9f6e71'] },
    cross: { name: 'Cross', source: 'MetBrewer', colors: ['#fa995e', '#75adb6', '#d88cb6', '#006e89', '#e7665f', '#9cb57f', '#f2a99e', '#ffd79b'] },
    rosePine: { name: 'Rosé Pine', source: 'editor theme', colors: ['#eb6f92', '#f6c177', '#ebbcba', '#31748f', '#9ccfd8', '#c4a7e7', '#a26dd9', '#66a1b3'] },
    nord: { name: 'Nord', source: 'editor theme', colors: ['#bf616a', '#ebcb8b', '#81a1c1', '#a3be8c', '#5e81ac', '#d08770', '#88c0d0', '#b48ead'] },
    catppuccin: { name: 'Catppuccin', source: 'editor theme', colors: ['#f0c5c5', '#7faefa', '#f280a1', '#a1dc9c', '#80d6e6', '#faaa78', '#c79ef6', '#f8db9a'] },
    kanagawa: { name: 'Kanagawa', source: 'editor theme', colors: ['#c34043', '#7e9cd8', '#ffa066', '#98bb6c', '#d27e99', '#76946a', '#e6c384', '#c0a36e'] },
    tokyoNight: { name: 'Tokyo Night', source: 'editor theme', colors: ['#7aa2f7', '#9ece6a', '#f7768e', '#ff9e64', '#7dcfff', '#73daca', '#bb9af7', '#2ac3de'] },
    flexoki: { name: 'Flexoki', source: 'Steph Ango', colors: ['#d14d41', '#3aa99f', '#d0a215', '#8b7ec8', '#879a39', '#ce5d97', '#4385be', '#da702c'] },
    okabeIto: { name: 'Okabe–Ito', source: 'color-blind safe', colors: ['#e59f00', '#55b3e9', '#009d73', '#efe342', '#0072b1', '#d45e00', '#cc78a7', '#b4dcf5'] },
    observable: { name: 'Observable', source: 'Observable Plot', colors: ['#4269d0', '#efb118', '#97bbf5', '#9c6b4e', '#3ca951', '#ff8ab7', '#a463f2', '#6cc5b0'] },
    rainbow: {
        name: 'Rainbow',
        mode: 0,
        offset: new THREE.Vector3(0, 2, 4),
        freq: 0.5
    },
    ocean: {
        name: 'Ocean',
        mode: 0,
        offset: new THREE.Vector3(3.5, 4.5, 5.0),
        freq: 0.4
    },
    sunset: {
        name: 'Sunset',
        mode: 0,
        offset: new THREE.Vector3(0.0, 1.0, 2.5),
        freq: 0.3
    },
    forest: {
        name: 'Forest',
        mode: 0,
        offset: new THREE.Vector3(2.0, 0.5, 3.5),
        freq: 0.35
    },
    monochrome: {
        name: 'Monochrome',
        mode: 1,
        offset: new THREE.Vector3(0, 0, 0),
        freq: 0.5
    },
    neon: {
        name: 'Neon',
        mode: 0,
        offset: new THREE.Vector3(0.5, 2.0, 4.0),
        freq: 0.7
    },
    pastel: {
        name: 'Pastel',
        mode: 0,
        offset: new THREE.Vector3(0.0, 2.0, 4.0),
        freq: 0.4
    },
    fire: {
        name: 'Fire',
        mode: 0,
        offset: new THREE.Vector3(0.0, 0.8, 1.5),
        freq: 0.25
    }
};

// Current palette: Hiroshige by default (Rainbow, the old default, is under Classic)
let currentPalette = 'hiroshige';

export function getCurrentPalette() {
    return currentPalette;
}

export function getPaletteSettings() {
    return colorPalettes[currentPalette];
}

/** The hex colors of a discrete palette (null for a cosine one). */
export function getPaletteColors(key = currentPalette) {
    const p = colorPalettes[key];
    return p && p.colors ? p.colors.slice() : null;
}

/** Representative hex colors (up to `count`) for any discrete or cosine palette, for UI swatches. */
export function getPaletteSampleColors(key = currentPalette, count = 8) {
    const p = colorPalettes[key];
    if (!p) return [];
    if (p.colors && p.colors.length) return p.colors.slice(0, count);
    const toHex = (v) => Math.round(Math.min(1, Math.max(0, v)) * 255).toString(16).padStart(2, '0');
    return Array.from({ length: count }, (_, i) => {
        const t = (i + 0.5) / count;
        if (p.mode === 1) {
            const g = 0.32 + 0.48 * t;
            return `#${toHex(g)}${toHex(g)}${toHex(Math.min(1, g * 1.04))}`;
        }
        const x = t * 2 * Math.PI * Math.max(1, (p.freq ?? 0.5) * 2.2);
        const off = p.offset || { x: 0, y: 0, z: 0 };
        const r = 0.5 + 0.5 * Math.cos(x + off.x);
        const g = 0.5 + 0.5 * Math.cos(x + off.y);
        const b = 0.5 + 0.5 * Math.cos(x + off.z);
        return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
    });
}

/** Choose a palette by key; returns false for an unknown key. */
export function setCurrentPalette(key) {
    if (!colorPalettes[key]) return false;
    currentPalette = key;
    syncPaletteSelect();
    return true;
}

/**
 * A palette from outside (the Design Studio, ?palette=…): it takes the
 * 'studio' slot in the dropdown and becomes the current palette.
 */
export function setCustomPalette(colors, name = 'Design Studio') {
    colorPalettes.studio = {
        name: `${name}`,
        mode: 2,
        colors: colors.map((c) => (c.startsWith('#') ? c : '#' + c).toLowerCase()),
        offset: new THREE.Vector3(0, 0, 0),
        freq: 0
    };
    return setCurrentPalette('studio');
}

/** Rebuild the dropdown from colorPalettes and show the current choice. */
export function syncPaletteSelect() {
    const sel = document.getElementById('color-palette-select');
    if (!sel) return;
    const keys = Object.keys(colorPalettes);
    const have = [...sel.options].map((o) => o.value);
    const sigOf = (k) => `${colorPalettes[k].name}|${getPaletteSampleColors(k, 8).join(',')}`;
    if (have.join() !== keys.join() || [...sel.options].some((o) => o.dataset.sig !== sigOf(o.value))) {
        sel.textContent = '';
        const supportsBaseSelect = typeof CSS !== 'undefined' && typeof CSS.supports === 'function' && CSS.supports('appearance', 'base-select');
        if (supportsBaseSelect) {
            const trigger = document.createElement('button');
            trigger.type = 'button';
            trigger.className = 'pal-select-trigger';
            trigger.appendChild(document.createElement('selectedcontent'));
            sel.appendChild(trigger);
        }
        const groups = { studio: 'From the Design Studio', discrete: 'Palettes', classic: 'Classic' };
        const kind = (k) => (k === 'studio' ? 'studio' : colorPalettes[k].colors ? 'discrete' : 'classic');
        for (const g of ['studio', 'discrete', 'classic']) {
            const ks = keys.filter((k) => kind(k) === g);
            if (!ks.length) continue;
            const og = document.createElement('optgroup');
            og.label = groups[g];
            for (const k of ks) {
                const opt = document.createElement('option');
                opt.value = k;
                opt.dataset.sig = sigOf(k);
                if (colorPalettes[k].source) opt.title = colorPalettes[k].source;
                const nameSpan = document.createElement('span');
                nameSpan.className = 'pal-opt-name';
                nameSpan.textContent = colorPalettes[k].name;
                opt.appendChild(nameSpan);
                const swatches = document.createElement('span');
                swatches.className = 'pal-swatches';
                swatches.setAttribute('aria-hidden', 'true');
                for (const hex of getPaletteSampleColors(k, 8)) {
                    const chip = document.createElement('span');
                    chip.className = 'pal-swatch';
                    chip.style.background = hex;
                    swatches.appendChild(chip);
                }
                opt.appendChild(swatches);
                og.appendChild(opt);
            }
            sel.appendChild(og);
        }
    }
    sel.value = currentPalette;
}

/** Read the same finite integer limits shown in the form, including on Render. */
export function readBoundedInteger(input, fallback) {
    const raw = input.value.trim();
    const parsed = raw === '' ? NaN : Number(raw);
    const min = input.min === '' ? -Infinity : Number(input.min);
    const max = input.max === '' ? Infinity : Number(input.max);
    const value = Math.max(min, Math.min(max, Number.isFinite(parsed) ? Math.trunc(parsed) : fallback));
    input.value = String(value);
    return value;
}

/**
 * Setup the control panel UI
 * @param {Object} handlers - Event handlers for various controls
 */
export function setupControlPanel(handlers) {
    const {
        onOpacityChange,
        onPolyhedronOpacity,
        onWallsOpacity,
        onAutoRotateToggle,
        onResetCamera,
        onFaceCountChange,
        onWordLengthChange,
        onPaletteChange,
        controls,
        mesh,
        cayleyGroup,
        material
    } = handlers;

    // Tab switching
    const tabBtns = document.querySelectorAll('.tab-btn');
    const tabContents = document.querySelectorAll('.tab-content');

    const tablist = document.querySelector('.tab-navigation');
    // The refresh/collapse actions are siblings, so keep the tablist role on
    // a dedicated wrapper rather than including those actions in it.
    if (tablist) {
        const tabs = document.createElement('div');
        tabs.className = 'panel-tabs';
        tabs.setAttribute('role', 'tablist');
        tabs.setAttribute('aria-label', 'Visualization controls');
        tablist.prepend(tabs);
        tabBtns.forEach(btn => tabs.appendChild(btn));
    }
    function activateTab(btn, focus = false) {
        tabBtns.forEach(b => {
            const active = b === btn;
            b.classList.toggle('active', active);
            b.setAttribute('aria-selected', String(active));
            b.tabIndex = active ? 0 : -1;
        });
        tabContents.forEach(c => c.classList.toggle('active', c.id === `tab-${btn.dataset.tab}`));
        if (focus) btn.focus();
    }
    tabBtns.forEach((btn, i) => {
        btn.id = `tab-button-${btn.dataset.tab}`;
        btn.setAttribute('role', 'tab');
        btn.setAttribute('aria-controls', `tab-${btn.dataset.tab}`);
        const content = document.getElementById(`tab-${btn.dataset.tab}`);
        content?.setAttribute('role', 'tabpanel');
        content?.setAttribute('aria-labelledby', btn.id);
        btn.addEventListener('click', () => activateTab(btn));
        btn.addEventListener('keydown', e => {
            let next;
            if (e.key === 'ArrowRight') next = (i + 1) % tabBtns.length;
            if (e.key === 'ArrowLeft') next = (i + tabBtns.length - 1) % tabBtns.length;
            if (e.key === 'Home') next = 0;
            if (e.key === 'End') next = tabBtns.length - 1;
            if (next === undefined) return;
            e.preventDefault();
            activateTab(tabBtns[next], true);
        });
    });
    if (tabBtns.length) activateTab([...tabBtns].find(b => b.classList.contains('active')) || tabBtns[0]);

    // The Info tab holds two sections, Domain and Invariants: its jump bar
    // scrolls to one and marks the one in view.
    const scroller = document.querySelector('.panel-content');
    const jumps = [...document.querySelectorAll('.info-jump-btn')];
    function spyInfoSection() {
        if (!scroller || !jumps.length || !document.getElementById('tab-info')?.classList.contains('active')) return;
        const top = scroller.getBoundingClientRect().top;
        const atEnd = scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 2;
        let current = jumps[0];
        for (const b of jumps) {
            const sec = document.getElementById(b.dataset.jump);
            if (sec && sec.getBoundingClientRect().top - top < 90) current = b;
        }
        if (atEnd) current = jumps[jumps.length - 1];
        jumps.forEach(b => b.classList.toggle('active', b === current));
    }
    jumps.forEach(b => b.addEventListener('click', () => {
        document.getElementById(b.dataset.jump)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }));
    scroller?.addEventListener('scroll', spyInfoSection, { passive: true });
    tabBtns.forEach(btn => btn.addEventListener('click', spyInfoSection));

    const collapseBtn = document.getElementById('collapse-btn');
    const panel = document.getElementById('control-panel');
    const isometryControls = document.getElementById('isometry-controls');
    function syncPanel() {
        const collapsed = panel.classList.contains('collapsed');
        collapseBtn?.setAttribute('aria-expanded', String(!collapsed));
        if (collapseBtn) {
            collapseBtn.title = collapsed ? 'Expand panel (H)' : 'Collapse panel (H)';
            collapseBtn.setAttribute('aria-label', collapseBtn.title);
            collapseBtn.querySelector('.collapse-icon').textContent = collapsed ? '+' : '×';
        }
        if (isometryControls) isometryControls.style.display = collapsed ? 'none' : 'flex';
    }
    // Keep the picture centred in the space the panel leaves free.
    const reportLayout = () => {
        if (!handlers.onPanelLayout || !panel) return;
        const collapsed = panel.classList.contains('collapsed');
        handlers.onPanelLayout(collapsed ? 0 : panel.getBoundingClientRect().width + 24);
    };
    function togglePanel() { panel.classList.toggle('collapsed'); syncPanel(); reportLayout(); }
    if (panel) syncPanel();
    if (collapseBtn && panel) collapseBtn.addEventListener('click', togglePanel);

    // Opacity slider for polyhedron
    const opacitySlider = document.getElementById('polyhedron-opacity');
    if (opacitySlider && onOpacityChange) {
        opacitySlider.addEventListener('input', () => {
            const opacity = parseFloat(opacitySlider.value);
            onOpacityChange(opacity);
        });
    }

    // Color palette dropdown
    const paletteSelect = document.getElementById('color-palette-select');
    if (paletteSelect) {
        syncPaletteSelect();

        paletteSelect.addEventListener('change', () => {
            currentPalette = paletteSelect.value;
            if (onPaletteChange) {
                onPaletteChange(currentPalette);
            }
        });
    }

    // Cayley mode selector (Off / S / T)
    const cayleyOpts = document.querySelectorAll('.cayley-opt');
    if (cayleyOpts.length && handlers.onCayleyModeChange) {
        cayleyOpts.forEach(btn => {
            btn.addEventListener('click', () => {
                cayleyOpts.forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                handlers.onCayleyModeChange(btn.dataset.mode);
            });
        });
    }

    // Dual mode selector (Off / S / T) — tiling walls dual to the Cayley graph
    const dualOpts = document.querySelectorAll('.dual-opt');
    if (dualOpts.length && handlers.onDualModeChange) {
        dualOpts.forEach(btn => {
            btn.addEventListener('click', () => {
                dualOpts.forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                handlers.onDualModeChange(btn.dataset.mode);
            });
        });
    }

    // Dual tiling opacity (live)
    const dualOpacityInput = document.getElementById('dual-opacity');
    if (dualOpacityInput && handlers.onDualOpacityChange) {
        dualOpacityInput.addEventListener('input', () => {
            handlers.onDualOpacityChange(parseFloat(dualOpacityInput.value));
        });
    }

    // Slider button helper - handles both click and drag
    function setupSliderButton(btnId, initialValue, onChange) {
        const btn = document.getElementById(btnId);
        if (!btn) return;

        let value = initialValue;
        let pointerId = null;
        let startX = 0;
        let startValue = 0;
        let moved = false;
        const label = btn.textContent.trim();
        const output = document.createElement('span');
        output.className = 'slider-value';
        output.setAttribute('aria-hidden', 'true');
        btn.appendChild(output);
        btn.setAttribute('role', 'slider');
        btn.setAttribute('aria-label', `${label} opacity`);
        btn.setAttribute('aria-valuemin', '0');
        btn.setAttribute('aria-valuemax', '100');
        btn.title = 'Drag to adjust · click to toggle · arrow keys for 5% steps';
        const updateVisual = val => {
            btn.style.setProperty('--fill', `${val * 100}%`);
            btn.classList.toggle('active', val > 0);
            const percent = Math.round(val * 100);
            output.textContent = `${percent}%`;
            btn.setAttribute('aria-valuenow', String(percent));
            btn.setAttribute('aria-valuetext', `${percent}%`);
        };
        const commit = (next, ended = true) => {
            value = Math.max(0, Math.min(1, next));
            updateVisual(value);
            onChange(value, ended);
        };
        updateVisual(value);
        btn.addEventListener('pointerdown', e => {
            if (!e.isPrimary || e.button !== 0) return;
            pointerId = e.pointerId;
            startX = e.clientX;
            startValue = value;
            moved = false;
            btn.setPointerCapture(pointerId);
            btn.classList.add('dragging');
            btn.focus();
        });
        btn.addEventListener('pointermove', e => {
            if (e.pointerId !== pointerId) return;
            const dx = e.clientX - startX;
            if (Math.abs(dx) > 5) moved = true;
            if (moved) commit(startValue + dx / (Math.max(1, btn.offsetWidth) * 1.5), false);
        });
        const endDrag = e => {
            if (e.pointerId !== pointerId) return;
            pointerId = null;
            btn.classList.remove('dragging');
            // A cancelled gesture must never become an accidental toggle.
            if (e.type === 'pointercancel') commit(startValue);
            else commit(moved ? value : (value > 0.5 ? 0 : 1));
        };
        btn.addEventListener('pointerup', endDrag);
        btn.addEventListener('pointercancel', endDrag);
        btn.addEventListener('lostpointercapture', e => {
            if (e.pointerId !== pointerId) return;
            pointerId = null;
            btn.classList.remove('dragging');
            commit(value);
        });
        btn.addEventListener('keydown', e => {
            const steps = { ArrowRight: 0.05, ArrowUp: 0.05, ArrowLeft: -0.05,
                ArrowDown: -0.05, PageUp: 0.1, PageDown: -0.1 };
            let next;
            if (e.key in steps) next = value + steps[e.key];
            else if (e.key === 'Home') next = 0;
            else if (e.key === 'End') next = 1;
            else return;
            e.preventDefault();
            commit(next);
        });
        // Keyboard/assistive activation generates a click with detail=0;
        // pointer clicks were already handled by pointerup.
        btn.addEventListener('click', e => { if (e.detail === 0) commit(value > 0.5 ? 0 : 1); });
        return { getValue: () => value, setValue: v => { value = v; updateVisual(v); } };
    }

    // Polyhedron / walls opacity sliders (setters returned for programmatic use)
    const sliders = {};
    if (onPolyhedronOpacity) {
        sliders.polyhedron = setupSliderButton('slider-polyhedron', 1.0, (val) => onPolyhedronOpacity(val));
    }
    if (onWallsOpacity) {
        sliders.walls = setupSliderButton('slider-walls', 0.0, (val) => onWallsOpacity(val));
    }

    // Auto-rotate toggle
    const autoRotateBtn = document.getElementById('auto-rotate');
    if (autoRotateBtn && onAutoRotateToggle) {
        autoRotateBtn.addEventListener('click', () => {
            onAutoRotateToggle(autoRotateBtn);
        });
    }

    // Reset camera
    const resetCameraBtn = document.getElementById('reset-camera');
    if (resetCameraBtn && onResetCamera) {
        resetCameraBtn.addEventListener('click', () => {
            onResetCamera(autoRotateBtn);
        });
    }

    // Face count input
    const faceCountInput = document.getElementById('face-count-input');
    if (faceCountInput && onFaceCountChange) {
        faceCountInput.addEventListener('change', () => {
            onFaceCountChange(readBoundedInteger(faceCountInput, 96));
        });
    }

    // Word length input
    const wordLengthInput = document.getElementById('wordLength');
    if (wordLengthInput && onWordLengthChange) {
        wordLengthInput.addEventListener('change', () => {
            const depth = readBoundedInteger(wordLengthInput, 8);
            onWordLengthChange(depth);
        });
    }

    // Keyboard shortcut to toggle panel (H key)
    document.addEventListener('keydown', (e) => {
        if (e.key.toLowerCase() === 'h' && !e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey &&
            !e.target.closest('input, textarea, select, [contenteditable]') && panel) {
            togglePanel();
        }
    });

    return { autoRotateBtn, sliders };
}

/**
 * Update toggle button visual state
 */
export function updateToggleBtn(btn, active) {
    if (!btn) return;
    btn.setAttribute('aria-pressed', String(active));
    if (active) {
        btn.classList.add('active');
    } else {
        btn.classList.remove('active');
    }
}

/**
 * Create isometry control buttons
 */
export function updateIsometryButtons(matrices, onAnimateIsometry) {
    const container = document.getElementById('isometry-controls');
    if (!container) return;
    container.innerHTML = '';

    matrices.forEach((_, idx) => {
        const btn = document.createElement('button');
        btn.className = 'isometry-btn';
        btn.setAttribute('data-gen', idx);
        // Use the dollar-sign delimiter which is simpler
        btn.innerHTML = `$g_{${idx + 1}}$`;
        btn.addEventListener('click', (e) => onAnimateIsometry(idx, e));
        container.appendChild(btn);
    });

    // Trigger MathJax to render the button labels
    if (window.MathJax && window.MathJax.typesetPromise) {
        window.MathJax.typesetPromise([container]);
    }
}

/** A bottom sheet on narrow screens. The canvas uses the remaining space,
 * so picking, labels and the camera all have the same coordinate system. */
export function setupSheet() {
    const panel = document.getElementById('control-panel');
    const grip = document.getElementById('sheet-grip');
    const narrow = matchMedia('(max-width:700px)');
    let start = null, height = 0.42, moved = false;
    function layout() {
        const open = narrow.matches && !panel.classList.contains('collapsed');
        // Leave room for a usable control below the open guide. Folding
        // the guide returns the sheet to the user's last chosen height.
        const guide = panel.querySelector('#guide-card:not([hidden])');
        const minimum = guide ? Math.min(innerHeight*.8, guide.offsetHeight + 215) : 0;
        const h = Math.round(Math.max(innerHeight * height, minimum));
        panel.style.setProperty('--sheet-height', h + 'px');
        document.documentElement.style.setProperty('--sheet-space', (open ? h : 0) + 'px');
        grip.setAttribute('aria-label', height < .6 ? 'Expand controls' : 'Shrink controls');
    }
    grip.addEventListener('pointerdown', e => {
        start = {y:e.clientY, h:height};
        moved = false;
        grip.setPointerCapture(e.pointerId);
    });
    grip.addEventListener('pointermove', e => {
        if (!start || Math.abs(start.y-e.clientY) < 4 && !moved) return;
        moved = true;
        height = Math.min(.88, Math.max(.17, start.h + (start.y-e.clientY)/innerHeight));
        layout();
    });
    function settle() {
        if (!start) return;
        start = null;
        if (moved) height = height < .29 ? .19 : height < .63 ? .42 : .82;
        layout();
    }
    grip.addEventListener('lostpointercapture', settle);
    grip.addEventListener('click', e => {
        if (!moved || e.detail === 0) { height = height < .6 ? .82 : .42; layout(); }
    });
    new MutationObserver(layout).observe(panel, {attributes:true, attributeFilter:['class']});
    // Leaving sheet mode can animate the width from 100% to the desktop
    // panel width. The canvas resize only observed the initial width.
    panel.addEventListener('transitionend', e => {
        if (e.target === panel && e.propertyName === 'width') {
            window.dispatchEvent(new Event('poincare:layout'));
        }
    });
    panel.addEventListener('guide-layout',layout);
    let beforeLab=null;
    panel.addEventListener('lab-layout',({detail:open})=>{
        if (open && narrow.matches && beforeLab===null && height<.65) {
            beforeLab=height;
            height=.65;
        } else if (!open && beforeLab!==null) {
            if (height===.65) height=beforeLab;
            beforeLab=null;
        }
        layout();
    });
    narrow.addEventListener('change',layout);
    window.addEventListener('resize',layout);
    layout();
}
