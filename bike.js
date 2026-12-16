'use strict';
// ================= TNGNT-style ski bike: parts, liveries, model with working suspension and a standing rider =================
const PARTS={
  frame:[
    {id:'drift',name:'Drift HT',desc:'Hardtail. Light and snappy, spins fast, rattles in bumps.',rear:0,weight:-2,spin:1.12,stab:-.05,dh:false},
    {id:'carve',name:'Carve FS',desc:'Full suspension, 120 mm out back. The all-rounder.',rear:.12,weight:0,spin:1,stab:0,dh:false},
    {id:'pro',name:'Carve Pro',desc:'140 mm, longer and calmer at speed.',rear:.14,weight:1,spin:.95,stab:.08,dh:false},
    {id:'shred',name:'Shred DH',desc:'180 mm downhill sled. Eats moguls and big landings, slow to spin.',rear:.18,weight:3,spin:.84,stab:.15,dh:true},
  ],
  fork:[
    {id:'coil120',name:'Coil 120',desc:'Plush coil fork. Supple on small bumps.',travel:.12,k:1,damp:1.1,weight:0},
    {id:'air140',name:'Air 140',desc:'Light air fork with more travel and pop.',travel:.14,k:1.1,damp:.9,weight:-1},
    {id:'dc180',name:'Dual Crown 180',desc:'Downhill fork. Huge travel, heavy steering.',travel:.18,k:.95,damp:1.25,weight:2,dc:true},
  ],
  shock:[
    {id:'coil',name:'Coil shock',desc:'Plush and planted.',k:1,damp:1.15,weight:1},
    {id:'air',name:'Air shock',desc:'Lighter and poppier.',k:1.12,damp:.9,weight:0},
  ],
  skis:[
    {id:'groom',name:'Groomer 99',desc:'Narrow carving skis. Bite hard on corduroy, sink in powder.',len:.99,width:.12,grip:1.15,float:.75,turn:1.08,spin:1,pop:1},
    {id:'all',name:'All-Mountain 110',desc:'TNGNT-style 99 cm, 117 mm waist. Good everywhere.',len:1.0,width:.15,grip:1,float:1,turn:1,spin:1,pop:1},
    {id:'pow',name:'Powder 130',desc:'Fat and floaty. Surf deep snow, skate on ice.',len:1.08,width:.2,grip:.85,float:1.4,turn:.92,spin:.95,pop:.95},
    {id:'park',name:'Park 90',desc:'Short twin tips. Quick spins and pop, twitchy at speed.',len:.9,width:.14,grip:.95,float:.95,turn:1.12,spin:1.15,pop:1.15},
  ],
  alpine:[
    {id:'groom',name:'Carver 165',desc:'Narrow race-cut carvers. Rail groomers, sink in powder.',len:1.65,width:.07,grip:1.18,float:.7,turn:1.1,spin:.95,pop:.95},
    {id:'all',name:'All-Mountain 178',desc:'Does everything well.',len:1.78,width:.09,grip:1.02,float:1,turn:1,spin:1,pop:1},
    {id:'pow',name:'Powder 186',desc:'Fat rockered skis. Float and surf deep snow, slide on ice.',len:1.86,width:.115,grip:.86,float:1.5,turn:.94,spin:.95,pop:.97},
    {id:'park',name:'Park Twin 170',desc:'Twin tips for spins, pop and landing switch.',len:1.7,width:.085,grip:.95,float:.95,turn:1.12,spin:1.2,pop:1.18},
  ],
  board:[
    {id:'all',name:'Freeride 156',desc:'Directional all-mountain board.',len:1.56,width:.26,grip:1,float:1.15,turn:1,spin:1.15,pop:1.1},
    {id:'groom',name:'Carve 162',desc:'Stiff and long. Lays down deep carves at speed.',len:1.62,width:.25,grip:1.15,float:1,turn:.95,spin:1,pop:1},
    {id:'pow',name:'Swallowtail 158',desc:'Powder surfer. Nose stays up in the deep stuff.',len:1.58,width:.3,grip:.9,float:1.7,turn:.95,spin:1.05,pop:1},
    {id:'park',name:'Park 148',desc:'Soft, short and spinny.',len:1.48,width:.25,grip:.92,float:1.05,turn:1.12,spin:1.3,pop:1.22},
  ],
  bars:[
    {id:'riser',name:'Riser 760',desc:'Wide bars, calm steering.',width:.38,turn:.96,stab:.05},
    {id:'bmx',name:'BMX 700',desc:'TNGNT-style BMX bars. Quick and direct.',width:.35,turn:1.06,stab:-.03},
  ],
};
const LIVERIES=[
  {id:'ember',name:'Ember',frame:'#ff5a1f',accent:'#1b1d22',ski:'#1d2230',pattern:'two'},
  {id:'glacier',name:'Glacier',frame:'#eef3f7',accent:'#18a7b5',ski:'#18a7b5',pattern:'stripe'},
  {id:'stealth',name:'Stealth',frame:'#26292e',accent:'#5b6068',ski:'#16181b',pattern:'solid'},
  {id:'volt',name:'Volt',frame:'#b6f23a',accent:'#16181b',ski:'#16181b',pattern:'stripe'},
  {id:'royal',name:'Royal',frame:'#1f4fbf',accent:'#e6b33a',ski:'#1f4fbf',pattern:'two'},
  {id:'candy',name:'Candy',frame:'#f26aa0',accent:'#ffffff',ski:'#ffffff',pattern:'fade'},
];
const OUTFITS=[
  {id:'navy',name:'Navy',jacket:'#2a4b6e',pants:'#23262d',helmet:'#f2f2ee'},
  {id:'red',name:'Patrol red',jacket:'#c9302c',pants:'#1f2227',helmet:'#1f2227'},
  {id:'forest',name:'Forest',jacket:'#2f6b4f',pants:'#3a3a35',helmet:'#e8e3d6'},
  {id:'sun',name:'Sunburst',jacket:'#f2b33d',pants:'#2b2f3a',helmet:'#ff5a1f'},
  {id:'ice',name:'Ice',jacket:'#dfe9f2',pants:'#2a4b6e',helmet:'#2a4b6e'},
];
const VEHICLES=[
  {id:'bike',name:'Ski bike',desc:'TNGNT-style ski bike with front and rear suspension. Fast, stable, eats bumps.'},
  {id:'scoot',name:'Snow scooter',desc:'Eretic-style snowscoot: a stunt scooter on two short skis. Light, quick, barspins and tailwhips. No suspension.'},
  {id:'ski',name:'Skis',desc:'Classic two-plank skiing. Skate to push off, carve hard, plant your poles. Pick skis for the snow.'},
  {id:'board',name:'Snowboard',desc:'Sideways stance, big float in powder, buttery spins. Slow to push on the flats.'},
  {id:'skate',name:'Snowskate',desc:'Bi-level snowskate, no bindings. Ollies and shove-its, sketchy at speed.'},
];
let BUILD={vehicle:'bike',frame:'carve',fork:'coil120',shock:'coil',skis:'all',bars:'bmx',livery:'ember',outfit:'navy',frameCol:null,accentCol:null};
try{Object.assign(BUILD,JSON.parse(localStorage.getItem('rl2-build')||'{}'))}catch(e){}
const part=(k)=>PARTS[k].find(p=>p.id===BUILD[k])||PARTS[k][0];
function saveBuild(){try{localStorage.setItem('rl2-build',JSON.stringify(BUILD))}catch(e){}}
// physics-facing stats
function gear(slot){const v=BUILD.vehicle||'bike',list=slot==='board'?PARTS.board:v==='ski'?PARTS.alpine:PARTS.skis,id=slot==='board'?(BUILD.board||'all'):BUILD.skis;return list.find(p=>p.id===id)||list[1]||list[0]}
function bikeStats(){
  const VK=BUILD.vehicle||'bike';
  if(VK==='ski'){const s=gear('skis');return{kind:'ski',rearT:.1,frontT:.1,kF:1.1,dF:1.1,kR:1.1,dR:1.1,grip:1.06*s.grip,float:.95*s.float,turn:1.14*s.turn,spin:1.12*s.spin,pop:1.02*s.pop,stab:.04+(s.len-1.75)*.4,drag:.995,absorb:.6,skiLen:s.len,skiW:s.width,dc:false,hard:false,push:1.35}}
  if(VK==='board'){const s=gear('board');return{kind:'board',rearT:.07,frontT:.07,kF:1.1,dF:1.1,kR:1.1,dR:1.1,grip:.98*s.grip,float:1.1*s.float,turn:1.02*s.turn,spin:1.2*s.spin,pop:1.1*s.pop,stab:.02+(s.len-1.55)*.3,drag:.99,absorb:.45,skiLen:s.len,skiW:s.width,dc:false,hard:false,push:.5}}
  if(VK==='skate')return{kind:'skate',rearT:0,frontT:0,kF:1,dF:1,kR:1,dR:1,grip:.8,float:.85,turn:1.18,spin:1.28,pop:1.22,stab:-.12,drag:.965,absorb:0,skiLen:1,skiW:.22,dc:false,hard:true,wobble:23};
  if(VK==='scoot'){const s=part('skis');return{kind:'scoot',rearT:0,frontT:.03,kF:1.4,dF:1,kR:1,dR:1,grip:.95*s.grip,float:1.15*s.float,turn:1.12*s.turn,spin:1.25*s.spin,pop:1.12*s.pop,stab:-.06+(s.len-1)*.3,drag:.985,absorb:.1,skiLen:.8*s.len,skiW:s.width,dc:false,hard:true}}
  const f=part('frame'),fk=part('fork'),sh=part('shock'),sk=part('skis'),b=part('bars');
  const weight=f.weight+fk.weight+(f.rear?sh.weight:0);
  return{kind:'bike',rearT:f.rear,frontT:fk.travel,kF:fk.k,dF:fk.damp,kR:sh.k,dR:sh.damp,grip:sk.grip,float:sk.float,turn:sk.turn*b.turn,spin:f.spin*sk.spin*(1-weight*.01),pop:sk.pop,
    stab:f.stab+b.stab+(sk.len-1)*.5,drag:1-weight*.006,absorb:(fk.travel+f.rear)/.24,skiLen:sk.len,skiW:sk.width,dc:!!fk.dc,hard:!f.rear};
}
function statBars(){const s=bikeStats();if(s.kind!=='bike'){s.absorb={scoot:.3,skate:.05,ski:.75,board:.6}[s.kind]}return[['Speed',.5+(s.drag-1)*8+s.stab*.6],['Carving grip',s.grip*.62],['Powder float',s.float*.55],['Bump absorption',s.absorb*.55],['Spin and pop',(s.spin*s.pop-.6)*1.25],['Stability',.5+s.stab*2.5]].map(([n,v])=>[n,clamp(v,.05,1)])}

