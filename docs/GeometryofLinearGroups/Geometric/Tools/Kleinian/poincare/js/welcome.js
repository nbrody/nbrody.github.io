// The live guide moves the panel to each control without operating it.
// The original MathFest demo still runs in its own isolated visualizer.
import { chapters, steps, searchSteps } from './guide.js';

const seenKey = 'poincare.welcome.v2', resumeKey = 'poincare.guide.step';
function read(key) { try { return localStorage.getItem(key); } catch { return null; } }
function save(key,value) { try { localStorage.setItem(key,value); } catch { /* private browsing */ } }

const panel = document.getElementById('control-panel');
const help = document.getElementById('help-btn');
const scroll = panel.querySelector('.panel-content');
const dialog = document.createElement('dialog');
dialog.id = 'guide';
dialog.setAttribute('aria-labelledby','guide-title');
document.body.append(dialog);
const card = document.createElement('section');
card.id = 'guide-card';
card.hidden = true;
card.setAttribute('aria-label','Walkthrough');
scroll.before(card);
let current = -1, marked, frame, expanded;
let resume = steps.findIndex(s => s.target === read(resumeKey));

// A regular {5,4} patch in the Poincaré disk. Reflect a central pentagon
// across each geodesic side by inverting in its orthogonal circle.
function disk() {
    const c = 1/Math.tan(Math.PI/5), r = Math.sqrt((c-1)/(c+1));
    const pentagon = Array.from({length:5},(_,i) => {
        const a = 2*Math.PI*i/5 - Math.PI/2;
        return [r*Math.cos(a), r*Math.sin(a)];
    });
    const seen = new Set(), queue = [[pentagon,0]];
    const point = ([x,y]) => (100*x).toFixed(2)+','+(100*y).toFixed(2);
    let paths = '';
    function tile(vertices,level) {
        const centre = vertices.reduce(([u,v],[x,y]) => [u+x/5,v+y/5],[0,0]);
        const key = centre.map(x => Math.round(x*1e4)).join(',');
        if (seen.has(key)) return;
        seen.add(key);
        let d = 'M'+point(vertices[0]);
        vertices.forEach(([x,y],i) => {
            const [X,Y] = vertices[(i+1)%5];
            const det = x*Y-y*X, a = (1+x*x+y*y)/2, b = (1+X*X+Y*Y)/2;
            const u = (a*Y-b*y)/det, v = (b*x-a*X)/det;
            const rad2 = u*u+v*v-1, radius = (100*Math.sqrt(rad2)).toFixed(3);
            d += ` A${radius} ${radius} 0 0 ${det < 0 ? 1 : 0} ${point([X,Y])}`;
            if (level < 4) queue.push([vertices.map(([p,q]) => {
                const t = rad2/((p-u)**2+(q-v)**2);
                return [u+(p-u)*t,v+(q-v)*t];
            }),level+1]);
        });
        paths += `<path d="${d}Z" fill-opacity="${[.60,.3,.17,.08,.04][level]}"/>`;
    }
    for (const [vertices,level] of queue) tile(vertices,level);
    return `<svg class="guide-disk" viewBox="-104 -104 208 208" aria-hidden="true">
        <g stroke="#8be4fc" stroke-width=".78" stroke-linejoin="round" fill="#747aff">${paths}</g>
        <circle r="100" fill="none" stroke="#8be4fc"/><circle r="2.8" fill="white"/></svg>`;
}

