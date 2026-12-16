'use strict';
// ================= game: player physics, tricks, camera, fx, audio, HUD, map, challenges =================
const G=9.81,GA=G*1.55;
let world=null,fixedWorld=null,endlessWorld=null,mode=null,state='loading',camMode='fp',time=0;
const P={p:V3(),v:V3(),sink:0,pow:0,powDist:0,face:0,yaw:0,lean:0,onGround:true,flip:0,flipV:0,spin:0,spinV:0,whip:0,maxWhip:0,airT:0,lock:{},charge:0,slip:0,mode:'carve',
  hockeySide:0,lastSide:1,hockeyDir:0,recover:0,pushT:0,stillT:0,hockeyStart:0,dip:0,crashT:0,score:0,combo:0,lastLand:-9,topSpd:0,bestAir:0,lastAir:0,driftT:0,takeoffAt:null,
  parkSet:new Set(),lifts:new Set(),dist0:0,safe:[],safeT:0,man:false,manBal:0,manN:0,manT:0,manA:0,carveE:0,carveSide:0,carveChain:0,lastBoost:-9,boostFx:0,trail:false,edgeVis:0};
const fw=V3(),rt=V3(),nrm=V3(),tmp=V3(),tmp2=V3(),tmp3=V3(),smN=V3(0,1,0);
const REW={buf:[],t:0,on:false,warn:0};

// ---------- input ----------
const keys={};
let KMAP={};const HELD=['left','right','tuck','brake','drift','jump','whipL','whipR','manual','rewind'];
function rebuildKmap(){KMAP={};for(const a of HELD)for(const c of BINDS[a])KMAP[c]=a}rebuildKmap();
addEventListener('keydown',e=>{
  const k=KMAP[e.code];if(k){keys[k]=true;e.preventDefault()}
  if(e.repeat)return;
  if(isKey(e,'cam')&&(state==='ride'||state==='lift'))toggleCam();
  if(isKey(e,'map')&&(state==='ride'||state==='lift'||state==='map'))toggleMap();
  if(isKey(e,'help')&&(state==='ride'||state==='help'))toggleHelp();
  if(isKey(e,'respawn')&&state==='ride'){if(RACE)startRace(RACE.R);else if(mode==='endless')startMode('endless');else respawn(true)}
  if(isKey(e,'respawn')&&state==='over')startMode('endless');
  if(isKey(e,'lift')&&state==='ride'){if(nearShop()){openGarage('ride');return}const L=nearLift();if(L)rideLift(L)}
  if(isKey(e,'jump')&&state==='lift'){liftS=1e9;e.preventDefault()}
  if(e.code==='Backspace'&&RACE&&(state==='ride'||state==='crash')){endRace();toast('Race abandoned');e.preventDefault()}
  if(e.code==='Escape'){if(state==='ride'||state==='lift')pause(true);else if(state==='paused')pause(false);else if(state==='map')toggleMap();else if(state==='help')toggleHelp();else if(state==='garage')closeGarage();else if(state==='mp')$('mpClose').click();else if(state==='settings'){state='paused';show('pause')}else if(state==='races'){state=GAR.from==='title'?'title':'paused';show(GAR.from==='title'?'title':'pause')}}
});
addEventListener('keyup',e=>{const k=KMAP[e.code];if(k)keys[k]=false});
addEventListener('blur',()=>{for(const k in keys)keys[k]=false});
document.querySelectorAll('#touch button').forEach(b=>{const k=b.dataset.k;
  b.addEventListener('pointerdown',e=>{e.preventDefault();keys[k]=true});
  for(const ev of['pointerup','pointercancel','pointerleave'])b.addEventListener(ev,()=>keys[k]=false)});

// ---------- fx: spray, flakes, tracks ----------
const dotTex=canvasTex(64,64,(c,w,h)=>{const g=c.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.45,'rgba(255,255,255,.7)');g.addColorStop(1,'rgba(255,255,255,0)');c.fillStyle=g;c.fillRect(0,0,w,h)});
const SP=1800,spPos=new Float32Array(SP*3).fill(-1e6),spVel=new Float32Array(SP*3),spLife=new Float32Array(SP);let spI=0;
const spGeo=new THREE.BufferGeometry();spGeo.setAttribute('position',new THREE.BufferAttribute(spPos,3));
const spray=new THREE.Points(spGeo,new THREE.PointsMaterial({map:dotTex,size:.3,transparent:true,opacity:.85,depthWrite:false,toneMapped:false,color:0xffffff}));spray.frustumCulled=false;scene.add(spray);
function emit(x,y,z,vx,vy,vz){const i=spI++%SP;spPos[i*3]=x;spPos[i*3+1]=y;spPos[i*3+2]=z;spVel[i*3]=vx;spVel[i*3+1]=vy;spVel[i*3+2]=vz;spLife[i]=.45+Math.random()*.55}
function updSpray(dt){const d=Math.exp(-2.2*dt);for(let i=0;i<SP;i++){if(spLife[i]<=0)continue;spLife[i]-=dt;if(spLife[i]<=0){spPos[i*3+1]=-1e6;continue}spVel[i*3+1]-=G*.5*dt;for(let a=0;a<3;a++){spVel[i*3+a]*=d;spPos[i*3+a]+=spVel[i*3+a]*dt}}spGeo.attributes.position.needsUpdate=true}
const FN=4000,fOff=new Float32Array(FN*3),fGeo=new THREE.BufferGeometry();
for(let i=0;i<FN;i++){fOff[i*3]=Math.random()*80-40;fOff[i*3+1]=Math.random()*40-12;fOff[i*3+2]=Math.random()*80-40}
fGeo.setAttribute('position',new THREE.BufferAttribute(fOff,3));
const flakes=new THREE.Points(fGeo,new THREE.PointsMaterial({map:dotTex,size:.09,transparent:true,opacity:.9,depthWrite:false,toneMapped:false}));flakes.frustumCulled=false;scene.add(flakes);
const wrap=(x,a,s)=>((x-a)%s+s)%s+a;
function updFlakes(dt,vel){const f=WX.fall,n=Math.round(1200+f*2800),fs=1+f*2.4,wd=.5+WX.wind,tt=time;fGeo.setDrawRange(0,n);flakes.material.size=.08+f*.12;flakes.material.opacity=.75+f*.2;
  for(let i=0;i<n;i++){const sw=Math.sin(tt*1.3+i)*f*.6;fOff[i*3]=wrap(fOff[i*3]-(vel.x+wd+sw)*dt,-40,80);fOff[i*3+1]=wrap(fOff[i*3+1]-(vel.y+fs*(.7+(i%7)*.08))*dt,-12,40);fOff[i*3+2]=wrap(fOff[i*3+2]-(vel.z+wd*.35)*dt,-40,80)}fGeo.attributes.position.needsUpdate=true;flakes.position.copy(camera.position)}
class Tracks{
  constructor(n=7000){this.n=n;this.pos=new Float32Array(n*18);this.col=new Float32Array(n*18).fill(1);this.i=0;this.last=null;
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(this.pos,3));g.setAttribute('color',new THREE.BufferAttribute(this.col,3));
    this.mesh=new THREE.Mesh(g,new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide,blending:THREE.MultiplyBlending,transparent:true,depthWrite:false,fog:false,toneMapped:false,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4}));
    this.mesh.frustumCulled=false;this.mesh.renderOrder=1;scene.add(this.mesh);this.dirty=false}
  cut(){this.last=null}
  clear(){this.pos.fill(0);this.last=null;this.dirty=true}
  add(x,z,dx,dz,w,shade,H){
    const px=-dz,pz=dx,L={lx:x+px*w/2,lz:z+pz*w/2,rx:x-px*w/2,rz:z-pz*w/2,s:shade};L.ly=H(L.lx,L.lz)+.03;L.ry=H(L.rx,L.rz)+.03;
    const a=this.last;this.last=L;if(!a)return;
    const o=(this.i%this.n)*18;this.i++;
    const v=[[a.lx,a.ly,a.lz,a.s],[a.rx,a.ry,a.rz,a.s],[L.lx,L.ly,L.lz,L.s],[a.rx,a.ry,a.rz,a.s],[L.rx,L.ry,L.rz,L.s],[L.lx,L.ly,L.lz,L.s]];
    v.forEach((q,k)=>{this.pos[o+k*3]=q[0];this.pos[o+k*3+1]=q[1];this.pos[o+k*3+2]=q[2];const s=q[3];this.col[o+k*3]=1-s;this.col[o+k*3+1]=1-s*.82;this.col[o+k*3+2]=1-s*.45});
    this.dirty=true}
  flush(){if(!this.dirty)return;const g=this.mesh.geometry;g.attributes.position.needsUpdate=true;g.attributes.color.needsUpdate=true;this.dirty=false}
}
const tracks=new Tracks();
let trackAcc=0;

// ---------- audio ----------
let SFX_ON=true;try{SFX_ON=localStorage.getItem('rl2-sfx')!=='off'}catch(e){}
function toggleSfx(){SFX_ON=!SFX_ON;try{localStorage.setItem('rl2-sfx',SFX_ON?'on':'off')}catch(e){}if(ac){SFX_ON?ac.resume():ac.suspend()}syncSfx();toast('Sound effects '+(SFX_ON?'on':'off'))}
function syncSfx(){for(const id of['optSfx','pSfx']){const e=$(id);if(e)e.textContent='Sound effects: '+(SFX_ON?'On':'Off')}}
let ac=null,windG,windF,hissG,scrapeG,scrapeF,noiseBuf;
function initAudio(){if(ac)return;try{
  ac=new (window.AudioContext||window.webkitAudioContext)();
  noiseBuf=ac.createBuffer(1,ac.sampleRate*2,ac.sampleRate);const d=noiseBuf.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
  const src=()=>{const s=ac.createBufferSource();s.buffer=noiseBuf;s.loop=true;s.start(Math.random());return s};
  windF=ac.createBiquadFilter();windF.type='lowpass';windG=ac.createGain();windG.gain.value=0;src().connect(windF).connect(windG).connect(ac.destination);
  const hf=ac.createBiquadFilter();hf.type='bandpass';hf.frequency.value=4600;hf.Q.value=1.4;hissG=ac.createGain();hissG.gain.value=0;src().connect(hf).connect(hissG).connect(ac.destination);
  scrapeF=ac.createBiquadFilter();scrapeF.type='bandpass';scrapeF.frequency.value=1300;scrapeF.Q.value=.6;scrapeG=ac.createGain();scrapeG.gain.value=0;src().connect(scrapeF).connect(scrapeG).connect(ac.destination);
}catch(e){ac=null}}
function thud(p){if(!ac)return;try{const t=ac.currentTime,o=ac.createOscillator(),g=ac.createGain();o.frequency.setValueAtTime(110,t);o.frequency.exponentialRampToValueAtTime(40,t+.22);g.gain.setValueAtTime(clamp(p*.04,.04,.6),t);g.gain.exponentialRampToValueAtTime(.001,t+.3);o.connect(g).connect(ac.destination);o.start(t);o.stop(t+.32)}catch(e){}}
function whoosh(p){if(!ac)return;try{const t=ac.currentTime,s=ac.createBufferSource(),f=ac.createBiquadFilter(),g=ac.createGain();s.buffer=noiseBuf;f.type='bandpass';f.Q.value=2;f.frequency.setValueAtTime(600,t);f.frequency.exponentialRampToValueAtTime(3200,t+.25);
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(clamp(p*.08,.05,.35),t+.05);g.gain.exponentialRampToValueAtTime(.001,t+.35);s.connect(f).connect(g).connect(ac.destination);s.start(t,Math.random());s.stop(t+.4)}catch(e){}}
function chime(){if(!ac)return;try{const t=ac.currentTime;[660,880,1320].forEach((f,i)=>{const o=ac.createOscillator(),g=ac.createGain();o.type='triangle';o.frequency.value=f;g.gain.setValueAtTime(0,t+i*.08);g.gain.linearRampToValueAtTime(.12,t+i*.08+.02);g.gain.exponentialRampToValueAtTime(.001,t+i*.08+.5);o.connect(g).connect(ac.destination);o.start(t+i*.08);o.stop(t+i*.08+.55)})}catch(e){}}

// ---------- models in scene ----------
let cockpit=null,rider=null,STATS=bikeStats(),eyeY=1.72;
function buildBikes(){setTimeout(()=>{try{renderTrickHelp()}catch(e){}},0);if(cockpit)camera.remove(cockpit.root);if(rider)scene.remove(rider.root);STATS=bikeStats();try{visited.veh=visited.veh||{};visited.veh[STATS.kind]=1;saveVisited();if(Object.keys(visited.veh).length>=5)challenge('bikes')}catch(e){}
  cockpit=makeBike(true);camera.add(cockpit.root);for(const k of['head','hips','torso','chest','neck'])cockpit.R[k].visible=false;cockpit.root.traverse(o=>{if(o.isMesh){o.castShadow=false;o.frustumCulled=false}});
  rider=makeBike();scene.add(rider.root);rider.root.visible=false}