// ---------- skier pose: facing forward, knees and ankles flexed, poles back ----------
function poseSki(B,c){
  B.frameG.position.copy(B.BAR).negate();B.frameG.position.y+=c.frameY||0;B.whipG.rotation.set(0,0,0);B.frameG.rotation.set(c.framePitch||0,0,0);
  const tk=c.tk||{},dfy=tk.daffy||0,irn=tk.iron||0,egl=tk.eagle||0,mut=tk.mute||0;
  const ln=c.lean||0,soff=i=>{const s=i?1:-1;return _v[18].set(s*.36*egl,.06*dfy,(i?.38:-.38)*dfy)};
  B.skiPair.forEach((g,i)=>{const s=i?1:-1,o=soff(i);g.position.set(s*.12+o.x,.02+o.y,-.05+o.z);g.rotation.set((i?-.55:.6)*dfy,(c.steer||0)*-.25+s*.55*irn-s*.35*egl,-ln*.55+s*.25*irn)});
  B.deck.position.x=ln*.06;
  B.inner.updateMatrixWorld(true);const inv=new THREE.Matrix4().copy(B.inner.matrixWorld).invert();B.deck.updateMatrixWorld(true);const toB=v=>v.applyMatrix4(B.deck.matrixWorld).applyMatrix4(inv);
  const fL=toB(_v[2].copy(B.pegs[0]).add(soff(0))),fR=toB(_v[3].copy(B.pegs[1]).add(soff(1))),mid=_v[6].copy(fL).add(fR).multiplyScalar(.5);
  const R=B.R,cr=Math.min(1,(c.crouch||0)+.5*mut+.3*irn+.15*dfy),ab=c.absorb||0;
  const hips=_v[7].set(mid.x*.5+ln*.18,mid.y+.86-cr*.32-ab,mid.z+.12+cr*.05);
  const sh=_v[8].copy(hips).add(V3(ln*.05,.48-cr*.1,-.17-cr*.12));
  R.hips.position.copy(hips);setSeg(R.torso,hips,sh,.15);R.chest.position.copy(sh).lerp(hips,.18);R.chest.rotation.set(-.3-cr*.2,0,0);
  const head=_v[9].copy(sh).add(V3(0,.19,-.06));setSeg(R.neck,sh,head,.055);R.head.position.copy(head);R.head.rotation.set(.12,0,0);
  for(const [s,f,th,shn,kn,bt,ua,fa,el,hd,pi] of[[-1,fL,R.thighL,R.shinL,R.kneeL,R.bootL,R.uaL,R.faL,R.elL,R.hL,0],[1,fR,R.thighR,R.shinR,R.kneeR,R.bootR,R.uaR,R.faR,R.elR,R.hR,1]]){
    const hip=_v[10].copy(hips).add(V3(s*.1,0,0)),foot=_v[11].copy(f).add(V3(0,.08,.02));
    const knee=ik(hip,foot,.46,.46,V3(0,.1,-1),_v[12]);setSeg(th,hip,knee,.075);setSeg(shn,knee,foot,.06);kn.position.copy(knee);
    bt.position.copy(f).add(V3(0,.06,0));bt.rotation.set(0,0,0);
    // poles: double-pole plant when pushing with W, tucked under the arms in a fast tuck, otherwise held ready
    const pp=c.push||0,sw=Math.sin(pp*Math.PI),tuck=!pp&&cr>.45;
    const shp=_v[13].copy(sh).add(V3(s*.19,-.03,0)),hand=_v[14].copy(shp).add(pp?V3(s*.16,-.22-.22*sw,-.55+.72*pp):tuck?V3(s*.12,-.3,-.38):V3(s*.14,-.36+cr*.12,-.3));
    if(mut&&s<0)hand.lerp(_v[17].copy(f).add(V3(.03,.13,-.26)),mut);if(egl)hand.lerp(_v[17].copy(shp).add(V3(s*.55,.12,.05)),egl);
    if(c.crash)hand.lerp(_v[18].copy(shp).add(V3(s*.62,.05,.15)),c.crash);
    const elb=ik(shp,hand,.3,.3,V3(s,-.3,.2),_v[15]);hd.position.copy(hand);
    if(B.fp){ua.visible=el.visible=false;const st=_v[13].copy(elb).sub(hand).normalize().multiplyScalar(.2).add(hand);setSeg(fa,st,hand,.045)}
    else{setSeg(ua,shp,elb,.055);setSeg(fa,elb,hand,.045);el.position.copy(elb)}
    if(B.poles){const [p,bk]=B.poles[pi],tip=_v[16].copy(hand).add(pp?V3(s*.1,-1.0-.12*sw,.25+.5*pp):tuck?V3(s*.05,-.22,1.05):V3(s*.08,-1.08,.42));setSeg(p,hand,tip,.012);bk.position.copy(tip).lerp(hand,.08)}
  }
}
// a pushing foot: plants beside the vehicle and sweeps back, then lifts and swings forward again
function pushFoot(p,x,z0,z1,gy,out){if(p<.55){const u=p/.55;return out.set(x,gy+.05,z0+(z1-z0)*u)}const u=(p-.55)/.45;return out.set(x,gy+.05+.2*Math.sin(u*Math.PI),z1+(z0-z1)*u)}
// lively board arms: the lead arm points down the board and drops toward the snow on toeside turns,
// both come up and forward on heelside turns, tuck in at speed, spread out for balance in the air, and sway a little
function boardArm(B,c,s,cr){const ln=clamp(c.lean||0,-1,1),sp=clamp((c.spd||0)/22,0,1),t=performance.now()/1000;
  B._air=(B._air||0)+(((c.air?1:0))-(B._air||0))*.12;const air=B._air,o=_v[19];
  if(s<0)o.set(.16+Math.abs(ln)*.14,-.3-ln*.14,-.38-(ln<0?-ln*.1:0)-sp*.06);
  else o.set(.06+Math.max(0,-ln)*.2+Math.max(0,ln)*.06,-.4+Math.abs(ln)*.12,.28+ln*.12);
  o.x+=(c.steer||0)*.08;o.lerp(_v[18].set(.24,-.44,s*.12),cr*.55);
  if(air>.01)o.lerp(_v[18].set(.06,.02+.05*Math.sin(t*6+s),s*.55),.65*air);
  o.y+=.025*Math.sin(t*2.1+s*1.3)*(1-air);return o}
