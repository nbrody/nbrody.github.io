// Keep the normal homepage light. Only load the camera and world after discovery.
let active = false;
let warming;
function warmSnapshot() {
  // A partial code or double tap can start the capture library without opening WebGL.
  if (!warming) {
    // Prime Three while the last two digits are being typed. The iframe
    // resolves its own import map and reuses the HTTP cache.
    const hint = document.createElement('link');
    hint.rel = 'preload';
    hint.as = 'script';
    hint.crossOrigin = 'anonymous';
    hint.href = new URL('../mathWorld/vendor/three/three.module.min.js', import.meta.url);
    document.head.append(hint);
  }
  warming ??= import('./html2canvas.min.js').catch(() => { warming = undefined; });
  return warming;
}
let digits = '';
let taps = [];
document.addEventListener('keydown', event => {
  if (active || event.repeat || event.metaKey || event.ctrlKey || event.altKey ||
      event.target.closest('input,textarea,select,[contenteditable]')) return;
  digits = (digits + event.key).slice(-4);
  if (digits.endsWith('41')) warmSnapshot();
  if (digits === '4167') enter();
});
const name = document.querySelector('h1');
name.style.touchAction = 'manipulation';
name.style.userSelect = 'none';
name.addEventListener('click', () => {
  const now = performance.now();
  taps = [...taps.filter(t => now - t < 1100), now];
  if (taps.length === 2) warmSnapshot();
  if (taps.length === 3) enter();
});

async function snapshot() {
  if (!window.html2canvas) await warmSnapshot();
  return window.html2canvas(document.body, {
    width: innerWidth, height: innerHeight, x: scrollX, y: scrollY,
    scale: Math.min(devicePixelRatio, 2048 / Math.max(innerWidth, innerHeight)),
    logging: false,
    onclone(doc) {
      for (const el of doc.querySelectorAll('#home, #home *')) {
        el.style.animation = 'none';
        el.style.opacity = '1';
      }
    }
  });
}

async function enter() {
  if (active) return;
  active = true;
  digits = '';
  taps = [];
  const layer = document.createElement('dialog');
  layer.dataset.html2canvasIgnore = '';
  layer.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;max-width:none;max-height:none;border:0;padding:0;background:transparent';
  const frame = document.createElement('iframe');
  frame.title = 'MathWorld · McHenry Library 4167';
  frame.style.cssText = 'width:100%;height:100%;border:0;display:block;opacity:0;pointer-events:none';
  const back = document.createElement('button');
  back.style.cssText = 'position:absolute;bottom:18px;left:50%;transform:translateX(-50%);border:1px solid #ffffff40;background:#191a19e6;color:white;font:15px Georgia,serif;padding:10px 18px;border-radius:24px;cursor:pointer;white-space:nowrap';
  back.textContent = 'Stepping back…  ×';
  back.onclick = () => layer.close();
  const overflow = document.documentElement.style.overflow;
  document.documentElement.style.overflow = 'hidden';
  let loading;
  layer.onclose = () => {
    loading?.disconnect();
    layer.remove();
    document.documentElement.style.overflow = overflow;
    active = false;
  };
  document.body.append(layer);
  layer.append(back);
  layer.showModal();
  try {
    const photo = snapshot();
    const ready = new Promise((resolve, reject) => {
      frame.onload = () => {
        const doc = frame.contentDocument;
        const status = doc?.getElementById('loading-status');
        if (!status) return reject(Error('MathWorld unavailable'));
        loading = new MutationObserver(() => {
          back.textContent = status.textContent + '  ×';
        });
        loading.observe(status, { childList: true, characterData: true, subtree: true });
        const script = doc.createElement('script');
        script.type = 'module';
        script.src = new URL('./arrival.js', import.meta.url);
        script.onload = () => resolve(frame.contentWindow.arrive);
        script.onerror = reject;
        doc.head.append(script);
      };
    });
    frame.src = 'mathWorld/?office=4167';
    layer.prepend(frame);
    const [canvas, arrive] = await Promise.all([photo, ready]);
    if (!layer.open) return;
    await arrive(canvas, () => {
      loading.disconnect();
      frame.style.opacity = '1';
      back.hidden = true;
    }, () => layer.close());
    frame.style.pointerEvents = 'auto';
    frame.focus();
    back.textContent = '← Homepage';
    back.hidden = false;
  } catch (error) {
    loading?.disconnect();
    console.error(error);
    frame.style.opacity = '0';
    back.hidden = false;
    back.textContent = 'Couldn’t open 4167 · Return home';
  }
}
