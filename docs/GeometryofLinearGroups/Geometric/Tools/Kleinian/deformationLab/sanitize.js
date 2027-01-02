/** Drop characters MathQuill would write into the page as HTML. */
export function safeLatex(src) {
    return String(src ?? '').replace(/[<>&"]/g, '');
}