buildBikes();
// suspension: two ski contacts on springs, rider legs as a third softer spring
const SU={yf:0,vf:0,yr:0,vr:0,sf:0,sr:0,hy:0,hv:0,cf:0,cr:0,ym:0,pitch:0,absorb:0,skiF:0,skiR:0,clunk:0,front:1};
function suspStep(dt,spd){
  const st=STATS,rel=world.relief,wf=.66,wr=.58;
  const fx=P.p.x+fw.x*wf,fz=P.p.z+fw.z*wf,rx=P.p.x-fw.x*wr,rz=P.p.z-fw.z*wr;
  const sf=P.onGround?rel(fx,fz):SU.sf,sr=P.onGround?rel(rx,rz):SU.sr;
  const dsf=clamp((sf-SU.sf)/dt,-20,20),dsr=clamp((sr-SU.sr)/dt,-20,20);SU.sf=sf;SU.sr=sr;
  let loss=0,clunk=0;
  const end=(y,v,s,ds,T,k,d)=>{if(T<=0)return[s,ds,0,0];const sag=T*.25;let c=sag+s-y,a=c>0?k*(c-sag)-d*(v-ds):-k*sag;v+=a*dt;y+=v*dt;c=sag+s-y;let imp=0;
    if(c>T){imp=ds-v;y=s+sag-T;if(v<ds)v=lerp(v,ds,.6)}if(y>.35){y=.35;if(v>0)v*=.3}if(y<-.3){y=-.3;if(v<0)v=0}if(c>0)loss+=d*(v-ds)*(v-ds);return[y,v,clamp(c,0,T),Math.max(0,imp)]};
  const kF=355*st.kF,kR=355*st.kR,dF=13*st.dF,dR=13*st.dR;
  let r=end(SU.yf,SU.vf,sf,dsf,st.frontT,kF,dF);SU.yf=r[0];SU.vf=r[1];SU.cf=r[2];clunk=Math.max(clunk,r[3]);
  r=end(SU.yr,SU.vr,sr,dsr,st.rearT,kR,dR);SU.yr=r[0];SU.vr=r[1];SU.cr=st.rearT?r[2]:0;clunk=Math.max(clunk,st.rearT?r[3]:Math.abs(dsr)*.5);
  const ym=(SU.yf+SU.yr)/2,vm=(SU.vf+SU.vr)/2;
  SU.hv+=(-45*(SU.hy-ym)-8*(SU.hv-vm))*dt;SU.hy=clamp(SU.hy+SU.hv*dt,ym-.25,ym+.3);
  SU.ym=ym;SU.pitch=Math.atan2(SU.yf-SU.yr,1.24);SU.absorb=clamp(ym-SU.hy,-.12,.28);
  SU.front=st.frontT?SU.cf/st.frontT:1;
  // skis pitch to follow the bumps under them
  const sl=(x,z)=>rel(x+fw.x*.45,z+fw.z*.45)-rel(x-fw.x*.45,z-fw.z*.45);
  SU.skiF=P.onGround?Math.atan(sl(fx,fz)/.9)*.9:SU.skiF*Math.exp(-6*dt);SU.skiR=P.onGround?Math.atan(sl(rx,rz)/.9)*.9:SU.skiR*Math.exp(-6*dt);
  if(P.onGround&&spd>1){const f=Math.min(.02,loss*dt*.035/Math.max(spd*spd,9));P.v.multiplyScalar(1-f);
    if(clunk>1.2){P.v.multiplyScalar(1-Math.min(.12,clunk*.014));SU.clunk=Math.min(1,SU.clunk+clunk*.12);if(clunk>2.5)thud(clunk*2)}
    if(clunk>10&&spd>12&&world.inMoguls&&world.inMoguls(P.p.x,P.p.z)){crash('Bottomed out in the bumps');return}}
  SU.clunk*=Math.exp(-7*dt);
}
let npcs=[];
// other riders on the hill: each vehicle is built once, posed, and merged into a single mesh so dozens cost almost nothing
let NPC_GEOS=null;
function bakeRider(b,crouch){const old=BUILD;BUILD=Object.assign({},old,b);let B;try{B=makeBike(false)}finally{BUILD=old}
  poseBike(B,{cf:B.restF,cr:B.restR,frameY:0,framePitch:0,steer:0,whip:0,crouch,lean:0,absorb:0,skiF:0,skiR:0});B.root.updateMatrixWorld(true);
  const parts=[];B.root.traverse(o=>{let v=true;for(let p=o;p;p=p.parent)if(!p.visible){v=false;break}if(o.isMesh&&v&&o.geometry)parts.push({g:o.geometry,m:o.matrixWorld.clone(),c:(o.material.color||new THREE.Color(1,1,1)).clone()})});
  return mergeParts(parts)}
function npcGeos(){if(NPC_GEOS)return NPC_GEOS;const L=['ember','glacier','stealth','volt','royal','candy'],O=['navy','red','forest','sun','ice'];NPC_GEOS=[];
  [['bike',3],['ski',3],['board',3],['scoot',3],['skate',3]].forEach(([v,n],k)=>{for(let i=0;i<n;i++)NPC_GEOS.push({kind:v,geo:bakeRider({vehicle:v,livery:L[(k*2+i)%L.length],outfit:O[(k+i*2)%O.length],skis:['all','groom','pow','park'][i%4],board:['all','pow'][i%2]},v==='bike'?.35:.25)})});
  return NPC_GEOS}
// NPCs are drawn in batches: one instanced mesh per rider model (plus a shadow-casting copy for the ones near you)
const NPC_INST=new Map();
function npcProxy(geo){const o=new THREE.Object3D();o.geo=geo;o.matrixAutoUpdate=false;let g=NPC_INST.get(geo);if(!g){g={list:[]};NPC_INST.set(geo,g)}g.list.push(o);return o}
function clearNpcInst(){for(const g of NPC_INST.values()){if(g.near)scene.remove(g.near);if(g.far)scene.remove(g.far)}NPC_INST.clear()}
function buildNpcInst(){for(const g of NPC_INST.values())for(const k of['near','far']){const im=new THREE.InstancedMesh(g.list[0].geo,vcSmooth,g.list.length);im.frustumCulled=false;im.castShadow=k==='near';im.count=0;scene.add(im);g[k]=im}}
function flushNpcInst(){for(const g of NPC_INST.values()){if(!g.near)continue;let a=0,b=0;
  for(const o of g.list){if(!o.visible)continue;o.updateMatrix();if(Math.abs(o.position.x-P.p.x)<160&&Math.abs(o.position.z-P.p.z)<160)g.near.setMatrixAt(a++,o.matrix);else g.far.setMatrixAt(b++,o.matrix)}
  g.near.count=a;g.far.count=b;g.near.instanceMatrix.needsUpdate=true;g.far.instanceMatrix.needsUpdate=true}}
function makeNPCs(){
  npcs.forEach(n=>scene.remove(n.mesh));npcs=[];if(mode!=='fixed')return;
  const r=rng(42),runs=RUNS.filter(r=>{if(r.kind==='trail')return false;const pa=world.paths[r.id];return pa&&pa.len>120&&pa.hs[0]-pa.hs[pa.n]>15});
  // weight busy runs: greens & blues near the villages get most traffic
  const wt=r=>({green:4,blue:3,black:2,double:1}[r.diff]||2)*(r.kind==='powder'?.5:1),pool=[];runs.forEach(r=>{for(let k=0;k<Math.round(wt(r)*2);k++)pool.push(r)});
  {const geos=npcGeos();for(let i=0;i<130;i++){const gg=geos[i%geos.length],run=pool[(i*37+11)%pool.length],pa=world.paths[run.id],m=npcProxy(gg.geo);
    const base={bike:10,ski:9,board:8,scoot:8,skate:6}[gg.kind];npcs.push({mesh:m,pa,s:r()*pa.len*.9,spd:base+r()*5+(run.diff==='black'?3:0),v:6,ph:r()*6,amp:Math.min(run.w/2-4,5+r()*8),freq:.04+r()*.03,x:0,z:0,veh:true})}}
  for(let i=0;i<70;i++){const run=pool[(i*53+5)%pool.length],pa=world.paths[run.id],m=npcProxy(SKIER_GEOS[i%SKIER_GEOS.length]);
    npcs.push({mesh:m,pa,s:r()*pa.len*.9,spd:7+r()*6+(run.diff==='black'?4:0),v:6,ph:r()*6,amp:Math.min(run.w/2-4,6+r()*8),freq:.045+r()*.03,x:0,z:0})}
}
let crowd=[],lines=[];
// lift lines: people queue behind the loading spot, shuffle forward every few seconds, and the front one boards
function makeCrowd(){crowd.forEach(m=>scene.remove(m));crowd=[];lines=[];if(mode!=='fixed'||!world.lifts)return;const r=rng(7),geos=npcGeos();
  for(const L of world.lifts){if(!L.B||L.type==='carpet')continue;const k=L.type==='gondola'||L.type==='chair6'?7:L.surf?3:5,q={L,k,adv:r()*k,period:(L.surf?3.5:2.6)+r()*1.5,m:[]};
    for(let i=0;i<k;i++){const ski=r()<.6,m=npcProxy(ski?SKIER_GEOS[(i+L.id)%SKIER_GEOS.length]:geos[(i*3+L.id)%geos.length].geo);
      m.userData={ph:r()*6,side:(i%2?1:-1)*(2.2+r()*2),slot:i,jit:r()*1.2};crowd.push(m);q.m.push(m)}
    lines.push(q)}}
function updLines(dt){for(const q of lines){const L=q.L,far=Math.abs(L.B.x-P.p.x)>400||Math.abs(L.B.z-P.p.z)>400;q.adv+=dt/q.period;
    const step=Math.floor(q.adv)+ss(clamp((q.adv%1-.65)/.35,0,1));
    for(const m of q.m){m.visible=!far;if(far)continue;const u=m.userData;let s=((u.slot-step)%q.k+q.k)%q.k;
      const back=10+s*2.4+u.jit,side=u.side*Math.min(1,s/1.5+.35),x=L.B.x-L.dir.x*back+L.perp.x*side,z=L.B.z-L.dir.z*back+L.perp.z*side;
      const sc=s<.25?Math.max(.01,s/.25):1;m.scale.setScalar(sc);m.position.set(x,world.H(x,z),z);m.rotation.set(0,Math.atan2(L.dir.x,L.dir.z)+Math.PI+Math.sin(u.ph)*.25,Math.sin(time*.7+u.ph)*.04)}}}
function updNPCs(dt){
  updLines(dt);
  for(const n of npcs){const pa=n.pa;{const f0=n.s/pa.len*pa.n,i0=Math.min(pa.n-1,f0|0),i1=Math.min(pa.n,i0+3),seg=pa.len/pa.n*(i1-i0||1),sl=(pa.hs[i0]-pa.hs[i1])/seg;
      // speed follows the slope: quick on steeps, slow on flats, a gentle push on any uphill bit
      const tgt=sl<.02?2.4:clamp(n.spd*(.3+sl*3.2),2.4,n.spd*1.35);n.v+=(tgt-n.v)*Math.min(1,dt*1.4)}
    n.s+=n.v*dt;if(n.s>pa.len-6)n.s=4;
    const f=n.s/pa.len*pa.n,i=Math.min(pa.n-1,f|0),t=f-i,cx=lerp(pa.xs[i],pa.xs[i+1],t),cz=lerp(pa.zs[i],pa.zs[i+1],t);
    let dx=pa.xs[i+1]-pa.xs[i],dz=pa.zs[i+1]-pa.zs[i];const L=Math.hypot(dx,dz)||1;dx/=L;dz/=L;
    const wv=clamp((n.v-3)/6,0,1),ph=n.ph+n.s*n.freq,off=Math.sin(ph)*n.amp*wv,doff=Math.cos(ph)*n.amp*n.freq*wv;
    n.x=cx-dz*off;n.z=cz+dx*off;
    const ax=Math.abs(n.x-P.p.x),az=Math.abs(n.z-P.p.z),far=ax>500||az>500;n.mesh.visible=!far;if(far)continue;
    const y=world.H(n.x,n.z),yaw=Math.atan2(dx,dz)-Math.atan(doff);
    n.mesh.position.set(n.x,y,n.z);n.mesh.rotation.set(0,yaw+Math.PI,0);n.mesh.rotateZ(Math.cos(ph)*.3);}
  flushNpcInst();
}

// ---------- helpers ----------
function normalAt(x,z,o){const e=1,H=world.H,h=H(x,z),fx=(H(x+e,z)-h)/e,bx=(h-H(x-e,z))/e,fz=(H(x,z+e)-h)/e,bz=(h-H(x,z-e))/e;
  const gx=Math.abs(fx-bx)>.4?(Math.abs(fx)<Math.abs(bx)?fx:bx):(fx+bx)*.5,gz=Math.abs(fz-bz)>.4?(Math.abs(fz)<Math.abs(bz)?fz:bz):(fz+bz)*.5;return o.set(-gx,1,-gz).normalize()}
function setFw(n){fw.set(Math.sin(P.yaw),0,Math.cos(P.yaw));fw.addScaledVector(n,-fw.dot(n)).normalize();rt.crossVectors(fw,n).normalize()}
function placeAt(x,z,yaw,spd=0){REW.buf.length=0;if(world.lifts)for(const L of world.lifts)if(L.own)L.own.visible=false;P.p.set(x,world.H(x,z),z);P.yaw=yaw;P.v.set(Math.sin(yaw),0,Math.cos(yaw)).multiplyScalar(spd);
  Object.assign(P,{lean:0,onGround:true,flip:0,flipV:0,spin:0,spinV:0,whip:0,maxWhip:0,airT:0,charge:0,slip:0,mode:'carve',hockeySide:0,dip:0,driftT:0,man:false,manA:0,manBal:0,carveE:0,carveSide:0,trail:false});
  smN.set(0,1,0);tracks.cut();P.safe=[];Object.assign(SU,{yf:0,vf:0,yr:0,vr:0,sf:world.relief(x,z),sr:world.relief(x,z),hy:0,hv:0,cf:0,cr:0,ym:0,pitch:0,absorb:0,clunk:0});if(world.update)world.update(x,z,30);
  chaseDir.set(Math.sin(yaw),0,Math.cos(yaw));chasePos.copy(P.p).addScaledVector(chaseDir,-6);chasePos.y=Math.max(P.p.y+2.6,world.H(chasePos.x,chasePos.z)+1.3)}

