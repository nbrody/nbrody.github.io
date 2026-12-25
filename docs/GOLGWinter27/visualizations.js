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
  const width=Number(svg.getAttribute('viewBox').split(' ')[2]);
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
  interactive(svg,x=>set(min+(max-min)*(x-inset)/(width-2*inset)),(dx,dy)=>set(value+dx-dy));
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
    primes.push({t,weight});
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

  // Use the same scale vertically for a prime and horizontally for its
  // contribution to the total. Only the upper graph magnifies the error.
  const scale=245, base=269;
  const band=add(svg,'rect',{y:215,width:2*half,height:60,fill:'#f1e4d2'});
  const bars=primes.map(({t,weight})=>add(svg,'line',{
    x1:X(t),x2:X(t),y1:base-scale*weight,y2:base,stroke:blue,
    'stroke-width':Math.min(2.8,Math.max(.85,scale*weight/7))
  }));
  const total=add(svg,'g',{});
  const target=16+scale*width;
  trace(svg,[[target,282],[target,302]],gold,1.2).setAttribute('stroke-dasharray','3 2');
  const guide=add(svg,'path',{stroke:gold,'stroke-width':1.25,fill:'none'});
  const point=dot(svg,[0,0],6.5,gold);
  point.setAttribute('stroke','var(--paper)');
  point.setAttribute('stroke-width',1.5);
  const select=slider(svg,100*start,100*end,value=>{
    const x=value/100, left=X(x), center=left+half, right=left+2*half;
    let s=0, count=0;
    total.replaceChildren();
    primes.forEach(({t,weight},i)=>{
      const inside=t>x && t<=x+width;
      const bar=bars[i];
      const color=inside ? gold : blue;
      if (bar.getAttribute('stroke')!==color) bar.setAttribute('stroke',color);
      if (!inside) return;
      const length=scale*weight;
      const from=16+scale*s;
      add(total,'rect',{x:from,y:288,width:length,height:8,fill:gold});
      // Draw a fine joint over each seam, without changing the total length.
      if (count) trace(total,[[from,288],[from,296]],'var(--paper)',Math.min(1.2,length*.24));
      s+=weight;
      count++;
    });
    band.setAttribute('x',left);
    guide.setAttribute('d','M'+center+' '+Y(s)+'V207 M'+left+' 215V207H'+right+'V215');
    point.setAttribute('cx',center);
    point.setAttribute('cy',Y(s));
    return 'x = '+x.toFixed(2)+', '+count+' primes, sum '+s.toFixed(4)+', compared with log 3.';
  },16+half);
  select(315);
}
primeWindow();

// Each string is a column of M. Reduce these columns, keeping track of
// the original coefficients. A column reduced to zero gives Mv = 0.
const columns = [
  '----+--+++', '+-+0+----+', '----0+0-0-', '+--000-+++', '0+0+++--+-',
  '-+-+00+---', '+--++---++', '+--+0-++0+', '+--+-+-+-0', '+0++------'
].map(col=>Array.from(col,c=>c==='-' ? -1 : Number(c==='+')));

function columnRelations(p) {
  const basis=[], relations=[];
  const n=columns[0].length;
  columns.forEach((column,i)=>{
    const a=column.map(v=>(v+p)%p).concat(columns.map((_,k)=>Number(k===i)));
    for (let j=0;j<n;j++) {
      if (!a[j]) continue;
      if (!basis[j]) {
        let inverse=1;
        while (a[j]*inverse%p!==1) inverse++;
        basis[j]=a.map(v=>v*inverse%p);
        return;
      }
      const multiplier=a[j];
      for (let k=j;k<a.length;k++) a[k]=(a[k]-multiplier*basis[j][k]%p+p)%p;
    }
    relations.push({column:i,coefficients:a.slice(n)});
  });
  return relations;
}

