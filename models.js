'use strict';
// ================= models: trees, rocks, cockpit, rider, skiers, lift, buildings, signs =================
const COL={
  pine:C(0x1d3a2b),pine2:C(0x284a35),snow:C(0xeef3f9),bark:C(0x4a3224),rock:C(0x5a5f68),rockD:C(0x3f434b),
  acc:C(0xff5a1f),bar:C(0x30343b),black:C(0x17191d),gold:C(0xd4a23c),glove:C(0x1d2026),knuck:C(0x464c56),
  jacket:C(0x2a4b6e),pants:C(0x23262d),helmet:C(0xf2f2ee),goggle:C(0xffb347),skin:C(0xd9a27f)
};
// ---------- trees ----------
function pineGeo(hi,variant){
  // variants 0,1: bare trunk with branches starting high; variant 2: an old tree with low branches
  const parts=[],r=rng(variant*17+3),low=variant===2,base=low?.7:2.5,col=variant===1?COL.pine2:COL.pine;
  if(hi){
    const tiers=low?5:4;let y=base,rad=low?2.2:1.85;
    const prof=[[0,y]];
    for(let t=0;t<tiers;t++){const top=y+(low?1.5:1.35);prof.push([rad*(.95+r()*.1),y+.15],[rad*.38,top]);y=top-.42;rad*=.76}
    prof.push([.02,y+1.25]);
    const g=new THREE.LatheGeometry(prof.map(a=>new THREE.Vector2(a[0],a[1])),8).toNonIndexed();g.computeVertexNormals();
    const nr=g.attributes.normal,c=[];
    for(let i=0;i<nr.count;i++){const k=col.clone().lerp(COL.snow,ss((nr.getY(i)-.35)/.3)*.92);c.push(k.r,k.g,k.b)}
    g.setAttribute('color',new THREE.Float32BufferAttribute(c,3));
    parts.push({g},{g:new THREE.CylinderGeometry(.13,.22,base+.6,7),m:M4(0,(base+.6)/2,0),c:COL.bark});
    if(!low)for(let b=0;b<3;b++){const a=r()*TAU,h=.9+r()*1.3,L=.5+r()*.5;const s=segM([0,h,0],[Math.cos(a)*L,h+.25,Math.sin(a)*L],.05,.02);parts.push({g:s.g,m:s.m,c:COL.bark})}
  }else{
    const H=low?5.8:4.8,g=new THREE.ConeGeometry(low?2:1.7,H,6,1).toNonIndexed();g.translate(0,base+H/2,0);g.computeVertexNormals();
    const nr=g.attributes.normal,c=[];for(let i=0;i<nr.count;i++){const k=col.clone().lerp(COL.snow,ss((nr.getY(i)-.2)/.4)*.7);c.push(k.r,k.g,k.b)}
    g.setAttribute('color',new THREE.Float32BufferAttribute(c,3));parts.push({g},{g:new THREE.CylinderGeometry(.18,.24,base+.5,5),m:M4(0,(base+.5)/2,0),c:COL.bark});
  }
  return mergeParts(parts);
}
// collision radius: the trunk for high-branched trees, the branches for low ones
const treeR=(v,s)=>v===2?.42*s+.3:.2*s+.22;
const TREE_HI=[pineGeo(1,0),pineGeo(1,1),pineGeo(1,2)],TREE_LO=[pineGeo(0,0),pineGeo(0,1),pineGeo(0,2)];
// smooth, lumpy boulders with a soft snow cap on top
const ROCK_GEO=(()=>{const g=new THREE.SphereGeometry(1,14,10),p=g.attributes.position,N=perlin(73);
  for(let i=0;i<p.count;i++){let x=p.getX(i),y=p.getY(i),z=p.getZ(i);const r=1+.22*N(x*1.3+3,z*1.3+y*1.1)+.1*N(x*3.1,y*3.1+z*2);x*=r;z*=r;y*=r*.8;if(y<-.25)y=-.25+(y+.25)*.25;p.setXYZ(i,x,y,z)}
  g.computeVertexNormals();const n=g.attributes.normal,c=[];
  for(let i=0;i<n.count;i++){const up=ss((n.getY(i)-.35)/.3)*ss((p.getY(i)+.05)/.35),k=COL.rock.clone().lerp(COL.snow,up);c.push(k.r,k.g,k.b)}
  g.setAttribute('color',new THREE.Float32BufferAttribute(c,3));return g})();