// ---------- physics ----------
function takeoff(){
  normalAt(P.p.x,P.p.z,nrm);setFw(nrm);
  if(P.man)endManual(false);
  P.onGround=false;P.airT=0;P.spin=0;P.flipV=0;P.spinV=0;P.whip=0;P.maxWhip=0;P.tk={hold:{},rot:{}};P.flip=Math.asin(clamp(-fw.y,-1,1));P.carveE=0;P.carveSide=0;
  P.lock={tuck:!!keys.tuck,brake:!!keys.brake,left:!!keys.left,right:!!keys.right};
  P.takeoffAt={x:P.p.x,z:P.p.z,kick:(world.kickers||[]).find(k=>Math.hypot(P.p.x-k.x,P.p.z-k.z)<7)};
  tracks.cut();
}
function step(dt){
  if(state==='crash'){
    P.crashT+=dt;P.v.multiplyScalar(Math.exp(-2*dt));P.p.addScaledVector(P.v,dt);const hg=world.H(P.p.x,P.p.z);P.p.y=Math.max(hg,P.p.y-9*dt);if(P.p.y<hg+.01)P.p.y=hg;
    if(Math.random()<dt*30*Math.min(1,P.v.length()/6))emit(P.p.x,P.p.y+.2,P.p.z,P.v.x*.5+(Math.random()-.5)*3,1+Math.random()*3,P.v.z*.5+(Math.random()-.5)*3);
    if(P.crashT>1.4){if(mode==='endless')gameOver();else respawn(false)}
    return;
  }
  if(state!=='ride')return;
  P.prevY=P.p.y;if(P.onGround)groundStep(dt);else airStep(dt);
  if(state!=='ride')return;
  suspStep(dt,P.v.length());if(state!=='ride')return;
  world.inBounds(P.p);
  const s=P.v.length();if(s>P.topSpd)P.topSpd=s;
  if(s>25)challenge('speed');if(s>36.1)challenge('speed2');
  // obstacles
  let hit=null;const px=P.p.x,pz=P.p.z;
  world.nearObstacles(px,pz,t=>{if(hit)return;if(t.roof){const o=world.roofAt(px,pz);if(o===t.roof&&P.prevY<o.eave-.3)hit=t;return}const dx=px-t.x,dz=pz-t.z,r=t.r||.6;if(dx*dx+dz*dz<r*r&&(P.onGround||P.p.y<world.Hbase(t.x,t.z)+(t.r>2?8:6)))hit=t});
  if(hit&&hit.r<.3){P.v.multiplyScalar(.985);hit=null}
  if(hit){if(s>4.5){crash(hit.r>2?'Ran into a building':'Hit a tree');return}const dx=px-hit.x,dz=pz-hit.z,d=Math.hypot(dx,dz)||1,rr=hit.roof?Math.hypot(hit.roof.hx,hit.roof.hz)+.3:hit.r;P.p.x=hit.x+dx/d*rr;P.p.z=hit.z+dz/d*rr;if(hit.roof)P.p.y=world.H(P.p.x,P.p.z);P.v.multiplyScalar(.3)}
  for(const n of npcs){const dx=px-n.x,dz=pz-n.z;if(dx*dx+dz*dz<1.2&&P.p.y<world.H(n.x,n.z)+2&&s>4){crash('Collided with a skier');return}}
  // top-to-bottom run challenges + out of bounds
  if(mode==='fixed'){const r=world.runAt(px,pz);
    if(r){const pa=world.paths[r.id],d0=Math.hypot(px-pa.xs[0],pz-pa.zs[0]),d1=Math.hypot(px-pa.xs[pa.n],pz-pa.zs[pa.n]);
      if(d0<60&&P.trail!==r.id){P.trail=r.id;P.runCrash=P.crashes}
      if(P.trail===r.id&&d1<45){P.trail=false;runDone(r,P.crashes===P.runCrash)}}
    {const zn=world.zone(px,pz).name;for(const v of VILLAGES)if(zn===v.name&&!visited.v[v.name]){visited.v[v.name]=1;saveVisited();if(Object.keys(visited.v).length>=VILLAGES.length)challenge(rid('villages'))}}
    if(!inPoly(px,pz,BOUNDARY)){P.oobT=(P.oobT||0)+dt;if(P.oobT>7){P.oobT=0;toast('Brought you back inside the boundary');respawn(true);return}}else P.oobT=0}
  // safe points
  P.safeT+=dt;if(P.safeT>.25){P.safeT=0;if(P.onGround&&P.slip<.5&&s>1.5){P.safe.push({x:P.p.x,z:P.p.z,yaw:P.yaw});if(P.safe.length>40)P.safe.shift()}}
}
function endManual(dropped){
  const t=P.manT;P.man=false;
  if(t>.6){const base=Math.round(t*220);P.combo=time-P.lastLand<3.5?P.combo+1:1;P.lastLand=time;const pts=base*P.combo;P.score+=pts;
    popTrick('Manual'+(P.combo>1?`  ×${P.combo}`:''),`+${pts.toLocaleString()} · ${t.toFixed(1)} s`)}
  if(dropped){P.dip+=.12;thud(3)}
}
function groundStep(dt){
  const inS=(keys.right?1:0)-(keys.left?1:0);
  // edge build-up: lean grows progressively so turns "scoop" in
  P.lean+=(inS-P.lean)*Math.min(1,dt*(inS&&Math.sign(inS)===Math.sign(P.lean)?6:11));
  normalAt(P.p.x,P.p.z,nrm);
  P.v.y-=G*dt;const comp=-P.v.dot(nrm);P.v.addScaledVector(nrm,-P.v.dot(nrm));
  if(comp>.6){P.dip=Math.min(.45,P.dip+comp*.025);P.bump=Math.min(1,(P.bump||0)+comp*.05)}
  let spd=P.v.length();
  const velYaw=Math.atan2(P.v.x,P.v.z),groom=world.groom(P.p.x,P.p.z),edge=Math.abs(P.lean);
  const PD=powderAt(P.p.x,P.p.z),FL=STATS.float,plane=ss((spd-3)/(7/FL)),sinkT=PD*(1-.72*plane)/Math.sqrt(FL);P.pow=PD;P.sink+=(Math.min(.55,sinkT)-P.sink)*Math.min(1,dt*4);
  // manual
  if(keys.manual&&!P.man&&spd>2.5){P.man=true;P.manT=0;P.manBal=-.1;P.manN=0}
  if(P.man&&(!keys.manual||spd<1.5))endManual(false);
  const brake=keys.brake&&!keys.tuck&&!P.man;
  const md=P.man?'carve':brake&&(spd>2.5||P.mode==='hockey')?'hockey':keys.drift&&spd>2?'drift':'carve';
  if(md==='hockey'&&P.mode!=='hockey'){P.hockeySide=edge>.15?Math.sign(P.lean):P.lastSide;P.hockeyStart=spd;P.brakeT=0;P.hockeyDir=velYaw}
  if(md==='hockey'&&spd>2)P.hockeyDir+=wrapPi(velYaw-P.hockeyDir)*Math.min(1,dt*3);
  if(md!=='hockey'&&P.mode==='hockey')P.recover=.5;
  if(brake&&spd<=2.5&&md!=='hockey')P.v.multiplyScalar(Math.exp(-4*dt));
  if(md==='drift'&&P.mode!=='drift'&&edge>.1)P.yaw-=Math.sign(P.lean)*.18;
  P.mode=md;
  let yawRate=0;
  if(md==='hockey'){P.brakeT=(P.brakeT||0)+dt;const ang=Math.min(1.48,.45+P.brakeT*3.2);if(spd>.6)P.yaw+=wrapPi(velYaw-P.hockeySide*ang-P.yaw)*Math.min(1,dt*10);else P.yaw-=P.lean*1.2*dt}
  else if(md==='drift'){P.yaw-=P.lean*2.6*dt}
  else if(P.recover>0){P.recover-=dt;const d=wrapPi(P.hockeyDir-P.yaw);P.yaw+=d*Math.min(1,dt*14);if(Math.abs(d)<.05)P.recover=0}
  else if(edge>.02){const bite=Math.pow(edge,1.5),rate=clamp(2.5-spd*.05,1.1,2.5)*(.55+.45*bite)*STATS.turn*(SU.front<.03&&world.relief(P.p.x,P.p.z)>0?1.3:1);yawRate=P.lean*rate;P.yaw-=yawRate*dt}
  if(edge>.3)P.lastSide=Math.sign(P.lean);
  if(STATS.wobble&&spd>STATS.wobble){P.wob=(P.wob||0)+(spd-STATS.wobble)*dt*(keys.tuck?.5:.9);P.lean+=Math.sin(time*17)*Math.min(.06,(spd-STATS.wobble)*.004);if(P.wob>8){P.wob=0;crash('Speed wobbles');return}}else P.wob=Math.max(0,(P.wob||0)-dt*2);
  setFw(nrm);
  const vf=P.v.dot(fw),vl=P.v.dot(rt);
  P.slip=Math.atan2(Math.abs(vl),Math.abs(vf)+.001);
  // edges hold: lateral velocity is killed up to the grip limit (strong on groomers, a bit less in powder)
  const grip=(md==='carve'?(lerp(17*STATS.float,26*STATS.grip,groom)+10*edge)*(keys.tuck&&!P.man?.85:1):md==='drift'?3.4:6)*(P.recover>0?.15:1)*(SU.front<.03&&world.relief(P.p.x,P.p.z)>0?.55:1);
  const nvl=vl-Math.sign(vl)*Math.min(Math.abs(vl),(grip+(md==='carve'?Math.abs(vl)*6:0))*dt);
  const before=spd;
  P.v.copy(fw).multiplyScalar(vf).addScaledVector(rt,nvl);
  const after=P.v.length(),eff=md==='carve'?.97:md==='drift'?.45:0;
  if(after>1e-4)P.v.multiplyScalar((after+(before-after)*eff)/after);
  // carving: the edges bite, pump you forward through the arc and store energy for the edge change
  const latAcc=Math.abs(yawRate)*spd,cleanCarve=md==='carve'&&!P.man&&edge>.3&&P.slip<.22&&spd>5;
  P.edgeVis+=((cleanCarve?edge:0)-P.edgeVis)*Math.min(1,dt*6);
  if(cleanCarve){P.carveE=Math.min(4.5,P.carveE+latAcc*dt*.075*(1-Math.min(.7,PD*1.6)));P.v.addScaledVector(fw,Math.min(latAcc,22)*.038*dt)}
  else if(P.slip>.35)P.carveE*=Math.exp(-3*dt);
  const side=edge>.3?Math.sign(P.lean):0;
  if(P.carveSide&&side!==P.carveSide&&md==='carve'&&!P.man){
    if(P.carveE>.7){const b=Math.min(3,P.carveE*.68);P.v.addScaledVector(fw,b);P.boostFx=1;whoosh(b);
      P.carveChain=time-P.lastBoost<2.8?P.carveChain+1:1;P.lastBoost=time;if(P.carveChain>=5)challenge('carve');if(P.carveChain>=10)challenge('carve10');
      for(let q=0;q<26;q++){const sd=-P.carveSide,o=Math.random()*1.6-.2;emit(P.p.x+fw.x*o,P.p.y+.1,P.p.z+fw.z*o,P.v.x*.35+rt.x*sd*(3+Math.random()*4),1.5+Math.random()*3,P.v.z*.35+rt.z*sd*(3+Math.random()*4))}}
    P.carveE=0;P.carveSide=side;
  }else if(side)P.carveSide=side;
  spd=P.v.length();
  const sl=Math.sin(P.slip);
  let mu=lerp(.065/STATS.float,.028,groom)+(md==='hockey'?1.05:md==='drift'?.4:.25)*sl+PD*.45*(1-.8*plane)/FL;if(md==='hockey'&&spd<3)mu+=.9+PD;
  const pushing=keys.tuck&&md==='carve'&&spd<7&&!P.man;
  const kd=((keys.tuck&&md==='carve'&&!pushing&&!P.man?.0028:.0045)+(1-groom)*.0015/STATS.float+PD*.004/FL)/STATS.drag;
  if(PD>.18&&spd>6){P.powDist+=spd*dt;if(P.powDist>500)challenge('powder');if(P.powDist>2000)challenge('powder2');if(PD>.45)challenge('deep')}
  const ns=Math.max(0,spd-(mu*G*nrm.y+kd*spd*spd)*dt);if(spd>1e-4)P.v.multiplyScalar(ns/spd);
  P.pushPh=pushing||P.pushT>0?clamp(1-P.pushT/.42,0,1):0;P.pushT-=dt;if(pushing&&P.pushT<=0){const imp=Math.min(2.2,.7+Math.max(0,7-P.v.length())*.3)*(STATS.push||1);P.v.addScaledVector(fw,imp);P.pushT=.42;P.pushSide=-(P.pushSide||1);P.dip+=.07;thud(2)}
  if(P.v.length()<1.2)P.stillT+=dt;else P.stillT=0;
  // manual balance (W forward, S back). It's unstable: it keeps tipping the way it's leaning.
  if(P.man){P.manT+=dt;P.manN+=((Math.random()-.5)*9-P.manN)*Math.min(1,dt*2.5);
    const inB=(keys.brake?1:0)-(keys.tuck?1:0);
    P.manBal+=(P.manBal*1.5+P.manN*.32+(1-groom)*(Math.random()-.5)*2+inB*2.4+edge*.4)*dt;
    if(P.manT>5)challenge('manual');if(P.manT>10)challenge('manual10');
    if(P.manBal>1){crash('Looped out of the manual');return}
    if(P.manBal<-1)endManual(true)}
  P.manA+=((P.man?.26+P.manBal*.16:0)-P.manA)*Math.min(1,dt*10);
  if(md==='hockey'&&ns<.8&&P.hockeyStart>13.9){challenge('hockey');P.hockeyStart=0}
  if(md==='drift'&&P.slip>.3&&ns>6){P.driftT+=dt;if(P.driftT>3)challenge('drift')}else P.driftT=0;
  // spray
  let rate=0,kind=0;
  if(md==='hockey'&&ns>1.5){rate=ns*28;kind=2}else if(md==='drift'&&Math.abs(nvl)>1){rate=Math.abs(nvl)*16;kind=1}else if(cleanCarve&&ns>8){rate=edge*ns*2.4;kind=3}
  rate+=ns*(1-groom)*3.5;const puff=PD>.08?PD*ns*(md==='carve'?6+edge*30:40):0;rate+=puff;
  if(PD>.25&&ns>7&&(edge>.55||md!=='carve')){P.face=Math.min(1,P.face+dt*PD*2.2);if(P.face>.6)challenge('face')}
  const nEmit=rate*dt+Math.random();for(let q=0;q<(nEmit|0);q++){
    const back=kind===3||PD>.08?-.6+Math.random()*.5:Math.random()<.5?-.4:1.7,ex=P.p.x+fw.x*back,ez=P.p.z+fw.z*back,ey=world.H(ex,ez)+.08;
    let vx,vy,vz;
    if(kind===2){vx=P.v.x*.9+(Math.random()-.5)*3;vz=P.v.z*.9+(Math.random()-.5)*3;vy=1.5+Math.random()*3.5}
    else if(kind===1){const o=-Math.sign(vl||P.lean||1);vx=P.v.x*.4+rt.x*o*(2+Math.random()*4);vz=P.v.z*.4+rt.z*o*(2+Math.random()*4);vy=1.2+Math.random()*3}
    else if(kind===3){const o=-Math.sign(P.lean);vx=P.v.x*.55+rt.x*o*(1+Math.random()*2.5);vz=P.v.z*.55+rt.z*o*(1+Math.random()*2.5);vy=.8+Math.random()*1.6}
    else{vx=P.v.x*.3+(Math.random()-.5)*2;vz=P.v.z*.3+(Math.random()-.5)*2;vy=1+Math.random()*2.2}
    if(PD>.08&&Math.random()<.6){const o=-Math.sign(P.lean||1);vx=P.v.x*.25+rt.x*o*(1.5+Math.random()*3)+(Math.random()-.5)*2;vz=P.v.z*.25+rt.z*o*(1.5+Math.random()*3)+(Math.random()-.5)*2;vy=1.5+Math.random()*2.5+PD*3}
    emit(ex,ey,ez,vx,vy,vz)}
  // tracks: thin deep groove when carving, wide smear when skidding
  trackAcc+=ns*dt;
  if(trackAcc>.3&&ns>.5){trackAcc=0;const vd=tmp.copy(P.v).setY(0).normalize();
    // track width follows what you're riding: two skis leave a wider pair than one ski bike line, and slides only widen it a little
    const fp={ski:.34,board:.3,skate:.22,scoot:.2}[STATS.kind]||Math.max(.14,STATS.skiW+.02);
    let w=fp,sh=.2;if(cleanCarve){w=fp*.8;sh=.34}else if(md!=='carve'||P.slip>.2){w=Math.min(fp*2.2,fp*(1+sl*1.2));sh=.12}if(groom<.3){w=Math.max(w,fp*1.15);sh=.26}if(PD>.06){w=Math.min(.9,Math.max(w,fp+PD*.5));sh=Math.min(.34,.2+PD*.4)}
    tracks.add(P.p.x,P.p.z,vd.x,vd.z,w,sh,world.Hbase)}
  // jump (hold to load, release to pop)
  if(keys.jump&&!P.man){P.charge=Math.min(.5,P.charge+dt)}
  else if(P.charge>0){P.v.addScaledVector(nrm,(2.8+P.charge*6)*STATS.pop);P.charge=0;P.p.y+=.12;takeoff();P.p.x+=P.v.x*dt;P.p.z+=P.v.z*dt;P.p.y+=P.v.y*dt;return}
  P.p.x+=P.v.x*dt;P.p.z+=P.v.z*dt;
  const py=P.p.y+P.v.y*dt,hg=world.H(P.p.x,P.p.z);
  if(py>hg+.3){P.p.y=py;takeoff()}else P.p.y=hg;
}
// ---------- vehicle tricks: each ride has its own four tricks on Q, E, Shift+Q, Shift+E ----------
// hold = a grab or pose you keep while holding the key; rot = a spin of part of the vehicle (one per tap, keeps going while held)
const TRICKS={
  bike:[{s:0,id:'whipL',name:'Whip left',type:'whip'},{s:1,id:'whipR',name:'Whip right',type:'whip'},{s:2,id:'superman',name:'Superman',type:'hold',pts:900},{s:3,id:'cancan',name:'Can-can',type:'hold',pts:700}],
  scoot:[{s:0,id:'barspin',name:'Barspin',type:'rot',dur:.36,pts:600},{s:1,id:'tailwhip',name:'Tailwhip',type:'rot',dur:.5,pts:800},{s:2,id:'superman',name:'Superman',type:'hold',pts:900},{s:3,id:'nohander',name:'No-hander',type:'hold',pts:600}],
  ski:[{s:0,id:'daffy',name:'Daffy',type:'hold',pts:600},{s:1,id:'mute',name:'Mute grab',type:'hold',pts:650},{s:2,id:'iron',name:'Iron cross',type:'hold',pts:750},{s:3,id:'eagle',name:'Spread eagle',type:'hold',pts:600}],
  board:[{s:0,id:'indy',name:'Indy grab',type:'hold',pts:650},{s:1,id:'melon',name:'Melon grab',type:'hold',pts:650},{s:2,id:'method',name:'Method',type:'hold',pts:850},{s:3,id:'shifty',name:'Shifty',type:'hold',pts:500}],
  skate:[{s:0,id:'kickflip',name:'Kickflip',type:'rot',dur:.42,pts:600},{s:1,id:'shove',name:'Pop shove-it',type:'rot',dur:.36,pts:450,half:true},{s:2,id:'heelflip',name:'Heelflip',type:'rot',dur:.42,pts:650},{s:3,id:'varial',name:'Varial flip',type:'rot',dur:.5,pts:800}]};
