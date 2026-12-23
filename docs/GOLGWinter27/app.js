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