// list: [{x,y,z,s,a,v}] -> group with hi/lo instanced meshes
function makeForest(trees,rocks){
  const grp=new THREE.Group(),m=new THREE.Matrix4(),q=new THREE.Quaternion(),e=new THREE.Euler(),sc=V3(),p=V3();
  const hi=[],lo=[];
  for(let v=0;v<3;v++){const L=trees.filter(t=>t.v===v);if(!L.length){hi.push(null);lo.push(null);continue}
    const H=new THREE.InstancedMesh(TREE_HI[v],vcMat,L.length),Lo=new THREE.InstancedMesh(TREE_LO[v],vcMat,L.length);
    L.forEach((t,i)=>{e.set(t.tx||0,t.a,t.tz||0);q.setFromEuler(e);sc.set(t.s,t.s*(t.sy||1),t.s);p.set(t.x,t.y,t.z);m.compose(p,q,sc);H.setMatrixAt(i,m);Lo.setMatrixAt(i,m)});
    H.frustumCulled=Lo.frustumCulled=false;H.receiveShadow=true;grp.add(H,Lo);hi.push(H);lo.push(Lo)}
  let R=null;
  if(rocks.length){R=new THREE.InstancedMesh(ROCK_GEO,vcMat,rocks.length);
    rocks.forEach((t,i)=>{e.set(t.rx*.2,t.a,t.rz*.2);q.setFromEuler(e);sc.set(t.s*t.sx,t.s*t.sy,t.s*t.sz);p.set(t.x,t.y,t.z);m.compose(p,q,sc);R.setMatrixAt(i,m)});
    R.frustumCulled=false;R.receiveShadow=true;grp.add(R)}
  return{grp,hi:hi.filter(Boolean),lo:lo.filter(Boolean),rocks:R};
}
function setForestLOD(f,lvl,shadow){ // lvl 0 hidden,1 lo,2 hi
  f.grp.visible=lvl>0;f.hi.forEach(m=>{m.visible=lvl===2;m.castShadow=shadow});f.lo.forEach(m=>m.visible=lvl===1);
  if(f.rocks){f.rocks.castShadow=shadow}
}

// ---------- first-person cockpit (hands, bars, fork, front ski) ----------
function makeCockpit(){
  const bike=new THREE.Group(),steer=new THREE.Group();bike.add(steer);
  const PV=V3(0,-.5,-.78);steer.position.copy(PV);
  const Vp=(x,y,z)=>V3(x,y,z).sub(PV);
  const mat=(c,r,m=0)=>new THREE.MeshStandardMaterial({color:c,roughness:r,metalness:m});
  const barM=mat(COL.bar,.35,.7),rubberM=mat(C(0x121316),.95),blackM=mat(COL.black,.4,.3),goldM=mat(COL.gold,.28,.65),
    accM=mat(COL.acc,.5,.1),skiM=mat(C(0x1d2230),.3,.2),gloveM=mat(COL.glove,.85),knuckM=mat(COL.knuck,.7),jacketM=mat(COL.jacket,.9);
  const tube=(pts,r,m,seg=20)=>{const c=new THREE.CatmullRomCurve3(pts.map(q=>Vp(...q)));const o=new THREE.Mesh(new THREE.TubeGeometry(c,seg,r,10,false),m);steer.add(o);return o};
  const rod=(a,b,r0,r1,m)=>{const A=Vp(...a),B=Vp(...b),d=B.clone().sub(A),o=new THREE.Mesh(new THREE.CylinderGeometry(r1,r0,d.length(),14),m);o.position.copy(A).add(B).multiplyScalar(.5);o.quaternion.setFromUnitVectors(UP,d.normalize());steer.add(o);return o};
  const box=(w,h,d,at,m,rx=0)=>{const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);o.position.copy(Vp(...at));o.rotation.x=rx;steer.add(o);return o};
  const GY=-.46,GZ=-.8,R=.034;
  tube([[-.4,GY,GZ],[-.2,GY,GZ+.005],[-.11,-.5,-.78],[.11,-.5,-.78],[.2,GY,GZ+.005],[.4,GY,GZ]],.016,barM,40);
  box(.06,.045,.1,[0,-.495,-.8],blackM);rod([0,-.47,-.8],[0,-.455,-.8],.026,.026,accM);
  box(.2,.035,.07,[0,-.55,-.84],blackM);
  for(const s of[-1,1]){rod([s*.075,-.53,-.83],[s*.075,-.87,-1.07],.019,.019,goldM);rod([s*.075,-.84,-1.05],[s*.075,-1.11,-1.23],.027,.027,blackM)}
  box(.2,.05,.09,[0,-1.13,-1.24],blackM);
  {const sh=new THREE.Shape();[[-.35,0],[.62,0],[.8,.04],[.92,.13],[.9,.16],[.79,.075],[.62,.032],[-.35,.032]].forEach((q,i)=>i?sh.lineTo(q[0],q[1]):sh.moveTo(q[0],q[1]));
    const g=new THREE.ExtrudeGeometry(sh,{depth:.17,bevelEnabled:false});g.rotateY(Math.PI/2);g.translate(-.085,0,0);
    const sk=new THREE.Mesh(g,skiM);sk.position.copy(Vp(0,-1.19,-1.24));steer.add(sk);box(.04,.006,.85,[0,-1.155,-1.6],accM)}
  for(const s of[-1,1]){
    rod([s*.3,GY,GZ],[s*.4,GY,GZ],.021,.021,rubberM);rod([s*.296,GY,GZ],[s*.304,GY,GZ],.03,.03,rubberM);
    for(let i=0;i<4;i++){const x=s*(.31+.022*i),pts=[];for(let a=2.5;a>=-1.25;a-=.6)pts.push([x,GY+R*Math.sin(a),GZ-R*Math.cos(a)]);tube(pts,.0118-.001*Math.abs(i-1.2),gloveM,12)}
    tube([[s*.31,GY+.005,GZ+.07],[s*.297,GY-.02,GZ+.045],[s*.297,GY-.034,GZ+.01],[s*.3,GY-.03,GZ-.02]],.012,gloveM,10);
    box(.1,.042,.1,[s*.346,GY+.035,GZ+.068],gloveM,-.28);box(.082,.012,.038,[s*.346,GY+.058,GZ+.04],knuckM,-.4);
    rod([s*.348,GY+.03,GZ+.11],[s*.358,GY+.005,GZ+.2],.042,.048,gloveM);rod([s*.358,GY+.005,GZ+.2],[s*.36,GY,GZ+.215],.05,.05,accM);
    rod([s*.36,GY,GZ+.21],[s*.5,-.82,-.28],.05,.075,jacketM);
  }
  bike.traverse(o=>{if(o.isMesh)o.castShadow=false});
  return{bike,steer};
}