// ---------- snowskate pose: sideways stance, knees bent toward the toe edge, arms out ----------
function poseSkate(B,c){
  B.frameG.position.copy(B.BAR).negate();B.frameG.position.y+=c.frameY||0;B.whipG.rotation.set(0,0,0);B.frameG.rotation.set(c.framePitch||0,0,0);
  const tk=c.tk||{},grab=Math.max(tk.indy||0,tk.melon||0,tk.method||0),mth=tk.method||0;
  B.whipG.rotation.y=(tk.shifty||0)*1.1;
  B.deck.position.set(0,0,0);B.deck.rotation.set(0,0,-(c.lean||0)*.28-mth*.45);
  B.inner.updateMatrixWorld(true);const inv=new THREE.Matrix4().copy(B.inner.matrixWorld).invert();
  B.deck.updateMatrixWorld(true);const toB=v=>v.applyMatrix4(B.deck.matrixWorld).applyMatrix4(inv);
  const fF=toB(_v[2].copy(B.pegs[0])),fR=toB(_v[3].copy(B.pegs[1])),mid=_v[6].copy(fF).add(fR).multiplyScalar(.5);
  const gToe=toB(_v[16].set(.13,.09,-.04)),gHeel=toB(_v[17].set(-.13,.09,-.1)),gy=toB(_v[18].set(0,0,0)).y;
  const R=B.R,cr=Math.min(1,(c.crouch||0)+grab*.75),ab=c.absorb||0;
  // snowskate flips: the board spins under your feet, your feet lift off it
  const kf=(tk.kickflip||0)-(tk.heelflip||0)+(tk.varial||0),sv=(tk.shove||0)+(tk.varial||0)/2,fl=kf||sv?Math.sin(Math.min(1,Math.abs(kf||sv*2)/TAU)*Math.PI):0;
  if(kf||sv){B.deck.rotation.set(0,sv,kf);B.deck.position.y=.1*fl}
  const hips=_v[7].set(mid.x+.06+(c.lean||0)*.1,mid.y+.78-cr*.32-ab,mid.z+.02);
  const sh=_v[8].copy(hips).add(V3(.08+(c.lean||0)*.06,.5-cr*.08,-.04));
  R.hips.position.copy(hips);setSeg(R.torso,hips,sh,.15);R.chest.position.copy(sh).lerp(hips,.18);R.chest.rotation.set(0,Math.PI/2,.1);
  const head=_v[9].copy(sh).add(V3(0,.2,-.04));setSeg(R.neck,sh,head,.055);R.head.position.copy(head);R.head.rotation.set(-.05,0,0);
  for(const [s,f,th,shn,kn,bt,ua,fa,el,hd] of[[-1,fF,R.thighL,R.shinL,R.kneeL,R.bootL,R.uaL,R.faL,R.elL,R.hL],[1,fR,R.thighR,R.shinR,R.kneeR,R.bootR,R.uaR,R.faR,R.elR,R.hR]]){
    const hip=_v[10].copy(hips).add(V3(0,0,s*.1)),foot=_v[11].copy(f).add(V3(0,.07+fl*.32,0));
    if(s>0&&c.push)pushFoot(c.push,fR.x+.3,-.12,.55,gy,foot);
    const knee=ik(hip,foot,.46,.46,V3(.7,.1,s*.2),_v[12]);setSeg(th,hip,knee,.075);setSeg(shn,knee,foot,.06);kn.position.copy(knee);
    bt.position.copy(foot).add(V3(0,-.03,0));bt.rotation.set(0,Math.PI/2*.85,0);
    const shp=_v[13].copy(sh).add(V3(0,-.03,s*.19)),hand=_v[14].copy(shp).add(boardArm(B,c,s,cr));
    if(s>0&&(tk.indy||0))hand.lerp(gToe,tk.indy);if(s<0&&(tk.melon||mth))hand.lerp(gHeel,Math.max(tk.melon||0,mth));
    if(c.crash)hand.lerp(_v[18].copy(shp).add(V3(s*.62,.05,.15)),c.crash);
    const elb=ik(shp,hand,.3,.3,V3(0,-.2,s),_v[15]);hd.position.copy(hand);
    if(B.fp){ua.visible=el.visible=false;const st=_v[13].copy(elb).sub(hand).normalize().multiplyScalar(.2).add(hand);setSeg(fa,st,hand,.045)}
    else{setSeg(ua,shp,elb,.055);setSeg(fa,elb,hand,.045);el.position.copy(elb)}
  }
}
// ---------- model ----------
const unitCyl=new THREE.CylinderGeometry(1,1,1,12);
function setSeg(m,a,b,r0){const d=tmpB.copy(b).sub(a),l=d.length();m.position.copy(a).add(b).multiplyScalar(.5);m.quaternion.setFromUnitVectors(UP,d.normalize());m.scale.set(r0,l,r0)}
const tmpB=V3();
function makeBike(fp=false){
  const S=bikeStats(),L=LIVERIES.find(l=>l.id===BUILD.livery)||LIVERIES[0],O=OUTFITS.find(o=>o.id===BUILD.outfit)||OUTFITS[0];
  const frameC=C(BUILD.frameCol||L.frame),accC=C(BUILD.accentCol||L.accent),skiC=C(L.ski);
  const mat=(c,r=.5,m=.15)=>new THREE.MeshStandardMaterial({color:c,roughness:r,metalness:m});
  const mFrame=mat(frameC,.42,.25),mAcc=mat(accC,.45,.2),mBlack=mat(C(0x17191d),.45,.3),mGold=mat(C(0xd4a23c),.3,.6),mBar=mat(C(0x2e3238),.35,.7),
    mSki=mat(skiC,.35,.15),mBase=mat(C(0x101114),.5,.1),mRub=mat(C(0x121316),.95,0),mSteel=mat(C(0x9aa3ad),.35,.8),
    mJacket=mat(C(O.jacket),.85,0),mPants=mat(C(O.pants),.9,0),mGlove=mat(C(0x1d2026),.85,0),mHelmet=mat(C(O.helmet),.35,.1),mGog=mat(C(0xffb347),.15,.4),mBoot=mat(C(0x2a2e36),.8,0);
  const root=new THREE.Group(),tiltG=new THREE.Group(),inner=new THREE.Group(),whipG=new THREE.Group(),frameG=new THREE.Group(),swingG=new THREE.Group(),steerG=new THREE.Group(),lowersG=new THREE.Group(),body=new THREE.Group();
  root.add(tiltG);tiltG.position.set(0,0,1.05);tiltG.add(inner);inner.position.set(0,0,-1.05);inner.add(whipG,body);
  const BAR=V3(0,1.06,-.34);whipG.position.copy(BAR);whipG.add(frameG);frameG.position.copy(BAR).negate();
  const add=(g,geo,m,p,r,s)=>{const o=new THREE.Mesh(geo,m);if(p)o.position.copy(p);if(r)o.rotation.set(r[0],r[1],r[2]);if(s)o.scale.copy(s);o.castShadow=true;g.add(o);return o};
  const tube=(g,a,b,r,m)=>{const o=new THREE.Mesh(unitCyl,m);setSeg(o,V3(...a),V3(...b),r);o.castShadow=true;g.add(o);return o};
  const dh=part('frame').dh,hard=S.hard,wf=dh?.02:0;
  // geometry anchors (frame space)
  const HT_T=V3(0,.96,-.38),HT_B=V3(0,.8,-.45+wf),BB=V3(0,.33,.03),ST_T=V3(0,.9,.14),PIV=V3(0,.46,.02),RA=V3(0,.17,.58),FA=V3(0,.17,-.66-wf*3);
  tube(frameG,HT_B.toArray(),HT_T.toArray(),.034,mFrame);
  tube(frameG,[0,.92,-.36],[0,.86,.1],.026,mFrame);                     // top tube
  tube(frameG,HT_B.toArray(),BB.toArray(),.034,mFrame);                // down tube
  tube(frameG,BB.toArray(),ST_T.toArray(),.026,mFrame);                // seat tube
  tube(frameG,[0,.86,.1],[0,.78,.06],.02,mFrame);
  add(frameG,new THREE.BoxGeometry(.07,.09,.12),mBlack,V3(0,.33,.03));   // BB shell
  add(frameG,new THREE.BoxGeometry(.13,.04,.22),mBlack,V3(0,.96,.16),[-.12,0,0]); // short saddle
  for(const s of[-1,1]){add(frameG,new THREE.BoxGeometry(.11,.025,.09),mBlack,V3(s*.13,.33,.03));tube(frameG,[s*.03,.33,.03],[s*.09,.33,.03],.012,mSteel)} // pegs
  const decal=(L.pattern==='stripe'||L.pattern==='two');if(decal){const d=add(frameG,new THREE.BoxGeometry(.075,.12,.25),mAcc,V3(0,.58,-.2));d.rotation.x=-.85}
  // rear: swingarm pivots at PIV, carries the rear ski mount
  swingG.position.copy(PIV);frameG.add(swingG);
  const rp=v=>v.clone().sub(PIV);
  for(const s of[-1,1]){tube(swingG,[s*.05,0,0],[s*.06,rp(RA).y,rp(RA).z],.018,hard?mFrame:mAcc);tube(swingG,[s*.06,rp(ST_T).y-.12,rp(ST_T).z-.02],[s*.06,rp(RA).y,rp(RA).z],.014,hard?mFrame:mAcc)}
  add(swingG,new THREE.BoxGeometry(.16,.05,.09),mBlack,rp(RA).add(V3(0,-.02,0)));
  const rearSki=new THREE.Group();rearSki.position.copy(rp(RA)).add(V3(0,-.12,0));swingG.add(rearSki);
  const shock=hard?null:add(frameG,unitCyl,mGold);const shockBody=hard?null:add(frameG,unitCyl,mBlack);
  const SH_A=V3(0,.8,-.16),SH_B_local=V3(0,.12,.12); // shock mount on frame / on swingarm (swing space)
  // steering: rotates about head tube axis; lowers slide up the fork with compression
  const axis=HT_T.clone().sub(HT_B).normalize();
  steerG.position.copy(HT_B);steerG.quaternion.setFromUnitVectors(UP,axis);frameG.add(steerG);
  const sp=v=>v.clone().sub(HT_B).applyQuaternion(steerG.quaternion.clone().invert());
  const crown=sp(HT_B);const axleL=sp(FA);
  add(steerG,new THREE.BoxGeometry(.2,.035,.08),mBlack,crown.clone().add(V3(0,-.03,0)));
  if(S.dc)add(steerG,new THREE.BoxGeometry(.2,.035,.07),mBlack,sp(HT_T).add(V3(0,.02,0)));
  for(const s of[-1,1]){tube(steerG,[s*.06,crown.y+(S.dc?.2:0),crown.z],[s*.06,crown.y-.34,crown.z],.019,mGold)}
  const bars=new THREE.Group();bars.position.copy(sp(HT_T));steerG.add(bars);
  tube(bars,[0,0,0],[0,.07,0],.02,mBlack);
  const bw=part('bars').width,barPts=[[-bw,.09,0],[-.16,.09,0],[-.08,.06,0],[.08,.06,0],[.16,.09,0],[bw,.09,0]].map(p=>V3(...p));
  add(bars,new THREE.TubeGeometry(new THREE.CatmullRomCurve3(barPts),30,.014,8,false),mBar);
  for(const s of[-1,1])tube(bars,[s*(bw-.11),.09,0],[s*bw,.09,0],.019,mRub);
  steerG.add(lowersG);
  for(const s of[-1,1])tube(lowersG,[s*.06,crown.y-.28,crown.z],[s*.06,axleL.y+.04,axleL.z],.026,mAcc);
  add(lowersG,new THREE.BoxGeometry(.15,.05,.08),mBlack,axleL.clone());
  const fsBase=new THREE.Group(),frontSki=new THREE.Group();lowersG.add(fsBase);fsBase.add(frontSki);fsBase.position.copy(axleL).add(V3(0,-.11,0));fsBase.quaternion.copy(steerG.quaternion.clone().invert());
  // skis (forward -z): tip rise, bumper block (SRS mount)
  const skiGeo=(len,w)=>{const sh=new THREE.Shape(),Ls=len;[[-Ls/2,0],[Ls/2-.16,0],[Ls/2-.04,.05],[Ls/2+.03,.13],[Ls/2,.15],[Ls/2-.1,.06],[Ls/2-.2,.025],[-Ls/2+.12,.025],[-Ls/2+.02,.06],[-Ls/2-.02,.09],[-Ls/2,.1],[-Ls/2+.06,.03],[-Ls/2+.12,0]].forEach((q,i)=>i?sh.lineTo(q[0],q[1]):sh.moveTo(q[0],q[1]));
    const g=new THREE.ExtrudeGeometry(sh,{depth:w,bevelEnabled:false});g.rotateY(Math.PI/2);g.translate(-w/2,0,0);return g};
  for(const sk of[frontSki,rearSki]){add(sk,skiGeo(S.skiLen,S.skiW),mSki,V3(0,-.05,0));add(sk,new THREE.BoxGeometry(S.skiW*.4,.006,S.skiLen*.7),mAcc,V3(0,-.02,0));add(sk,new THREE.BoxGeometry(.07,.06,.13),mBlack,V3(0,0,0))}
  // rider (dynamic limbs)
  const seg=(m,r)=>{const o=new THREE.Mesh(unitCyl,m);o.castShadow=true;o.userData.r=r;body.add(o);return o};
  const ball=(m,r)=>{const o=new THREE.Mesh(UNIT_SPH,m);o.scale.setScalar(r);o.castShadow=true;body.add(o);return o};
  const R={thighL:seg(mPants,.075),thighR:seg(mPants,.075),shinL:seg(mPants,.06),shinR:seg(mPants,.06),kneeL:ball(mPants,.068),kneeR:ball(mPants,.068),
    bootL:new THREE.Mesh(new THREE.BoxGeometry(.11,.12,.27),mBoot),bootR:new THREE.Mesh(new THREE.BoxGeometry(.11,.12,.27),mBoot),
    hips:ball(mPants,.15),torso:seg(mJacket,.16),chest:ball(mJacket,.17),neck:seg(mJacket,.06),uaL:seg(mJacket,.055),uaR:seg(mJacket,.055),faL:seg(mJacket,.045),faR:seg(mJacket,.045),
    elL:ball(mJacket,.05),elR:ball(mJacket,.05),hL:ball(mGlove,.052),hR:ball(mGlove,.052),head:new THREE.Group()};
  for(const b of[R.bootL,R.bootR]){b.castShadow=true;body.add(b)}
  R.chest.scale.set(.21,.13,.15);
  {const h=new THREE.Mesh(UNIT_SPH,mHelmet);h.scale.setScalar(.15);h.castShadow=true;const g=new THREE.Mesh(new THREE.BoxGeometry(.2,.07,.06),mGog);g.position.set(0,-.02,-.13);const c=new THREE.Mesh(new THREE.BoxGeometry(.16,.06,.1),mHelmet);c.position.set(0,-.12,-.1);R.head.add(h,g,c);body.add(R.head)}
  const Bk={root,tiltG,inner,whipG,frameG,swingG,steerG,lowersG,frontSki,rearSki,body,R,shock,shockBody,SH_A,SH_B_local,PIV,BAR,BB,S,fp,bars,kind:S.kind,
    restF:S.frontT*.25,restR:S.rearT*.25,pegs:[V3(-.13,.36,.03),V3(.13,.36,.03)],grips:[V3(-(bw-.05),.09,0),V3(bw-.05,.09,0)]};
  if(S.kind!=='bike')convertVehicle(Bk,{mFrame,mAcc,mBlack,mSki,mBase,mSteel,mRub,add,tube,skiGeo});
  return Bk;
}
// snowboard-shaped deck (forward -z), rounded nose and tail
function boardGeo(len,w,kick){const sh=new THREE.Shape(),L=len/2;sh.moveTo(-L,0);sh.lineTo(L-.12,0);sh.quadraticCurveTo(L,0,L+.03,kick);sh.lineTo(L-.02,kick+.02);sh.quadraticCurveTo(L-.1,.03,L-.16,.03);
  sh.lineTo(-L+.16,.03);sh.quadraticCurveTo(-L+.1,.03,-L+.02,kick+.02);sh.lineTo(-L-.03,kick);sh.quadraticCurveTo(-L,0,-L+.12,0);sh.lineTo(-L,0);
  const g=new THREE.ExtrudeGeometry(sh,{depth:w,bevelEnabled:true,bevelSize:.012,bevelThickness:.01,bevelSegments:2,curveSegments:6});g.rotateY(Math.PI/2);g.translate(-w/2,0,0);return g}
