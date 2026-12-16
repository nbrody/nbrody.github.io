const byId = id=>document.getElementById(id);
const fold = s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
export function setupCommands() {
    const dialog = byId('palette'), input = dialog.querySelector('input'), list = byId('command-list');
    const aliases = {
        'play-construction':'Construction player · build step by step', embeddings:'Galois conjugates · embeddings',
        deform:'Open Deformation Lab',
        'explore-point':'Basepoint map · explore symmetries', 'play-proof':'Play proof · Poincaré theorem',
        methods:'Certificate methods and JSON export', 'info-invariants':'Invariants · volume, homology, trace field',
        'help-btn':'Help · guided walkthrough', 'gallery-btn':'Open gallery', 'theme-btn':'Switch color theme',
        'word-input':'Enter a word', 'toggle-labels':'Face labels', 'toggle-cycles':'Edge cycles',
        'bp-reset':'Reset basepoint', 'refresh-btn':'Recompute domain', 'copy-link':'Copy link',
        'tab-button-group':'Edit group', 'tab-button-info':'Domain information', 'tab-button-graphics':'View options',
        'illustration':'Mathematical illustration', duality:'Dirichlet–Delaunay duality'
    };
    let results = [], active = 0;
    function run(el) {
        dialog.close();
        if (byId('control-panel').classList.contains('collapsed')) byId('collapse-btn').click();
        const tab = el.closest('.tab-content');
        if (tab) byId('tab-button-'+tab.id.slice(4)).click();
        const details = el.closest('details');
        if (details) details.open = true;
        if (el.matches('button') && el.getAttribute('aria-expanded')!=='true') el.click();
        if (tab) {
            el.scrollIntoView({block:'nearest'});
            if (el.matches('input')) el.focus();
        }
    }
    function select(index) {
        if (!results.length) return;
        active = (index+results.length)%results.length;
        [...list.children].forEach((el,i)=>el.setAttribute('aria-selected',i===active));
        input.setAttribute('aria-activedescendant',list.children[active].id);
        list.children[active].scrollIntoView({block:'nearest'});
    }
    function filter() {
        const terms = fold(input.value.trim()).split(/\s+/);
        const elements = new Set([...Object.keys(aliases).map(byId),
            ...document.querySelectorAll('#control-panel button.toggle-btn[id],button[data-domain],#export-3mf,#save-svg,#save-png')]);
        list.replaceChildren();
        input.removeAttribute('aria-activedescendant');
        results = [];
        for (const el of elements) {
            if (!el || el.disabled || el.closest('[hidden]') || el.classList.contains('dice-btn')) continue;
            const label = aliases[el.id] || el.textContent.trim().replace(/\s+/g,' ');
            if (!label || !terms.every(t=>fold(label+' '+el.id).includes(t))) continue;
            const b = document.createElement('button');
            b.id = 'cmd-'+results.length;
            b.setAttribute('role','option');
            b.tabIndex = -1;
            b.textContent = label;
            if (el.getAttribute('aria-pressed')==='true') b.textContent += '  ✓';
            b.onclick = ()=>run(el);
            list.append(b);
            results.push(el);
        }
        if (!results.length) list.textContent = 'No matching commands';
        select(0);
    }
    function open() {
        if (document.querySelector('dialog[open]')) return;
        dialog.showModal();
        input.value = '';
        input.focus();
        filter();
    }
    byId('commands').onclick = open;
    if (!/Mac|iPhone|iPad/.test(navigator.platform)) byId('commands').querySelector('kbd').textContent='Ctrl K';
    window.addEventListener('keydown',e=>{
        if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase()==='k' && !e.altKey) {
            e.preventDefault(); e.stopPropagation();
            if (!e.repeat) dialog.open ? dialog.close() : open();
        }
    },true);
    input.oninput = filter;
    dialog.addEventListener('keydown',e=>{
        e.stopPropagation();
        if (e.isComposing) return;
        if (e.key==='ArrowUp' || e.key==='ArrowDown') {
            e.preventDefault(); select(active+(e.key==='ArrowUp'?-1:1));
        } else if (e.key==='Enter' && results.length) { e.preventDefault(); run(results[active]); }
        else if (e.key==='Escape') { e.preventDefault(); dialog.close(); }
    });
    dialog.addEventListener('click',e=>{ if (e.target===dialog) dialog.close(); });
}

// Do not prevent pointerdown or move. OrbitControls still owns pans and pinches.
export function holdToInspect(canvas, inspect) {
    let start, timer, held;
    const cancel = ()=>{ clearTimeout(timer); start = null; };
    canvas.addEventListener('pointerdown',e=>{
        cancel();
        held = null;
        if (!e.isPrimary || e.pointerType==='mouse') return;
        start = e;
        timer = setTimeout(()=>{
            held = { x:e.clientX,y:e.clientY };
            inspect(e);
        },480);
    });
    canvas.addEventListener('pointermove',e=>{
        if (start && Math.hypot(e.clientX-start.clientX,e.clientY-start.clientY)>8) cancel();
    });
    for (const name of ['pointerup','pointercancel','lostpointercapture','pointerleave']) canvas.addEventListener(name,cancel);
    canvas.addEventListener('contextmenu',e=>{ if (start || held) e.preventDefault(); });
    for (const name of ['click','dblclick']) canvas.addEventListener(name,e=>{
        if (held && e.detail!==0 && Math.hypot(e.clientX-held.x,e.clientY-held.y)<16) {
            e.preventDefault(); e.stopImmediatePropagation();
        }
    },true);
}