// ---------- third-person rider on ski bike (forward = -z, ground y=0) ----------
function skiShape(len,w,rise){const sh=new THREE.Shape();const L=len;[[-L/2,0],[L/2-.18,0],[L/2-.05,.05],[L/2+.03,rise],[L/2,rise+.03],[L/2-.1,.06],[L/2-.2,.03],[-L/2,.03]].forEach((q,i)=>i?sh.lineTo(q[0],q[1]):sh.moveTo(q[0],q[1]));
  const g=new THREE.ExtrudeGeometry(sh,{depth:w,bevelEnabled:false});g.rotateY(Math.PI/2);g.translate(-w/2,0,0);return g}
function makeRider(jacket=COL.jacket){
  // forward = -z, ground y=0. Front assembly pivots on the head tube.
  const root=new THREE.Group(),bikeG=new THREE.Group(),front=new THREE.Group(),body=new THREE.Group(),tiltG=new THREE.Group(),inner=new THREE.Group();
  root.add(tiltG);tiltG.position.set(0,0,.92);tiltG.add(inner);inner.position.set(0,0,-.92);inner.add(bikeG,body);bikeG.add(front);
  const PIV=[0,.56,-.6];front.position.set(...PIV);
  const B=[],F=[],R=[],A=[],L=[];
  const tube=(arr,a,b,r0,r1,c)=>{const s=segM(a,b,r0,r1);arr.push({g:s.g,m:s.m,c})};
  const ball=(arr,p,r,c,sx=1,sy=1,sz=1)=>arr.push({g:UNIT_SPH,m:M4(p[0],p[1],p[2],0,0,0,r*sx,r*sy,r*sz),c});
  const box=(arr,p,s,c,rx=0)=>arr.push({g:UNIT_BOX,m:M4(p[0],p[1],p[2],rx,0,0,s[0],s[1],s[2]),c});
  const skiC=C(0x1d2230),fr=COL.acc,blk=COL.black;
  // rear ski + frame
  B.push({g:skiShape(1.25,.17,.13),m:M4(0,0,.42),c:skiC});box(B,[0,.034,.42],[.05,.006,.9],fr);
  box(B,[0,.08,.45],[.08,.1,.16],blk);
  tube(B,[0,.12,.45],[0,.34,.3],.035,.035,blk);
  tube(B,[0,.34,.3],[0,.64,.24],.045,.04,fr);           // seat tube
  tube(B,[0,.64,.24],[0,.86,-.52],.032,.032,fr);         // top tube
  tube(B,[0,.34,.3],[0,.5,-.58],.04,.04,fr);             // down tube
  tube(B,[0,.36,.12],[0,.62,.2],.028,.028,COL.gold);     // shock
  tube(B,[0,.5,-.6],[0,.88,-.5],.038,.038,blk);           // head tube
  box(B,[0,.7,.36],[.15,.07,.4],blk,-.08);               // saddle
  // front: fork, stem, bars, grips, front ski (absolute coords, shifted to pivot below)
  for(const s of[-1,1]){tube(F,[s*.055,.54,-.61],[s*.055,.3,-.71],.022,.022,COL.gold);tube(F,[s*.055,.32,-.7],[s*.055,.1,-.79],.03,.026,blk)}
  box(F,[0,.55,-.6],[.16,.04,.07],blk);box(F,[0,.08,-.8],[.16,.05,.1],blk);
  tube(F,[0,.88,-.5],[0,.95,-.47],.026,.026,blk);
  {const pts=[[-.36,.97,-.45],[-.18,.97,-.455],[-.09,.94,-.465],[.09,.94,-.465],[.18,.97,-.455],[.36,.97,-.45]].map(p=>V3(...p));
   F.push({g:new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),30,.014,8,false),c:COL.bar})}
  for(const s of[-1,1]){tube(F,[s*.27,.97,-.45],[s*.37,.97,-.45],.02,.02,C(0x121316));tube(F,[s*.267,.97,-.45],[s*.273,.97,-.45],.028,.028,C(0x121316))}
  F.push({g:skiShape(1.05,.15,.15),m:M4(0,0,-.86),c:skiC});box(F,[0,.034,-.9],[.04,.006,.7],fr);
  // rider
  const pants=COL.pants,glove=COL.glove,boot=C(0x2a2e36);
  tube(R,[0,.76,.34],[0,1.24,.04],.16,.15,jacket);ball(R,[0,.76,.34],.16,pants,1,.8,1.1);
  ball(R,[0,1.25,.03],.17,jacket,1.25,.75,.9);
  tube(R,[0,1.3,.0],[0,1.38,-.04],.06,.06,jacket);
  for(const s of[-1,1]){
    const sh=[s*.2,1.24,.04],el=[s*.31,1.06,-.2],ha=[s*.32,.98,-.43];
    ball(R,sh,.07,jacket);tube(R,sh,el,.065,.055,jacket);ball(A,el,.055,jacket);tube(A,el,ha,.05,.042,jacket);
    tube(A,[ha[0],ha[1]+.005,ha[2]+.07],[ha[0],ha[1],ha[2]+.11],.047,.05,glove);ball(A,[ha[0],ha[1]+.012,ha[2]],.048,glove,1.2,1,1.3);
    const hip=[s*.1,.78,.32],kn=[s*.22,.66,-.14],an=[s*.25,.16,-.06];
    ball(L,hip,.085,pants);tube(L,hip,kn,.085,.07,pants);ball(L,kn,.07,pants);tube(L,kn,an,.065,.055,pants);
    box(L,[s*.25,.09,-.08],[.12,.14,.28],boot);
    L.push({g:skiShape(.6,.1,.09),m:M4(s*.25,0,-.08),c:C(0x2b3140)});
  }
  const mk=(arr,par)=>{const m=new THREE.Mesh(mergeParts(arr),vcSmooth);m.castShadow=true;m.receiveShadow=true;par.add(m);return m};
  mk(B,bikeG);
  {const g=mergeParts(F);g.translate(-PIV[0],-PIV[1],-PIV[2]);const m=new THREE.Mesh(g,vcSmooth);m.castShadow=true;front.add(m)}
  const torso=mk(R,body),arms=mk(A,body),legs=mk(L,body);
  const head=new THREE.Mesh(mergeParts([{g:UNIT_SPH,m:M4(0,1.5,-.06,0,0,0,.14),c:COL.helmet},{g:UNIT_BOX,m:M4(0,1.48,-.18,0,0,0,.2,.065,.06),c:COL.goggle},{g:UNIT_SPH,m:M4(0,1.39,-.1,0,0,0,.09,.07,.08),c:COL.skin}]),vcSmooth);
  head.castShadow=true;body.add(head);
  return{root,bikeG,front,body,head,torso,arms,legs,tiltG};
}
// ---------- NPC skier (forward -z) ----------
function skierGeo(jacket,pants){
  const P=[];const bb=(a,b,r0,r1,c)=>{const s=segM(a,b,r0,r1);P.push({g:s.g,m:s.m,c})};
  for(const s of[-1,1]){P.push({g:skiShape(1.6,.09,.12),m:M4(s*.13,0,0),c:C(0x2a2f3a)});
    bb([s*.13,.05,0],[s*.13,.5,-.12],.07,.06,pants);bb([s*.13,.5,-.12],[s*.11,.92,.05],.08,.075,pants);
    bb([s*.2,1.35,0],[s*.3,1.0,-.2],.05,.045,jacket);P.push({g:UNIT_CYL,m:M4(s*.33,.55,-.15,.25,0,0,.012,1.1,.012),c:C(0x999999)})}
  bb([0,.95,.05],[0,1.42,-.02],.17,.15,jacket);
  P.push({g:UNIT_SPH,m:M4(0,1.62,-.04,0,0,0,.14),c:COL.helmet},{g:UNIT_BOX,m:M4(0,1.6,-.16,0,0,0,.18,.06,.05),c:COL.goggle});
  return mergeParts(P);
}
const SKIER_COLS=[[0xd94040,0x22252b],[0x2f8f6b,0x1e2430],[0xf2b33d,0x2a2a33],[0x7d5cc9,0x23262d],[0x2a9fd6,0x30343c],[0xf06a9a,0x22252b]];
const SKIER_GEOS=SKIER_COLS.map(([j,p])=>skierGeo(C(j),C(p)));