function convertVehicle(B,m){
  const hideAll=g=>g.traverse(o=>{if(o.isMesh)o.visible=false});
  if(B.kind==='scoot'){
    // Eretic-style snowscoot: a stunt scooter on two short skis. Small alloy deck with pins, rigid fork, T-bars.
    hideAll(B.frameG);if(B.shock){B.shock=null}
    const G=B.frameG,mDeck=new THREE.MeshStandardMaterial({color:B.accent||0x2b2e33,roughness:.4,metalness:.55});
    // rear ski under the deck
    const rs=new THREE.Group();rs.position.set(0,.03,.12);G.add(rs);B.rearSki=rs;
    m.add(rs,m.skiGeo(.82*B.S.skiLen/.8,B.S.skiW),m.mSki,V3(0,-.05,0));m.add(rs,new THREE.BoxGeometry(.06,.006,.55),m.mAcc,V3(0,-.02,0));
    // risers + deck (58 x 14 cm, pins on top)
    for(const z of[-.08,.3])m.add(G,new THREE.BoxGeometry(.1,.16,.06),m.mBlack,V3(0,.11,z));
    m.add(G,new THREE.BoxGeometry(.14,.035,.58),m.mFrame,V3(0,.205,.11));
    for(let i=0;i<14;i++)m.add(G,new THREE.BoxGeometry(.012,.01,.012),m.mSteel,V3(((i%2)-.5)*.08,.228,-.12+i*.035));
    m.add(G,new THREE.BoxGeometry(.13,.05,.08),m.mFrame,V3(0,.205,.43)); // tail
    // neck + 81 degree head tube
    const HB=V3(0,.31,-.21),HT=V3(0,.48,-.237);
    m.tube(G,[0,.21,-.15],HB.toArray(),.03,m.mFrame);m.tube(G,HB.toArray(),HT.toArray(),.032,m.mFrame);
    const axis=HT.clone().sub(HB).normalize();B.headAxis=axis;
    const sg=new THREE.Group();sg.position.copy(HB);G.add(sg);B.steerG=sg;
    const inv=new THREE.Quaternion().setFromUnitVectors(UP,axis).invert(),sp=v=>v.clone().sub(HB).applyQuaternion(inv);
    // rigid fork down to the front ski
    const ax=sp(V3(0,.11,-.46));const lg=new THREE.Group();sg.add(lg);B.lowersG=lg;
    for(const s of[-1,1])m.tube(lg,[s*.045,0,0],[s*.045,ax.y+.02,ax.z],.016,m.mSteel);
    m.add(lg,new THREE.BoxGeometry(.12,.035,.06),m.mBlack,V3(0,.01,0));
    const fb=new THREE.Group();lg.add(fb);fb.position.copy(ax).add(V3(0,-.06,0));fb.quaternion.copy(inv);
    const fs=new THREE.Group();fb.add(fs);B.frontSki=fs;m.add(fs,m.skiGeo(.66*B.S.skiLen/.8,B.S.skiW),m.mSki,V3(0,-.03,0));m.add(fs,new THREE.BoxGeometry(.06,.006,.42),m.mAcc,V3(0,0,0));
    // T-bars: 62 cm wide, top at about 92 cm off the snow, slight backsweep
    const bars=new THREE.Group();bars.position.copy(sp(HT));sg.add(bars);B.bars=bars;
    m.tube(bars,[0,0,0],[0,.4,.0],.017,m.mBar||m.mSteel);m.add(bars,new THREE.BoxGeometry(.06,.05,.07),m.mBlack,V3(0,.02,0));
    const bw=.31,pts=[[-bw,.42,.04],[-.12,.42,0],[0,.41,0],[.12,.42,0],[bw,.42,.04]].map(p=>V3(...p));
    m.add(bars,new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),24,.014,8,false),m.mSteel);
    for(const s of[-1,1])m.tube(bars,[s*(bw-.1),.42,.03],[s*bw,.42,.04],.018,m.mRub);
    B.grips=[V3(-(bw-.05),.42,.035),V3(bw-.05,.42,.035)];
    B.pegs=[V3(-.03,.24,-.02),V3(.04,.24,.3)];B.restR=0;B.restF=0;B.hipH=.9;B.BAR=V3(0,.88,-.24);B.inner.children[0].position.copy(B.BAR);B.frameG.position.copy(B.BAR).negate();
  }else if(B.kind==='ski'){
    // two skis under your feet, poles in your hands
    hideAll(B.frameG);if(B.shock){B.shock=null}
    const d=new THREE.Group();B.frameG.add(d);B.deck=d;B.skiPair=[];
    for(const s of[-1,1]){const g=new THREE.Group();g.position.set(s*.12,.02,-.05);d.add(g);B.skiPair.push(g);
      m.add(g,m.skiGeo(B.S.skiLen,B.S.skiW),m.mSki,V3(0,-.02,0));m.add(g,new THREE.BoxGeometry(B.S.skiW*.5,.006,B.S.skiLen*.7),m.mAcc,V3(0,.012,0));
      m.add(g,new THREE.BoxGeometry(.09,.05,.32),m.mBlack,V3(0,.035,0))}
    const pm=new THREE.MeshStandardMaterial({color:0x2b2e33,roughness:.4,metalness:.6});B.poles=[];
    for(let i=0;i<2;i++){const p=new THREE.Mesh(new THREE.CylinderGeometry(1,1,1,6),pm);p.castShadow=true;B.body.add(p);const bk=new THREE.Mesh(new THREE.CylinderGeometry(.045,.045,.01,10),m.mBlack);B.body.add(bk);B.poles.push([p,bk])}
    B.pegs=[V3(-.12,.08,-.05),V3(.12,.08,-.05)];B.restF=B.restR=0;
  }else if(B.kind==='board'){
    // snowboard with two bindings, ridden sideways
    hideAll(B.frameG);if(B.shock){B.shock=null}
    const d=new THREE.Group();B.frameG.add(d);B.deck=d;
    m.add(d,boardGeo(B.S.skiLen,B.S.skiW,.1),m.mFrame,V3(0,0,-.05));m.add(d,new THREE.BoxGeometry(B.S.skiW*.5,.004,B.S.skiLen*.55),m.mAcc,V3(0,.045,-.05));
    for(const z of[-.31,.23]){m.add(d,new THREE.BoxGeometry(.22,.05,.13),m.mBlack,V3(0,.06,z));m.add(d,new THREE.BoxGeometry(.2,.16,.03),m.mBlack,V3(.08,.13,z))}
    B.pegs=[V3(0,.07,-.31),V3(0,.07,.23)];B.restF=B.restR=0;
  }else{
    // snowskate: deck on two risers over a ski base, nothing else
    hideAll(B.frameG);if(B.shock){B.shock=null}
    const d=new THREE.Group();B.frameG.add(d);B.deck=d;d.position.set(0,.0,0);
    m.add(d,boardGeo(1.0,.23,.07),m.mFrame,V3(0,.2,-.05));m.add(d,new THREE.BoxGeometry(.2,.004,.72),m.mBlack,V3(0,.245,-.05)); // grip tape
    m.add(d,boardGeo(.95,.17,.05),m.mBase,V3(0,.02,-.05));for(const z of[-.32,.22])m.add(d,new THREE.BoxGeometry(.06,.18,.07),m.mSteel,V3(0,.12,z));
    B.pegs=[V3(.02,.25,-.3),V3(.02,.25,.2)];B.restF=B.restR=0;
  }
}
// two-bone IK: returns joint position for chain a->b with lengths l1,l2 bending toward pole
function ik(a,b,l1,l2,pole,out){const d=tmpB.copy(b).sub(a),L=Math.min(d.length(),l1+l2-1e-3),dir=d.clone().normalize();
  const x=(l1*l1-l2*l2+L*L)/(2*L),h=Math.sqrt(Math.max(0,l1*l1-x*x));const p=pole.clone().sub(dir.clone().multiplyScalar(pole.dot(dir))).normalize();
  return out.copy(a).addScaledVector(dir,x).addScaledVector(p,h)}
