/**
 * All ordinary buildings of a city: real footprints and heights, extruded into merged 192 m chunks.
 * One material draws every facade; windows, frames, brick, siding and storefronts come from the shader,
 * driven by per-vertex style parameters (see STYLES). Landmarks replace individual footprints.
 */
import * as THREE from 'three';
import { regionAt } from './regions.js';
import { plainMaterial } from './depth.js';
import { decodeLine, hash, rng, ringArea, SpatialIndex, pointInRing } from './data.js';

/**
 * Wall styles. win: [width fraction of bay, height fraction of floor, sill fraction, arch 0..1]
 * mull: [columns, rows, frame meters, shutters 0/1]; wall: [pattern, scale, roughness, glass tint 0..1]
 * pattern: 0 stucco, 1 brick, 2 horizontal siding, 3 ashlar stone, 4 concrete panels, 5 glass curtain wall, 6 shingles, 7 board and batten
 * bay: bay width in meters; floor: story height; shop: glazed ground floor on street-facing commercial buildings.
 * shopWin: [width, height, sill, arch] of the glazed opening (default [.9, .66, .12, 0]); awning: 0 for none, or a color.
 */
export const STYLES = {
    stucco:    { win: [.36, .46, .32, 0], mull: [2, 1, .07, 0], wall: [0, 1, .95, .25], bay: 3.2, floor: 3.1, trim: '#efe9dc' },
    siding:    { win: [.36, .48, .3, 0],  mull: [1, 2, .1, 0],  wall: [2, .16, .85, .2], bay: 2.9, floor: 2.9, trim: '#f4f2ec' },
    victorian: { win: [.3, .62, .2, .15], mull: [1, 2, .12, 0], wall: [2, .12, .8, .2], bay: 2.1, floor: 3.4, trim: '#fbf8ef' },
    shingle:   { win: [.36, .46, .32, 0], mull: [2, 2, .08, 0], wall: [6, .2, .95, .2], bay: 3, floor: 2.9, trim: '#e8e2d2' },
    brick:     { win: [.42, .56, .24, 0], mull: [1, 2, .07, 0], wall: [1, 1, .92, .25], bay: 2.7, floor: 3.3, trim: '#d8d2c4' },
    brickArch: { win: [.42, .62, .2, .6], mull: [1, 2, .08, 0], wall: [1, 1, .92, .25], bay: 2.8, floor: 3.8, trim: '#cfc7b4' },
    stone:     { win: [.4, .6, .22, 0],   mull: [2, 3, .07, 0], wall: [3, 1, .9, .25], bay: 2.8, floor: 3.8, trim: '#c9c5b8' },
    stoneArch: { win: [.42, .66, .18, .9], mull: [2, 3, .07, 0], wall: [3, 1, .9, .25], bay: 3.1, floor: 4.2, trim: '#d6d1c2' },
    concrete:  { win: [.74, .44, .34, 0], mull: [3, 1, .06, 0], wall: [4, 1, .92, .3], bay: 3.8, floor: 3.6, trim: '#8f8d86' },
    office:    { win: [.86, .56, .28, 0], mull: [2, 1, .06, 0], wall: [4, 1, .8, .5], bay: 3.2, floor: 3.7, trim: '#6f7476' },
    glass:     { win: [.96, .93, .035, 0], mull: [1, 1, .05, 0], wall: [5, 1, .3, 1], bay: 1.6, floor: 3.8, trim: '#5d6a72' },
    retail:    { win: [.5, .4, .36, 0],   mull: [2, 1, .07, 0], wall: [0, 1, .95, .3], bay: 3.6, floor: 3.8, trim: '#dcd6c8', shop: true },
    warehouse: { win: [.4, .16, .7, 0],   mull: [3, 1, .06, 0], wall: [7, .3, .7, .2], bay: 5.5, floor: 5.5, trim: '#9c9a92' },
    spanish:   { win: [.34, .5, .28, .55], mull: [2, 2, .06, 0], wall: [0, 1, .97, .2], bay: 3.3, floor: 3.4, trim: '#5a4130' },
    dormer:    { win: [.74, .8, .07, 0],  mull: [1, 2, .07, 0], wall: [0, 1, .95, .1], bay: 1.3, floor: 1.9, trim: '#dcd8cc' },
    blank:     { win: [0, 0, 0, 0],       mull: [1, 1, .05, 0], wall: [0, 1, .95, 0], bay: 4, floor: 3, trim: '#cccccc' },
};
/** Roof coverings, selected by b.roofCover. */
export const ROOFS = { shingle: 0, tile: 1, metal: 2, gravel: 3, membrane: 4, slate: 5, wood: 6, copper: 7 };
const STYLE_NAMES = Object.keys(STYLES), MAXS = 32;