// ---------- chairlift ----------
const CHAIR_GEO=(()=>{const P=[],c=C(0x2c3038),s=C(0x3b6fb6);
  P.push({g:UNIT_CYL,m:M4(0,-1.1,0,0,0,0,.03,2.2,.03),c},{g:UNIT_BOX,m:M4(0,-2.25,0,0,0,0,1.9,.08,.55),c:s},{g:UNIT_BOX,m:M4(0,-1.92,.26,-.15,0,0,1.9,.6,.06),c:s},
    {g:UNIT_BOX,m:M4(0,-2.2,-.05,0,0,0,1.95,.04,.04),c},{g:UNIT_BOX,m:M4(0,-.02,0,0,0,0,.25,.1,.12),c});
  return mergeParts(P)})();
function chairGeoW(seats){const P=[],c=C(0x2c3038),s=C(0x3b6fb6),w=seats*.62+.1;
  P.push({g:UNIT_CYL,m:M4(0,-1.1,0,0,0,0,.03,2.2,.03),c},{g:UNIT_BOX,m:M4(0,-2.25,0,0,0,0,w,.08,.55),c:s},{g:UNIT_BOX,m:M4(0,-1.92,.26,-.15,0,0,w,.6,.06),c:s},
    {g:UNIT_BOX,m:M4(0,-2.2,-.05,0,0,0,w+.05,.04,.04),c},{g:UNIT_BOX,m:M4(0,-.02,0,0,0,0,.25,.1,.12),c});return mergeParts(P)}