const _v=[...Array(20)].map(()=>V3());
// pose: c = {cf,cr (compression m), pitch, steer, whip, crouch, lean, man, absorb}
function poseBike(B,c){
  const S=B.S;if(B.kind==='skate'||B.kind==='board')return poseSkate(B,c);if(B.kind==='ski')return poseSki(B,c);
  // frame drops and pitches with suspension; skis stay on the snow
  const sagF=c.cf-B.restF,sagR=c.cr-B.restR;
  B.frameG.position.copy(B.BAR).negate();B.frameG.position.y+=c.frameY||0;
  B.whipG.rotation.set(0,0,0);B.frameG.rotation.set(c.framePitch||0,0,0);
  // whip: bike swings its tail out around the bars and lays over, rider stays facing downhill
  if(c.whip){B.whipG.rotation.y=-c.whip*.85;B.whipG.rotation.z=c.whip*.75}
  const tk=c.tk||{},sup=tk.superman||0,cc=tk.cancan||0,nh=tk.nohander||0,tw=tk.tailwhip||0,bs=tk.barspin||0;
  if(B.bars)B.bars.rotation.y=0;
  // steering rotates around the head tube axis
  const ax=V3(0,1,0);B.steerG.quaternion.setFromUnitVectors(UP,B.headAxis||V3(0,.96-.8,-.38+.45).normalize());B.steerG.rotateOnAxis(ax,c.steer);
  B.lowersG.position.set(0,sagF,0);
  B.swingG.rotation.x=-Math.asin(clamp(sagR/.6,-.9,.9));
  if(B.shock){const a=B.SH_A,b=_v[0].copy(B.SH_B_local).applyEuler(B.swingG.rotation).add(B.PIV),m=_v[1].copy(a).lerp(b,.45);setSeg(B.shock,a,b,.016);setSeg(B.shockBody,a,m,.028)}
  B.frontSki.rotation.x=c.skiF||0;B.rearSki.rotation.x=c.skiR||0;
  // rider: feet on pegs, hands on grips (both follow bike incl. whip), hips absorb, torso leans forward
  B.inner.updateMatrixWorld(true);
  const inv=new THREE.Matrix4().copy(B.inner.matrixWorld).invert(),toBody=v=>v.applyMatrix4(B.frameG.matrixWorld).applyMatrix4(inv);
  const fL=toBody(_v[2].copy(B.pegs[0])),fR=toBody(_v[3].copy(B.pegs[1])),gy=toBody(_v[16].set(0,0,0)).y;
  B.bars.updateMatrixWorld(true);const gL=_v[4].copy(B.grips[0]).applyMatrix4(B.bars.matrixWorld).applyMatrix4(inv),gR=_v[5].copy(B.grips[1]).applyMatrix4(B.bars.matrixWorld).applyMatrix4(inv);
  const midF=_v[6].copy(fL).add(fR).multiplyScalar(.5);
  const hipH=(B.hipH||.78)-c.crouch*.3-c.absorb;
  const hips=_v[7].set(midF.x*.3,midF.y+hipH,midF.z+.12+c.crouch*.06);
  const lean=(B.kind==='scoot'?.3:.55)+c.crouch*.25+sup*.7,sh=_v[8].copy(hips).add(V3(c.lean*.08,Math.cos(lean)*.5,-Math.sin(lean)*.5));
  const R=B.R;
  R.hips.position.copy(hips);setSeg(R.torso,hips,sh,.15);R.chest.position.copy(sh).lerp(hips,.18);R.chest.rotation.set(-lean*.6,0,0);
  const head=_v[9].copy(sh).add(V3(0,.2,-.08));setSeg(R.neck,sh,head,.055);R.head.position.copy(head);R.head.rotation.set(-.1,0,0);
  for(const [s,f,g,th,shn,kn,bt,ua,fa,el,hd] of[[-1,fL,gL,R.thighL,R.shinL,R.kneeL,R.bootL,R.uaL,R.faL,R.elL,R.hL],[1,fR,gR,R.thighR,R.shinR,R.kneeR,R.bootR,R.uaR,R.faR,R.elR,R.hR]]){
    const hip=_v[10].copy(hips).add(V3(s*.1,0,0)),foot=_v[11].copy(f).add(V3(0,.07+(tw?.3*Math.sin(tw/2):0),0));
    if(c.push){if(B.kind==='scoot'?s>0:s===(c.pushSide||1))pushFoot(c.push,f.x+s*.2,f.z-.25,f.z+.45,gy,foot)}
    if(sup)foot.lerp(_v[17].copy(hips).add(V3(s*.12,-.02,.85)),sup);if(cc&&s<0)foot.lerp(_v[17].copy(hips).add(V3(.4,-.38,-.32)),cc);
    const knee=ik(hip,foot,.46,.46,V3(s*.35,.2,-1),_v[12]);setSeg(th,hip,knee,.075);setSeg(shn,knee,foot,.06);kn.position.copy(knee);
    bt.position.copy(foot).add(V3(0,-.03,.02));bt.rotation.copy(B.frameG.rotation);
    const shp=_v[13].copy(sh).add(V3(s*.19,-.03,.02)),hand=_v[14].copy(g);
    if(bs)hand.add(_v[18].set(s*.1,.12,.05));if(nh)hand.lerp(_v[18].copy(shp).add(V3(s*.6,.2,.1)),nh);
    if(c.crash)hand.lerp(_v[18].copy(shp).add(V3(s*.62,.05,.15)),c.crash);
    const elb=ik(shp,hand,.3,.3,V3(s*1,-.3,.35),_v[15]);hd.position.copy(hand);
    if(B.fp){ua.visible=el.visible=false;const st=_v[13].copy(elb).sub(hand).normalize().multiplyScalar(.2).add(hand);setSeg(fa,st,hand,.045)}
    else{setSeg(ua,shp,elb,.055);setSeg(fa,elb,hand,.045);el.position.copy(elb)}
  }
  if(bs&&B.bars)B.bars.rotation.y=bs;if(tw)B.whipG.rotation.y=tw;
}
