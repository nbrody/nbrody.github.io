// Each tile spans −1 ≤ Re(s) ≤ 2. Im(s) increases by nine units down each tile.
const strip = document.querySelector('#zeta-strip');
if (strip && window.Worker && window.ResizeObserver && window.IntersectionObserver) {
  const worker = new Worker(new URL('strip-worker.js', import.meta.url), {type:'module'});
  const tiles = [];
  let width, pixels, busy = false;
  const visible = new IntersectionObserver(entries => {
    for (const e of entries) e.target.near = e.isIntersecting;
    renderNext();
  }, {rootMargin:'450px 0px'});

  function renderNext() {
    if (busy) return;
    const pending = tiles.filter(el => el.near && !el.width);
    const tile = pending.find(el => {
      const box = el.getBoundingClientRect();
      return box.bottom > 0 && box.top < innerHeight;
    }) || pending[0];
    if (!tile) return;
    busy = true;
    worker.postMessage({index:tiles.indexOf(tile), pixels});
  }

  worker.onmessage = ({data}) => {
    busy = false;
    const tile = tiles[data.index];
    if (tile && data.pixels === pixels) {
      tile.width = pixels;
      tile.height = 3 * pixels;
      const ctx = tile.getContext('2d');
      ctx.putImageData(new ImageData(data.rgba, pixels), 0, 0);
      ctx.scale(pixels / width, pixels / width);
      const top = 9 * data.index;
      ctx.fillStyle = '#f7f5ed';
      ctx.strokeStyle = '#132d44';
      ctx.lineWidth = 1;
      for (const t of data.zeros) {
        ctx.beginPath();
        ctx.arc(width/2, (t-top)*width/3, Math.min(2.6,width/38), 0, Math.PI*2);
        ctx.fill();
        ctx.stroke();
      }
    }
    renderNext();
  };

  new ResizeObserver(([entry]) => {
    const size = entry.contentRect;
    if (!size.width) return;
    const resolution = Math.max(64, Math.round(size.width * Math.min(2, devicePixelRatio)));
    if (width !== size.width || pixels !== resolution) {
      width = size.width;
      pixels = resolution;
      visible.disconnect();
      for (const tile of tiles) tile.remove();
      tiles.length = 0;
    }
    const count = Math.ceil(size.height / (3*width));
    while (tiles.length > count) {
      const tile = tiles.pop();
      visible.unobserve(tile);
      tile.remove();
    }
    while (tiles.length < count) {
      const tile = document.createElement('canvas');
      tile.width = 0;
      tile.style.height = 3*width+'px';
      tile.style.top = 3*width*tiles.length+'px';
      tile.setAttribute('aria-hidden','true');
      strip.append(tile);
      tiles.push(tile);
      visible.observe(tile);
    }
  }).observe(strip);

  function point(event) {
    const box = strip.getBoundingClientRect();
    const unit = 3 / box.width;
    const x = ((event.clientX-box.left)*unit - 1).toFixed(5);
    const t = ((event.clientY-box.top)*unit).toFixed(5);
    const s = x+','+t;
    strip.search = '?c='+s+'&w=3&pal=lagoon&pin='+s;
  }
  strip.addEventListener('pointermove', point);
  strip.addEventListener('pointerdown', point);
  strip.addEventListener('click', event => { if (event.detail) point(event); });
}