const chevron = '<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="m6 3 5 5-5 5" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>';
const closeButton = '<button class="guide-x" aria-label="Close guide" title="Close guide (Esc)">×</button>';
let illustration;
function open() {
    if (dialog.open) return;
    save(seenKey,'1');
    home();
    dialog.showModal();
}
function home() {
    frame = null;
    const canResume = resume >= 0;
    dialog.classList.remove('demo');
    dialog.innerHTML = `
        <div class="guide-side">
            ${illustration ??= disk()}
            <h2 id="guide-title">Poincaré guide</h2>
            <p>Explore the geometry using the controls in your own scene.</p>
            <button id="guide-start" class="guide-primary" autofocus>${canResume ? 'Resume walkthrough' : 'Start walkthrough'} <span>→</span></button>
            ${canResume ? '<button id="guide-restart">Start from the beginning</button>' : ''}
            <button id="guide-demo"><span aria-hidden="true">▷</span> Math demo</button>
            <small><kbd>←</kbd> <kbd>→</kbd> Step &nbsp; <kbd>?</kbd> Guide &nbsp; <kbd>Esc</kbd> Close</small>
        </div>
        <div class="guide-main">
            <div class="guide-heading"><h3>Find a feature</h3>${closeButton}</div>
            <label class="guide-search">
                <svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><circle cx="8.5" cy="8.5" r="6"/><path d="M13 13l5 5"/></svg>
                <input type="search" aria-label="Search the guide" placeholder="Try cusps, SVG or matrices" autocomplete="off">
            </label>
            <div class="guide-count" role="status"></div>
            <div class="guide-list"></div>
        </div>`;
    const find = selector => dialog.querySelector(selector);
    find('.guide-x').onclick = () => dialog.close();
    find('#guide-start').onclick = () => visit(canResume ? resume : 0);
    if (canResume) find('#guide-restart').onclick = () => visit(0);
    find('#guide-demo').onclick = demo;
    const search = find('input'), list = find('.guide-list'), count = find('.guide-count');
    function row(s) {
        const i = steps.indexOf(s);
        return `<button class="guide-topic" data-step="${i}">${s.title}${i===resume ? '<small>Last viewed</small>' : ''}${chevron}</button>`;
    }
    function results() {
        const query = search.value.trim();
        list.scrollTop = 0;
        if (query) {
            const matches = searchSteps(query);
            count.textContent = matches.length+' '+(matches.length===1?'result':'results');
            list.innerHTML = matches.map(row).join('') ||
                '<p>No matches. Try a control name or a shorter term.</p>';
        } else {
            count.textContent = `${chapters.length} chapters · ${steps.length} steps`;
            list.innerHTML = chapters.map((ch,i) => `
                <details class="guide-chapter">
                    <summary><span class="guide-num">${String(i+1).padStart(2,'0')}</span>
                    <span>${ch.title}<small>${ch.summary}</small></span>${chevron}</summary>
                    ${steps.filter(s => s.chapter===ch).map(row).join('')}
                </details>`).join('');
        }
    }
    results();
    search.oninput = results;
    search.onkeydown = e => {
        const first = find('details summary, .guide-topic');
        if (e.key==='Enter' && search.value.trim()) { e.preventDefault(); first?.click(); }
        if (e.key==='ArrowDown' && first) { e.preventDefault(); first.focus(); }
    };
    list.onclick = e => {
        const item = e.target.closest('[data-step]');
        if (item) visit(+item.dataset.step);
        const summary = e.target.closest('summary');
        if (summary && !summary.parentElement.open) {
            for (const d of list.querySelectorAll('details[open]')) d.open = false;
            requestAnimationFrame(() => summary.scrollIntoView({block:'start'}));
        }
    };
    if (dialog.open) find('#guide-start').focus();
}

function demo() {
    dialog.classList.add('demo');
    dialog.innerHTML = `<div class="guide-heading">
        <button class="guide-index">← Guide</button><h2 id="guide-title">Figure-eight knot</h2>
        <small>← → to step</small>${closeButton}</div>
        <iframe title="Figure-eight knot math demo"></iframe>`;
    dialog.querySelector('.guide-index').onclick = home;
    dialog.querySelector('.guide-x').onclick = () => dialog.close();
    frame = dialog.querySelector('iframe');
    frame.onload = () => {
        frame?.contentWindow?.addEventListener('keydown', e => {
            if (e.key==='Escape') { e.preventDefault(); home(); }
        });
        frame?.focus();
    };
    frame.src = location.pathname + '?embed=true&tutorial=true';
}
window.addEventListener('message', e => {
    if (frame && e.source === frame.contentWindow && e.data?.type === 'iframeNav') home();
});
dialog.addEventListener('keydown', e => {
    // Keep the app's H, G and flight shortcuts out of the modal.
    e.stopPropagation();
    if (frame && ['ArrowLeft','ArrowRight'].includes(e.key)) {
        e.preventDefault();
        frame.contentWindow.postMessage({type:'tutorial',cmd:e.key==='ArrowLeft'?'prev':'next'},location.origin);
    }
});
dialog.addEventListener('cancel', e => {
    if (frame) { e.preventDefault(); home(); }
});
dialog.addEventListener('click', e => {
    if (e.target === dialog) dialog.close();
});
dialog.addEventListener('close', () => {
    if (dialog.open) return;
    frame = null;
    dialog.replaceChildren();
});

card.innerHTML = `
    <div class="guide-bar">
        <button class="guide-index" title="All chapters and search">☰ &nbsp; Guide</button>
        <span class="guide-progress"></span>
        <button class="guide-fold" aria-controls="guide-copy" aria-expanded="true" aria-label="Minimize step">−</button>
        ${closeButton}
    </div>
    <div id="guide-copy" aria-live="polite" aria-atomic="true">
        <h3></h3><p></p><div class="guide-try"></div>
    </div>
    <div class="guide-actions">
        <button id="guide-prev" title="Previous step (←)">← Back</button>
        <button id="guide-locate" title="Return to the highlighted control">Show me</button>
        <button id="guide-next" class="guide-primary" title="Next step (→)"></button>
    </div><progress aria-label="Walkthrough progress" max="${steps.length}"></progress>`;
