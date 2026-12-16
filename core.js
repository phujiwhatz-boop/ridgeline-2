'use strict';
// ================= core: utils, noise, renderer, sky, materials, geometry helpers =================
const $=id=>document.getElementById(id);
const clamp=(x,a,b)=>x<a?a:x>b?b:x,lerp=(a,b,t)=>a+(b-a)*t,ss=t=>{t=t<0?0:t>1?1:t;return t*t*(3-2*t)};
const TAU=Math.PI*2,wrapPi=a=>a-TAU*Math.round(a/TAU);
function rng(s){return()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
function perlin(seed){
  const r=rng(seed),P=new Uint16Array(512),gx=new Float32Array(256),gz=new Float32Array(256),a=[];
  for(let i=0;i<256;i++)a.push(i);
  for(let i=255;i>0;i--){const j=(r()*(i+1))|0,t=a[i];a[i]=a[j];a[j]=t}
  for(let i=0;i<512;i++)P[i]=a[i&255];
  for(let i=0;i<256;i++){const t=r()*TAU;gx[i]=Math.cos(t);gz[i]=Math.sin(t)}
  return(x,z)=>{
    const xi=Math.floor(x),zi=Math.floor(z),xf=x-xi,zf=z-zi,X=xi&255,Z=zi&255;
    const h00=P[P[X]+Z],h10=P[P[X+1]+Z],h01=P[P[X]+Z+1],h11=P[P[X+1]+Z+1];
    const n00=gx[h00]*xf+gz[h00]*zf,n10=gx[h10]*(xf-1)+gz[h10]*zf,n01=gx[h01]*xf+gz[h01]*(zf-1),n11=gx[h11]*(xf-1)+gz[h11]*(zf-1);
    const u=xf*xf*xf*(xf*(xf*6-15)+10),w=zf*zf*zf*(zf*(zf*6-15)+10);
    const a0=n00+(n10-n00)*u,a1=n01+(n11-n01)*u;return(a0+(a1-a0)*w)*1.4;
  };
}
const N1=perlin(11),N2=perlin(23),N3=perlin(37),N4=perlin(51);
function fbm(n,x,z,o){let a=1,s=0,t=0;for(let i=0;i<o;i++){s+=a*n(x,z);t+=a;a*=.5;x*=2.03;z*=2.03}return s/t}
const C=h=>new THREE.Color(h).convertSRGBToLinear();
const sleep=()=>new Promise(r=>setTimeout(r,0));
const V3=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
const UP=V3(0,1,0);

// ---------- renderer / scene ----------
const QUALITY={high:true};try{QUALITY.high=localStorage.getItem('rl2-q')!=='low'}catch(e){}
const renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
renderer.setPixelRatio(QUALITY.high?Math.min(devicePixelRatio,1.75):1);
renderer.setSize(innerWidth,innerHeight);
renderer.outputEncoding=THREE.sRGBEncoding;
renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=.8;
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
document.body.prepend(renderer.domElement);
const scene=new THREE.Scene();
const HOR=C(0xcfe1f2),ZEN=C(0x2c6fc4);
scene.fog=new THREE.FogExp2(HOR.clone(),.00042);
const camera=new THREE.PerspectiveCamera(72,innerWidth/innerHeight,.05,7000);
scene.add(camera);
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight)});

const SUN=V3(-.78,.42,.42).normalize();
const hemi=new THREE.HemisphereLight(C(0xb5cdf5),C(0x4f6488),.62);scene.add(hemi);
const sun=new THREE.DirectionalLight(C(0xffeed6),2.9);
sun.castShadow=true;sun.shadow.mapSize.set(QUALITY.high?2048:1024,QUALITY.high?2048:1024);
{const s=sun.shadow.camera;s.left=-70;s.right=70;s.top=70;s.bottom=-70;s.near=1;s.far=400}
sun.shadow.bias=-.0005;sun.shadow.normalBias=.04;
scene.add(sun,sun.target);