const SLOT_KEYS=['Q','E','Shift+Q','Shift+E'];function slotKeys(){const q=bindLabel('whipL'),e=bindLabel('whipR'),m=bindLabel('drift');return[q,e,m+'+'+q,m+'+'+e]}
function slotOn(s){const sh=!!keys.drift;return s===0?keys.whipL&&!sh:s===1?keys.whipR&&!sh:s===2?keys.whipL&&sh:keys.whipR&&sh}
function vehTricks(){return TRICKS[STATS.kind]||TRICKS.bike}
const TRICK_CH={tailwhip:'whip',whipL:'whip',whipR:'whip',barspin:'barspin',superman:'superman',daffy:'skitrick',iron:'iron',shifty:'boardtrick',shove:'shove',kickflip:'kickflip',heelflip:'kickflip',varial:'kickflip'};
function trickPose(){const o={};if(P.onGround||!P.tk)return o;for(const id in P.tk.hold){const a=P.tk.hold[id].a;if(a>.02)o[id]=a}
  for(const id in P.tk.rot){const r=P.tk.rot[id];if(r.ph>=0)o[id]=r.ph*TAU*(r.half?.5:1)}return o}
function updTricks(dt){if(!P.tk)P.tk={hold:{},rot:{}};
  for(const d of vehTricks()){if(d.type==='whip')continue;const held=slotOn(d.s);
    if(d.type==='hold'){const h=P.tk.hold[d.id]||(P.tk.hold[d.id]={a:0,t:0});h.a+=((held?1:0)-h.a)*Math.min(1,dt*(held?8:9));if(h.a>.8)h.t+=dt}
    else{const r=P.tk.rot[d.id]||(P.tk.rot[d.id]={ph:-1,n:0,half:!!d.half});if(r.ph<0&&held)r.ph=0;
      if(r.ph>=0){r.ph+=dt/(d.dur/Math.max(.6,STATS.spin));if(r.ph>=1){r.n++;r.ph=held?r.ph-1:-1}}}}}
function renderTrickHelp(){const el=$('trickHelp');if(el){el.innerHTML='';const V=VEHICLES.find(v=>v.id===(BUILD.vehicle||'bike'));const h=document.createElement('h4');h.textContent='Tricks on your '+(V?V.name.toLowerCase():'ride');el.append(h);
    for(const d of vehTricks()){const r=document.createElement('div'),a=document.createElement('span'),b=document.createElement('span');a.innerHTML=slotKeys()[d.s].split('+').map(k=>'<kbd>'+k+'</kbd>').join(' + ');b.textContent=d.name+(d.type==='hold'?' (hold the keys, let go before you land)':d.type==='rot'?' (tap, or hold to keep spinning)':'. Straighten out before you land');r.append(a,b);el.append(r)}}
  const k=$('trickKeys');if(k)k.textContent=vehTricks().map(d=>slotKeys()[d.s]+' '+d.name.replace(/ (left|right)$/,d.s?' →':' ←')).join('   ·   ')}
function airStep(dt){
  P.lean*=Math.exp(-6*dt);P.charge=0;P.manA*=Math.exp(-6*dt);P.edgeVis*=Math.exp(-6*dt);
  for(const k in P.lock)if(P.lock[k]&&!keys[k])P.lock[k]=false;
  const on=k=>keys[k]&&!P.lock[k];
  const sIn=(on('right')?1:0)-(on('left')?1:0),fIn=(on('tuck')?1:0)-(on('brake')?1:0),wIn=STATS.kind==='bike'?(slotOn(1)?1:0)-(slotOn(0)?1:0):0;updTricks(dt);
  P.spinV+=(sIn*4.6*STATS.spin-P.spinV)*Math.min(1,dt*(sIn?7:10));
  P.flipV+=(fIn*6.2*STATS.spin-P.flipV)*Math.min(1,dt*(fIn?6:9));
  P.yaw-=P.spinV*dt;P.spin+=P.spinV*dt;P.flip+=P.flipV*dt;
  if(!fIn){const d=Math.round((P.flip-.25)/TAU)*TAU+.25-P.flip;if(Math.abs(d)<.7)P.flip+=d*Math.min(1,dt*2.5)}
  P.whip+=(wIn*1.15-P.whip)*Math.min(1,dt*7);P.maxWhip=Math.max(P.maxWhip,Math.abs(P.whip));
  P.v.y-=GA*dt;const spd=P.v.length();P.v.multiplyScalar(1-.0028*spd*dt);
  P.p.addScaledVector(P.v,dt);P.airT+=dt;
  const hg=world.H(P.p.x,P.p.z);
  if(P.p.y<=hg){
    normalAt(P.p.x,P.p.z,nrm);setFw(nrm);
    const vn=P.v.dot(nrm);tmp.copy(P.v).addScaledVector(nrm,-vn);
    const vt=tmp.length(),c=vt>2?fw.dot(tmp)/vt:1,mis=wrapPi(P.flip-Math.asin(clamp(-fw.y,-1,1)));
    P.p.y=hg;P.onGround=true;
    const pwL=powderAt(P.p.x,P.p.z),hop=P.airT<.4&&Math.abs(P.spin)<1&&Math.abs(P.flip)<1;
    if(Math.abs(mis)>.8+(hop?.5:0)+pwL*1.2){crash(mis>0?'Nose-dived the landing':'Landed on the tail');return}
    if(c<.55-(hop?.25:0)-pwL*.4){crash(Math.abs(P.spin)>2?'Over-rotated the spin':'Landed sideways');return}
    if(Math.abs(P.whip)>.45){crash('Landed mid-whip');return}
    for(const d of vehTricks()){if(d.type==='hold'){const h=P.tk.hold[d.id];if(h&&h.a>.6){crash('Landed still holding the '+d.name.toLowerCase());return}}
      else if(d.type==='rot'){const r=P.tk.rot[d.id];if(r&&r.ph>=0){if(r.ph>.8){r.n++;r.ph=-1}else if(r.ph<.1)r.ph=-1;else{crash('Landed mid-'+d.name.toLowerCase());return}}}}
    if(vn<-22*(1+STATS.absorb*.12)){crash('Too hard a landing');return}
    SU.vf+=vn*.45;SU.vr+=vn*.45;
    P.v.copy(tmp).multiplyScalar(1-Math.min(.3,-vn*.009));thud(-vn);P.dip=clamp(-vn*.022,.05,.45);
    for(let q=0;q<Math.min(60,-vn*4);q++)emit(P.p.x+(Math.random()-.5),hg+.1,P.p.z+(Math.random()-.5),P.v.x*.3+(Math.random()-.5)*5,1+Math.random()*3,P.v.z*.3+(Math.random()-.5)*5);
    if(P.airT>P.bestAir)P.bestAir=P.airT;P.lastAir=P.airT;
    landTrick();P.flip=0;P.flipV=0;P.spinV=0;P.whip=0;
    if(keys.manual){P.man=true;P.manT=0;P.manBal=-.05;P.manN=0}
  }
}
function landTrick(){
  const nf=Math.round(P.flip/TAU),sp=Math.round(Math.abs(P.spin)/TAU),deg=sp*360,m=n=>n===2?'Double ':n>=3?'Triple ':'';
  let name='',pts=0;
  if(nf>0&&sp){name=m(nf)+'Misty '+deg;pts=nf*1400+sp*700+800;challenge('misty')}
  else if(nf<0&&sp){name=m(-nf)+'Cork '+deg;pts=-nf*1300+sp*700+600;challenge('misty')}
  else if(nf>0){name=m(nf)+'Front flip';pts=nf*1200;challenge('front')}
  else if(nf<0){name=m(-nf)+'Backflip';pts=-nf*1000;challenge('back')}
  else if(sp){name=String(deg);pts=sp*600}
  const parts=[];
  if(STATS.kind==='bike'&&P.maxWhip>.7){parts.push('Whip');pts+=500;challenge('whip')}
  if(P.tk)for(const d of vehTricks()){if(d.type==='hold'){const h=P.tk.hold[d.id];if(h&&h.t>.22){parts.push(d.name);pts+=d.pts+Math.round(h.t*450);if(TRICK_CH[d.id])challenge(TRICK_CH[d.id]);if(STATS.kind==='board'&&h.t>=1&&d.id!=='shifty')challenge('grab')}}
    else if(d.type==='rot'){const r=P.tk.rot[d.id];if(r&&r.n){parts.push(m(r.n)+d.name);pts+=Math.round(d.pts*r.n*(r.n>1?1.3:1));if(TRICK_CH[d.id])challenge(TRICK_CH[d.id])}}}
  if(parts.length){name=name?name+' + '+parts.join(' + ').toLowerCase():parts.join(' + ')}
  const trickd=parts.length>0;
  if(STATS.kind==='skate'&&P.airT>.35&&!P.takeoffAt?.kick){name=name||'Ollie';challenge('ollie')}
  const T=P.takeoffAt;
  if(T&&T.kick&&mode==='fixed'){const PK=RES.park;if(PK&&T.kick.park===PK.run){P.parkSet.add(T.kick.id);if(P.parkSet.size>=PK.n)challenge(PK.id)}if(T.kick.size==='XXL'&&RES.xxl)challenge(RES.xxl)}
  if(Math.abs(nf)>=2)challenge('double');if(sp>=2)challenge('720');if(sp>=3)challenge('1080');if(nf&&sp&&trickd)challenge('kitchen');if(P.airT>3)challenge('air3');
  if(!name&&P.airT>.7)name=P.airT>1.4?'Big air':'Air';
  if(!name)return;
  pts+=Math.round(P.airT*150);
  P.combo=time-P.lastLand<3.5?P.combo+1:1;P.lastLand=time;
  pts*=P.combo;P.score+=pts;if(pts>=10000)challenge('combo');if(P.combo>=4)challenge('combo4');if(P.score>=50000)challenge('score');
  popTrick(name+(P.combo>1?`  ×${P.combo}`:''),`+${pts.toLocaleString()} · ${P.airT.toFixed(1)} s air`);
}
function crash(why){if(state==='ride'&&window.MUSIC&&MUSIC.chime)MUSIC.chime();
  if(state!=='ride')return;P.crashes=(P.crashes||0)+1;state='crash';P.crashSide=P.lean<0?-1:1;P.crashT=0;P.whyCrash=why;thud(16);P.parkSet.clear();P.combo=0;P.man=false;P.carveChain=0;tracks.cut();
  flash(.75);$('crashMsg').textContent=why;$('crashMsg').classList.add('on');
}
function respawn(manual){
  $('crashMsg').classList.remove('on');
  const s=P.safe.length>8?P.safe[P.safe.length-9]:P.safe[0];
  if(s)placeAt(s.x,s.z,s.yaw,0);else placeAt(world.spawn.x,world.spawn.z,world.spawn.yaw,0);
  state='ride';flash(.5);
}
function gameOver(){
  state='over';$('crashMsg').classList.remove('on');
  const d=Math.max(0,Math.round(P.p.z-P.dist0)),score=Math.round(P.score+d);
  let best=0;try{best=+localStorage.getItem('rl2-endless-best')||0;if(score>best){best=score;localStorage.setItem('rl2-endless-best',best)}}catch(e){}
  $('oWhy').textContent=P.whyCrash||'Wiped out';$('oDist').textContent=UNITS.imp?Math.round(d*3.28084):d;$('oDistU').textContent=UNITS.imp?'feet':'metres';$('oTop').textContent=uSpd(P.topSpd);$('oTopU').textContent='top '+uSpdL();$('oAir').textContent=P.bestAir.toFixed(1);$('oScore').textContent=score.toLocaleString();$('oBest').textContent=best.toLocaleString();
  show('over');if(window.MP)MP.lmsOut(d);
}