// seated passengers for chairlift instances (chair faces -z, seat at y -2.21)
function riderGeoW(seats,seed){const P=[],w=seats*.62+.1,bb=(a,b,r0,r1,c)=>{const s=segM(a,b,r0,r1);P.push({g:s.g,m:s.m,c})};
  for(let k=0;k<seats;k++){if(((k*5+seed*3)%7)>3&&k)continue;const x=-w/2+.36+k*.62,[j,p]=SKIER_COLS[(k+seed*2)%SKIER_COLS.length],jc=C(j),pc=C(p);
    for(const s of[-1,1]){bb([x+s*.1,-2.08,.1],[x+s*.1,-2.1,-.32],.08,.07,pc);bb([x+s*.1,-2.1,-.32],[x+s*.1,-2.62,-.4],.065,.055,pc);
      P.push({g:skiShape(1.5,.08,.1),m:M4(x+s*.1,-2.72,-.45,-.25,0,0),c:C(0x2a2f3a)});bb([x+s*.2,-1.5,.1],[x+s*.24,-1.95,-.1],.05,.045,jc)}
    bb([x,-2.05,.12],[x,-1.48,.16],.17,.15,jc);
    P.push({g:UNIT_SPH,m:M4(x,-1.3,.1,0,0,0,.14),c:COL.helmet},{g:UNIT_BOX,m:M4(x,-1.32,-.02,0,0,0,.18,.06,.05),c:COL.goggle})}
  return mergeParts(P)}
const CABIN_GEO=(()=>{const P=[],c=C(0x2c3038),body=C(0xd8392b),win=C(0x9fc4e0);
  P.push({g:UNIT_CYL,m:M4(0,-.9,0,0,0,0,.035,1.8,.035),c},{g:UNIT_BOX,m:M4(0,-2.75,0,0,0,0,1.9,1.9,1.7),c:body},{g:UNIT_BOX,m:M4(0,-2.55,0,0,0,0,1.95,.8,1.5),c:win},
    {g:UNIT_BOX,m:M4(0,-2.55,0,0,0,0,1.5,.8,1.75),c:win},{g:UNIT_BOX,m:M4(0,-1.75,0,0,0,0,1.7,.15,1.5),c},{g:UNIT_BOX,m:M4(0,-.02,0,0,0,0,.3,.12,.14),c});return mergeParts(P)})();
const TBAR_GEO=(()=>{const P=[],c=C(0x2c3038),y=C(0xe8c33a);
  P.push({g:UNIT_BOX,m:M4(0,-.05,0,0,0,0,.3,.14,.18),c},{g:UNIT_CYL,m:M4(0,-1.2,0,0,0,0,.05,2.3,.05),c:C(0x6c737e)},{g:UNIT_CYL,m:M4(0,-3.2,0,0,0,0,.025,1.8,.025),c:y},
    {g:UNIT_CYL,m:M4(0,-4.1,0,0,0,Math.PI/2,.03,1.1,.03),c:y});return mergeParts(P)})();
function towerGeo(){const c=C(0x6c737e),y=C(0xe8c33a);return mergeParts([
  {g:new THREE.CylinderGeometry(.35,.5,1,8),m:M4(0,7,0,0,0,0,1,14,1),c},{g:UNIT_BOX,m:M4(0,14.1,0,0,0,0,7.2,.4,.5),c:y},
  {g:UNIT_CYL,m:M4(-2.6,13.8,0,Math.PI/2,0,0,.3,.9,.3),c:C(0x2b2e33)},{g:UNIT_CYL,m:M4(2.6,13.8,0,Math.PI/2,0,0,.3,.9,.3),c:C(0x2b2e33)},
  {g:UNIT_BOX,m:M4(0,.2,0,0,0,0,1.6,.4,1.6),c:C(0x9aa0a8)}])}
function stationGeo(top){const w=C(0x8a5a3a),r=C(0x3b4250),sn=COL.snow,m=C(0x6c737e),P=[];
  P.push({g:UNIT_BOX,m:M4(0,2.5,0,0,0,0,10,5,8),c:w},{g:UNIT_BOX,m:M4(0,5.6,0,0,0,0,11,.5,9.5),c:r},{g:UNIT_BOX,m:M4(0,5.95,0,0,0,0,10.6,.25,9),c:sn},
    {g:new THREE.CylinderGeometry(3,3,.6,24),m:M4(0,13.8,top?-4:4),c:m},{g:UNIT_CYL,m:M4(0,9.5,top?-4:4,0,0,0,.4,8.6,.4),c:m});
  return mergeParts(P)}

// ---------- buildings ----------
function chaletGeo(w,d,h,wall){
  const P=[],roofC=C(0x5b3a2a),sn=COL.snow,win=C(0xffc777);
  P.push({g:UNIT_BOX,m:M4(0,h/2,0,0,0,0,w,h,d),c:wall});
  const pitch=.55,rl=(w/2+.6)/Math.cos(pitch);
  for(const s of[-1,1]){P.push({g:UNIT_BOX,m:M4(s*w/4.4,h+Math.tan(pitch)*w/4.4,0,0,0,-s*pitch,rl,.25,d+1.2),c:roofC});
    P.push({g:UNIT_BOX,m:M4(s*w/4.4,h+Math.tan(pitch)*w/4.4+.3,0,0,0,-s*pitch,rl+.04,.22,d+1.3),c:sn})}
  const gable=new THREE.Shape();gable.moveTo(-w/2,0);gable.lineTo(w/2,0);gable.lineTo(0,Math.tan(pitch)*w/2);gable.lineTo(-w/2,0);
  const gg=new THREE.ExtrudeGeometry(gable,{depth:d,bevelEnabled:false});gg.translate(0,h,-d/2);P.push({g:gg,c:wall});
  for(let i=-1;i<=1;i+=2)for(const z of[-d/2-.02,d/2+.02])P.push({g:UNIT_BOX,m:M4(i*w/4,h*.55,z,0,0,0,w/6,h/3,.06),c:win});
  P.push({g:UNIT_BOX,m:M4(w/4,h+Math.tan(pitch)*w/2*.6,d/4,0,0,0,.7,2.2,.7),c:C(0x6b6b6b)});
  return mergeParts(P);
}
const winMat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.8,emissive:C(0x000000)});