// ---------- sky ----------
const skyMat=new THREE.ShaderMaterial({
  side:THREE.BackSide,depthWrite:false,fog:false,
  uniforms:{sun:{value:SUN},zen:{value:ZEN},hor:{value:HOR},t:{value:0},cov:{value:0}},
  vertexShader:'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`uniform vec3 sun;uniform vec3 zen;uniform vec3 hor;uniform float t;uniform float cov;varying vec3 d;
float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1.,0.)),f.x),mix(h2(i+vec2(0.,1.)),h2(i+1.),f.x),f.y);}
float fb(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*vn(p);p=p*2.07+3.1;a*=.5;}return s;}
vec2 uv0(vec3 v){return v.xz/(max(v.y,0.)+.3)*1.2+vec2(t*.006,t*.002);}
void main(){vec3 v=normalize(d);float y=max(v.y,0.);
vec3 c=mix(hor,zen,pow(y,.55));
float s=max(dot(v,sun),0.);
c+=vec3(1.,.88,.7)*(pow(s,1200.)*30.+pow(s,10.)*.35)*(1.-cov);
if(v.y>0.){vec2 uv=v.xz/(v.y+.3)*1.6+vec2(t*.003,t*.001);float cl=smoothstep(.52-cov*.55,.8-cov*.25,fb(uv));
 vec3 cc=mix(vec3(1.05),hor*1.05,.3)+vec3(1.,.9,.75)*pow(s,5.)*.6;c=mix(c,cc,cl*.8*smoothstep(.06,.28,v.y));}
c=mix(c,mix(hor*1.02,zen,.25+.2*fb(uv0(v)))*1.,cov*.9);c=mix(c,hor,smoothstep(.02,-.1,v.y));
gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
#include <encodings_fragment>
}`
});
const sky=new THREE.Mesh(new THREE.SphereGeometry(6500,32,16),skyMat);sky.renderOrder=-3;scene.add(sky);

// distant ranges (3 layers of ridged silhouettes)
const ranges=new THREE.Group();scene.add(ranges);
{
  const r=rng(5),R=perlin(77);
  [[3300,700,1100,.55],[4300,900,1400,.72],[5400,1100,1700,.86]].forEach(([rad,lo,hi,fogMix],li)=>{
    const N=260,pos=[],col=[],hs=[];
    for(let i=0;i<=N;i++){const a=i/N*TAU;let s=0,f=1,am=1;for(let o=0;o<5;o++){s+=am*(1-Math.abs(R(Math.cos(a)*3*f+li*7,Math.sin(a)*3*f)));f*=2.1;am*=.5}hs.push(lo+(hi-lo)*Math.pow(s/1.9,2.2))}
    const rock=C(0x5f7392),snow=C(0xf3f7fc),fogc=HOR.clone();
    const P=(a,h)=>[Math.cos(a)*rad,h,Math.sin(a)*rad];
    const colAt=(h,top)=>{const c=rock.clone().lerp(snow,ss((h-lo*1.05)/((hi-lo)*.5))*(top?1:0));return c.lerp(fogc,fogMix)};
    for(let i=0;i<N;i++){const a0=i/N*TAU,a1=(i+1)/N*TAU,h0=hs[i],h1=hs[i+1];
      const m0=lo*.35,m1=lo*.35,quad=(ya0,ya1,yb0,yb1,ca0,ca1,cb0,cb1)=>{[[P(a0,ya0),ca0],[P(a0,ya1),ca1],[P(a1,yb0),cb0],[P(a1,yb0),cb0],[P(a0,ya1),ca1],[P(a1,yb1),cb1]].forEach(([q,c])=>{pos.push(...q);col.push(c.r,c.g,c.b)})};
      const fz=fogc,mid=rock.clone().lerp(fogc,Math.min(1,fogMix+.25));
      const s0=h0-(hi-lo)*.35,s1=h1-(hi-lo)*.35,cap=snow.clone().lerp(fogc,fogMix*.8);quad(-600,s0,-600,s1,mid,mid,mid,mid);quad(s0,h0,s1,h1,mid,cap,mid,cap)}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));
    const m=new THREE.Mesh(g,new THREE.MeshBasicMaterial({vertexColors:true,fog:false,side:THREE.DoubleSide,depthWrite:false}));m.renderOrder=-2-li*.1;ranges.add(m);
  });
}

// ---------- materials ----------
const snowMat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.9,metalness:0});
const SNOWU={fresh:{value:0},glint:{value:1}};
snowMat.onBeforeCompile=sh=>{sh.uniforms.uFresh=SNOWU.fresh;sh.uniforms.uGlint=SNOWU.glint;
  sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute vec3 aG;varying vec3 vG;varying vec3 vWP;')
    .replace('#include <begin_vertex>','#include <begin_vertex>\nvG=aG;vWP=(modelMatrix*vec4(position,1.)).xyz;');
  sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vG;varying vec3 vWP;uniform float uFresh;uniform float uGlint;float hsh(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}')
    .replace('#include <color_fragment>',`#include <color_fragment>
{float dist=length(vWP-cameraPosition);vec2 pd=vec2(-vG.z,vG.y);float st=sin(dot(vWP.xz,pd)*21.);
float fade=1.-smoothstep(18.,60.,dist);diffuseColor.rgb*=1.-vG.x*fade*.07*(.5+.5*st)*(1.-uFresh*.85);
float n=hsh(floor(vWP.xz*.9));diffuseColor.rgb*=.982+.036*n*(1.-smoothstep(30.,110.,dist));}`)
    .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
{float dist=length(vWP-cameraPosition);float fd=1.-smoothstep(25.,140.,dist);
vec2 p=vWP.xz;float a=sin(p.x*1.9+sin(p.y*.7)*1.6)*.5+sin(p.y*2.3+sin(p.x*.5)*2.)*.5;float b=sin(p.x*.61+p.y*.37)*.6+sin(p.y*.83-p.x*.29)*.4;
vec3 pw=vec3((a*.05+b*.06)*fd,0.,(b*.05-a*.04)*fd)*(1.-.75*uFresh);normal=normalize(normal+(viewMatrix*vec4(pw,0.)).xyz);}`)
    .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
{float dist=length(vWP-cameraPosition);vec2 c=floor(vWP.xz*8.);float h=hsh(c+floor(cameraPosition.xz*.6)*.173);
totalEmissiveRadiance+=vec3(step(.9972,h)*(1.-smoothstep(6.,30.,dist))*2.2*uGlint);}`);
};
const M=(c,r=.8,m=0,extra={})=>new THREE.MeshStandardMaterial(Object.assign({color:C(c),roughness:r,metalness:m},extra));
const vcMat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.85,flatShading:true});
const vcSmooth=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.7});

// ---------- geometry helpers ----------
const M4=(x=0,y=0,z=0,rx=0,ry=0,rz=0,sx=1,sy=sx,sz=sx)=>new THREE.Matrix4().compose(V3(x,y,z),new THREE.Quaternion().setFromEuler(new THREE.Euler(rx,ry,rz)),V3(sx,sy,sz));
const UNIT_CYL=new THREE.CylinderGeometry(1,1,1,10),UNIT_BOX=new THREE.BoxGeometry(1,1,1),UNIT_SPH=new THREE.SphereGeometry(1,14,10);
function segM(a,b,r0,r1=r0){ // unit cylinder from a to b (uses tapered geometry if needed)
  const A=V3(...a),B=V3(...b),d=B.clone().sub(A),len=d.length();
  const q=new THREE.Quaternion().setFromUnitVectors(UP,d.normalize());
  const m=new THREE.Matrix4().compose(A.clone().add(B).multiplyScalar(.5),q,V3(1,len,1));
  return{g:new THREE.CylinderGeometry(r1,r0,1,10),m};
}
function mergeParts(parts){
  let n=0;const gs=parts.map(p=>{let g=p.g.index?p.g.toNonIndexed():p.g.clone();if(!g.attributes.normal)g.computeVertexNormals();if(p.m)g.applyMatrix4(p.m);n+=g.attributes.position.count;return g});
  const pos=new Float32Array(n*3),nor=new Float32Array(n*3),col=new Float32Array(n*3);let o=0;
  gs.forEach((g,i)=>{const c=parts[i].c||new THREE.Color(1,1,1),cnt=g.attributes.position.count,gc=g.attributes.color;
    pos.set(g.attributes.position.array,o*3);nor.set(g.attributes.normal.array,o*3);
    for(let k=0;k<cnt;k++){const j=(o+k)*3;col[j]=(gc?gc.getX(k):1)*c.r;col[j+1]=(gc?gc.getY(k):1)*c.g;col[j+2]=(gc?gc.getZ(k):1)*c.b}
    o+=cnt;g.dispose()});
  const G=new THREE.BufferGeometry();
  G.setAttribute('position',new THREE.BufferAttribute(pos,3));G.setAttribute('normal',new THREE.BufferAttribute(nor,3));G.setAttribute('color',new THREE.BufferAttribute(col,3));
  G.computeBoundingSphere();return G;
}
function canvasTex(w,h,draw){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);t.encoding=THREE.sRGBEncoding;t.anisotropy=4;return t}

// ---------- terrain tile builder ----------
// hf(x,z) -> height ; attr(x,z,h,slope,col(arr,o),ag(arr,o)) fills color + groom attribute
function buildTerrain(x0,z0,size,step,hf,attr){
  const n=Math.round(size/step)+1,ring=4*(n-1),total=n*n+ring;
  const pos=new Float32Array(total*3),nor=new Float32Array(total*3),col=new Float32Array(total*3),ag=new Float32Array(total*3);
  const e=Math.min(step,2)*.5;let k=0;
  for(let j=0;j<n;j++){const z=z0+j*step;
    for(let i=0;i<n;i++,k++){const x=x0+i*step,h=hf(x,z);
      const gx=(hf(x+e,z)-hf(x-e,z))/(2*e),gz=(hf(x,z+e)-hf(x,z-e))/(2*e),l=Math.hypot(gx,1,gz);
      pos[k*3]=x;pos[k*3+1]=h;pos[k*3+2]=z;nor[k*3]=-gx/l;nor[k*3+1]=1/l;nor[k*3+2]=-gz/l;
      attr(x,z,h,Math.hypot(gx,gz),col,ag,k*3);}}
  const idx=[];
  for(let j=0;j<n-1;j++)for(let i=0;i<n-1;i++){const a=j*n+i,b=a+1,c=a+n,d=c+1;idx.push(a,c,b,b,c,d)}
  // skirts
  const edge=[];for(let i=0;i<n-1;i++)edge.push(i);for(let j=0;j<n-1;j++)edge.push(j*n+n-1);for(let i=n-1;i>0;i--)edge.push((n-1)*n+i);for(let j=n-1;j>0;j--)edge.push(j*n);
  const drop=step*1.5+1.5;
  edge.forEach((src,q)=>{const t=n*n+q;for(let a=0;a<3;a++){pos[t*3+a]=pos[src*3+a];nor[t*3+a]=nor[src*3+a];col[t*3+a]=col[src*3+a];ag[t*3+a]=ag[src*3+a]}pos[t*3+1]-=drop});
  for(let q=0;q<edge.length;q++){const a=edge[q],b=edge[(q+1)%edge.length],a2=n*n+q,b2=n*n+(q+1)%edge.length;idx.push(a,a2,b,b,a2,b2,a,b,a2,b,b2,a2)}
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setAttribute('normal',new THREE.BufferAttribute(nor,3));
  g.setAttribute('color',new THREE.BufferAttribute(col,3));g.setAttribute('aG',new THREE.BufferAttribute(ag,3));
  g.setIndex(total>65535?new THREE.Uint32BufferAttribute(idx,1):new THREE.Uint16BufferAttribute(idx,1));g.computeBoundingSphere();
  const m=new THREE.Mesh(g,snowMat);m.receiveShadow=true;return m;
}
// shared snow colour: groom 0..1, slope, curvature (neg = hollow), alt (0..1 alpine)
function snowColor(groom,slope,curv,out,o){
  let r=lerp(.9,.84,groom),g=lerp(.92,.87,groom),b=lerp(.97,.93,groom);
  const ao=clamp(curv*.05,-.22,.05);r*=1+ao*1.4;g*=1+ao*1.15;b*=1+ao*.5;
  const st=ss((slope-.25)/.6)*.07;r*=1-st*1.3;g*=1-st*.9;b*=1-st*.2;
  const rock=ss((slope-.9)/.45)*(1-groom);
  r=lerp(r,.2,rock);g=lerp(g,.21,rock);b=lerp(b,.24,rock);
  out[o]=r;out[o+1]=g;out[o+2]=b;
}

// ---------- units: metric or imperial, switchable in the menus ----------
const UNITS={imp:false};try{UNITS.imp=localStorage.getItem('rl2-units')==='imp'}catch(e){}
function uSpd(ms){return Math.round(UNITS.imp?ms*2.23694:ms*3.6)}
function uSpdL(){return UNITS.imp?'mph':'km/h'}
function uDist(m){if(UNITS.imp){const ft=m*3.28084;return ft>=1320?(m/1609.34).toFixed(1)+' mi':Math.round(ft/10)*10+' ft'}return m>=1000?(m/1000).toFixed(1)+' km':Math.round(m)+' m'}
function uDepth(m){return UNITS.imp?Math.round(m*39.37)+' in':Math.round(m*100)+' cm'}
function uKmh(kmh){return UNITS.imp?Math.round(kmh*.621371)+' mph':kmh+' km/h'}

// ---------- key bindings (Settings → Keys): first key of each action can be changed; arrows stay as backups ----------
const BIND_DEF={tuck:['KeyW','ArrowUp'],brake:['KeyS','ArrowDown'],left:['KeyA','ArrowLeft'],right:['KeyD','ArrowRight'],jump:['Space'],drift:['ShiftLeft','ShiftRight'],
  whipL:['KeyQ'],whipR:['KeyE'],manual:['KeyF'],rewind:['KeyZ'],lift:['Enter'],respawn:['KeyR'],cam:['KeyC'],map:['KeyM'],help:['KeyH'],chat:['KeyT'],talk:['KeyV'],song:['KeyN']};
const BIND_NAMES={tuck:'Push / tuck / front flip',brake:'Brake / backflip',left:'Turn / spin left',right:'Turn / spin right',jump:'Jump (hold to crouch)',drift:'Drift / trick modifier',
  whipL:'Trick 1 (+ modifier: trick 3)',whipR:'Trick 2 (+ modifier: trick 4)',manual:'Manual',rewind:'Rewind',lift:'Ride lift / open garage',respawn:'Respawn / restart race',cam:'Change camera',map:'Trail map',help:'Controls',chat:'Chat',talk:'Push to talk',song:'Next song'};
let BINDS=JSON.parse(JSON.stringify(BIND_DEF));
try{const s=JSON.parse(localStorage.getItem('rl2-binds')||'{}');for(const a in s)if(BINDS[a]&&typeof s[a]==='string')BINDS[a][0]=s[a]}catch(e){}
function saveBinds(){const o={};for(const a in BINDS)if(BINDS[a][0]!==BIND_DEF[a][0])o[a]=BINDS[a][0];try{localStorage.setItem('rl2-binds',JSON.stringify(o))}catch(e){}}
function isKey(e,a){return !!BINDS[a]&&BINDS[a].includes(e.code)}
function keyName(code){if(!code)return'?';if(code.startsWith('Key'))return code.slice(3);if(code.startsWith('Digit'))return code.slice(5);
  return({Space:'Space',ShiftLeft:'Shift',ShiftRight:'Right Shift',ControlLeft:'Ctrl',ControlRight:'Right Ctrl',AltLeft:'Alt',AltRight:'Right Alt',MetaLeft:'Cmd',MetaRight:'Right Cmd',Enter:'Enter',Backspace:'Backspace',Tab:'Tab',ArrowUp:'↑',ArrowDown:'↓',ArrowLeft:'←',ArrowRight:'→',CapsLock:'Caps Lock',Backquote:'`',Minus:'-',Equal:'=',BracketLeft:'[',BracketRight:']',Semicolon:';',Quote:"'",Comma:',',Period:'.',Slash:'/',Backslash:'\\'})[code]||code.replace(/^Numpad/,'Num ')}
function bindLabel(a){return keyName(BINDS[a][0])}
