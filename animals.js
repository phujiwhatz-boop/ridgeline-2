'use strict';
// ================= animals: deer in the woods, goats on the high rocks, ravens over the peaks =================
(function(){
const A=window.ANIMALS={list:[],birds:[],built:false};
const mat=c=>new THREE.MeshStandardMaterial({color:c,roughness:.9});
function box(g,w,h,d,m,x,y,z){const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);o.position.set(x,y,z);o.castShadow=true;g.add(o);return o}
function quad(kind){
  const deer=kind==='deer',body=mat(deer?0x8a5a36:0xf2efe6),dark=mat(deer?0x4a2f1c:0xbdb7aa),g=new THREE.Group(),s=deer?1:.8;
  box(g,.42*s,.45*s,1.15*s,body,0,1.0*s,0);
  const neck=box(g,.2*s,.5*s,.22*s,body,0,1.35*s,-.55*s);neck.rotation.x=-.5;
  const head=new THREE.Group();head.position.set(0,1.62*s,-.72*s);g.add(head);box(head,.2*s,.2*s,.38*s,body,0,0,-.08*s);
  if(deer){for(const x of[-.08,.08]){const an=box(head,.03,.3,.03,dark,x,.22,.02);an.rotation.z=x*3;box(head,.03,.03,.16,dark,x*1.6,.34,.0)}box(g,.12,.14,.06,mat(0xf4f1ea),0,1.08,.6)}
  else{for(const x of[-.06,.06]){const h=box(head,.04,.2,.04,dark,x,.16,.05);h.rotation.x=.5}box(head,.08,.14,.06,body,0,-.14,-.12)}
  const legs=[];for(const[x,z]of[[-.14,-.42],[.14,-.42],[-.14,.42],[.14,.42]]){const p=new THREE.Group();p.position.set(x*s,.82*s,z*s);g.add(p);box(p,.08*s,.82*s,.08*s,dark,0,-.41*s,0);legs.push(p)}
  g.userData={legs,head};return g}
function raven(){const g=new THREE.Group(),m=mat(0x16181b);box(g,.12,.1,.45,m,0,0,0);box(g,.08,.08,.14,m,0,.03,-.28);
  const wings=[];for(const s of[-1,1]){const p=new THREE.Group();g.add(p);const w=box(p,.55,.02,.22,m,s*.3,0,0);wings.push(p)}g.userData={wings};return g}

A.build=w=>{if(A.built)return;A.built=true;const r=rng(4242);
  const spots=(n,test,tries=4000)=>{const out=[];for(let t=0;t<tries&&out.length<n;t++){const x=FX.x0+200+r()*(FX_X1-FX.x0-400),z=FX.z0+200+r()*(FX_Z1-FX.z0-400);if(test(x,z))out.push([x,z])}return out};
  // deer: in the trees, below the treeline, away from runs
  const deerSpots=spots(9,(x,z)=>{const h=w.Hbase(x,z),k=w.cell(x,z);return h>40&&h<treeline(x)-60&&w.pd[k]>40&&!w.free[k]&&inPoly(x,z,BOUNDARY)});
  for(const[x,z]of deerSpots){const n=2+Math.floor(r()*3);for(let i=0;i<n;i++)add('deer',x+(r()-.5)*30,z+(r()-.5)*30)}
  // goats: high and rocky
  const goatSpots=spots(6,(x,z)=>{const h=w.Hbase(x,z);if(h<treeline(x)+60)return false;const sl=Math.hypot(w.Hbase(x+6,z)-h,w.Hbase(x,z+6)-h)/6;return sl>.55&&sl<1.1&&w.pd[w.cell(x,z)]>30});
  for(const[x,z]of goatSpots){const n=1+Math.floor(r()*3);for(let i=0;i<n;i++)add('goat',x+(r()-.5)*20,z+(r()-.5)*20)}
  // ravens circling the big peaks
  for(const m of MOUNTAINS.slice(0,6)){for(let i=0;i<4;i++){const b=raven();scene.add(b);A.birds.push({m:b,cx:m.x+(r()-.5)*200,cz:m.z+(r()-.5)*200,h:w.Hbase(m.x,m.z)+60+r()*80,r:60+r()*90,a:r()*6.28,sp:.25+r()*.2,ph:r()*6})}}
  function add(kind,x,z){const m=quad(kind);scene.add(m);A.list.push({kind,m,x,z,hx:x,hz:z,tx:x,tz:z,yaw:r()*6.28,spd:0,t:r()*5,gait:r()*6,flee:0})}
};
const SPEED={deer:{walk:1.1,run:9},goat:{walk:.6,run:4}};
A.tick=dt=>{if(!A.built||!world||world.kind!=='fixed')return;const px=P.p.x,pz=P.p.z,w=world;
  for(const a of A.list){const d=Math.hypot(a.x-px,a.z-pz);a.m.visible=d<700;if(!a.m.visible)continue;const S=SPEED[a.kind];
    // run off when you come close, otherwise graze and wander near home
    if(d<(a.kind==='deer'?38:24)&&(state==='ride'||state==='crash')){a.flee=3;const ax=a.x-px,az=a.z-pz,l=Math.hypot(ax,az)||1;a.tx=a.x+ax/l*60;a.tz=a.z+az/l*60}
    a.t-=dt;if(a.flee<=0&&a.t<=0){a.t=4+Math.random()*7;if(Math.random()<.55){a.tx=a.hx+(Math.random()-.5)*60;a.tz=a.hz+(Math.random()-.5)*60}else{a.tx=a.x;a.tz=a.z}}
    a.flee-=dt;const dx=a.tx-a.x,dz=a.tz-a.z,dl=Math.hypot(dx,dz),want=dl<1.5?0:a.flee>0?S.run:S.walk;a.spd+=(want-a.spd)*Math.min(1,dt*3);
    if(dl>.5){let dy=Math.atan2(dx,dz)-a.yaw;dy=Math.atan2(Math.sin(dy),Math.cos(dy));a.yaw+=dy*Math.min(1,dt*4)}
    const nx=a.x+Math.sin(a.yaw)*a.spd*dt,nz=a.z+Math.cos(a.yaw)*a.spd*dt,k=w.cell(nx,nz);
    if(!(w.pd[k]<-2&&a.kind==='deer'&&a.flee<=0)){a.x=nx;a.z=nz}
    a.gait+=dt*(a.spd*2.4+.001);const sw=Math.sin(a.gait)*Math.min(1,a.spd/1.5)*(a.spd>3?.9:.45),bob=a.spd>3?Math.abs(Math.sin(a.gait))*.18:0;
    const L=a.m.userData.legs;L[0].rotation.x=sw;L[3].rotation.x=sw;L[1].rotation.x=-sw;L[2].rotation.x=-sw;
    a.m.userData.head.rotation.x=a.spd<.2?.9+Math.sin(time*.7+a.gait)*.15:0; // head down to graze
    a.m.position.set(a.x,w.Hbase(a.x,a.z)+bob,a.z);a.m.rotation.y=a.yaw+Math.PI}
  for(const b of A.birds){b.a+=dt*b.sp;const x=b.cx+Math.cos(b.a)*b.r,z=b.cz+Math.sin(b.a)*b.r;b.m.position.set(x,b.h+Math.sin(b.a*2.3)*6,z);b.m.rotation.y=-b.a;
    const f=Math.sin(time*(Math.sin(b.a*3+b.ph)>.4?9:2)+b.ph)*.55;b.m.userData.wings[0].rotation.z=f;b.m.userData.wings[1].rotation.z=-f}
};
})();