// ---------- signs ----------
const DIFF={green:{c:'#2fa84f',label:'Easy'},blue:{c:'#2d6fd6',label:'Intermediate'},black:{c:'#16181b',label:'Expert'},double:{c:'#16181b',label:'Double black · experts only'},park:{c:'#ff7a1a',label:'Terrain park'},none:{c:'#888',label:''}};
function diffIcon(ctx,kind,x,y,s){ctx.fillStyle=DIFF[kind].c;ctx.strokeStyle='#fff';ctx.lineWidth=s*.12;ctx.beginPath();
  if(kind==='green')ctx.arc(x,y,s/2,0,TAU);else if(kind==='blue')ctx.rect(x-s/2,y-s/2,s,s);else if(kind==='black'){ctx.moveTo(x,y-s*.62);ctx.lineTo(x+s*.62,y);ctx.lineTo(x,y+s*.62);ctx.lineTo(x-s*.62,y);ctx.closePath()}else if(kind==='double'){const q=s*.42;for(const o of[-q,q]){ctx.moveTo(x+o,y-q);ctx.lineTo(x+o+q,y);ctx.lineTo(x+o,y+q);ctx.lineTo(x+o-q,y);ctx.closePath()}}
  else{ctx.moveTo(x-s/2,y+s/2);ctx.lineTo(x,y-s/2);ctx.lineTo(x+s/2,y+s/2);ctx.closePath()}
  ctx.fill();ctx.stroke()}
const SIGN_HDR={green:'#1f8a3e',blue:'#1f57b8',black:'#16181b',double:'#16181b',park:'#e8670f',none:'#3a2a20'};
const SIGN_WORD={green:'EASIEST',blue:'MORE DIFFICULT',black:'MOST DIFFICULT',double:'EXPERTS ONLY',park:'TERRAIN PARK',none:''};
function fitText(c,txt,maxW,size,weight,font){let s=size;c.font=`${weight} ${s}px ${font}`;while(c.measureText(txt).width>maxW&&s>18){s-=2;c.font=`${weight} ${s}px ${font}`}return s}
const woodM=new THREE.MeshStandardMaterial({color:C(0x6b4a33),roughness:.9}),capM=new THREE.MeshStandardMaterial({color:C(0xf7fafd),roughness:.95});
const SIGN_CACHE={};
function signTex(title,kind,sub,arrow){const key=title+'|'+kind+'|'+sub+'|'+arrow;if(SIGN_CACHE[key])return SIGN_CACHE[key];
  return SIGN_CACHE[key]=canvasTex(768,400,(c,w,h)=>{
    c.fillStyle='#fbf8f0';c.fillRect(0,0,w,h);
    const hc=SIGN_HDR[kind]||SIGN_HDR.none,word=SIGN_WORD[kind];
    c.fillStyle=hc;c.fillRect(0,0,w,74);c.fillStyle='#fff';c.textBaseline='middle';
    if(word){c.font='800 40px "Barlow Condensed", sans-serif';c.fillText(word,28,39)}else{c.font='800 40px "Barlow Condensed", sans-serif';c.fillText('RIDGELINE RESORT',28,39)}
    if(arrow){arrowPath(c,w-60,39,58,arrow)}
    if(kind!=='none'){c.save();diffIcon(c,kind,112,226,128);c.restore()}
    const x0=kind!=='none'?212:36;c.fillStyle='#16181b';const s=fitText(c,title,w-x0-30,104,'800','"Barlow Condensed", sans-serif');c.fillText(title,x0,sub?204:232);
    if(sub){c.fillStyle='#4a4f57';fitText(c,sub,w-x0-30,40,'600','Barlow, sans-serif');c.fillText(sub,x0+2,290)}
    c.strokeStyle='#3a2a20';c.lineWidth=14;c.strokeRect(7,7,w-14,h-14)})}