function rankDrops() {
  const svg=document.querySelector('#rank-drops');
  const buttons=[...document.querySelectorAll('#prime-choice button')];
  const primes=buttons.map(button=>Number(button.value));
  const coord=i=>160+25*(i-4.5);

  for (const side of [-1,1]) {
    const x=146+side*133;
    trace(svg,[[x-side*10,31],[x,31],[x,289],[x-side*10,289]],blue,2.2);
  }
  columns.forEach((col,j)=>{
    const x=coord(j)-14;
    const g=add(svg,'g',{'data-column':j});
    add(g,'rect',{x:x-12.5,y:31,width:25,height:258,fill:'transparent'});
    col.forEach((n,i)=>{
      const at=[x,coord(i)];
      if (!n) dot(g,at,1.8,pale);
      else {
        const entry=dot(g,at,6,n>0?blue:'var(--paper)');
        if (n>0) entry.setAttribute('class','solid');
        entry.setAttribute('stroke',blue);
        entry.setAttribute('stroke-width',2);
      }
    });
  });
  const kernel=add(svg,'g',{id:'kernel-basis'});
  const select=slider(svg,0,primes.length-1,index=>{
    const p=primes[index];
    // Each dependent column supplies an independent relation. Keep the
    // previously displayed sparse vector first when the nullity is two.
    const vectors=columnRelations(p).map(r=>r.coefficients);
    const size=v=>v.filter(Boolean).length;
    vectors.sort((a,b)=>size(a)-size(b));
    buttons.forEach((button,i)=>button.setAttribute('aria-pressed',String(index===i)));
    kernel.replaceChildren();
    for (const side of [-1,1]) {
      const x=317+side*(vectors.length===2?28:23);
      trace(kernel,[[x-side*8,31],[x,31],[x,289],[x-side*8,289]],gold,2.2);
    }
    vectors.forEach((v,j)=>{
      const g=add(kernel,'g',{'data-vector':j});
      const x=317+22*(j-(vectors.length-1)/2);
      v.forEach((value,i)=>{
        add(g,'text',{x,y:coord(i)+7,'text-anchor':'middle','data-column':i,
          'font-family':'KaTeX_Main,serif','font-size':22,fill:value?'#995b1c':'#837c6e'}).textContent=value;
      });
    });
    return 'det M = 420 · Rank '+(columns.length-vectors.length)+' modulo '+p+
      '. Kernel basis: '+vectors.map(v=>'('+v.join(', ')+')').join(' and ')+'.';
  });
  buttons.forEach((button,i)=>button.addEventListener('click',()=>select(i)));
  function highlight(column) {
    svg.querySelectorAll('[data-column]').forEach(el=>el.classList.toggle('matched',el.dataset.column===column));
  }
  svg.addEventListener('pointerover',e=>highlight(e.target.closest('[data-column]')?.dataset.column));
  svg.addEventListener('pointerleave',()=>highlight(null));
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
// One height t identifies both the input on the strip and its image under ζ.
const strip=document.querySelector('#zeta-strip');
const pin=document.createElement('span');
pin.id='zeta-pin';
pin.setAttribute('aria-hidden','true');
strip.append(pin);
const marker=dot(plot,path[0],7,gold);
marker.setAttribute('stroke','var(--paper)');
marker.setAttribute('stroke-width',1.2);
const tooltip=add(marker,'title',{});
const maxT=(path.length-1)/50;
let height;
function positionPin() {
  // The strip covers three units of real part, starting at t=0 at the top.
  pin.style.top=height*strip.getBoundingClientRect().width/3+'px';
}
function mark(t) {
  height=Math.max(0,Math.min(maxT,t));
  const [re,im]=zeta(height);
  marker.setAttribute('cx',ox+scale*re);
  marker.setAttribute('cy',oy-scale*im);
  tooltip.textContent='ζ(½ + '+height.toFixed(3)+'i)';
  plot.setAttribute('aria-valuenow',height.toFixed(5));
  plot.setAttribute('aria-valuetext',tooltip.textContent);
  positionPin();
}
interactive(plot,(x,y,down)=>{
  // Project onto a segment. At a crossing prefer the branch being traced.
  let best=Infinity, t=height;
  for (let i=1;i<path.length;i++) {
    const [a,b]=path[i-1], dx=path[i][0]-a, dy=path[i][1]-b;
    const u=Math.max(0,Math.min(1,((x-a)*dx+(y-b)*dy)/(dx*dx+dy*dy)));
    const next=(i-1+u)/50;
    const distance=(x-a-u*dx)**2+(y-b-u*dy)**2;
    const score=distance+(down?0:Math.min(9,4*(next-height)**2));
    if (score<best) { best=score; t=next; }
  }
  mark(t);
},(dx,dy)=>mark(height+dx*.1-dy));
plot.addEventListener('keydown',e=>{
  if (e.key!=='Home' && e.key!=='End') return;
  e.preventDefault();
  mark(e.key==='Home'?0:maxT);
});

// Drag the pin, or move along the center of the strip with a mouse.
// An ordinary click still opens the explorer at the clicked coordinate.
let drag=null, moved=false;
strip.addEventListener('pointerdown',e=>{
  moved=false;
  if (e.button!==0 || e.target!==pin) return;
  drag={id:e.pointerId,y:e.clientY};
  pin.setPointerCapture(e.pointerId);
});
strip.addEventListener('dragstart',e=>{ if (drag) e.preventDefault(); });
strip.addEventListener('pointermove',e=>{
  const box=strip.getBoundingClientRect();
  const t=3*(e.clientY-box.top)/box.width;
  if (drag && e.pointerId===drag.id) {
    if (Math.abs(e.clientY-drag.y)>3) moved=true;
    if (moved) mark(t);
  } else if (!drag && e.pointerType==='mouse' && !e.buttons &&
             Math.abs(e.clientX-box.left-box.width/2)<=9 && t>=0 && t<=maxT) {
    mark(t);
  }
});
pin.addEventListener('lostpointercapture',()=>{drag=null;});
strip.addEventListener('click',e=>{
  if (moved && e.detail) e.preventDefault();
  moved=false;
});

// Start beside the figure, then preserve the selected height across resizes.
const bounds=plot.getBoundingClientRect(), box=strip.getBoundingClientRect();
mark(Math.min(26.4,3*(bounds.top+bounds.height/2-box.top)/box.width));
if (window.ResizeObserver) new ResizeObserver(positionPin).observe(strip);
