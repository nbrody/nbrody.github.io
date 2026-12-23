/**
 * Fair-weather clouds, ray-marched once into a sky map instead of every frame.
 * The map is a stereographic view of the upper hemisphere: uv = ½ + ½·d.xz / (1 + d.y).
 * rgb is lit cloud color, alpha is coverage.
 */
import * as THREE from 'three';

const FRAG = `varying vec2 vUv;uniform vec3 uSun,uSunColor,uShade,uSeed;uniform float uCover,uSteps;
float h3(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
const float R=6371.,LO=1.25,HI=2.35;
float shell(float y,float h){return sqrt(R*R*y*y+2.*R*h+h*h)-R*y;}
float density(vec3 p,float alt,int oct){
 float k=(alt-LO)/(HI-LO); if(k<0.||k>1.) return 0.; vec3 q=p*.95+uSeed;
 float cover=n3(vec3(q.xz*.42,3.))*.62+n3(vec3(q.xz*1.05,9.))*.38; cover=smoothstep(1.-uCover*1.15,1.28-uCover*.75,cover+.22); if(cover<=0.) return 0.;
 float s=0.,a=.5,w=0.; vec3 r=q*2.3; for(int i=0;i<oct;i++){s+=a*n3(r);w+=a;r=r*2.17+11.3;a*=.52;} s/=w;
 float shape=smoothstep(0.,.1,k)*(1.-smoothstep(.25+.7*cover,.45+.7*cover,k));   // flat bases, billowing tops
 return clamp((s-(1.-cover*shape*.92))*4.6+.3*cover*shape,0.,1.)*shape;
}
void main(){
 vec2 q=vUv*2.-1.; float r2=dot(q,q); if(r2>1.02){gl_FragColor=vec4(0.);return;} vec3 d=normalize(vec3(2.*q.x,1.-r2,2.*q.y)); float y=max(d.y,.004);
 float t0=shell(y,LO),t1=min(shell(y,HI),t0+16.),dt=(t1-t0)/uSteps,t=t0+dt*h3(vec3(gl_FragCoord.xy,1.)),trans=1.; vec3 c=vec3(0.); float mu=dot(d,uSun),phase=.72+.9*pow(max(mu,0.),6.)+.12*mu;
 for(float i=0.;i<uSteps;i+=1.){ vec3 p=d*t; float alt=length(vec3(p.x,p.y+R,p.z))-R,s=density(p,alt,t<14.?6:5);
  if(s>.004){ float l=0.,ls=.13; for(int j=1;j<5;j++){vec3 pl=p+uSun*ls; l+=density(pl,length(vec3(pl.x,pl.y+R,pl.z))-R,3)*ls; ls*=1.75;}
   float sun=max(exp(-l*3.6),.28*exp(-l*.8)),powder=1.-.45*exp(-s*5.),k=clamp((alt-LO)/(HI-LO),0.,1.); vec3 L=uSunColor*sun*phase*powder*1.02+uShade*(.46+.42*k);
   float a=1.-exp(-s*dt*9.); c+=trans*a*L; trans*=1.-a; if(trans<.01) break; }
  t+=dt; }
 float al=1.-trans; al*=smoothstep(.012,.11,d.y); gl_FragColor=vec4(al>0.?c/max(1.-trans,1e-3):vec3(1.),al);
}`;

/** Bake the clouds. Work is split into tiles so no single draw call is long. */
export function bakeClouds(renderer, { sun, sunColor, shade, cover, seed = 1, size = 1536 }) {
    const rt = new THREE.WebGLRenderTarget(size, size, { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: false });
    const m = new THREE.ShaderMaterial({ vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: FRAG, depthTest: false, depthWrite: false, toneMapped: false, fog: false, uniforms: { uSun: { value: sun.clone().normalize() }, uSunColor: { value: new THREE.Color(sunColor) }, uShade: { value: new THREE.Color(shade) }, uSeed: { value: new THREE.Vector3(seed * 7.13 % 50, seed * 3.7 % 40, seed * 11.9 % 60) }, uCover: { value: cover }, uSteps: { value: size > 1000 ? 40 : 26 } } });
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m), scene = new THREE.Scene(), cam = new THREE.Camera(); quad.frustumCulled = false; scene.add(quad);
    const target = renderer.getRenderTarget(), auto = renderer.autoClear, n = 6, s = Math.ceil(size / n); rt.scissorTest = true; renderer.autoClear = false;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { rt.scissor.set(i * s, j * s, s, s); renderer.setRenderTarget(rt); renderer.render(scene, cam); }
    rt.scissorTest = false; renderer.setRenderTarget(target); renderer.autoClear = auto; quad.geometry.dispose(); m.dispose(); return rt;
}