function makeSign(title,kind,sub,arrow){
  const t=signTex(title,kind,sub===undefined?null:sub||null,arrow);
  const g=new THREE.Group(),fm=t.__m||(t.__m=new THREE.MeshStandardMaterial({map:t,roughness:.75}));
  const W=3.3,Hh=1.72,y=2.55;
  const frame=new THREE.Mesh(new THREE.BoxGeometry(W+.16,Hh+.16,.12),woodM);frame.position.y=y;g.add(frame);
  for(const s of[1,-1]){const f=new THREE.Mesh(new THREE.PlaneGeometry(W,Hh),fm);f.position.set(0,y,s*.065);if(s<0)f.rotation.y=Math.PI;g.add(f)}
  const cap=new THREE.Mesh(new THREE.BoxGeometry(W+.3,.14,.3),capM);cap.position.y=y+Hh/2+.14;cap.scale.set(1,1,1);g.add(cap);
  const roof=new THREE.Mesh(new THREE.BoxGeometry(W+.36,.08,.42),woodM);roof.position.y=y+Hh/2+.06;g.add(roof);
  for(const s of[-1,1]){const p=new THREE.Mesh(new THREE.BoxGeometry(.16,y+Hh/2,.16),woodM);p.position.set(s*(W/2-.15),(y+Hh/2)/2,-.14);g.add(p);
    const sn=new THREE.Mesh(new THREE.SphereGeometry(.32,8,5,0,TAU,0,Math.PI/2),capM);sn.position.set(s*(W/2-.15),0,-.14);sn.scale.y=.6;g.add(sn)}
  g.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true}});return g;
}
// chevron board for sharp corners: yellow with black arrows pointing the way
const CHEV={};
function makeChevron(dir){const k=dir>0?'r':'l';if(!CHEV[k]){const t=canvasTex(256,128,(c,w,h)=>{c.fillStyle='#ffd21a';c.fillRect(0,0,w,h);c.fillStyle='#16181b';
    for(let i=0;i<3;i++){const x0=40+i*70;c.beginPath();if(dir>0){c.moveTo(x0,14);c.lineTo(x0+36,64);c.lineTo(x0,114);c.lineTo(x0+22,114);c.lineTo(x0+58,64);c.lineTo(x0+22,14)}else{c.moveTo(w-x0,14);c.lineTo(w-x0-36,64);c.lineTo(w-x0,114);c.lineTo(w-x0-22,114);c.lineTo(w-x0-58,64);c.lineTo(w-x0-22,14)}c.closePath();c.fill()}
    c.strokeStyle='#16181b';c.lineWidth=8;c.strokeRect(4,4,w-8,h-8)});CHEV[k]=new THREE.MeshStandardMaterial({map:t,roughness:.6,emissive:0x302400})}
  const g=new THREE.Group(),b=new THREE.Mesh(new THREE.PlaneGeometry(1.9,.95),CHEV[k]);b.position.y=1.75;g.add(b);
  const back=new THREE.Mesh(new THREE.PlaneGeometry(1.9,.95),woodM);back.position.y=1.75;back.rotation.y=Math.PI;back.position.z=-.01;g.add(back);
  for(const s of[-.7,.7]){const p=new THREE.Mesh(new THREE.BoxGeometry(.08,1.75,.08),woodM);p.position.set(s,.88,-.04);g.add(p)}
  const cap=new THREE.Mesh(new THREE.BoxGeometry(2,.1,.18),capM);cap.position.y=2.28;g.add(cap);g.traverse(o=>{if(o.isMesh)o.castShadow=true});return g}
// junction signpost: one finger board per run, each pointing the way you go
function arrowPath(c,x,y,s,dir){c.beginPath();c.moveTo(x-s*dir*.5,y-s*.16);c.lineTo(x+s*dir*.05,y-s*.16);c.lineTo(x+s*dir*.05,y-s*.42);c.lineTo(x+s*dir*.5,y);c.lineTo(x+s*dir*.05,y+s*.42);c.lineTo(x+s*dir*.05,y+s*.16);c.lineTo(x-s*dir*.5,y+s*.16);c.closePath();c.fill()}
function fingerTex(name,kind,back){return canvasTex(512,112,(c,w,h)=>{c.fillStyle='#fbf8f0';c.fillRect(0,0,w,h);const L=back?w-84:16;
  c.fillStyle=SIGN_HDR[kind]||'#333';c.fillRect(back?w-16:0,0,16,h);
  diffIcon(c,kind,back?w-62:62,56,52);c.fillStyle='#16181b';c.textBaseline='middle';fitText(c,name,w-150,62,'800','"Barlow Condensed", sans-serif');
  if(back){c.textAlign='right';c.fillText(name,w-104,58)}else c.fillText(name,104,58);
  c.fillStyle='#16181b';arrowPath(c,back?44:w-44,56,64,back?-1:1);c.strokeStyle='#3a2a20';c.lineWidth=8;c.strokeRect(4,4,w-8,h-8)})}
function makeSignpost(items,title){ // items: [{name,kind,yaw}] yaw = world direction to point at
  const g=new THREE.Group(),n=items.length,top=2.2+n*.52;
  const post=new THREE.Mesh(new THREE.BoxGeometry(.2,top+.3,.2),woodM);post.position.y=(top+.3)/2;g.add(post);
  const cap=new THREE.Mesh(new THREE.BoxGeometry(.34,.14,.34),capM);cap.position.y=top+.37;g.add(cap);
  items.forEach((it,i)=>{const L=2.3,Hh=.48,piv=new THREE.Group();piv.position.y=top-.2-i*.52;piv.rotation.y=it.yaw-Math.PI/2;
    const mat=new THREE.MeshStandardMaterial({map:fingerTex(it.name,it.kind),roughness:.75}),matB=new THREE.MeshStandardMaterial({map:fingerTex(it.name,it.kind,true),roughness:.75});
    const b=new THREE.Mesh(new THREE.BoxGeometry(L,Hh,.06),woodM);b.position.x=L/2+.1;piv.add(b);
    for(const s of[1,-1]){const f=new THREE.Mesh(new THREE.PlaneGeometry(L-.04,Hh-.04),s>0?mat:matB);f.position.set(L/2+.1,0,s*.032);if(s<0)f.rotation.y=Math.PI;piv.add(f)}
    const tip=new THREE.Mesh(new THREE.ConeGeometry(Hh*.5,.28,3),woodM);tip.rotation.z=-Math.PI/2;tip.position.x=L+.24;piv.add(tip);g.add(piv)});
  if(title){const t=canvasTex(512,96,(c,w,h)=>{c.fillStyle='#3a2a20';c.fillRect(0,0,w,h);c.fillStyle='#fff';c.textBaseline='middle';c.textAlign='center';fitText(c,title,w-30,58,'800','"Barlow Condensed", sans-serif');c.fillText(title,w/2,50)});
    const m2=new THREE.MeshStandardMaterial({map:t,roughness:.8});for(const s of[1,-1]){const f=new THREE.Mesh(new THREE.PlaneGeometry(1.9,.36),m2);f.position.set(0,1.35,s*.11);if(s<0)f.rotation.y=Math.PI;g.add(f)}}
  g.traverse(o=>{if(o.isMesh){o.castShadow=true}});return g}