// ---------- lifts ----------
let liftS=0,liftLook=0,liftPitch=0,curLift=null,seatOff=0;
function nearShop(){return mode==='fixed'&&P.onGround&&P.v.length()<7&&Math.hypot(P.p.x-SHOP.x,P.p.z-SHOP.z)<15}
let liftRev=false;
function nearLift(){if(mode!=='fixed'||!P.onGround||P.v.length()>9)return null;for(const L of world.lifts){const r=L.type==='carpet'?14:L.surf?16:30;if(Math.hypot(P.p.x-(L.B.x-L.dir.x*8),P.p.z-(L.B.z-L.dir.z*8))<r){L._rev=false;return L}
    if(L.both&&Math.hypot(P.p.x-(L.T.x+L.dir.x*8),P.p.z-(L.T.z+L.dir.z*8))<r){L._rev=true;return L}}return null}
function rideLift(L){curLift=L;liftRev=!!L._rev;state='lift';liftS=0;seatOff=0;if(window.MP)MP.onBoard(L);liftLook=0;tracks.cut();P.parkSet.clear();P.lifts.add(L.id);visited.l[L.id]=1;saveVisited();challenge('lift');if(Object.keys(visited.l).length>=LIFTS.length)challenge(rid('lifts'));for(const lc of RES.liftCh||[])if((lc.any&&lc.any.includes(L.id))||(lc.all&&lc.all.every(i=>visited.l[i])))challenge(lc.id);if(L.type==='tbar')challenge('tbar');if(WX.kind==='storm')challenge('storm');
  $('prompt').textContent=L.name+' · Space to skip · look around with the mouse or WASD';$('prompt').classList.add('on')}
function liftStep(dt){
  const L=curLift,sp=LIFT_SPD[L.type],len=L.surf?L.len:L.cumUp[L.cumUp.length-1];liftS+=dt*sp;
  liftLook+=(((keys.right?1:0)-(keys.left?1:0))*1.4-liftLook)*Math.min(1,dt*3);liftPitch+=(((keys.tuck?1:0)-(keys.brake?1:0))*.6-liftPitch)*Math.min(1,dt*3);
  if(L.surf){const t=Math.min(1,liftS/L.len),x=L.B.x+(L.T.x-L.B.x)*t+L.perp.x*seatOff,z=L.B.z+(L.T.z-L.B.z)*t+L.perp.z*seatOff;tmp.set(x,world.H(x,z),z);P.yaw=Math.atan2(L.dir.x,L.dir.z)}
  else if(liftRev){const L2=L.cumDn[L.cumDn.length-1];world.along(L.dn,L.cumDn,Math.max(0,L2-liftS),tmp);if(L.own){L.own.position.copy(tmp);L.own.rotation.y=L.yaw;L.own.visible=camMode!=='fp'}tmp.addScaledVector(L.perp,seatOff);tmp.y-=3.4;P.yaw=L.yaw+Math.PI}
  else if(!liftRev&&seatOff){world.along(L.up,L.cumUp,Math.min(liftS,len),tmp);if(L.own){L.own.position.copy(tmp);L.own.rotation.y=L.yaw+Math.PI;L.own.visible=!(L.type==='gondola'&&camMode==='fp')}tmp.addScaledVector(L.perp,seatOff);tmp.y-=L.type==='gondola'?3.4:2.1}
  else{world.along(L.up,L.cumUp,Math.min(liftS,len),tmp);if(L.own){L.own.position.copy(tmp);L.own.rotation.y=L.yaw+Math.PI;L.own.visible=!(L.type==='gondola'&&camMode==='fp')}tmp.y-=L.type==='gondola'?3.4:2.1}
  if(liftS>=len){if(L.own)L.own.visible=false;$('prompt').classList.remove('on');const ex=liftRev?L.exitB:L.exit,so=seatOff*3;placeAt(ex.x+Math.cos(ex.yaw)*so,ex.z-Math.sin(ex.yaw)*so,ex.yaw,2);state='ride';flash(.4);return}
  if(dt>0)P.v.copy(tmp).sub(P.p).divideScalar(dt);if(P.v.length()>60)P.v.set(0,0,0);P.p.copy(tmp);
}

// ---------- camera ----------
const XAX=V3(1,0,0);let fov=72,eh=1.72,roll=0,shakeT=0,steerA=0;
const look=V3(0,0,1),upS=V3(0,1,0),f0=V3(),u0=V3(),wl=V3(),wu=V3(),rr=V3(),camT=V3(),chaseDir=V3(0,0,1),chasePos=V3();
function toggleCam(){camMode=camMode==='fp'?'chase':'fp';try{localStorage.setItem('rl2-cam',camMode)}catch(e){}chasePos.copy(camera.position);syncOpts()}
try{camMode=localStorage.getItem('rl2-cam')||'fp'}catch(e){}
function updateCamera(dt){
  if(!world||state==='title'){camTitle(dt);return}
  const spd=P.v.length(),air=state==='ride'&&!P.onGround;
  normalAt(P.p.x,P.p.z,nrm);
  smN.lerp(air?tmp.set(0,1,0):nrm,Math.min(1,dt*14)).normalize();
  setFw(smN);
  P.boostFx*=Math.exp(-3*dt);
  if(state==='lift'){
    const d=curLift.dir,sg=liftRev?-1:1,a=liftLook,ca=Math.cos(a),sa=Math.sin(a);f0.set(sg*(d.x*ca+d.z*sa),-.16+liftPitch,sg*(-d.x*sa+d.z*ca)).normalize();
    cockpit.root.visible=false;
    if(camMode==='chase'){tmp.set(f0.x,0,f0.z).normalize();{const ca=Math.cos(CAM.a),sa=Math.sin(CAM.a);tmp.set(tmp.x*ca+tmp.z*sa,0,-tmp.x*sa+tmp.z*ca)}camT.copy(P.p).addScaledVector(tmp,-(CAM.d+1)).add(tmp2.set(0,CAM.h-.2,0));chasePos.lerp(camT,1-Math.exp(-dt*6));camera.position.copy(chasePos);camera.up.set(0,1,0);camera.lookAt(tmp.copy(P.p).add(tmp2.set(0,.8,0)));
      rider.root.visible=true;rider.root.position.copy(P.p);if(!curLift.surf)rider.root.position.y-=.45;rider.root.rotation.set(0,P.yaw+Math.PI,0);poseBike(rider,{cf:rider.restF,cr:rider.restR,frameY:0,framePitch:0,steer:0,whip:0,crouch:.9,lean:0,absorb:.25,skiF:0,skiR:0})}
    else{camera.position.copy(P.p).add(tmp.set(0,curLift.surf?1.6:.9,0));camera.up.set(0,1,0);camera.lookAt(tmp2.copy(camera.position).add(f0));rider.root.visible=false}
    mouseLook(dt);fovTo(68,dt);return;
  }
  if(camMode==='chase'){
    const vh=tmp.copy(P.v).setY(0);
    if(vh.length()>3&&state!=='crash')chaseDir.lerp(vh.normalize(),Math.min(1,dt*(air?1.5:3))).normalize();
    else if(state==='ride'&&P.onGround&&spd<1)chaseDir.lerp(tmp.set(Math.sin(P.yaw),0,Math.cos(P.yaw)),Math.min(1,dt*2)).normalize();
    {const ca=Math.cos(CAM.a),sa=Math.sin(CAM.a);tmp3.set(chaseDir.x*ca+chaseDir.z*sa,0,-chaseDir.x*sa+chaseDir.z*ca)}
    camT.copy(P.p).addScaledVector(tmp3,-CAM.d).add(tmp2.set(0,CAM.h,0));
    const gh=world.H(camT.x,camT.z)+1.3;if(camT.y<gh)camT.y=gh;
    chasePos.lerp(camT,1-Math.exp(-dt*(air?5:9)));
    {const gh2=world.H(chasePos.x,chasePos.z)+1.1;if(chasePos.y<gh2)chasePos.y=gh2}
    camera.position.copy(chasePos);camera.up.set(0,1,0);
    camera.lookAt(tmp.copy(P.p).addScaledVector(chaseDir,2.5*Math.cos(CAM.a)).add(tmp2.set(0,.9,0)));
    cockpit.root.visible=false;rider.root.visible=true;rider.root.position.copy(P.p);if(P.onGround)rider.root.position.y-=P.sink*.9;posRider(rider,dt);
    mouseLook(dt);fovTo(clamp(65+spd*.35+P.boostFx*5,65,90),dt);return;
  }
  rider.root.visible=false;
  let tilt=.16,k=Math.min(1,dt*16);
  if(state==='crash'){
    f0.copy(P.v).setY(0);if(f0.lengthSq()<.01)f0.set(Math.sin(P.yaw),0,Math.cos(P.yaw));f0.normalize().setY(-.5).normalize();u0.copy(smN);tilt=0;k=Math.min(1,dt*4);
    roll+=(1.3-roll)*Math.min(1,dt*3);eh+=(.35-eh)*Math.min(1,dt*4);
  }else if(P.onGround){
    f0.copy(fw);u0.copy(smN);tilt=.3-P.manA*.55;
    const rt0=P.mode==='hockey'?P.hockeySide*.12:P.mode==='drift'?P.lean*.1:P.lean*.13+P.edgeVis*Math.sign(P.lean)*.17;
    roll+=(rt0-roll)*Math.min(1,dt*7);
  }else{
    const c=Math.cos(P.flip),s=Math.sin(P.flip);tmp.set(Math.sin(P.yaw),0,Math.cos(P.yaw));
    f0.copy(tmp).multiplyScalar(c);f0.y-=s;u0.copy(tmp).multiplyScalar(s);u0.y+=c;
    tilt=.22;k=Math.min(1,dt*24);roll+=(P.whip*.22-roll)*Math.min(1,dt*10);
  }
  if(state!=='crash')eh+=(eyeY-eh)*Math.min(1,dt*20);
  wl.copy(f0).multiplyScalar(Math.cos(tilt)).addScaledVector(u0,-Math.sin(tilt));
  wu.copy(u0).multiplyScalar(Math.cos(tilt)).addScaledVector(f0,Math.sin(tilt));
  rr.crossVectors(wl,wu).normalize();wu.multiplyScalar(Math.cos(roll)).addScaledVector(rr,Math.sin(roll));
  look.lerp(wl,k).normalize();upS.lerp(wu,k).normalize();
  P.dip*=Math.exp(-7*dt);
  if(air){camera.position.copy(P.p);camera.position.y+=.7;camera.position.addScaledVector(u0,eh-.7)}
  else camera.position.copy(P.p).addScaledVector(smN,eh-P.dip*.5-P.sink*.85);
  shakeT+=dt;
  P.bump=(P.bump||0)*Math.exp(-6*dt);
  const sh=state==='ride'&&P.onGround?P.bump*.05+SU.clunk*.06+Math.min(.035,spd*.0009+(P.mode!=='carve'?P.slip*spd*.002:0)+(1-world.groom(P.p.x,P.p.z))*spd*.0007):0;
  camera.position.x+=(Math.sin(shakeT*53)+Math.sin(shakeT*31))*sh*.5;camera.position.y+=Math.sin(shakeT*47)*sh;
  camera.up.copy(upS);camera.lookAt(tmp.copy(camera.position).add(look));
  fovTo(clamp(72+spd*.6+(keys.tuck&&P.onGround?4:0)+P.boostFx*8,72,112),dt);
  // first-person: pose the same bike + rider, then anchor it so the rider's eye sits at the camera
  const cb=cockpit.root;cb.visible=state==='ride';
  steerA+=((P.onGround?(P.mode==='hockey'?-P.hockeySide*.15:-P.lean*.32):0)-steerA)*Math.min(1,dt*12);
  if(cb.visible){const vt=tilt;cb.position.set(0,0,0);cb.rotation.set(0,0,0);posePlayer(cockpit,dt);cb.updateMatrixWorld(true);
    const E=cockpit.R.head.getWorldPosition(tmp2);camera.worldToLocal(E);E.add(tmp.set(0,.08,{skate:.12,board:.12,ski:.15}[STATS.kind]||.5));eyeY=E.y;
    E.applyAxisAngle(XAX,vt);cb.rotation.set(vt,0,0);cb.position.copy(E).negate();}
  // turn your head with the mouse; the bike stays put
  if(mouseLook(dt)&&cb.visible){const qi=mlQ.clone().invert();cb.position.applyQuaternion(qi);cb.quaternion.premultiply(qi)}
}
// ---------- mouse look: click the game to grab the mouse, move it to look around, Esc lets go ----------
// chase camera you can place yourself: drag to swing it around and raise or lower it, scroll to zoom; remembered
const CAM={a:0,h:2.6,d:6};try{Object.assign(CAM,JSON.parse(localStorage.getItem('rl2-chasecam')||'{}'))}catch(e){}
function saveCam(){try{localStorage.setItem('rl2-chasecam',JSON.stringify(CAM))}catch(e){}}
let camDrag=false;
renderer.domElement.addEventListener('mousedown',e=>{if(e.button===0&&camMode==='chase'&&(state==='ride'||state==='lift'))camDrag=true});
addEventListener('mouseup',()=>{if(camDrag){camDrag=false;saveCam()}});
renderer.domElement.addEventListener('wheel',e=>{if(camMode!=='chase'||!(state==='ride'||state==='lift'))return;CAM.d=clamp(CAM.d*(1+Math.sign(e.deltaY)*.08),2.5,22);saveCam()},{passive:true});
function resetCam(){Object.assign(CAM,{a:0,h:2.6,d:6});saveCam();toast('Chase camera reset')}
let mlY=0,mlP=0,mlIdle=9;const mlQ=new THREE.Quaternion(),mlE=new THREE.Euler(0,0,0,'YXZ');
let mouseOn=true;try{mouseOn=localStorage.getItem('rl2-mouse')!=='off'}catch(e){}
renderer.domElement.addEventListener('click',()=>{if(mouseOn&&(state==='ride'||state==='lift')&&renderer.domElement.requestPointerLock)try{renderer.domElement.requestPointerLock()}catch(e){}});
addEventListener('mousemove',e=>{if(camDrag&&camMode==='chase'){CAM.a=wrapPi(CAM.a-e.movementX*.006);CAM.h=clamp(CAM.h-e.movementY*.025,.6,16);return}if(document.pointerLockElement!==renderer.domElement)return;mlY=clamp(mlY-e.movementX*.0022,-2.2,2.2);mlP=clamp(mlP-e.movementY*.0022,-1.1,1);mlIdle=0});
function mouseLook(dt){mlIdle+=dt;
  // in a run the view drifts back to straight ahead when you stop moving the mouse
  if(state==='ride'&&mlIdle>1.2){const k=Math.min(1,dt*2.5);mlY-=mlY*k;mlP-=mlP*k}
  if(Math.abs(mlY)<1e-4&&Math.abs(mlP)<1e-4){mlQ.identity();return false}
  mlE.set(mlP,mlY,0);mlQ.setFromEuler(mlE);camera.quaternion.multiply(mlQ);return true}
