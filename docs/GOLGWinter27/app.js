import { days, rows, time, slotLabel } from '../GOLGFall26/survey.js';
const $ = id => document.getElementById(id);
const selected = new Set();
function edited() {
  $('status').textContent = '';
  if (saved) $('status').textContent = 'You have unsaved changes.';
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


const form = $('availability-form');
const root = 'seminars/geometry-linear-groups-winter-2027/responses';
let saved = false, busy = false, connection;

function backend() {
  if (!connection) connection = (async () => {
    const base = 'https://www.gstatic.com/firebasejs/10.14.1/';
    const [{ firebaseConfig }, { initializeApp }, authSDK] = await Promise.all([
      import('../GOLGFall26/firebase-config.js'), import(base + 'firebase-app.js'), import(base + 'firebase-auth.js')
    ]);
    const auth = authSDK.getAuth(initializeApp(firebaseConfig, 'golg-winter-2027'));
    await auth.authStateReady();
    return { auth, authSDK, url: firebaseConfig.databaseURL };
  })().catch(error => { connection = null; throw error; });
  return connection;
}

async function request(method, body) {
  const { auth, authSDK, url } = await backend();
  // Browsing the seminar page should never create an account.
  const user = auth.currentUser || (method === 'PUT' && (await authSDK.signInAnonymously(auth)).user);
  if (!user) {
    if (method === 'GET') return null;
    throw new Error('Missing participant');
  }
  const token = await user.getIdToken();
  const result = await fetch(url + '/' + root + '/' + user.uid + '.json?auth=' + encodeURIComponent(token), {
    method, cache: 'no-store', signal: AbortSignal.timeout(12000),
    body: JSON.stringify(body)
  });
  if (!result.ok) throw new Error('Database request failed');
  return result.json();
}

function fill(data) {
  saved = Boolean(data);
  $('name').value = data?.name || '';
  $('flexible').checked = Boolean(data?.flexible);
  selected.clear();
  for (const id of Object.keys(data?.slots || {})) selected.add(id);
  paint();
  $('remove').hidden = !saved;
  $('save').textContent = saved ? 'Update my availability' : 'Save my availability';
}
async function submit(method, body) {
  if (busy) return;
  busy = true;
  dragging = false;
  for (const field of form.elements) field.disabled = true;
  $('status').textContent = ({GET:'Checking for a saved response…', PUT:'Saving…', DELETE:'Removing…'})[method];
  try {
    const data = await request(method, body);
    fill(data);
    $('status').textContent = method === 'GET' ? (data ? 'Here’s your saved response.' : '') :
      method === 'PUT' ? 'Thanks! Your response is saved.' : 'Your response has been removed.';
  } catch {
    $('status').textContent = method === 'GET' ?
      'Couldn’t load a previous response. Reload to try again, or save to replace it.' :
      'Couldn’t confirm the change. Please try again or email nic@ucsc.edu.';
  } finally {
    busy = false;
    for (const field of form.elements) field.disabled = false;
  }
}
form.onsubmit = event => {
  event.preventDefault();
  const name = $('name').value.trim(), flexible = $('flexible').checked;
  if (!name) {
    $('status').textContent = 'Please include your name.';
    $('name').focus();
    return;
  }
  if (!selected.size && !flexible) {
    $('status').textContent = 'Pick a time or let me know if you’re still figuring out your schedule.';
    return;
  }
  submit('PUT', { name, flexible, slots: Object.fromEntries([...selected].map(id => [id,true])), updatedAt: {'.sv':'timestamp'} });
};
$('remove').onclick = () => {
  if (saved && confirm('Remove your saved response?')) submit('DELETE');
};
submit('GET');
