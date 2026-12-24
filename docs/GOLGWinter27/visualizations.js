const blue = '#345e80', gold = '#b97932', pale = '#bbcfdb';
function add(svg, tag, attrs) {
  const el = document.createElementNS(svg.namespaceURI, tag);
  for (const [key,value] of Object.entries(attrs)) el.setAttribute(key,value);
  svg.append(el);
  return el;
}
function dot(svg, [cx,cy], r, fill) {
  return add(svg,'circle',{cx,cy,r,fill});
}
function trace(svg, points, stroke, width=1, fill='none') {
  return add(svg,'polyline',{points:points.join(' '),fill,stroke,'stroke-width':width,'stroke-linejoin':'round'});
}
function interactive(svg, update, key) {
  function move(e) {
    const {x,y} = new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse());
    update(x,y,e.type==='pointerdown');
  }
  svg.onpointerdown = e => { svg.setPointerCapture(e.pointerId); move(e); };
  svg.onpointermove = e => { if (svg.hasPointerCapture(e.pointerId)) move(e); };
  svg.onkeydown = e => {
    if (!e.key.startsWith('Arrow')) return;
    e.preventDefault();
    key(Number(e.key==='ArrowRight')-Number(e.key==='ArrowLeft'),Number(e.key==='ArrowDown')-Number(e.key==='ArrowUp'));
  };
}
function slider(svg, min, max, render, inset=18) {
  svg.setAttribute('aria-valuemin',min);
  svg.setAttribute('aria-valuemax',max);
  let value;
  function set(v) {
    const next=Math.max(min,Math.min(max,Math.round(v)));
    if (next===value) return;
    value=next;
    svg.setAttribute('aria-valuenow',value);
    svg.setAttribute('aria-valuetext',render(value));
  }
  interactive(svg,x=>set(min+(max-min)*(x-inset)/(320-2*inset)),(dx,dy)=>set(value+dx-dy));
  svg.addEventListener('keydown',e=>{
    if (e.key !== 'Home' && e.key !== 'End') return;
    e.preventDefault();
    set(e.key === 'Home' ? min : max);
  });
  return set;
}

// Put each prime at log p. The point above the middle of a window
// represents the sum over that whole window, e^x < p ≤ 3e^x.
function primeWindow() {
  const svg = document.querySelector('#prime-window');
  const start=2, end=7, width=Math.log(3);
  const limit=Math.floor(3*Math.exp(end));
  const composite=new Uint8Array(limit+1), primes=[], events=[];
  const unit=288/(end-start+width), half=unit*width/2;
  const X=t=>16+(t-start)*unit, Y=s=>39+360*(1.13-s);
  let sum=0;
  for (let p=2;p<=limit;p++) {
    if (composite[p]) continue;
    for (let k=p*p;k<=limit;k+=p) composite[k]=1;
    const t=Math.log(p);
    if (t<=start) continue;
    const weight=(p-1)*t/(p*p);
    primes.push(t);
    if (t-width<=start) sum+=weight;
    else events.push([t-width,weight]);
    if (t<=end) events.push([t,-weight]);
  }
  // Each entry or exit of a prime is a jump of the upper step function.
  events.sort(([a],[b])=>a-b);
  const steps=[[start,sum]];
  for (const [x,change] of events) {
    sum+=change;
    steps.push([x,sum]);
  }
  steps.push([end,sum]);
  let d='';
  for (const [x,s] of steps) {
    const u=(X(x)+half).toFixed(2), v=Y(s).toFixed(2);
    d+=d ? 'H'+u+'V'+v : 'M'+u+' '+v;
  }
  const level=Y(width);
  add(svg,'line',{x1:16,x2:304,y1:level,y2:level,stroke:gold,'stroke-width':1.6,'stroke-dasharray':'6 5'});
  add(svg,'path',{d,stroke:blue,'stroke-width':1.8,'stroke-linejoin':'round',fill:'none'});

  // Every stroke on the lower line is a prime, with equal log distances
  // representing equal ratios. Keep the window width fixed while dragging.
  const band=add(svg,'rect',{y:231,width:2*half,height:48,fill:'#f1e4d2'});
  const ticks=primes.map(t=>add(svg,'line',{x1:X(t),x2:X(t),y1:238,y2:272,stroke:blue,'stroke-width':1.15}));
  const guide=add(svg,'path',{stroke:gold,'stroke-width':1.25,fill:'none'});
  const point=dot(svg,[0,0],6.5,gold);
  point.setAttribute('stroke','var(--paper)');
  point.setAttribute('stroke-width',1.5);
  const select=slider(svg,100*start,100*end,value=>{
    const x=value/100, left=X(x), center=left+half, right=left+2*half;
    let lo=0, hi=steps.length;
    while (lo+1<hi) {
      const mid=(lo+hi)>>1;
      if (steps[mid][0]<=x) lo=mid;
      else hi=mid;
    }
    const s=steps[lo][1];
    let count=0;
    primes.forEach((t,i)=>{
      const inside=t>x && t<=x+width;
      if (inside) count++;
      ticks[i].setAttribute('stroke',inside ? gold : blue);
    });
    band.setAttribute('x',left);
    guide.setAttribute('d','M'+center+' '+Y(s)+'V219 M'+left+' 231V219H'+right+'V231');
    point.setAttribute('cx',center);
    point.setAttribute('cy',Y(s));
    return 'x = '+x.toFixed(2)+', '+count+' primes, sum '+s.toFixed(4)+', compared with log 3.';
  },16+half);
  select(315);
}
primeWindow();