function fovTo(f,dt){fov+=(f-fov)*Math.min(1,dt*3);camera.fov=fov;camera.updateProjectionMatrix()}
const rm=new THREE.Matrix4(),rF=V3(),rU=V3(),rR=V3();
function posePlayer(R,dt){
  poseBike(R,{cf:SU.cf,cr:SU.cr,frameY:SU.ym,framePitch:SU.pitch,steer:steerA,whip:P.onGround?0:P.whip*.95,skiF:SU.skiF-SU.pitch,skiR:SU.skiR-SU.pitch,
    crouch:clamp((keys.tuck&&P.onGround&&P.v.length()>7?.55:0)+P.charge*1.3+(P.man?.15:0)+P.edgeVis*.25,0,1),lean:P.onGround?P.lean:0,absorb:SU.absorb,push:P.pushPh||0,pushSide:P.pushSide||1,tk:trickPose(),crash:state==='crash'?Math.min(1,P.crashT*5):0,air:!P.onGround&&state==='ride'?1:0,spd:P.v.length()});
  R.tiltG.rotation.x=P.manA;
}
// rider orientation (shared with multiplayer so friends see exactly how you're rotated)
function riderQuat(q){
  if(P.onGround||state==='crash'){rF.copy(fw);rU.copy(smN)}
  else{const c=Math.cos(P.flip),s=Math.sin(P.flip);tmp.set(Math.sin(P.yaw),0,Math.cos(P.yaw));rF.copy(tmp).multiplyScalar(c);rF.y-=s;rU.copy(tmp).multiplyScalar(s);rU.y+=c}
  rR.crossVectors(rF,rU).normalize();rU.crossVectors(rR,rF).normalize();
  let a=P.onGround?(P.mode==='hockey'?P.hockeySide*.35:P.mode==='drift'?P.lean*.3:P.lean*.35+P.edgeVis*Math.sign(P.lean)*.4):0;
  if(state==='crash')a=(P.crashSide||1)*1.45*(1-Math.exp(-P.crashT*7));
  const ca=Math.cos(a),sa=Math.sin(a);tmp.copy(rU).multiplyScalar(ca).addScaledVector(rR,sa);rR.multiplyScalar(ca).addScaledVector(rU,-sa);rU.copy(tmp);
  rm.makeBasis(rR,rU,tmp2.copy(rF).negate());return q.setFromRotationMatrix(rm)}
function poseParams(){return{cf:SU.cf,cr:SU.cr,frameY:SU.ym,framePitch:SU.pitch,steer:steerA,whip:P.onGround?0:P.whip*.95,skiF:SU.skiF-SU.pitch,skiR:SU.skiR-SU.pitch,
    crouch:clamp((keys.tuck&&P.onGround&&P.v.length()>7?.55:0)+P.charge*1.3+(P.man?.15:0)+P.edgeVis*.25,0,1),lean:P.onGround?P.lean:0,absorb:SU.absorb,man:P.manA,push:P.pushPh||0,pushSide:P.pushSide||1,tk:trickPose(),crash:state==='crash'?Math.min(1,P.crashT*5):0,air:!P.onGround&&state==='ride'?1:0,spd:P.v.length()}}
function posRider(R,dt){
  if(P.onGround||state==='crash'){rF.copy(fw);rU.copy(smN)}
  else{const c=Math.cos(P.flip),s=Math.sin(P.flip);tmp.set(Math.sin(P.yaw),0,Math.cos(P.yaw));rF.copy(tmp).multiplyScalar(c);rF.y-=s;rU.copy(tmp).multiplyScalar(s);rU.y+=c}
  rR.crossVectors(rF,rU).normalize();rU.crossVectors(rR,rF).normalize();
  let a=P.onGround?(P.mode==='hockey'?P.hockeySide*.35:P.mode==='drift'?P.lean*.3:P.lean*.35+P.edgeVis*Math.sign(P.lean)*.4):0;
  if(state==='crash')a=P.crashT*7;
  const ca=Math.cos(a),sa=Math.sin(a);tmp.copy(rU).multiplyScalar(ca).addScaledVector(rR,sa);rR.multiplyScalar(ca).addScaledVector(rU,-sa);rU.copy(tmp);
  rm.makeBasis(rR,rU,tmp2.copy(rF).negate());R.root.quaternion.setFromRotationMatrix(rm);
  steerA+=((P.onGround?(P.mode==='hockey'?-P.hockeySide*.15:-P.lean*.32):0)-steerA)*Math.min(1,dt*12);
  posePlayer(R,dt);
}
let titleA=0;
function camTitle(dt){
  titleA+=dt*.025;cockpit.root.visible=false;rider.root.visible=false;
  if(world&&world.kind==='fixed'){const tc=RES.titleCam(Math.sin(titleA)*.75),cx=tc.pos[0],cz=tc.pos[2];const y=Math.max(world.Hbase(cx,cz)+260,tc.min);camera.position.set(cx,y,cz);camera.up.set(0,1,0);camera.lookAt(...tc.look)}
  else{camera.position.set(0,1400,3200);camera.lookAt(0,500,800)}
  fovTo(55,dt);
}

// ---------- HUD ----------
let trickTimer=0,toastTimer=0,zoneShown='',miniT=0;
function popTrick(t,sub){const el=$('trick');el.textContent=t;const s=document.createElement('small');s.textContent=sub;el.append(s);el.classList.add('on');trickTimer=1.9}
function toast(t){const el=$('toast');el.textContent=t;el.classList.add('on');toastTimer=3.2}
function flash(o){const f=$('flash');f.style.transition='none';f.style.opacity=o;requestAnimationFrame(()=>{f.style.transition='opacity .8s';f.style.opacity=0})}
const SCREENS=['title','pause','map','over','help','garage','races','raceDone','mp','settings'];
function show(id){SCREENS.forEach(s=>$(s).hidden=s!==id);$('hud').hidden=!!id}
function hud(dt){
  const spd=P.v.length();
  $('kmh').textContent=uSpd(spd);$('spdU').textContent=uSpdL();$('gauge').firstChild.style.width=Math.min(100,spd*3.6/1.2)+'%';
  const d=mode==='endless'?Math.max(0,Math.round(P.p.z-P.dist0)):0;
  $('score').textContent=Math.round(P.score+d).toLocaleString();
  $('modeTag').textContent=P.man?'Manual '+P.manT.toFixed(1)+' s':P.boostFx>.4?'Carve boost!':P.mode==='hockey'?'Hockey stop':P.mode==='drift'?'Drift':!P.onGround?'Air '+P.airT.toFixed(1)+' s':P.edgeVis>.35?'Carving':spd<1.2?'Stopped':'';
  const z=world.zone(P.p.x,P.p.z);
  if(z.name+z.sub!==zoneShown){zoneShown=z.name+z.sub;const el=$('zone');el.innerHTML='';const c=document.createElement('canvas');c.width=c.height=52;if(z.diff!=='none')diffIcon(c.getContext('2d'),z.diff,26,26,30);else{const x=c.getContext('2d');x.fillStyle='#fff';x.beginPath();x.moveTo(26,8);x.lineTo(44,42);x.lineTo(8,42);x.closePath();x.fill()}
    const t=document.createElement('div'),b=document.createElement('b'),s=document.createElement('small');b.textContent=z.name;s.textContent=z.kind==='trail'?'Tree trail · watch your speed':z.sub||'';t.append(b,s);el.append(c,t);el.classList.remove('pulse');void el.offsetWidth;el.classList.add('pulse')}
  const cb=$('combo');const left=3.5-(time-P.lastLand);if(P.combo>0&&left>0&&P.onGround){cb.classList.add('on');cb.firstChild.style.width=(left/3.5*100)+'%'}else cb.classList.remove('on');
  const mm=$('manMeter');mm.hidden=!P.man;if(P.man)mm.lastChild.style.top=(50-P.manBal*46)+'%';
  if(state==='ride'){const pr=$('prompt'),L=nearLift();if(nearShop()){pr.textContent='Press Enter to open Yelo Shak Tuning';pr.classList.add('on')}else if(L){pr.textContent='Press Enter to ride the '+L.name+(L.both?' to '+(L._rev?RES.mainVillage:L.link):'');pr.classList.add('on')}else if(P.stillT>.8&&P.onGround){pr.textContent='Hold W to push off · A/D to turn on the spot';pr.classList.add('on')}else pr.classList.remove('on')}
  miniT-=dt;if(miniT<=0){miniT=.1;drawMini()}
}
function drawMini(){
  if(!miniOn)return;const cv=$('mini'),x=cv.getContext('2d'),S=cv.width;x.clearRect(0,0,S,S);
  if(mode!=='fixed'||!mapImg){x.fillStyle='#e8eef6';x.fillRect(0,0,S,S);x.fillStyle='#ff5a1f';x.beginPath();x.arc(S/2,S/2,10,0,TAU);x.fill();return}
  const span=700/MAPS*2,sx=(P.p.x-FX.x0)/MAPS*2-span/2,sz=(P.p.z-FX.z0)/MAPS*2-span/2;
  x.save();x.beginPath();x.arc(S/2,S/2,S/2,0,TAU);x.clip();x.fillStyle='#e8eef6';x.fillRect(0,0,S,S);
  if(miniRot){x.translate(S/2,S/2);x.rotate(Math.PI+P.yaw);x.translate(-S/2,-S/2)}
  x.drawImage(mapImg,sx-span*.25,sz-span*.25,span*1.5,span*1.5,-S*.25,-S*.25,S*1.5,S*1.5);
  if(window.NAV&&NAV.wp){const a=((NAV.wp.x-FX.x0)/MAPS*2-sx)*S/span,b=((NAV.wp.z-FX.z0)/MAPS*2-sz)*S/span,ca=clamp(a,10,S-10),cb=clamp(b,10,S-10);x.fillStyle='#ffc21a';x.strokeStyle='#fff';x.lineWidth=3;x.beginPath();x.arc(ca,cb,7,0,TAU);x.fill();x.stroke()}
  const k=S/span;for(const n of npcs){const a=((n.x-FX.x0)/MAPS*2-sx)*k,b=((n.z-FX.z0)/MAPS*2-sz)*k;if(a>0&&a<S&&b>0&&b<S){x.fillStyle='rgba(27,29,34,.75)';x.beginPath();x.arc(a,b,4,0,TAU);x.fill()}}
  if(window.MP)MP.drawMini(x,k,sx,sz,S);
  x.translate(S/2,S/2);x.rotate(-P.yaw);x.fillStyle='#ff5a1f';x.strokeStyle='#fff';x.lineWidth=3;x.beginPath();x.moveTo(0,16);x.lineTo(11,-10);x.lineTo(0,-4);x.lineTo(-11,-10);x.closePath();x.fill();x.stroke();x.restore();
}

