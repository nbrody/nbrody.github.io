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
const clamp = n => Math.max(18, Math.min(302,n));
const hull = document.querySelector('#hull');
const points = [[211,36],[103,44],[35,151],[87,260],[195,290],[284,186],[268,98],[180,115],[116,177],[199,211]];
let active = 0;
function drawHull() {
  hull.replaceChildren();
  const sorted = [...points].sort(([x,y],[u,v])=>x-u||y-v);
  function chain(list) {
    const line = [];
    for (const [x,y] of list) {
      while (line.length>1) {
        const [a,b]=line.at(-2), [c,d]=line.at(-1);
        if ((c-a)*(y-b)>(d-b)*(x-a)) break;
        line.pop();
      }
      line.push([x,y]);
    }
    return line.slice(0,-1);
  }
  const boundary = [...chain(sorted), ...chain(sorted.reverse())];
  trace(hull,[...boundary,boundary[0]],blue,2,'#dfebf1');
  points.forEach((p,i)=>{
    for (const q of points.slice(i+1)) trace(hull,[p,q],'#7193ac',.65);
  });
  points.forEach((p,i)=>dot(hull,p,i===active?7:4.6,i===active?gold:blue));
}
interactive(hull,(x,y,start)=>{
  if(start) {
    const distances=points.map(([u,v])=>Math.hypot(x-u,y-v));
    active=distances.indexOf(Math.min(...distances));
  }
  points[active]=[clamp(x),clamp(y)];
  drawHull();
},(dx,dy)=>{const [x,y]=points[active];points[active]=[clamp(x+dx*6),clamp(y+dy*6)];drawHull();});
drawHull();

// The path to a leaf specifies successive binary digits, least significant first.
const tree = document.querySelector('#adic');
let leaf = 49;
function drawTree() {
  tree.replaceChildren();
  function branch(parent,level,k) {
    const angle = 2*Math.PI*(k+.5)/2**level - Math.PI/2;
    const r = [0,37,75,106,127,140,149][level];
    const child=[160+r*Math.cos(angle),160+r*Math.sin(angle)];
    const selected = leaf >> (6-level) === k;
    const color=selected?gold:level<4?blue:'#7096ad';
    if(level) trace(tree,[parent,child],color,selected?3:2.6-level*.25);
    if(level<6) for(const bit of [0,1]) branch(child,level+1,2*k+bit);
    dot(tree,child,selected?5:5-level*.45,color);
  }
  branch(null,0,0);
}
interactive(tree,(x,y)=>{leaf=Math.floor(64*(Math.atan2(y-160,x-160)/(2*Math.PI)+1.25))%64;drawTree();},
  (dx,dy)=>{leaf=(leaf+dx+dy*8+64)%64;drawTree();});
drawTree();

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