// ---------- kicker mesh (lip faces local +u) ----------
const kickMat=new THREE.MeshStandardMaterial({color:C(0xe6edf6),roughness:.8,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
const lipMat=new THREE.MeshStandardMaterial({color:C(0xff6a1a),roughness:.6});
function makeKickerMesh(k,Hfull,Hbase){
  const g=new THREE.Group(),nu=26,nw=14,pos=[],idx=[];
  for(let j=0;j<=nu;j++){const u=-k.len-1+(k.len+1)*j/nu;
    for(let i=0;i<=nw;i++){const w=-(k.hw+1.6)+2*(k.hw+1.6)*i/nw,x=k.x+k.dx*u-k.dz*w,z=k.z+k.dz*u+k.dx*w;pos.push(x,Hfull(x,z)+.03,z)}}
  // back face row (drop to base at lip)
  const base=pos.length/3;
  for(let i=0;i<=nw;i++){const w=-(k.hw+1.6)+2*(k.hw+1.6)*i/nw,x=k.x+k.dx*.02-k.dz*w,z=k.z+k.dz*.02+k.dx*w;pos.push(x,Hbase(x,z)-.05,z)}
  const n=nw+1;
  for(let j=0;j<nu;j++)for(let i=0;i<nw;i++){const a=j*n+i,b=a+1,c=a+n,d=c+1;idx.push(a,b,c,b,d,c)}
  for(let i=0;i<nw;i++){const a=nu*n+i,b=a+1,c=base+i,d=c+1;idx.push(a,b,c,b,d,c,a,c,b,b,c,d)}
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));geo.setIndex(idx);geo.computeVertexNormals();
  const m=new THREE.Mesh(geo,kickMat);m.receiveShadow=true;m.castShadow=true;g.add(m);
  const lx=k.x-k.dx*.15,lz=k.z-k.dz*.15,lip=new THREE.Mesh(new THREE.BoxGeometry(k.hw*2,.08,.3),lipMat);
  lip.position.set(lx,Hfull(lx,lz)+.04,lz);lip.rotation.y=Math.atan2(k.dx,k.dz);
  const sl=(Hfull(lx,lz)-Hfull(lx-k.dx,lz-k.dz));lip.rotateX(-Math.atan(sl));g.add(lip);
  return g;
}

// ---------- mogul field mesh (fine grid laid over the terrain) ----------
const mogMat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.9,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
mogMat.onBeforeCompile=snowMat.onBeforeCompile;
function makeMogulMesh(f,w){
  const st=.5,nu=Math.ceil(f.hl*2/st),nw=Math.ceil(f.hw*2/st),n=(nu+1)*(nw+1);
  const pos=new Float32Array(n*3),nor=new Float32Array(n*3),col=new Float32Array(n*3),ag=new Float32Array(n*3),idx=[];
  let k=0;const H=(x,z)=>w.gridH(x,z)+w.mog(x,z);
  for(let j=0;j<=nu;j++){const u=-f.hl+j*st;for(let i=0;i<=nw;i++,k++){const wv=-f.hw+i*st,x=f.x+f.dx*u-f.dz*wv,z=f.z+f.dz*u+f.dx*wv,h=H(x,z),e=.25;
    const gx=(H(x+e,z)-H(x-e,z))/(2*e),gz=(H(x,z+e)-H(x,z-e))/(2*e),l=Math.hypot(gx,1,gz),m=w.mog(x,z);
    pos[k*3]=x;pos[k*3+1]=h+.02;pos[k*3+2]=z;nor[k*3]=-gx/l;nor[k*3+1]=1/l;nor[k*3+2]=-gz/l;
    snowColor(.25,Math.hypot(gx,gz)*.6,(m-f.A*.35)*6,col,k*3);ag[k*3]=0;ag[k*3+1]=f.dx;ag[k*3+2]=f.dz}}
  const n1=nw+1;for(let j=0;j<nu;j++)for(let i=0;i<nw;i++){const a=j*n1+i,b=a+1,c=a+n1,d=c+1;idx.push(a,b,c,b,d,c)}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setAttribute('normal',new THREE.BufferAttribute(nor,3));
  g.setAttribute('color',new THREE.BufferAttribute(col,3));g.setAttribute('aG',new THREE.BufferAttribute(ag,3));g.setIndex(n>65535?new THREE.Uint32BufferAttribute(idx,1):new THREE.Uint16BufferAttribute(idx,1));g.computeBoundingSphere();
  const mesh=new THREE.Mesh(g,mogMat);mesh.receiveShadow=true;mesh.castShadow=true;return mesh;
}