// ---------- challenges ----------
// challenges tied to one resort get that resort's id in front (Ridgeline keeps the old ids so progress carries over)
const rid=id=>RES.id==='ridgeline'?id:RES.id+':'+id;
const CH=[
  // riding
  ['speed','Hit '+uKmh(90)],['speed2','Hit '+uKmh(130)],['carve','Chain 5 carve boosts'],['carve10','Chain 10 carve boosts'],['manual','Hold a manual for 5 seconds'],['manual10','Hold a manual for 10 seconds'],
  ['hockey','Hockey stop from over '+uKmh(50)],['drift','Hold a drift for 3 seconds'],
  // tricks
  ['back','Land a backflip'],['front','Land a front flip'],['double','Land a double flip'],['misty','Land a misty or a cork'],['720','Land a 720'],['1080','Land a 1080'],['whip','Land a whip or a tailwhip'],
  ['kitchen','Land a flip + spin + a vehicle trick in one jump'],['air3','Get 3 seconds of airtime'],['combo4','Land a 4-trick combo'],['combo','Score 10,000 points in one trick'],['score','Reach 50,000 points in one session'],
  // powder and weather
  ['powder','Ride '+uDist(500)+' of deep powder'],['powder2','Ride '+uDist(2000)+' of deep powder in one day'],['face','Get a face shot in deep powder'],['deep','Find a '+uDepth(.45)+' deep stash'],['storm','Ride a lift in a snowstorm'],
  // exploring
  ['lift','Ride a chairlift'],['tbar','Ride a T-bar'],
  // races and garage
  ['bikes','Ride all five: ski bike, skis, snowboard, scooter and snowskate'],['skitrick','Land a daffy on skis'],['boardtrick','Land a shifty on a snowboard'],['ollie','Ollie the snowskate (hold and release jump)'],['barspin','Land a barspin on the snow scooter'],['superman','Land a superman on the ski bike or scooter'],['iron','Land an iron cross on skis'],['grab','Hold a snowboard grab for a full second'],['kickflip','Land a kickflip, heelflip or varial on the snowskate'],['shove','Land a shove-it on the snowskate'],
  ['gold','Win a gold medal in a race'],['golds','Win gold in 4 different races'],['tune','Change your setup at Yelo Shak Tuning'],
  // this resort
  [rid('runs10'),'Ride 10 different runs top to bottom'],[rid('runs25'),'Ride '+Math.min(25,RUNS.length)+' different runs top to bottom'],[rid('runsall'),'Ride every run at '+RES.name+' ('+RUNS.length+')'],
  [rid('lifts'),'Ride every lift at '+RES.name+' ('+LIFTS.length+')'],...(VILLAGES.length>1?[[rid('villages'),'Visit all '+VILLAGES.length+' villages']]:[]),[rid('races'),'Finish all '+RACES.length+' races at '+RES.name],
  ...RES.ch,
];
const VIS_KEY='rl2-vis'+(RES.id==='ridgeline'?'':'-'+RES.id);
let visited={v:{},l:{},r:{}};try{visited=Object.assign(visited,JSON.parse(localStorage.getItem(VIS_KEY)||'{}'))}catch(e){}
function saveVisited(){try{localStorage.setItem(VIS_KEY,JSON.stringify(visited))}catch(e){}}
const RUN_CH=RES.runCh||{},CLEAN=RES.clean||{};
function runDone(r,clean){{const vr=RES.vehRun&&RES.vehRun[r.id];if(vr&&vr[STATS.kind])challenge(vr[STATS.kind])}if(CLEAN[r.id]&&!clean){toast(r.name+' complete, but crash-free counts for the challenge');}else if(RUN_CH[r.id])challenge(RUN_CH[r.id]);
  if(!visited.r[r.id]){visited.r[r.id]=1;saveVisited();const n=Object.keys(visited.r).length;toast(`${r.name} done · ${n}/${RUNS.length} runs ridden`);if(n>=10)challenge(rid('runs10'));if(n>=Math.min(25,RUNS.length))challenge(rid('runs25'));if(n>=RUNS.length)challenge(rid('runsall'))}}
let done={};try{done=JSON.parse(localStorage.getItem('rl2-ch')||'{}')}catch(e){}
function challenge(id){if(done[id]||state==='title'||!CH.find(c=>c[0]===id))return;done[id]=1;try{localStorage.setItem('rl2-ch',JSON.stringify(done))}catch(e){}const c=CH.find(c=>c[0]===id);toast('Challenge complete · '+c[1]);chime();renderCh()}
function chUnits(){const T={speed:'Hit '+uKmh(90),speed2:'Hit '+uKmh(130),hockey:'Hockey stop from over '+uKmh(50),powder:'Ride '+uDist(500)+' of deep powder',powder2:'Ride '+uDist(2000)+' of deep powder in one day',deep:'Find a '+uDepth(.45)+' deep stash'};for(const c of CH)if(T[c[0]])c[1]=T[c[0]]}
function renderCh(){chUnits();const n=CH.filter(c=>done[c[0]]).length;$('chCount').textContent=`${n} of ${CH.length}`;$('chTitle').textContent=`Challenges ${n}/${CH.length}`;
  const ul=$('chList');ul.innerHTML='';const CHG={speed:'Riding',back:'Tricks',powder:'Powder and weather',lift:'Exploring',bikes:'Vehicles',gold:'Races and garage',[rid('runs10')]:RES.name};CH.forEach(([id,t])=>{if(CHG[id]){const h=document.createElement('li');h.className='h';h.textContent=CHG[id];ul.append(h)}const li=document.createElement('li');li.textContent=t;if(done[id])li.className='done';ul.append(li)})}

// ---------- minimap image ----------
let mapImg=null;
const MAPS=4,MW=Math.round((FX.nx-1)*FX.res/MAPS),MH=Math.round((FX.nz-1)*FX.res/MAPS);
// one detailed trail-map picture (2 m per pixel) shared by the minimap and the big 3D map, so both always show the same runs
function buildMap(){
  const c=document.createElement('canvas');c.width=MW*2;c.height=MH*2;const x=c.getContext('2d'),img=x.createImageData(MW,MH),w=fixedWorld;
  const LX=-.62,LY=.71,LZ=.33;
  for(let j=0;j<MH;j++)for(let i=0;i<MW;i++){const wx=FX.x0+i*MAPS,wz=FX.z0+j*MAPS,h=w.Hbase(wx,wz),hx=w.Hbase(wx+MAPS,wz)-w.Hbase(wx-MAPS,wz),hz=w.Hbase(wx,wz+MAPS)-w.Hbase(wx,wz-MAPS);
    const nl=Math.hypot(hx,2*MAPS,hz),dot=(-hx*LX+2*MAPS*LY-hz*LZ)/nl,sl=Math.hypot(hx,hz)/(2*MAPS);
    let l=clamp(.5+.62*dot,.42,1.12);const k=w.cell(wx,wz),pd=w.pd[k];
    let r=238,g=243,b=251;
    if(sl>.95&&h>treeline(wx)-120){r=128;g=124;b=130}
    if(!w.free[k]&&pd>6&&h<treeline(wx)&&h>2){const dn=(RES.treeD?RES.treeD(wx,wz):.7)*(1-ss((h-treeline(wx)+110)/110)),t=hsh(i>>1,j>>1,3),q=hsh(i,j,5);
      // white snow with little clusters of dark green: each speck is a tree or two
      if(t<dn*.5&&q<.8){r=34+q*22;g=74+q*26;b=48+q*16;l=.8+l*.25}else{r=r*.97;g=g*.985;b=b*.97}}
    if(w.gr[k]>.5){r=252;g=253;b=255}
    if(h<-1.5){r=74;g=122;b=176;l=1}
    if(!inPoly(wx,wz,BOUNDARY)){r=r*.86+30;g=g*.86+30;b=b*.86+36}
    // contour lines every 25 m, darker every 100 m
    const c0=Math.floor(h/25);if(h>3&&(c0!==Math.floor(w.Hbase(wx+MAPS,wz)/25)||c0!==Math.floor(w.Hbase(wx,wz+MAPS)/25)))l*=c0%4===0?.78:.9;
    const o=(j*MW+i)*4;img.data[o]=r*l;img.data[o+1]=g*l;img.data[o+2]=b*Math.min(1.08,l+.04);img.data[o+3]=255}
  const tmpc=document.createElement('canvas');tmpc.width=MW;tmpc.height=MH;tmpc.getContext('2d').putImageData(img,0,0);
  x.imageSmoothingEnabled=true;x.imageSmoothingQuality='high';x.drawImage(tmpc,0,0,MW*2,MH*2);
  const tp=(px,pz)=>[(px-FX.x0)/MAPS*2,(pz-FX.z0)/MAPS*2],pxm=2/MAPS;
  const path=pa=>{x.beginPath();for(let i=0;i<=pa.n;i++){const[a,b]=tp(pa.xs[i],pa.zs[i]);i?x.lineTo(a,b):x.moveTo(a,b)}};
  x.lineCap='round';x.lineJoin='round';
  // runs at their real width: white outline first, then the colour
  const order=RUNS.slice().sort((a,b)=>(a.kind==='powder')-(b.kind==='powder'));
  for(const run of order){if(run.kind==='trail')continue;const pa=w.paths[run.id],wd=Math.max(5,run.w*pxm);path(pa);x.setLineDash([]);x.strokeStyle='rgba(255,255,255,.95)';x.lineWidth=wd+5;x.stroke()}
  for(const run of order){const pa=w.paths[run.id],col=DIFF[run.diff].c,wd=Math.max(5,run.w*pxm);path(pa);
    if(run.kind==='trail'){x.setLineDash([]);x.strokeStyle='rgba(255,255,255,.9)';x.lineWidth=6;x.stroke();x.setLineDash([8,6]);x.strokeStyle=col;x.lineWidth=3.5;x.stroke()}
    else if(run.kind==='powder'){x.setLineDash([]);x.globalAlpha=.35;x.strokeStyle=col;x.lineWidth=wd;x.stroke();x.globalAlpha=1;x.setLineDash([3,9]);x.lineWidth=wd*.75;x.strokeStyle=col;x.stroke();x.setLineDash([])}
    else{x.setLineDash([]);x.strokeStyle=col;x.globalAlpha=run.kind==='cat'?.75:.9;x.lineWidth=run.kind==='park'?wd+2:wd;x.stroke();x.globalAlpha=1}}
  x.setLineDash([]);
  for(const L of LIFTS){const[a,b]=tp(L.B.x,L.B.z),[c2,d]=tp(L.T.x,L.T.z);x.strokeStyle='#fff';x.lineWidth=6;x.beginPath();x.moveTo(a,b);x.lineTo(c2,d);x.stroke();x.strokeStyle='#1e2228';x.lineWidth=3;x.setLineDash([12,5]);x.stroke();x.setLineDash([]);
    for(const[p,q]of[[a,b],[c2,d]]){x.fillStyle='#1e2228';x.fillRect(p-5,q-5,10,10);x.fillStyle='#fff';x.fillRect(p-2.5,q-2.5,5,5)}}
  x.strokeStyle='rgba(255,59,31,.8)';x.lineWidth=4;x.setLineDash([6,8]);x.beginPath();BOUNDARY.forEach((p,i)=>{const[a,b]=tp(p[0],p[1]);i?x.lineTo(a,b):x.moveTo(a,b)});x.closePath();x.stroke();x.setLineDash([]);
  x.textAlign='center';x.textBaseline='middle';
  const label=(t,px,pz,col='#1b1d22',size=24)=>{x.font=`800 ${size}px "Barlow Condensed", sans-serif`;const[a,b]=tp(px,pz);x.lineWidth=6;x.strokeStyle='rgba(255,255,255,.95)';x.strokeText(t,a,b);x.fillStyle=col;x.fillText(t,a,b)};
  for(const run of RUNS){const pa=w.paths[run.id],i=Math.round(pa.n*.45);label(run.name,pa.xs[i],pa.zs[i]-14,run.diff==='black'||run.diff==='double'?'#1b1d22':DIFF[run.diff].c,24)}
  for(const L of LIFTS)label(L.name,(L.B.x+L.T.x)/2+18,(L.B.z+L.T.z)/2,'#30343b',19);
  for(const v of VILLAGES)label(v.name,v.x,v.z,'#7a3b12',30);
  mapImg=c;
}
function toggleMap(){
  if(state==='map'){state=resumeTo;show(null);return}
  if(state==='ride'||state==='lift')resumeTo=state;
  if(mode!=='fixed'){toast('The trail map only works at a resort, not in endless mode');return}
  if(!MAP3D.built)buildMap3D(world);
  MAP3D.target.set(lerp(RES.map.target[0],P.p.x,.6),300,lerp(RES.map.target[2],P.p.z,.6));
  state='map';show('map');
}
// ---------- menus / modes ----------
let prevState='ride';
function renderPauseVeh(){const vb=$('pVeh');if(!vb)return;vb.innerHTML='';const lock=!!RACE||(window.MP&&MP.lms);
  for(const v of VEHICLES){const b=document.createElement('button');b.className='chip'+((BUILD.vehicle||'bike')===v.id?' on':'');b.textContent=v.name;b.title=lock?'Finish the race first':v.desc;b.disabled=lock;
    b.onclick=()=>{if(BUILD.vehicle===v.id)return;BUILD.vehicle=v.id;saveBuild();buildBikes();if(window.MP&&MP.onBuildChanged)MP.onBuildChanged();toast('Switched to '+v.name);renderPauseVeh()};vb.append(b)}}
let resumeTo='ride';
function pause(on){if(on){if(state==='ride'||state==='lift')resumeTo=state;state='paused';show('pause');renderPauseVeh();$('pGarage').hidden=mode==='fixed';$('pQuitRace').hidden=!RACE;wxUI()}else{state=resumeTo;show(null)}}
function toggleHelp(){if(state==='help'){state=prevState;show(prevState==='title'?'title':prevState==='paused'?'pause':null);return}prevState=state;state='help';show('help')}
function syncOpts(){const c=camMode==='fp'?'First person':'Chase',q=QUALITY.high?'High':'Low';for(const id of['optCam','pCam'])$(id).lastChild.textContent=c;for(const id of['optQ','pQ'])$(id).lastChild.textContent=q}
function toggleQ(){QUALITY.high=!QUALITY.high;try{localStorage.setItem('rl2-q',QUALITY.high?'high':'low')}catch(e){}
  renderer.setPixelRatio(QUALITY.high?Math.min(devicePixelRatio,1.75):1);renderer.setSize(innerWidth,innerHeight);syncOpts()}