// Rows of a nonsingular integer matrix with determinant 420.
const matrix = [
  '----+--+++', '+-+0+----+', '----0+0-0-', '+--000-+++', '0+0+++--+-',
  '-+-+00+---', '+--++---++', '+--+0-++0+', '+--+-+-+-0', '+0++------'
].map(row=>Array.from(row,c=>c==='-' ? -1 : Number(c==='+')));

function dependentRows(p) {
  const basis = [], lost = [];
  matrix.forEach((row,i)=>{
    const a = row.map(v=>(v+p)%p);
    for (let j=0;j<a.length;j++) {
      if (!a[j]) continue;
      if (!basis[j]) {
        let inverse=1;
        while ((a[j]*inverse)%p!==1) inverse++;
        basis[j]=a.map(v=>v*inverse%p);
        return;
      }
      const multiplier=a[j];
      for (let k=j;k<a.length;k++) a[k]=(a[k]-multiplier*basis[j][k]%p+p)%p;
    }
    lost.push(i);
  });
  return lost;
}

function rankDrops() {
  const svg = document.querySelector('#rank-drops');
  const primes = [2,3,5,7,11,13,17];
  const coord = i=>160+25*(i-4.5);
  const select = slider(svg,0,primes.length-1,index=>{
    const p=primes[index], lost=dependentRows(p);
    svg.replaceChildren();
    for (const i of lost) {
      add(svg,'rect',{x:30,y:coord(i)-11,width:260,height:22,fill:'#f1e4d2'});
      dot(svg,[311,coord(i)],4.3,gold);
    }
    for (const side of [-1,1]) {
      const x=160+side*140;
      trace(svg,[[x-side*10,31],[x,31],[x,289],[x-side*10,289]],blue,2.2);
    }
    matrix.forEach((row,i)=>{
      const color = lost.includes(i) ? gold : blue;
      row.forEach((n,j)=>{
        const at = [coord(j),coord(i)];
        if (!n) dot(svg,at,1.8,pale);
        else {
          const entry = dot(svg,at,6,n>0 ? color : 'var(--paper)');
          entry.setAttribute('stroke',color);
          entry.setAttribute('stroke-width',2);
        }
      });
    });
    return 'det M = 420  ·  Rank '+(10-lost.length)+' modulo '+p;
  });
  select(0);
}
rankDrops();

// Euler–Maclaurin through B2 for zeta(1/2 + it), 0 <= t <= 36.
function zeta(t) {
  const n=96;
  let x=0,y=0;
  for(let k=1;k<n;k++) {
    x+=Math.cos(t*Math.log(k))/Math.sqrt(k);
    y-=Math.sin(t*Math.log(k))/Math.sqrt(k);
  }
  const a=t*Math.log(n), u=Math.cos(a)/Math.sqrt(n), v=-Math.sin(a)/Math.sqrt(n);
  const re=-n*.5/(.25+t*t)+.5+.5/(12*n), im=-n*t/(.25+t*t)+t/(12*n);
  return [x+u*re-v*im,y+v*re+u*im];
}
const plot=document.querySelector('#zeta');
const curve=Array.from({length:1801},(_,i)=>zeta(i/50));
const xs=curve.map(p=>p[0]), ys=curve.map(p=>p[1]);
const scale=282/Math.max(Math.max(...xs)-Math.min(...xs),Math.max(...ys)-Math.min(...ys));
const ox=160-scale*(Math.max(...xs)+Math.min(...xs))/2;
const oy=160+scale*(Math.max(...ys)+Math.min(...ys))/2;
const path=curve.map(([x,y])=>[ox+x*scale,oy-y*scale]);
trace(plot,[[12,oy],[308,oy]],pale);
trace(plot,[[ox,12],[ox,308]],pale);
trace(plot,path,blue,2);
dot(plot,[ox,oy],4,blue);
const marker=dot(plot,path[0],6,gold);
let index;
function mark(i) {
  index=Math.max(0,Math.min(path.length-1,i));
  marker.setAttribute('cx',path[index][0]);
  marker.setAttribute('cy',path[index][1]);
  marker.replaceChildren();
  add(marker,'title',{}).textContent='ζ(½ + '+(index/50).toFixed(2)+'i)';
}
interactive(plot,(x,y)=>{
  const distances=path.map(([u,v])=>(x-u)**2+(y-v)**2);
  mark(distances.indexOf(Math.min(...distances)));
},(dx,dy)=>mark(index+dx*5-dy*50));
mark(1320);
