import { numeric,parse,texOf } from '../poincare/js/expr.js';
import { safeLatex } from './sanitize.js';

const MQ=window.MathQuill.getInterface(2);
export const el=id=>document.getElementById(id);
const fields=new Map();
export { safeLatex };

export function formula(node,latex) {
    if (typeof node==='string') node=el(node);
    latex=safeLatex(latex);
    if (node.dataset.tex===latex) return;
    node.dataset.tex=latex;
    const api=MQ.StaticMath(node);
    api.latex(latex);
    if (latex && !api.latex()) {
        // Leave an unfamiliar imported symbol readable.
        api.latex('\\text{'+latex.replace(/[\\{}]/g,'')+'}');
    }
}
export function inline(node,...parts) {
    node.replaceChildren();
    for (const part of parts) {
        if (typeof part==='string') node.append(part);
        else {
            const span=document.createElement('span');
            node.append(span);
            formula(span,part[0]);
        }
    }
}

export function realValue(latex) {
    if (typeof latex!=='string' || !latex || latex.length>160) throw Error('Enter a short real expression.');
    const z=numeric(parse(latex));
    if (!Number.isFinite(z.re) || Math.abs(z.im)>1e-10 || !Number.isFinite(z.im))
        throw Error('Expected a finite real value.');
    return z.re;
}
export function slopeValue(latex) {
    const plain=latex.replace(/\\frac\{(-?\d+)\}\{(\d+)\}/g,'$1/$2').replace(/\\infty\s*/g,'∞');
    if (/^([+-]?\d+(\/\d+)?|∞|[+-]?\d*\.\d*)$/.test(plain)) return plain;
    const x=realValue(latex);
    if (Math.abs(x)>1e9) throw Error('Use 1/0 for the vertical slope.');
    return x.toFixed(14);
}
export const fraction=s=>s==='∞' ? '\\infty' : String(s).replace(/(\d+)\/(\d+)/g,'\\frac{$1}{$2}');

// Commit complete expressions on Enter or blur. Slider updates write
// directly into the field without re-triggering a group computation.
export function bind(id,commit) {
    const host=el(id);
    const api=MQ.MathField(host,{spaceBehavesLikeTab:true,autoCommands:'pi sqrt theta infty',
        handlers:{enter:field=>field.blur()}});
    host.addEventListener('paste',event=>{
        const text=event.clipboardData?.getData('text/plain') ?? '';
        // MathQuill would put pasted text in the page as HTML too: text with a tag in it is not an entry
        if (/[<>]/.test(text)) { event.preventDefault(); event.stopPropagation(); return; }
        if (id==='word') return;
        const trimmed=text.trim();
        if (!trimmed || trimmed.length>160 || !/[a-zπ√/]/i.test(trimmed) || trimmed.includes('\\')) return;
        try {
            const latex=texOf(parse(trimmed));
            event.preventDefault();
            event.stopPropagation();
            api.write(safeLatex(latex));
        } catch { /* let MathQuill handle other input */ }
    },true);
    const input=host.querySelector('textarea');
    input.setAttribute('aria-label',host.getAttribute('aria-label'));
    const field={api,previous:''};
    fields.set(id,field);
    host.MathQuill=()=>api;
    host.addEventListener('focusout',()=>{
        if (field.previous===api.latex()) return;
        field.previous=api.latex();
        commit();
    });
}
export const read=id=>fields.get(id).api.latex().trim();
export function write(id,value) {
    const field=fields.get(id);
    const latex=safeLatex(value);
    if (field.api.latex()!==latex) field.api.latex(latex);
    field.previous=field.api.latex();
}
export function reflow() {
    for (const node of document.querySelectorAll('.mq-editable-field,[data-tex]')) {
        if (node.offsetWidth) MQ(node)?.reflow();
    }
}

// Keep native picker, keyboard and phone behavior. Its selected caption
// can contain typeset mathematics, which option elements cannot display.
export function caption(id,...parts) {
    const select=el(id);
    let wrap=select.parentElement;
    if (!wrap.classList.contains('picker')) {
        wrap=document.createElement('div');
        wrap.className='picker';
        select.before(wrap);
        wrap.append(select,document.createElement('div'));
    }
    inline(wrap.lastChild,...parts);
}
export function libraryText(message) {
    const parts=[];
    const tokens=/e\^α|α ≠ 0|Q\(t, e\^\{iπ\/\d\}\)|Q\(t, i\)|Q\(√5, √φ, i\)|Q\(∛2\)|P\(\d+\/\d+\)|PSL\(2,Z\[.+?\]\)|Z\[(?:ω|√−5)\]|SO₃\(Z\[∛2\]\)|\d+\/(?:\d+|φ)|\(2,3,7\)|n\/\(\dn\+1\)|n=\d|z = 1 \+ i|\[X, SXS\]/g;
    let last=0;
    for (const m of message.matchAll(tokens)) {
        parts.push(message.slice(last,m.index),[fraction(m[0].replaceAll('∛2','\\sqrt[3]{2}')
            .replace('√−5','\\sqrt{-5}').replace('√5','\\sqrt{5}').replace('√φ','\\sqrt{\\phi}')
            .replace('α','\\alpha ').replace('≠','\\ne ').replace('ω','\\omega').replace('π','\\pi ').replace('φ','\\phi')
            .replace('SO₃','\\mathrm{SO}_3').replace('PSL','\\mathrm{PSL}'))]);
        last=m.index+m[0].length;
    }
    parts.push(message.slice(last));
    return parts;
}