$('resume').onclick=()=>pause(false);
$('pMap').onclick=()=>{state=resumeTo;toggleMap()};
$('pHelp').onclick=()=>toggleHelp();$('optHelp').onclick=()=>toggleHelp();$('helpClose').onclick=()=>toggleHelp();
$('pCam').onclick=$('optCam').onclick=()=>toggleCam();
$('pQ').onclick=$('optQ').onclick=()=>toggleQ();
$('pQuit').onclick=()=>{endRace();toTitle()};
$('pSfx').onclick=$('optSfx').onclick=toggleSfx;syncSfx();
$('pGarage').onclick=()=>openGarage('pause');$('pSettings').onclick=()=>{state='settings';show('settings');wxUI();syncNavOpts()};$('setBack').onclick=()=>{state='paused';show('pause')};
function syncNavOpts(){if(window.MP)$('pShareLift').textContent='Ride lifts with friends: '+(MP.share?'On':'Off');for(const id of['pUnits','optUnits'])$(id).textContent='Units: '+(UNITS.imp?'Imperial':'Metric');$('pMouse').textContent='Mouse look: '+(mouseOn?'On':'Off');$('pMiniRot').textContent='Minimap: '+(miniRot?'Turns with you':'North up')}
$('pMouse').onclick=()=>{mouseOn=!mouseOn;try{localStorage.setItem('rl2-mouse',mouseOn?'on':'off')}catch(e){}if(!mouseOn&&document.exitPointerLock)document.exitPointerLock();syncNavOpts()};
$('pUnits').onclick=$('optUnits').onclick=()=>{UNITS.imp=!UNITS.imp;try{localStorage.setItem('rl2-units',UNITS.imp?'imp':'met')}catch(e){}syncNavOpts();renderCh();wxUI()};
$('pShareLift').onclick=()=>{MP.share=!MP.share;try{localStorage.setItem('rl2-sharelift',MP.share?'on':'off')}catch(e){}syncNavOpts()};
let miniOn=true;try{miniOn=localStorage.getItem('rl2-mini')!=='off'}catch(e){}
function syncMini(){$('mini').style.display=miniOn?'':'none';$('pMiniOn').textContent='Minimap: '+(miniOn?'Shown':'Hidden')}
{const rp=$('resPick');for(const R of RESORT_LIST){const b=document.createElement('button');b.className='chip'+(R.id===RES_ID?' on':'');b.textContent=R.name;b.title=R.blurb;
  b.onclick=()=>{if(R.id===RES_ID)return;if(window.MP&&MP.active){toast('Leave the lobby before switching resort');return}b.textContent='Loading '+R.name+'…';switchResort(R.id)};rp.append(b)}
  $('mapName').textContent=RES.name+(RES.id==='ridgeline'?' Resort':'');const gf=document.querySelector('#goFixed b');if(gf)gf.textContent=RES.name+(RES.id==='ridgeline'?' Resort':'');const gs=document.querySelector('#goFixed small');if(gs&&RES.blurb)gs.textContent=RES.blurb}
$('pCamReset').onclick=resetCam;
let bindWait=null;
function renderBinds(){const el=$('bindList');if(!el)return;el.innerHTML='';for(const a in BIND_DEF){const r=document.createElement('div');r.className='bindRow';const n=document.createElement('span');n.textContent=BIND_NAMES[a];
    const b=document.createElement('button');b.className='chip'+(bindWait===a?' on':'');b.textContent=bindWait===a?'Press a key… (Esc cancels)':keyName(BINDS[a][0])+(BINDS[a][1]?'  ·  '+keyName(BINDS[a][1]):'');
    b.onclick=()=>{bindWait=bindWait===a?null:a;renderBinds()};r.append(n,b);el.append(r)}}
addEventListener('keydown',e=>{if(!bindWait)return;e.preventDefault();e.stopImmediatePropagation();const a=bindWait;bindWait=null;
  if(e.code!=='Escape'){const old=BINDS[a][0];for(const o in BINDS)if(o!==a&&BINDS[o][0]===e.code){BINDS[o][0]=old;toast(BIND_NAMES[o]+' moved to '+keyName(old))}
    for(const o in BINDS)if(o!==a&&BINDS[o][1]===e.code)BINDS[o].splice(1,1);BINDS[a][0]=e.code;saveBinds();rebuildKmap();renderTrickHelp()}renderBinds()},true);
$('bindReset').onclick=()=>{BINDS=JSON.parse(JSON.stringify(BIND_DEF));saveBinds();rebuildKmap();renderTrickHelp();renderBinds();toast('Keys reset')};renderBinds();
$('pMiniOn').onclick=()=>{miniOn=!miniOn;try{localStorage.setItem('rl2-mini',miniOn?'on':'off')}catch(e){}syncMini()};syncMini();
$('pMiniRot').onclick=()=>{miniRot=!miniRot;try{localStorage.setItem('rl2-minirot',miniRot?'1':'0')}catch(e){}syncNavOpts()};setTimeout(syncNavOpts,0);$('wxChip').onclick=()=>cycleWeather();$('pWx').onclick=()=>cycleWeather();
$('pNewDay').onclick=()=>{newDay();tracks.clear();pause(false);toast('New day: '+WXK[WX.kind].name+' · '+uDepth(WX.depth)+' off piste')};
$('pQuitRace').onclick=()=>{endRace();pause(false);toast('Race abandoned')};$('garDone').onclick=()=>closeGarage();
$('pRaces').onclick=()=>openRaces('pause');$('optRaces').onclick=()=>{if(!fixedWorld||!fixedWorld.ready)return;startMode('fixed');openRaces('title')};
$('racesClose').onclick=()=>{if(GAR.from==='title'){state='title';show('title')}else{state='paused';show('pause')}};
$('rdRetry').onclick=()=>startRace(RACE.R);$('rdRide').onclick=()=>{endRace();state='ride';show(null)};
$('mapClose').onclick=()=>toggleMap();
$('again').onclick=()=>startMode('endless');$('oQuit').onclick=()=>toTitle();
$('goFixed').onclick=()=>startMode('fixed');$('goEndless').onclick=()=>startMode('endless');
function toTitle(){endRace();state='title';show('title');if(fixedWorld&&fixedWorld.ready)useWorld(fixedWorld);npcs.forEach(n=>scene.remove(n.mesh));npcs=[];crowd.forEach(m=>scene.remove(m));crowd=[];clearNpcInst()}
function useWorld(w){if(world&&world!==w)world.group.visible=false;world=w;w.group.visible=true;ranges.visible=true}
function startMode(m){
  initAudio();if(ac){if(SFX_ON&&ac.state==='suspended')ac.resume();else if(!SFX_ON)ac.suspend()}
  if(m==='fixed'&&(!fixedWorld||!fixedWorld.ready))return;
  mode=m;
  if(m==='fixed'){useWorld(fixedWorld);const s=world.spawn;placeAt(s.x,s.z,s.yaw,3);world.update(P.p.x,P.p.z,80)}
  else{if(endlessWorld)endlessWorld.dispose();endlessWorld=new EndlessWorld();useWorld(endlessWorld);placeAt(world.spawn.x,world.spawn.z,world.spawn.yaw,6);world.prime(P.p.x,P.p.z)}
  tracks.clear();clearNpcInst();makeNPCs();makeCrowd();buildNpcInst();
  Object.assign(P,{score:0,combo:0,topSpd:0,bestAir:0,lastAir:0,dist0:P.p.z,carveChain:0});P.parkSet.clear();P.lifts.clear();
  state='ride';show(null);syncOpts();
  $('touch').classList.add('show');zoneShown='';chasePos.copy(P.p).add(V3(0,3,-6));
}

// ---------- main loop ----------
const faceEl=document.getElementById('face');
let miniRot=false;try{miniRot=localStorage.getItem('rl2-minirot')==='1'}catch(e){}
let last=performance.now(),acc=0;
// ---------- rewind: hold Z to roll back along your path (up to 20 s), let go to carry on ----------
function rewindAllowed(){return!(RACE&&RACE.run)&&!(window.MP&&MP.lms)}
function rewindStep(dt){
  const want=keys.rewind&&rewindAllowed();
  if(!want){if(REW.on){REW.on=false;$('rewindFx').hidden=true;acc=0;if(state==='crash')state='ride'}
    if(keys.rewind&&!rewindAllowed()&&(REW.warn-=dt)<=0){REW.warn=2;toast('Rewind is off during races')}
    // record where you've been
    if(state==='ride'){REW.t+=dt;if(REW.t>=1/30){REW.t=0;REW.buf.push({p:P.p.clone(),v:P.v.clone(),yaw:P.yaw,lean:P.lean,g:P.onGround,flip:P.flip,flipV:P.flipV,spin:P.spin,spinV:P.spinV,whip:P.whip,airT:P.airT,mode:P.mode,man:P.man,manA:P.manA});if(REW.buf.length>600)REW.buf.shift()}}
    return false}
  if(!REW.on){REW.on=true;$('rewindFx').hidden=false;tracks.cut();if(state==='crash'){state='ride';$('crashMsg').classList.remove('on')}}
  // two snapshots per frame-tick at 30 Hz = double speed backwards
  REW.t+=dt;while(REW.t>=1/60&&REW.buf.length>1){REW.t-=1/60;REW.buf.pop()}
  const s=REW.buf[REW.buf.length-1];if(!s){return true}
  P.p.copy(s.p);P.v.copy(s.v);P.yaw=s.yaw;P.lean=s.lean;P.onGround=s.g;P.flip=s.flip;P.flipV=s.flipV;P.spin=s.spin;P.spinV=s.spinV;P.whip=s.whip;P.airT=s.airT;P.mode=s.mode;P.man=s.man;P.manA=s.manA;P.crashT=0;
  if(REW.buf.length<=1)$('rewindFx').textContent='⏪ Rewind · that\'s as far back as it goes';else $('rewindFx').textContent='⏪ Rewind · let go of Z to ride on';
  return true}
function frame(now){
  const rdt=Math.min(.5,(now-last)/1000),dt=Math.min(.05,rdt);last=now;time+=dt;
  if((state==='ride'||state==='crash')&&rewindStep(dt)){}
  else if(state==='ride'||state==='crash'){acc+=dt;let n=0;while(acc>=1/120&&n<8){step(1/120);acc-=1/120;n++}if(n===8)acc=0}
  else if(state==='lift')liftStep(rdt);
  if(world){
    const cx=state==='title'?RES.home.x:P.p.x,cz=state==='title'?RES.home.z:P.p.z;
    world.update(cx,cz,state==='title'?1:2);
    if(world.cullProps)world.cullProps(cx,cz);
    if(world.kind==='fixed'){world.updateLift(time,state==='lift'?P.p:null);if(state==='ride'||state==='crash'||state==='lift')updNPCs(dt)}
  }
  updateCamera(dt);if(window.MP)MP.tick(dt);if(window.NAV)NAV.tick(dt);if(window.ANIMALS&&mode==='fixed'){if(!ANIMALS.built&&fixedWorld&&fixedWorld.ready)ANIMALS.build(fixedWorld);ANIMALS.tick(dt)}
  {const sp=state==='ride'?P.v.length():0,k=clamp((sp-11)/22,0,1),t=1-Math.exp(-dt*3);POLEU.h.value+=(1+k*.8-POLEU.h.value)*t;POLEU.w.value+=(1+k*1.6-POLEU.w.value)*t;
    if(world&&world.dotMat)world.dotMat.color.setRGB(1+k*1.6,.35+k*.75,.06+k*.2)}
  const fp=state==='title'?V3(RES.home.x,500,RES.home.z):P.p;
  sun.position.copy(fp).addScaledVector(SUN,200);sun.target.position.copy(fp);
  sky.position.copy(camera.position);skyMat.uniforms.t.value=time*(.6+WX.wind*.4);
  ranges.position.set(camera.position.x,world&&world.kind==='endless'?camera.position.y-500:-160,camera.position.z);
  if(state==='ride'||state==='lift'||state==='crash')updWeather(dt);P.face*=Math.exp(-1.6*dt);faceEl.style.opacity=camMode==='fp'&&state==='ride'?Math.min(.85,P.face):0;
  updSpray(dt);updFlakes(dt,state==='ride'?P.v:V3());tracks.flush();
  if(ac){const t=ac.currentTime,on=state==='ride'&&P.onGround,spd=P.v.length();
    if(state==='lift'){const gust=.65+.35*Math.sin(t*.7)*Math.sin(t*1.9+1);windG.gain.setTargetAtTime(clamp(.006+WX.wind*.011*gust,0,.09),t,.4);windF.frequency.setTargetAtTime(220+WX.wind*55*gust,t,.4)}
    else{windG.gain.setTargetAtTime(state==='ride'?clamp(spd*spd*.0004+.01+WX.wind*.012,0,.4):0,t,.1);windF.frequency.setTargetAtTime(250+spd*45,t,.1)}
    hissG.gain.setTargetAtTime(on&&P.mode==='carve'?clamp(P.edgeVis*spd*.012,0,.2):0,t,.05);
    scrapeG.gain.setTargetAtTime(on?clamp((P.mode==='hockey'?spd*.03:P.mode==='drift'?P.slip*spd*.025:P.slip*spd*.01),0,.45):0,t,.05);
    scrapeF.frequency.setTargetAtTime(P.mode==='hockey'?900:1500,t,.1)}
  if(RACE&&(state==='ride'||state==='crash'))raceStep(dt);
  if(state==='ride'||state==='crash'){hud(dt);raceHud()}else if(state==='lift')hud(dt);
  {const tkEl=$('trickKeys');if(tkEl){const sh=state==='ride'&&!P.onGround&&P.airT>.2&&mode==='fixed';if(tkEl._s!==sh){tkEl._s=sh;tkEl.classList.toggle('on',sh)}}}
  if(trickTimer>0){trickTimer-=dt;if(trickTimer<=0)$('trick').classList.remove('on')}
  if(toastTimer>0){toastTimer-=dt;if(toastTimer<=0)$('toast').classList.remove('on')}
  if(state==='map')renderMap3D();else if(state==='garage')renderGarage(dt);else{renderer.setClearColor(0x000000,1);renderer.render(scene,camera)}
  if(document.pointerLockElement&&!(state==='ride'||state==='lift'))try{document.exitPointerLock()}catch(e){}
  requestAnimationFrame(frame);
}
renderCh();syncOpts();
applyPick();show('title');state='title';
requestAnimationFrame(frame);
(async()=>{
  fixedWorld=new FixedWorld();
  await fixedWorld.build(p=>{$('loadBar').style.width=Math.round(p*100)+'%'});
  if(RES.id==='bearvalley'&&window.BEAR_DEM_STATUS)toast(BEAR_DEM_STATUS);
  useWorld(fixedWorld);world.update(RES.home.x,RES.home.z,500);buildMap();
  $('loading').hidden=true;$('goFixed').disabled=false;
})();
