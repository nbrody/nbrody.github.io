import katex from 'katex';

const SUP_MAP = { '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9' };

export function formulaToTex(formula) {
  if (!formula || formula === 'Empty') return '\\varnothing';
  return formula.replace(/([A-Z][a-z]?)(\d*)/g, (_, el, num) => {
    if (!num) return `\\mathrm{${el}}`;
    return num.length === 1 ? `\\mathrm{${el}}_${num}` : `\\mathrm{${el}}_{${num}}`;
  });
}

export function isotopeToTex(z, a, symbol, charge = 0) {
  const ch = charge === 0
    ? ''
    : charge > 0
      ? (charge === 1 ? '^+' : `^{${charge}+}`)
      : (charge === -1 ? '^-' : `^{${Math.abs(charge)}-}`);
  return `{}^{${a}}_{${z}}\\mathrm{${symbol}}${ch}`;
}

export function electronConfigToTex(configStr) {
  if (!configStr) return '';
  const ascii = configStr.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]+/g, (m) => {
    const digits = [...m].map((ch) => SUP_MAP[ch] ?? ch).join('');
    return digits.length === 1 ? `^${digits}` : `^{${digits}}`;
  });
  return ascii
    .replace(/\[([A-Za-z]+)\]/g, '\\mathrm{[$1]}')
    .trim()
    .replace(/\s+/g, '\\,');
}

export function greekToTex(text) {
  if (!text) return '';
  return text
    .replace(/α/g, '\\alpha ')
    .replace(/β³/g, '\\beta^3')
    .replace(/β²/g, '\\beta^2')
    .replace(/β/g, '\\beta ')
    .replace(/γ/g, '\\gamma ')
    .replace(/δ/g, '\\delta ')
    .replace(/ε/g, '\\varepsilon ')
    .replace(/ω/g, '\\omega ')
    .replace(/μ/g, '\\mu ')
    .replace(/ν/g, '\\nu ')
    .replace(/π/g, '\\pi ')
    .replace(/Δ/g, '\\Delta ');
}

export function renderTex(tex, { displayMode = false } = {}) {
  if (!tex) return '';
  return katex.renderToString(tex, {
    throwOnError: false,
    displayMode,
    strict: 'ignore',
  });
}

export function renderFormula(formula) {
  return renderTex(formulaToTex(formula));
}
