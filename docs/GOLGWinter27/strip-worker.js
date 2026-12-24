import {zeta, zerosBetween} from '../GeometryofLinearGroups/Arithmetic/Tools/Riemann/js/zeta.js';

// Lagoon palette from the explorer, indexed by arg ζ / (2π).
const stops = [
  [0,4,18,28], [.25,15,88,102], [.48,95,211,184],
  [.66,241,244,220], [.82,75,127,176], [1,4,18,28]
];
const palette = Array.from({length:1024}, (_, i) => {
  const phase = i/1024;
  const k = stops.findIndex(p => p[0] > phase);
  const a = stops[k-1], b = stops[k];
  return [1,2,3].map(c => a[c] + (b[c]-a[c])*(phase-a[0])/(b[0]-a[0]));
});

self.onmessage = ({data:{index,pixels}}) => {
  const top = index*9 + 8;
  const n = 6*Math.min(10, Math.max(4, Math.ceil(pixels/18)));
  const stride = 2*(n+1);
  const grid = new Float64Array(stride*(3*n+1));
  // Interpolate (s−1)ζ(s), whose removable singularity at 1 has value 1.
  for (let j=0; j<=3*n; j++) {
    const t = top-3*j/n;
    for (let i=0; i<=n; i++) {
      const x = 3*i/n-1, k = j*stride+2*i;
      if (x === 1 && t === 0) {
        grid[k] = 1;
        continue;
      }
      const [a,b] = zeta(x,t);
      grid[k] = (x-1)*a - t*b;
      grid[k+1] = (x-1)*b + t*a;
    }
  }
  const rgba = new Uint8ClampedArray(12*pixels*pixels);
  let p = 0;
  for (let y=0; y<3*pixels; y++) {
    const row = (y+.5)*n/pixels, j = Math.floor(row), dy = row-j;
    const t = top-3*row/n;
    for (let x=0; x<pixels; x++) {
      const col = (x+.5)*n/pixels, i = Math.floor(col), dx = col-i;
      const k = j*stride+2*i, h = k+stride;
      const a = (1-dy)*((1-dx)*grid[k]+dx*grid[k+2]) + dy*((1-dx)*grid[h]+dx*grid[h+2]);
      const b = (1-dy)*((1-dx)*grid[k+1]+dx*grid[k+3]) + dy*((1-dx)*grid[h+1]+dx*grid[h+3]);
      const u = 3*col/n-2;
      const phase = Math.atan2(b*u-a*t, a*u+b*t)/(2*Math.PI);
      const rgb = palette[Math.floor(1024*(phase+1))%1024];
      const logAbs = .5*Math.log((a*a+b*b)/(u*u+t*t));
      const level = logAbs*4/Math.PI;
      const shade = .78 + .22*(level-Math.floor(level));
      for (const channel of rgb) rgba[p++] = 10 + .94*shade*channel;
      rgba[p++] = 255;
    }
  }
  self.postMessage({index,pixels,rgba,zeros:zerosBetween(top-9,top)}, [rgba.buffer]);
};