/** `extra` adds a city's own styles; there is room for 32 in all, and naming a built-in style null frees its place. */
export function buildingMaterial(extra = {}) {
    const all = Object.fromEntries(Object.entries({ ...STYLES, ...extra }).filter(([, s]) => s)), names = Object.keys(all); if (names.length > MAXS) throw new Error('Too many facade styles');
    const v4 = k => { const a = Array.from({ length: MAXS }, () => new THREE.Vector4()); names.forEach((n, i) => a[i].fromArray(k(all[n]))); return a; };
    const trim = Array.from({ length: MAXS }, () => new THREE.Color()); names.forEach((n, i) => trim[i].set(all[n].trim || '#ddd'));
    const awn = Array.from({ length: MAXS }, (_, i) => { const a = all[names[i]]?.awning, c = new THREE.Color(typeof a === 'string' ? a : '#000'); return new THREE.Vector4(c.r, c.g, c.b, a === 0 ? 0 : typeof a === 'string' ? 2 : 1); });
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9, metalness: 0, side: THREE.DoubleSide, shadowSide: THREE.DoubleSide, envMapIntensity: .7 });
    m.userData = { index: new Map(names.map((n, i) => [n, i])), styles: all };
    m.onBeforeCompile = s => {
        Object.assign(s.uniforms, { uWin: { value: v4(q => q.win) }, uMull: { value: v4(q => q.mull) }, uWall: { value: v4(q => q.wall) }, uTrim: { value: trim }, uShop: { value: v4(q => q.shopWin || [.9, .66, .12, 0]) }, uAwning: { value: awn } });
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aA;attribute vec4 aB;varying vec4 vA;varying vec4 vB;varying vec3 vWp;varying vec3 vWn;')
            .replace('#include <begin_vertex>', '#include <begin_vertex>\nvA=aA;vB=aB;vWp=(modelMatrix*vec4(position,1.0)).xyz;vWn=normalize(mat3(modelMatrix)*normal);');
        s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
            varying vec4 vA;varying vec4 vB;varying vec3 vWp;varying vec3 vWn;uniform vec4 uWin[${MAXS}];uniform vec4 uMull[${MAXS}];uniform vec4 uWall[${MAXS}];uniform vec3 uTrim[${MAXS}];uniform vec4 uShop[${MAXS}];uniform vec4 uAwning[${MAXS}];
            float h12(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
            float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h12(i),h12(i+vec2(1,0)),f.x),mix(h12(i+vec2(0,1)),h12(i+vec2(1,1)),f.x),f.y);}
            float bx(vec2 p,vec2 lo,vec2 hi,vec2 w){vec2 a=smoothstep(lo-w,lo+w,p)*(1.-smoothstep(hi-w,hi+w,p));return a.x*a.y;}
            float gRough,gGlass;`)
            .replace('#include <color_fragment>', `#include <color_fragment>
            { gRough=.92;gGlass=0.; vec3 base=diffuseColor.rgb; float seed=vB.y; int si=int(vB.x+.5);
              float dist=length(vWp-cameraPosition), fade=1.-smoothstep(60.,260.,dist);
              if(vB.x<-.5){ /* roofs: aA.xy = meters across/up the slope */
                float k=-vB.x-1.; vec2 p=vA.xy; vec2 w=fwidth(p)+1e-4; float d;
                if(k<.5||k>4.5&&k<6.5){ float rw=k>5.5?.16:.14; vec2 q=vec2(p.x/.3+floor(p.y/rw)*.5,p.y/rw); d=(h12(floor(q)+seed)-.5)*.3; float e=smoothstep(.0,.18+w.y/rw,fract(q.y)); base*=1.+fade*(d+(e-1.)*.3); }
                else if(k<1.5){ float x=p.x/.24; float r=abs(fract(x)-.5)*2.; float y=fract(p.y/.38+floor(x)*.17); base*=1.+fade*((r-.5)*.75+(y<.12?-.25:0.)+(h12(floor(vec2(x,p.y/.38))+seed)-.5)*.38); }
                else if(k<2.5||k>6.5){ float r=abs(fract(p.x/.5)-.5)*2.; base*=1.+fade*(smoothstep(.86,.97,r)*.4-.08); gRough=k>6.5?.7:.5; }
                else if(k<3.5){ base*=1.+fade*(h12(floor(p*22.))-.5)*.4+(vn(p*.35+seed)-.5)*.25; }
                else { base*=1.+(vn(p*.3+seed)-.5)*.22; float r=fract(p.x/2.); base*=1.-fade*.16*step(r,.02); }
                base*=1.+(vn(p*.8+seed*7.)-.5)*.16;
              } else {
                vec4 W=uWin[si],M=uMull[si],Q=uWall[si]; vec3 trim=uTrim[si]; float bayW=vA.z,wallH=vA.w,fh=vB.z,flag=vB.w; float u=vA.x,v=vA.y; vec2 mp=vec2(u*bayW,v); vec2 pw=fwidth(mp)+1e-4;
                float pat=Q.x; float f1=1.-smoothstep(.25,.8,pw.y/.1);
                if(pat<.5) base*=1.+(vn(mp*9.)-.5)*.09*fade+(vn(mp*.7+seed*13.)-.5)*.1;
                else if(pat<1.5){ vec2 b=vec2(.225,.075)*max(Q.y,.2); vec2 q=mp/b; q.x+=mod(floor(q.y),2.)*.5; vec2 g=fract(q); float mo=1.-bx(g,vec2(.05,.12),vec2(.95,.88),pw/b); float bs=(h12(floor(q)+seed)-.5)*.34; base=mix(base,mix(base*(1.+bs),mix(base*1.25,vec3(.55,.52,.47),.35),mo*.6),f1*fade); }
                else if(pat<2.5){ float y=fract(v/Q.y); base*=1.-fade*f1*.34*(1.-smoothstep(0.,.16,y)); }
                else if(pat<3.5){ vec2 b=vec2(.95,.42)*max(Q.y,.2); vec2 q=mp/b; q.x+=mod(floor(q.y),2.)*.5; vec2 g=fract(q); float mo=1.-bx(g,vec2(.015,.03),vec2(.985,.97),pw/b); base*=1.+(h12(floor(q)+seed)-.5)*.2*fade-mo*.32*fade+(vn(mp*5.)-.5)*.12*fade; }
                else if(pat<4.5){ float l=1.-smoothstep(0.,.03+pw.y,abs(fract(v/fh)-.02)*fh); base*=1.-.16*l*fade+(vn(mp*vec2(1.4,.35)+seed*5.)-.5)*.14; }
                else if(pat>5.5&&pat<6.5){ vec2 q=vec2(u*bayW/.15,v/Q.y); q.x+=h12(vec2(floor(q.y),seed))*3.; base*=1.+fade*f1*((h12(floor(q))-.5)*.34-.3*(1.-smoothstep(0.,.16,fract(q.y)))); }
                else if(pat>6.5){ float r=abs(fract(u*bayW/Q.y)-.5)*2.; base*=1.-fade*.26*smoothstep(.82,.95,r); }
                base*=mix(.8,1.,smoothstep(0.,1.1,v)); base*=1.-.12*smoothstep(.0,1.,vn(vec2(mp.x*2.2,v*.12)+seed))*smoothstep(wallH-2.5,wallH,v);
                float gh=flag>.5?max(fh,3.9):fh; float fl=v<gh?0.:1.+floor((v-gh)/fh); float vy=v<gh?v/gh:fract((v-gh)/fh); float hh=v<gh?gh:fh;
                float topOk=step(v<gh?gh:gh+(fl)*fh, wallH+.35+ (v<gh?0.:0.));
                vec2 cell=vec2(fract(u),vy); float bay=floor(u); float rnd=h12(vec2(bay+seed*91.,fl*7.3+seed*17.));
                bool shop=flag>.5&&v<gh; vec2 lo=vec2(.5-W.x*.5,W.z),hi=vec2(.5+W.x*.5,W.z+W.y); vec4 SW=uShop[si]; if(shop){lo=vec2(.5-SW.x*.5,SW.z);hi=vec2(.5+SW.x*.5,SW.z+SW.y);}
                bool door=!shop&&flag>-.5&&v<gh&&bay==floor(fract(seed*37.7)*max(1.,vB.w<0.?1.:3.))&&W.x>0.; if(door){float dw=min(.42,1.05/bayW);lo=vec2(.5-dw,.02);hi=vec2(.5+dw,min(.84,2.3/hh));}
                vec2 cs=vec2(bayW,hh),aw=pw/cs; float on=W.x>0.?topOk:0.; float ar=shop?SW.w:door?0.:W.w;
                float in0=bx(cell,lo,hi,aw); if(ar>0.){float r=(hi.x-lo.x)*.5*cs.x; float cy=hi.y*cs.y-r*ar; vec2 q=vec2((cell.x-.5)*cs.x,(cell.y*cs.y-cy)/max(ar,.05)); if(q.y>0.) in0*=1.-smoothstep(r-pw.x*1.5,r+pw.x*1.5,length(q));}
                vec2 fr=vec2(M.z*1.6)/cs; float outer=bx(cell,lo-fr,hi+fr,aw); if(ar>0.&&cell.y>hi.y-.02) outer=in0;
                if(pat>4.5&&pat<5.5) outer=1.;
                base=mix(base,trim,outer*on*.92); if(!shop&&!door){float sill=bx(cell,vec2(lo.x-.04,lo.y-.045),vec2(hi.x+.04,lo.y),aw);base=mix(base,trim*1.04,sill*on*(pat>4.5&&pat<5.5?0.:1.));}
                if(M.w>.5&&!shop&&!door){float sh=bx(cell,vec2(lo.x-.17,lo.y),vec2(lo.x-.03,hi.y),aw)+bx(cell,vec2(hi.x+.03,lo.y),vec2(hi.x+.17,hi.y),aw);base=mix(base,trim*.55*(.85+.15*step(.5,fract(v*14.))),clamp(sh,0.,1.)*on);}
                float g=in0*on; if(g>.001){
                  vec2 gc=(cell-lo)/(hi-lo); vec2 mm=door?vec2(1.,1.):shop?vec2(max(1.,floor(bayW/1.6)),1.):M.xy; vec2 gm=fract(gc*mm); vec2 md=min(gm,1.-gm)*(hi-lo)*cs/mm; float bar=1.-smoothstep(M.z*.35,M.z*.35+max(pw.x,pw.y),min(md.x,md.y)); bar*=1.-smoothstep(120.,400.,dist);
                  vec3 vd=normalize(vWp-cameraPosition), rf=reflect(vd,normalize(vWn)); float fres=.05+.75*pow(1.-abs(dot(vd,normalize(vWn))),3.5);
                  vec3 sky=mix(vec3(.4,.46,.5),vec3(.15,.26,.42),clamp(rf.y*1.6,0.,1.)); sky=mix(vec3(.25,.25,.23),sky,smoothstep(-.12,.1,rf.y+ (vn(vWp.xz*.05+rf.xz*3.)-.5)*.16));
                  float curt=step(.55,rnd)*step(gc.y,1.)*smoothstep(1.-fract(rnd*7.),1.-fract(rnd*7.)+.02,gc.y); vec3 room=mix(vec3(.045,.05,.058),vec3(.36,.33,.28),curt*.55*(1.-Q.w)); if(shop){                                   // look into a room behind the glass: box intersection in wall coordinates
                    vec3 wn=normalize(vWn), wt=normalize(vec3(-wn.z,0.,wn.x)); vec3 rd=vec3(dot(vd,wt),vd.y,max(.02,-dot(vd,wn))), ro=vec3(cell.x*bayW,v,0.); vec3 sz=vec3(bayW,gh,4.6);
                    vec3 tt=vec3(((rd.x>0.?sz.x:0.)-ro.x)/(abs(rd.x)<1e-3?(rd.x>0.?1e-3:-1e-3):rd.x),((rd.y>0.?sz.y:0.)-ro.y)/(abs(rd.y)<1e-3?(rd.y>0.?1e-3:-1e-3):rd.y),sz.z/rd.z); float t=min(tt.x,min(tt.y,tt.z)); vec3 q=ro+rd*t; float dim=exp(-q.z*.2);
                    vec3 paintC=mix(vec3(.5,.43,.34),vec3(.42,.46,.47),fract(seed*7.7)); paintC=mix(paintC,vec3(.36,.2,.15),step(.8,fract(seed*17.3)));
                    if(t==tt.y) room=rd.y>0.?mix(vec3(.4,.38,.34),vec3(2.2,1.9,1.45),step(.8,fract(q.z*.62))*step(.3,fract(q.x/bayW*2.))*step(fract(q.x/bayW*2.),.7)):vec3(.2,.15,.11);
                    else { vec2 sc=t==tt.z?q.xy:q.zy; float row=floor(sc.y/.44), it=h12(vec2(floor(sc.x/.23)+row*7.,row+seed*91.)); vec3 goods=mix(mix(vec3(.6,.52,.4),vec3(.2,.24,.27),step(.5,h12(vec2(it,1.)))),mix(vec3(.45,.14,.1),vec3(.72,.7,.64),step(.5,h12(vec2(it,3.)))),step(.55,h12(vec2(it,2.))))*(.5+.6*it);
                      float kind=fract(seed*23.1+floor(bay/3.)*.37), fade=1.-smoothstep(25.,60.,dist), on2=step(sc.y,2.2)*step(.16,fract(sc.y/.44))*step(fract(sc.y/.44),.35+.55*it);
                      if(kind<.45) room=mix(paintC*(sc.y<2.2?.6:1.),goods,on2*fade);          /* shelves of goods */
                      else { room=paintC*mix(.5,1.,step(1.05,sc.y)); vec2 pc=vec2(fract(sc.x/1.5),sc.y); float fr=bx(pc,vec2(.2,1.45),vec2(.8,2.25),vec2(.01)), pin=bx(pc,vec2(.24,1.5),vec2(.76,2.2),vec2(.01)); room=mix(room,vec3(.08,.06,.05),fr*fade); room=mix(room,mix(vec3(.62,.6,.52),vec3(.2,.32,.36),h12(vec2(floor(sc.x/1.5),seed*50.))),pin*fade); } /* paneling and pictures */ }
                    room*=dim*vec3(.86,.76,.62); fres*=.7; }
                  if(door&&!shop){room=mix(trim*.45,vec3(.22,.13,.08),step(.5,fract(seed*53.)));fres*=.2;}
                  float refl=clamp(fres+(shop?.04:Q.w*.36),0.,.85); if(door&&!shop) refl=.03; vec3 gl=mix(room,sky,refl);
                  gl*=1.-.55*(1.-smoothstep(0.,.16,(1.-gc.y)*(hi.y-lo.y)*cs.y))*(pat>4.5&&pat<5.5?.25:1.); gl*=1.-.3*(1.-smoothstep(0.,.1,min(gc.x,1.-gc.x)*(hi.x-lo.x)*cs.x))*(pat>4.5&&pat<5.5?0.:1.);
                  gl=mix(gl,trim*.9,bar*.92); base=mix(base,gl,g); gRough=mix(gRough,door||shop?.6:.22,g*(1.-bar)); gGlass=g*(1.-bar)*(shop?.35:1.);
                }
                vec4 AW=uAwning[si]; if(shop&&AW.w>.5){float aw2=bx(vec2(cell.x,cell.y),vec2(0.,.8),vec2(1.,.93),aw);base=mix(base,AW.w>1.5?AW.rgb:mix(vec3(.16,.2,.22),vec3(.45,.13,.1),fract(seed*11.3)),aw2*.75);}
              } diffuseColor.rgb=max(base,0.); }`)
            // Meshes carry true outward normals whatever their winding, so the two-sided flip must not touch them.
            .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal=normalize(vNormal);')
            .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gRough;')
            .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*gGlass*.12;');
    };
    m.customProgramCacheKey = () => 'city-buildings'; return plainMaterial(m);
}

/** Growable attribute buffers for one chunk. */
class Mesher {
    constructor() { this.p = []; this.n = []; this.c = []; this.a = []; this.b = []; this.i = []; this.fine = []; this.detail = false; this.count = 0; }
    vert(x, y, z, nx, ny, nz, c, a0, a1, a2, a3, b0, b1, b2, b3) { this.p.push(x, y, z); this.n.push(nx, ny, nz); this.c.push(c[0], c[1], c[2]); this.a.push(a0, a1, a2, a3); this.b.push(b0, b1, b2, b3); return this.count++; }
    tri(a, b, c) { (this.detail ? this.fine : this.i).push(a, b, c); }
    /** Trim, parapets, chimneys and roof units come last in the index so distant chunks can leave them out. */
    build() {
        const coarse = this.i.length; for (const k of this.fine) this.i.push(k); const g = new THREE.BufferGeometry(), F = (a, n) => new THREE.BufferAttribute(new Float32Array(a), n);
        g.setAttribute('position', F(this.p, 3)); g.setAttribute('normal', F(this.n, 3)); g.setAttribute('color', F(this.c, 3)); g.setAttribute('aA', F(this.a, 4)); g.setAttribute('aB', F(this.b, 4)); g.setIndex(this.count > 65535 ? new THREE.BufferAttribute(new Uint32Array(this.i), 1) : new THREE.BufferAttribute(new Uint16Array(this.i), 1)); g.computeBoundingSphere(); g.userData = { coarse, all: this.i.length }; return g;
    }
}
const _c = new THREE.Color(); const lin = c => { if (Array.isArray(c)) return c; _c.set(c); return [_c.r, _c.g, _c.b]; };
const shade = (c, k) => [c[0] * k, c[1] * k, c[2] * k];

/** Default look, used when the city's own `building` function returns nothing for a field. */
export function defaultLook(b, r) {
    const res = /^(house|detached|residential|bungalow|semidetached_house|terrace|cabin|farm|yes|static_caravan)$/.test(b.k) && b.a < 420, small = /^(garage|garages|shed|carport|hut)$/.test(b.k) || b.a < 45, h = b.t - b.y;
    const pal = ['#e9e0cc', '#d9d0bd', '#d2d2c8', '#e4d5b8', '#bfc4b4', '#d6bf9e', '#cbc8bf', '#efe9dc', '#aeb5b0', '#cfae90', '#c9b79a', '#b7a58c'];
    if (res || small) return { style: small && b.a < 45 ? 'blank' : r() < .5 ? 'siding' : 'stucco', color: pal[r() * pal.length | 0], roof: b.R ? (r() < .7 ? 'gable' : 'hip') : 'flat', roofCover: 'shingle' };
    if (/retail|commercial|supermarket|kiosk/.test(b.k)) return { style: 'retail', color: pal[r() * pal.length | 0], roof: 'flat', roofCover: 'membrane' };
    if (/industrial|warehouse|hangar/.test(b.k)) return { style: 'warehouse', color: '#c5c3bb', roof: 'flat', roofCover: 'metal' };
    if (h > 26) return { style: r() < .5 ? 'glass' : 'office', color: '#b9bcbb', roof: 'flat', roofCover: 'gravel' };
    return { style: h > 11 ? 'concrete' : 'stucco', color: pal[r() * pal.length | 0], roof: b.R && b.a < 500 ? 'hip' : 'flat', roofCover: b.a > 400 ? 'membrane' : 'shingle' };
}

export class Buildings {
    constructor(world, list) {
        this.world = world; this.group = new THREE.Group(); this.group.name = 'buildings'; this.material = buildingMaterial(world.config.styles); this.chunks = new Map(); this.CH = 288;
        this.index = new SpatialIndex(24); this.byId = new Map();
        for (const b of list) {
            b.p = decodeLine(b.p); b.h = (b.h || []).map(decodeLine); if (ringArea(b.p) < 0) reverse(b.p); for (const h of b.h) if (ringArea(h) > 0) reverse(h); this.byId.set(b.i, b);
        }
        this.list = list; const drop = world.replaced;
        for (const b of list) {
            if (drop.has(b.i) || drop.has(b.i.split('.')[0])) { b.gone = true; continue; }
            if (b.hasParts) { b.solid = false; continue; }
            const x = (b.p[0] + b.p[(b.p.length >> 2) * 2]) / 2, z = (b.p[1] + b.p[(b.p.length >> 2) * 2 + 1]) / 2, k = `${Math.floor(x / this.CH)},${Math.floor(z / this.CH)}`;
            let c = this.chunks.get(k); if (!c) { c = { k, x: (Math.floor(x / this.CH) + .5) * this.CH, z: (Math.floor(z / this.CH) + .5) * this.CH, list: [] }; this.chunks.set(k, c); } c.list.push(b); this.index.addLine(b, b.p, .5);
        }
        this.todo = [];
        this.deferred = new Map();
        for (const chunk of this.chunks.values()) {
            if (!world.config.regions) { this.todo.push(chunk); continue; }
            const { id } = regionAt(world.config.regions, chunk.x, chunk.z);
            if (!this.deferred.has(id)) this.deferred.set(id, []);
            this.deferred.get(id).push(chunk);
        }
    }
    activate(id) {
        const chunks = this.deferred.get(id);
        if (!chunks) return;
        this.world.config.buildingDetails?.(this.world, chunks.flatMap(chunk => chunk.list));
        this.todo.push(...chunks);
        this.deferred.delete(id);
    }
    /** The ordinary building standing at a point. */
    at(x, z) { for (const b of this.index.cellAt(x, z)) if (inside(b, x, z)) return b; return null; }
    /** Resolve a building's look once; deterministic in its map id. */
    look(b) {
        if (b.look) return b.look; const r = rng(hash(b.i)), d = defaultLook(b, r), o = this.world.config.building?.(b, r, this.world) || {}; const T = b.T || {};
        const L = { ...d, ...o }; if (T['building:colour'] && !o.color && valid(T['building:colour'])) L.color = T['building:colour']; if (T['roof:colour'] && !o.roofColor && valid(T['roof:colour'])) L.roofColor = T['roof:colour'];
        const s = T['roof:shape']; if (s && !o.roof) L.roof = /gabled|saltbox|gambrel/.test(s) ? 'gable' : /mansard/.test(s) ? 'mansard' : /hip|pyramid|half/.test(s) ? 'hip' : /flat/.test(s) ? 'flat' : L.roof;
        if (L.roof === 'mansard') { if (b.m || b.h.length || b.t - b.y < 6) L.roof = 'flat'; } else { if (!b.R && L.roof !== 'flat') L.roof = 'flat'; if (b.m || b.part) L.roof = s && b.R ? L.roof : 'flat'; }
        if (b.shops) L.shop ??= true; L.st = this.material.userData.index.get(L.style) ?? 0; L.S = this.material.userData.styles[L.style] || STYLES.stucco; L.seed = r(); L.color = lin(L.color); L.trueRoof = '#' + b.rc; L.r = r; return b.look = L;
    }
    /** Build a few chunks per call, nearest first. Returns true when the whole city is up. */
    step(cam, budget = 6) {
        if (!this.todo.length) return true; const t0 = performance.now();
        for (const c of this.todo) c.d = Math.hypot(c.x - cam.x, c.z - cam.z); this.todo.sort((a, b) => b.d - a.d);
        while (this.todo.length && performance.now() - t0 < budget) {
            const c = this.todo.pop(), M = new Mesher(); for (const b of c.list) try { this.emit(M, b); } catch (e) { console.warn('Building skipped', b.i, e); }
            if (M.count) { const mesh = new THREE.Mesh(M.build(), this.material); mesh.castShadow = mesh.receiveShadow = true; mesh.userData.noCollision = true; mesh.matrixAutoUpdate = false; c.mesh = mesh; this.group.add(mesh); }
        }
        return !this.todo.length;
    }
    /** Vertical walls of one ring. On the outer ring the look's `wall` function may restyle single walls. */
    ringWalls(M, p, y0, y1, L, b, outer) {
        const n = p.length / 2, h = y1 - y0, area = b.a, all = this.material.userData, blank = all.index.get('blank');
        for (let i = 0; i < n; i++) {
            const j = (i + 1) % n, ax = p[2 * i], az = p[2 * i + 1], bx = p[2 * j], bz = p[2 * j + 1], w = Math.hypot(bx - ax, bz - az); if (w < .05) continue;
            const o = outer && L.wall?.(i, ax, az, bx, bz, w) || null, S = o?.style ? all.styles[o.style] || L.S : L.S, col = o?.color ? lin(o.color) : L.color, own = o?.style ? all.index.get(o.style) ?? L.st : L.st, floor = o?.floor || L.floor || S.floor, shop = (o?.shop ?? L.shop ?? !!S.shop) && !b.m;
            const nx = (bz - az) / w, nz = -(bx - ax) / w, flag = b.m ? -1 : shop && w > 2 && this.world.streetInFront?.((ax + bx) / 2, (az + bz) / 2, nx, nz) ? 1 : (o?.door ?? L.door) === false ? -1 : 0, bays = w < 1.5 ? 0 : Math.max(1, Math.round(w / S.bay)), bw = bays ? w / bays : 1, st = bays && area > 14 && h > 2.4 ? own : blank, v = -(b.y0 ?? y0);
            const k = M.vert(ax, y0, az, nx, 0, nz, col, 0, v + y0, bw, h, st, L.seed, floor, flag); M.vert(bx, y0, bz, nx, 0, nz, col, bays || w, v + y0, bw, h, st, L.seed, floor, flag);
            M.vert(bx, y1, bz, nx, 0, nz, col, bays || w, v + y1, bw, h, st, L.seed, floor, flag); M.vert(ax, y1, az, nx, 0, nz, col, 0, v + y1, bw, h, st, L.seed, floor, flag); M.tri(k, k + 1, k + 2); M.tri(k, k + 2, k + 3);
            if (outer && L.cornice && w > 3 && (L.wall ? o?.cornice : true)) this.cornice(M, ax, az, bx, bz, nx, nz, y1, L.cornice, L);
        }
    }
    /** A band projecting from the top of one wall: slanted soffit, upright face, flat top. */
    cornice(M, ax, az, bx, bz, nx, nz, y, c, L) {
        const h = c.h ?? .7, t = c.out ?? .35, col = c.color ? lin(c.color) : shade(L.color, .8), bl = this.material.userData.index.get('blank'), was = M.detail, P = [[0, y - h], [t * .55, y - h * .62], [t, y - h * .45], [t, y + .04], [0, y + .04]], N = [[.5, -.86], [.4, -.9], [1, 0], [0, 1]]; M.detail = true;
        for (let q = 0; q < 4; q++) { const [o0, y0] = P[q], [o1, y1] = P[q + 1], [a, b] = N[q], k = M.count; for (const [x, z, o, yy] of [[ax, az, o0, y0], [bx, bz, o0, y0], [bx, bz, o1, y1], [ax, az, o1, y1]]) M.vert(x + nx * o, yy, z + nz * o, nx * a, b, nz * a, col, 0, 2, 1, 3, bl, L.seed, 3, -1); M.tri(k, k + 1, k + 2); M.tri(k, k + 2, k + 3); }
        for (const [x, z, s] of [[ax, az, 1], [bx, bz, -1]]) { const k = M.count; for (const [o, yy] of P) M.vert(x + nx * o, yy, z + nz * o, nz * s, 0, -nx * s, col, 0, 2, 1, 3, bl, L.seed, 3, -1); for (let q = 1; q < 4; q++) M.tri(k, k + q, k + q + 1); } M.detail = was;
    }
    /** Steep slate skirt between the wall top and an inset ring, with dormer windows, and a flat deck above. */
    mansard(M, b, L, base, rc, cover) {
        const o = { height: 3, inset: 1.1, dormers: 0, ...L.mansard }, p = b.p, q = inset(p, o.inset), n = p.length / 2; if (ringArea(q) < .3 * ringArea(p)) return false; const top = b.t, y = Math.max(b.y + 2.6, top - o.height), H = top - y, sl = Math.hypot(H, o.inset), up = o.inset / sl, out = H / sl, bl = this.material.userData.index.get('blank');
        b.eave = y; b.solidTop = top; this.ringWalls(M, p, base, y, L, b, true);
        for (let i = 0; i < n; i++) {
            const j = (i + 1) % n, ax = p[2 * i], az = p[2 * i + 1], bx = p[2 * j], bz = p[2 * j + 1], w = Math.hypot(bx - ax, bz - az); if (w < .05) continue; const ux = (bx - ax) / w, uz = (bz - az) / w, nx = uz, nz = -ux; let k = M.count;
            for (const [x, yy, z, u, v] of [[ax, y, az, 0, 0], [bx, y, bz, w, 0], [q[2 * j], top, q[2 * j + 1], w, sl], [q[2 * i], top, q[2 * i + 1], 0, sl]]) M.vert(x, yy, z, nx * out, up, nz * out, rc, u, v, 1, 1, cover, L.seed, 3, 0); M.tri(k, k + 1, k + 2); M.tri(k, k + 2, k + 3);
            if (!(o.dormers > 0) || w < 3 || H < 1.9) continue; M.detail = true; const m = Math.max(1, Math.floor(w / o.dormers)), dw = .62, dh = Math.min(1.85, H - .45), y0 = y + .28, y1 = y0 + dh, trim = lin(L.S.trim || '#ddd'), D = o.inset * (y1 - y) / H + .1, F = .12;
            for (let c = 0; c < m; c++) {
                const s = w * (c + .5) / m, at = (a, d) => [ax + ux * (s + a) - nx * d, az + uz * (s + a) - nz * d], face = (P, N, st, uv, col) => { const e = M.count; P.forEach(([x, z, yy], h) => M.vert(x, yy, z, N[0], N[1], N[2], col, uv ? uv[h][0] : 0, uv ? uv[h][1] : 2, uv ? dw * 2 : 1, uv ? dh : 3, st, L.seed, uv ? dh : 3, -1)); M.tri(e, e + 1, e + 2); M.tri(e, e + 2, e + 3); };
                const A = at(-dw, F), B = at(dw, F), C = at(dw, D), E = at(-dw, D); face([[...A, y0], [...B, y0], [...B, y1], [...A, y1]], [nx, 0, nz], this.material.userData.index.get(o.window || 'dormer') ?? L.st, [[0, 0], [1, 0], [1, dh], [0, dh]], trim);
                face([[...B, y0], [...C, y0], [...C, y1], [...B, y1]], [ux, 0, uz], bl, null, rc); face([[...E, y0], [...A, y0], [...A, y1], [...E, y1]], [-ux, 0, -uz], bl, null, rc); const a = at(-dw - .1, F - .14), g = at(dw + .1, F - .14), h = at(dw + .1, D), e = at(-dw - .1, D); face([[...a, y1], [...g, y1], [...h, y1 + .08], [...e, y1 + .08]], [0, 1, 0], bl, null, shade(rc, .9)); face([[...a, y1 - .12], [...g, y1 - .12], [...g, y1], [...a, y1]], [nx, 0, nz], bl, null, trim);
            } M.detail = false;
        }
        this.cap(M, { p: q, h: [], look: L }, top, shade(rc, 1.05), -ROOFS.membrane - 1); return true;
    }
    emit(M, b) {
        M.detail = false; const L = this.look(b), base = b.m ?? b.y - .6; let top = b.t; b.y0 = b.m ?? b.y; const cover = -(ROOFS[L.roofCover] ?? 0) - 1, rc = lin(L.roofColor || L.trueRoof); if (L.roof === 'mansard' && this.mansard(M, b, L, base, rc, cover)) return; let rects = /gable|hip/.test(L.roof) ? b.R : null;
        if (rects) {
            const slope = L.slope ?? .5, rise = Math.min(...[rects[0]].map(r => r[3] / 20 * slope)), eave = Math.max(b.y + 2.3, top - rise * .75); b.eave = eave; b.solidTop = eave; b.roofs = [];
            this.ringWalls(M, b.p, base, eave, L, b, true); this.cap(M, b, eave - .02, shade(L.color, .7), cover);
            for (const r of rects) this.pitched(M, r, eave, slope, L.roof, L, cover, rc, b);
            M.detail = true;
            if (L.chimney ?? (b.a > 90 && L.r() < .3)) { const r = rects[0], q = (L.r() - .5) * r[2] / 14, ca = Math.cos(r[4]), sa = Math.sin(r[4]); this.box(M, r[0] / 10 + ca * q, r[1] / 10 + sa * q, .8, .6, eave, eave + r[3] / 20 * slope + .9, r[4], lin(L.chimneyColor || '#8a5a48'), L); }
        } else {
            const par = b.a > 70 && !b.part ? (L.parapet ?? .7) : 0; b.solidTop = top; this.ringWalls(M, b.p, base, top + par, L, b, true); for (const h of b.h) this.ringWalls(M, h, base, top + par, L, b);
            this.cap(M, b, top, rc, cover);
            M.detail = true;
            if (par > .2 && b.p.length < 80) this.parapet(M, b.p, top, par, L);
            if (b.a > 500 && !b.part && L.units !== false) { const n = Math.min(9, b.a / 450 | 0), x = bounds(b.p); for (let i = 0, t = 0; i < n && t < 40; t++) { const px = x[0] + L.r() * (x[2] - x[0]), pz = x[1] + L.r() * (x[3] - x[1]), w = 1.6 + L.r() * 3; if (!inside(b, px, pz) || !inside(b, px + 3, pz + 3) || !inside(b, px - 3, pz - 3)) continue; this.box(M, px, pz, w, 1.5 + L.r() * 2, top, top + .9 + L.r() * 1.6, L.seed * 3, [.52, .53, .53], L); i++; } }
        }
    }
    cap(M, b, y, col, cover) {
        const V = p => { const o = []; for (let i = 0; i < p.length; i += 2) o.push(new THREE.Vector2(p[i], p[i + 1])); return o; };
        const o = V(b.p), hs = b.h.map(V), f = THREE.ShapeUtils.triangulateShape(o, hs), all = o.concat(...hs), k = M.count;
        for (const q of all) M.vert(q.x, y, q.y, 0, 1, 0, col, q.x, q.y, 1, 1, cover, b.look.seed, 3, 0); for (const t of f) M.tri(k + t[0], k + t[2], k + t[1]);
    }
    parapet(M, p, y, h, L) {
        const n = p.length / 2, t = .28, blank = this.material.userData.index.get('blank'), c = shade(L.color, .92), q = inset(p, t);
        for (let i = 0; i < n; i++) {
            const j = (i + 1) % n, w = Math.hypot(q[2 * j] - q[2 * i], q[2 * j + 1] - q[2 * i + 1]); if (w < .05) continue; const nx = -(q[2 * j + 1] - q[2 * i + 1]) / w, nz = (q[2 * j] - q[2 * i]) / w; let k = M.count;
            for (const [x, z, yy] of [[q[2 * i], q[2 * i + 1], y], [q[2 * j], q[2 * j + 1], y], [q[2 * j], q[2 * j + 1], y + h], [q[2 * i], q[2 * i + 1], y + h]]) M.vert(x, yy, z, nx, 0, nz, c, 0, 1, 1, 1, blank, L.seed, 3, -1); M.tri(k, k + 1, k + 2); M.tri(k, k + 2, k + 3); k = M.count;
            for (const [x, z] of [[p[2 * i], p[2 * i + 1]], [p[2 * j], p[2 * j + 1]], [q[2 * j], q[2 * j + 1]], [q[2 * i], q[2 * i + 1]]]) M.vert(x, y + h, z, 0, 1, 0, c, 0, 1, 1, 1, blank, L.seed, 3, -1); M.tri(k, k + 1, k + 2); M.tri(k, k + 2, k + 3);
        }
    }
    box(M, x, z, w, d, y0, y1, ang, col, L) {
        const ca = Math.cos(ang), sa = Math.sin(ang), P = [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]].map(([a, b]) => [x + a * ca - b * sa, z + a * sa + b * ca]), bl = this.material.userData.index.get('blank');
        for (let i = 0; i < 4; i++) { const a = P[i], b = P[(i + 1) % 4], l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = (b[1] - a[1]) / l, nz = -(b[0] - a[0]) / l, k = M.count; for (const [q, y] of [[a, y0], [b, y0], [b, y1], [a, y1]]) M.vert(q[0], y, q[1], nx, 0, nz, col, 0, 2, 1, 3, bl, L.seed, 3, -1); M.tri(k, k + 1, k + 2); M.tri(k, k + 2, k + 3); }
        const k = M.count; for (const q of P) M.vert(q[0], y1, q[1], 0, 1, 0, shade(col, .9), 0, 2, 1, 3, bl, L.seed, 3, -1); M.tri(k, k + 2, k + 1); M.tri(k, k + 3, k + 2);
    }
    /** Gable or hip roof over one rectangle, with eaves. */
    pitched(M, r, y, slope, kind, L, cover, col, b) {
        const cx = r[0] / 10, cz = r[1] / 10, hl = r[2] / 20, hw = r[3] / 20, ca = Math.cos(r[4]), sa = Math.sin(r[4]), o = Math.min(L.overhang ?? .45, hw * .4), rise = hw * slope, W = hw + o, yE = y - o * slope, HL = hl + (kind === 'gable' ? o * .7 : o), hip = kind === 'hip' ? Math.min(HL, W) : 0, P = (a, h, d) => [cx + a * ca - d * sa, h, cz + a * sa + d * ca], yR = y + rise, sl = Math.hypot(1, slope);
        b.roofs.push({ cx, cz, ca, sa, hl: HL, hw: W, yE, slope, hip, yR });
        const quad = (pts, n, uv) => { const k = M.count; pts.forEach((p, i) => M.vert(p[0], p[1], p[2], n[0], n[1], n[2], col, uv[i][0], uv[i][1], 1, 1, cover, L.seed, 3, 0)); for (let i = 1; i + 1 < pts.length; i++) M.tri(k, k + i, k + i + 1); };
        for (const s of [-1, 1]) { const n = [-sa * s * slope / sl, 1 / sl, ca * s * slope / sl], g = W * sl; quad([P(-HL, yE, W * s), P(HL, yE, W * s), P(HL - hip, yR, 0), P(-HL + hip, yR, 0)], n, [[-HL, 0], [HL, 0], [HL - hip, g], [-HL + hip, g]]); }
        // Fascia under the eaves gives the roof an edge.
        M.detail = true;
        const f = shade(lin(L.S.trim || '#ddd'), .85), bl = this.material.userData.index.get('blank');
        for (const s of [-1, 1]) { const k = M.count; for (const [a, h] of [[-HL, yE - .18], [HL, yE - .18], [HL, yE], [-HL, yE]]) { const p = P(a, h, W * s); M.vert(p[0], p[1], p[2], -sa * s, 0, ca * s, f, 0, 1, 1, 1, bl, L.seed, 3, -1); } M.tri(k, k + 1, k + 2); M.tri(k, k + 2, k + 3); }
        for (const s of [-1, 1]) {
            M.detail = false; if (hip) { const n = [ca * s * slope / sl, 1 / sl, sa * s * slope / sl], g = W * sl; quad([P(HL * s, yE, -W), P(HL * s, yE, W), P((HL - hip) * s, yR, 0)], n, [[-W, 0], [W, 0], [0, g]]); }
            else {
                const k = M.count, n = [ca * s, 0, sa * s]; for (const [d, h] of [[-hw, y], [hw, y], [0, yR]]) { const p = P(hl * s, h, d); M.vert(p[0], p[1], p[2], n[0], n[1], n[2], L.color, 0, h - b.y0, 1, 99, bl, L.seed, 3, -1); } M.tri(k, k + 1, k + 2); M.detail = true;
                for (const t of [-1, 1]) { const e = M.count; for (const [d, h] of [[W * t, yE], [0, yR], [0, yR - .2], [W * t, yE - .2]]) { const p = P(HL * s, h, d); M.vert(p[0], p[1], p[2], n[0], n[1], n[2], f, 0, 1, 1, 1, bl, L.seed, 3, -1); } M.tri(e, e + 1, e + 2); M.tri(e, e + 2, e + 3); }
            }
        }
        M.detail = false;
    }
    /** Height of the roof surface at a point, or -Infinity. Used for landing on roofs. */
    surface(x, z, maxY) {
        let best = -Infinity;
        for (const b of this.index.cellAt(x, z)) {
            if (b.solidTop === undefined) this.look(b), b.solidTop = b.t; if (!inside(b, x, z)) continue; let y = b.solidTop;
            for (const r of b.roofs || []) { const dx = x - r.cx, dz = z - r.cz, a = Math.abs(dx * r.ca + dz * r.sa), d = Math.abs(-dx * r.sa + dz * r.ca); if (a > r.hl || d > r.hw) continue; y = Math.max(y, Math.min(r.yR, r.yE + (r.hw - d) * r.slope, r.hip ? r.yE + (r.hl - a) * r.slope : 1e9)); }
            if (y <= maxY && y > best) best = y;
        }
        return best;
    }
    update(cam) { const far = this.world.lowQuality ? 1400 : 1e9; for (const c of this.chunks.values()) if (c.mesh) { const d = Math.hypot(c.x - cam.x, c.z - cam.z); c.mesh.visible = d < far; c.mesh.castShadow = d < 300; const u = c.mesh.geometry.userData; c.mesh.geometry.setDrawRange(0, d > 900 ? u.coarse : u.all); } }
    dispose() { for (const c of this.chunks.values()) c.mesh?.geometry.dispose(); this.material.dispose(); }
}
/** Ring moved inward by t meters, with mitered corners. */
export function inset(p, t) {
    const n = p.length / 2, q = new Float32Array(p.length); for (let i = 0; i < n; i++) { const a = (i + n - 1) % n, b = (i + 1) % n; let x1 = p[2 * i] - p[2 * a], z1 = p[2 * i + 1] - p[2 * a + 1], x2 = p[2 * b] - p[2 * i], z2 = p[2 * b + 1] - p[2 * i + 1]; const l1 = Math.hypot(x1, z1) || 1, l2 = Math.hypot(x2, z2) || 1, nx = -(z1 / l1 + z2 / l2), nz = x1 / l1 + x2 / l2, l = Math.max(.6, (nx * nx + nz * nz) / 2); q[2 * i] = p[2 * i] + nx / l * t; q[2 * i + 1] = p[2 * i + 1] + nz / l * t; } return q;
}
const valid = c => /^#?[0-9a-f]{3,6}$/i.test(c) && c[0] === '#' || c in THREE.Color.NAMES;
function reverse(p) { for (let i = 0, j = p.length - 2; i < j; i += 2, j -= 2) { const a = p[i], b = p[i + 1]; p[i] = p[j]; p[i + 1] = p[j + 1]; p[j] = a; p[j + 1] = b; } }
export function bounds(p) { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (let i = 0; i < p.length; i += 2) { a = Math.min(a, p[i]); c = Math.max(c, p[i]); b = Math.min(b, p[i + 1]); d = Math.max(d, p[i + 1]); } return [a, b, c, d]; }
export function inside(b, x, z) { return pointInRing(b.p, x, z) && !b.h.some(h => pointInRing(h, x, z)); }