const get = selector => card.querySelector(selector);
const fold = get('.guide-fold');
function layout() { panel.dispatchEvent(new Event('guide-layout')); }
function minimize(small) {
    card.classList.toggle('mini',small);
    fold.textContent = small ? '+' : '−';
    fold.setAttribute('aria-label',small?'Expand step':'Minimize step');
    fold.setAttribute('aria-expanded',String(!small));
    layout();
}
function unmark() {
    marked?.classList.remove('guide-target');
    marked = null;
}
function leave() {
    current = -1;
    expanded = null;
    unmark();
    card.hidden = true;
    layout();
    help.focus({preventScroll:true});
}

function locate() {
    if (current < 0) return;
    unmark();
    if (panel.classList.contains('collapsed')) document.getElementById('collapse-btn').click();
    const candidates = steps[current].target.split('|').map(s => document.querySelector(s)).filter(Boolean);
    const first = candidates.find(el => el.closest('.tab-content') || el.getClientRects().length);
    const tab = first?.closest('.tab-content');
    if (tab && !tab.classList.contains('active')) document.getElementById('tab-button-'+tab.id.slice(4)).click();
    // Only fold sections that the guide opened itself.
    const section = first?.closest('details');
    if (expanded && expanded !== section) {
        expanded.open = false;
        expanded = null;
    }
    if (section && !section.open) {
        expanded = section;
        section.open = true;
    }
    marked = candidates.find(el => el.getClientRects().length);
    if (!marked) return;
    marked.classList.add('guide-target');
    reveal();
}
function reveal() {
    if (marked?.getClientRects().length && scroll.contains(marked)) {
        const rect = marked.getBoundingClientRect(), box = scroll.getBoundingClientRect();
        const top = document.querySelector('.info-jump').offsetHeight + 12;
        const space = box.height - top - 12;
        // Prefer showing nearby controls, but align tall reports by their heading.
        scroll.scrollTop += rect.top - box.top - top - Math.max(0,(space - rect.height)/2);
    }
}
function visit(i) {
    if (i < 0) return;
    if (i >= steps.length) {
        save(resumeKey,'');
        resume = -1;
        leave();
        return;
    }
    if (dialog.open) dialog.close();
    const s = steps[i];
    resume = current = i;
    save(resumeKey,s.target);
    card.hidden = false;
    get('.guide-progress').textContent = s.chapter.title+' · '+s.number+'/'+s.chapter.steps.length;
    get('h3').textContent = s.title;
    get('p').textContent = s.explanation;
    get('.guide-try').textContent = s.action;
    get('progress').value = i+1;
    get('#guide-copy').scrollTop = 0;
    get('#guide-prev').disabled = i===0;
    const next = get('#guide-next');
    next.textContent = i===steps.length-1?'Finish':steps[i+1].chapter!==s.chapter?'Next chapter →':'Next →';
    minimize(false);
    locate();
    next.focus({preventScroll:true});
}
get('.guide-index').onclick = open;
get('.guide-x').onclick = leave;
get('#guide-prev').onclick = () => visit(current-1);
get('#guide-next').onclick = () => visit(current+1);
get('#guide-locate').onclick = () => {
    locate();
    const control = 'button:not(:disabled), input:not(:disabled), select:not(:disabled), summary';
    const el = marked?.matches(control) ? marked : marked?.querySelector(control);
    el?.focus({preventScroll:true});
};
fold.onclick = () => {
    minimize(!card.classList.contains('mini'));
    if (!card.classList.contains('mini')) locate();
};
// Keep the active control in reach when rotating a phone or folding the panel.
new ResizeObserver(() => {
    if (current>=0 && !card.classList.contains('mini')) reveal();
}).observe(scroll);
window.addEventListener('poincare:refreshed', () => {
    if (current>=0 && !panel.classList.contains('collapsed') && (!marked || !marked.isConnected)) locate();
});
help.addEventListener('click',open);
function busy() {
    return document.querySelector('dialog[open], #example-modal:not([hidden])') || document.pointerLockElement;
}
document.addEventListener('keydown', e => {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || busy() ||
        e.target.closest('input,textarea,select,[contenteditable],.mq-editable-field')) return;
    if (e.key==='?' && !e.repeat) {
        e.preventDefault();
        open();
        return;
    }
    if (current<0 || panel.classList.contains('collapsed') ||
        document.documentElement.classList.contains('inside-mode')) return;
    if (e.key==='Escape') leave();
    if ((e.key==='ArrowRight' || e.key==='ArrowLeft') && !e.target.closest('[role="slider"],[role="tab"]')) {
        e.preventDefault();
        visit(current+(e.key==='ArrowRight'?1:-1));
    }
});
// Keep the original first-visit preference. Don't interrupt someone who
// has already started working during startup.
if (!read(seenKey)) setTimeout(() => {
    if (!read(seenKey) && !busy() && current<0 && document.activeElement===document.body) open();
},600);
