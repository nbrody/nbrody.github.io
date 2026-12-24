import { days, rows, time, slotLabel } from '../GOLGFall26/survey.js';
const $ = id => document.getElementById(id);
const selected = new Set();
function edited() {
  $('status').textContent = '';
  document.querySelector('textarea').hidden = true;
}
function paint() {
  for (const button of $('calendar').querySelectorAll('.slot')) button.setAttribute('aria-pressed', String(selected.has(button.dataset.slot)));
  const hours = selected.size / 2;
  $('selection-count').textContent = selected.size ? `${hours} ${hours === 1 ? 'hour' : 'hours'} selected` : 'No times selected';
}
function makeGrid(container) {
  container.replaceChildren();
  const cell = (className, text) => { const node = document.createElement('div'); node.className = className; node.textContent = text; container.append(node); };
  cell('time-heading', 'TIME'); days.forEach(d => cell('day', d.slice(0, 3)));
  for (const row of rows) {
    const hour = 8 + Math.floor(row / 2);
    cell('time', row % 2 === 0 ? `${hour % 12 || 12} ${hour < 12 ? 'am' : 'pm'}` : '');
    for (let day = 0; day < 5; day++) {
      const id = `${day}-${row}`;
      const button = document.createElement('button'); button.type = 'button';
      button.className = `slot${row % 2 === 0 ? ' hour' : ''}`;
      button.dataset.slot = id;
      const label = slotLabel(id);
      button.setAttribute('aria-label', label);
      button.setAttribute('aria-pressed', 'false');
      button.title = button.getAttribute('aria-label'); container.append(button);
    }
  }
}
makeGrid($('calendar')); paint();
// Mouse/pen supports painting; touch keeps native page scrolling and tap selection.
let dragging = false, paintValue = false;
function setSlot(button, value) { if (value) selected.add(button.dataset.slot); else selected.delete(button.dataset.slot); paint(); edited(); }
$('calendar').addEventListener('pointerdown', event => {
  const button = event.target.closest('.slot');
  if (!button || event.pointerType === 'touch' || event.button !== 0) return;
  event.preventDefault(); button.focus(); dragging = true; paintValue = !selected.has(button.dataset.slot); setSlot(button, paintValue);
});
$('calendar').addEventListener('pointerover', event => { const button = event.target.closest('.slot'); if (dragging && button) setSlot(button, paintValue); });
window.addEventListener('pointerup', () => { dragging = false; });
window.addEventListener('pointercancel', () => { dragging = false; });
window.addEventListener('blur', () => { dragging = false; });
$('calendar').addEventListener('click', event => {
  const button = event.target.closest('.slot');
  if (button && (event.detail === 0 || event.pointerType === 'touch')) setSlot(button, !selected.has(button.dataset.slot));
});
$('clear').addEventListener('click', () => { selected.clear(); paint(); edited(); });
$('name').addEventListener('input', edited);
$('flexible').addEventListener('change', edited);


function response() {
  const name = $('name').value.trim();
  if (!name) {
    $('status').textContent = 'Please include your name.';
    $('name').focus();
    return;
  }
  if (!selected.size && !$('flexible').checked) {
    $('status').textContent = 'Pick a time or let me know if you’re still figuring out your schedule.';
    return;
  }
  const lines = ['Hi Nic,', '', 'I’m interested in the Winter 2027 seminar.'];
  if (selected.size) lines.push('Here’s when I’m generally free (Pacific time).', '');
  days.forEach((day, d) => {
    const ranges = [];
    for (const r of rows) {
      if (!selected.has(d + '-' + r)) continue;
      if (ranges.at(-1)?.end === r) ranges.at(-1).end++;
      else ranges.push({start:r, end:r+1});
    }
    if (ranges.length) lines.push(day + ' ' + ranges.map(({start,end}) => time(start)+'–'+time(end)).join(', '));
  });
  if ($('flexible').checked) lines.push('My schedule is still up in the air.');
  return [...lines, '', name].join('\n');
}
$('availability-form').onsubmit = e => {
  e.preventDefault();
  const body = response();
  if (body) location.href = 'mailto:nic@ucsc.edu?subject=Winter%202027%20seminar&body=' + encodeURIComponent(body);
};
$('copy').onclick = async () => {
  const body = response();
  if (!body) return;
  try {
    await navigator.clipboard.writeText(body);
    $('status').textContent = 'Copied. You can paste this into an email to nic@ucsc.edu.';
  } catch {
    const box = document.querySelector('textarea');
    box.hidden = false;
    box.value = body;
    box.select();
  }
};

// Keep the seminar page scrollable until someone chooses to interact with the plot.
const frame = $('zeta-frame');
const start = $('zeta-start');
const done = $('zeta-done');
const help = $('zeta-help');
const tools = document.querySelector('.zeta-tools');
function explore(active) {
  frame.inert = !active;
  frame.tabIndex = active ? 0 : -1;
  start.hidden = active;
  done.hidden = !active;
  help.textContent = active
    ? 'Drag to pan. Scroll or pinch to zoom. You can also use the arrow keys and + or −. Press Esc or Done to return to the page.'
    : '';
  if (active) frame.contentWindow.focus();
  else start.focus({preventScroll:true});
}
function leavePlot(event) {
  if (event.key === 'Escape' && !done.hidden) explore(false);
}
function setupExplorer() {
  const doc = frame.contentDocument;
  if (!doc || doc.URL === 'about:blank') return;
  // The full viewer lives on this site. Use its own controls for the three views.
  const panel = doc.getElementById('control-panel');
  const views = Array.from(tools.querySelectorAll('[data-view]'));
  if (!panel || views.some(b => !doc.getElementById('lm-' + b.dataset.view))) {
    start.hidden = true;
    tools.hidden = true;
    help.textContent = 'The interactive plot requires WebGL 2. You can also open the explorer in a new tab.';
    return;
  }
  const foldPanel = () => {
    if (!panel.classList.contains('collapsed')) doc.getElementById('collapse-btn').click();
  };
  foldPanel();
  frame.contentWindow.addEventListener('keydown', leavePlot);
  start.querySelector('span').innerHTML = 'Explore ζ(<i>s</i>)';
  start.disabled = false;
  tools.hidden = false;
  for (const button of views) {
    button.onclick = () => {
      foldPanel();
      doc.getElementById('lm-' + button.dataset.view).click();
      explore(true);
    };
  }
}
frame.addEventListener('load', setupExplorer);
if (frame.contentDocument?.readyState === 'complete') setupExplorer();
start.onclick = () => explore(true);
done.onclick = () => explore(false);
window.addEventListener('keydown', leavePlot);

// Leave both answers visible if scripting is disabled.
for (const button of document.querySelectorAll('.prime-comparison .answer')) {
  const prompt = button.title;
  const answer = button.textContent.trim();
  function reveal(show) {
    button.setAttribute('aria-expanded', String(show));
    button.title = show ? 'Hide ' + answer : prompt;
    button.setAttribute('aria-label', button.title);
  }
  reveal(false);
  button.onclick = () => reveal(button.getAttribute('aria-expanded') !== 'true');
}
