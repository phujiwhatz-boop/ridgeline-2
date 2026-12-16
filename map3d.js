'use strict';
// ================= 3D trail map: a diorama of the whole resort with clickable icons =================
const MAP3D={scene:null,cam:null,built:false,yaw:.35,pitch:.78,dist:RES.map.dist,target:V3(...RES.map.target),icons:[],drag:null};
function buildMap3D(w){
  const S=new THREE.Scene();MAP3D.scene=S;
  S.background=null;
  S.add(new THREE.HemisphereLight(C(0xffffff),C(0xb4bfd0),1.25));
  const dl=new THREE.DirectionalLight(C(0xfff6ea),.75);dl.position.set(-1,1.1,.6);S.add(dl);
  const st=10,x0=FX.x0+10,z0=FX.z0+20,x1=FX_X1-10,z1=FX_Z1-10,nx=Math.round((x1-x0)/st)+1,nz=Math.round((z1-z0)/st)+1;
  const pos=[],col=[],idx=[],snow=C(0xf4f8fd),groom=C(0xffffff),forest=C(0x2f5a3c),rock=C(0x5d6470),water=C(0x3f73a8),oob=C(0xaab6c6),shadeC=C(0x8fa6c8),LS=V3(-1,1.15,.6).normalize(),nv=V3();
  const runCol={green:C(0x2fa84f),blue:C(0x2d6fd6),black:C(0x1b1d22),double:C(0x1b1d22),park:C(0xff7a1a)};
  const Hm=(x,z)=>Math.max(w.Hbase(x,z),-2);
  const uv=[],U=(x,z)=>uv.push((x-FX.x0)/(MW*MAPS),1-(z-FX.z0)/(MH*MAPS));
  for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){const x=x0+i*st,z=z0+j*st,h=Hm(x,z);pos.push(x,h,z);U(x,z);
    const k=w.cell(x,z),pd=w.pd[k],sl=Math.hypot(Hm(x+st,z)-h,Hm(x,z+st)-h)/st;let c=snow.clone();
    if(!w.free[k]&&pd>6&&h<treeline(x)&&h>2)c.lerp(forest,hsh(i,j,1)<.4?.5:.08);
    if(sl>.85)c.lerp(rock,.7);
    if(w.gr[k]>.6)c.copy(groom);
    if(pd<0){const r=RUNI[w.pid[k]];if(r)c.lerp(runCol[r.diff],r.kind==='trail'?.5:r.kind==='powder'?.35:.75)}
    if(h<=-1.5)c.copy(water);
    if(!inPoly(x,z,BOUNDARY))c.lerp(oob,.3);
    // baked hillshade: sunny faces stay bright, shaded faces go cool blue-grey, plus 50 m contour lines
    const hx=Hm(x+st,z)-Hm(x-st,z),hz=Hm(x,z+st)-Hm(x,z-st);nv.set(-hx,2*st,-hz).normalize();const sh=clamp(nv.dot(LS),0,1);
    c.multiplyScalar(.7+.42*sh);c.lerp(shadeC,clamp(.42-sh,0,.42)*.55);
    if(h>2&&(Math.floor(h/50)!==Math.floor(Hm(x+st,z)/50)||Math.floor(h/50)!==Math.floor(Hm(x,z+st)/50)))c.multiplyScalar(Math.floor(h/50)%4===0?.72:.86);
    col.push(1,1,1)}
  for(let j=0;j<nz-1;j++)for(let i=0;i<nx-1;i++){const a=j*nx+i,b=a+1,c=a+nx,d=c+1;idx.push(a,c,b,b,c,d)}
  // diorama sides
  const base=-260,side=C(0x8a7560),side2=C(0x5e4c3e);
  const addSide=(pts)=>{for(let q=0;q<pts.length-1;q++){const[ax,az]=pts[q],[bx,bz]=pts[q+1],o=pos.length/3;
    pos.push(ax,Hm(ax,az),az,bx,Hm(bx,bz),bz,ax,base,az,bx,base,bz);U(ax,az);U(bx,bz);U(ax,az);U(bx,bz);[side,side,side2,side2].forEach(c=>col.push(c.r,c.g,c.b));idx.push(o,o+2,o+1,o+1,o+2,o+3,o,o+1,o+2,o+1,o+3,o+2)}};
  const edge=(fx,fz,n)=>{const p=[];for(let t=0;t<=n;t++)p.push([fx(t/n),fz(t/n)]);return p};
  addSide(edge(t=>x0+(x1-x0)*t,()=>z0,120));addSide(edge(t=>x0+(x1-x0)*t,()=>z1,120));addSide(edge(()=>x0,t=>z0+(z1-z0)*t,120));addSide(edge(()=>x1,t=>z0+(z1-z0)*t,120));
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();
  if(!mapImg)buildMap();const tex=new THREE.CanvasTexture(mapImg);tex.encoding=THREE.sRGBEncoding;tex.anisotropy=renderer.capabilities.getMaxAnisotropy();tex.flipY=true;
  MAP3D.terrain=new THREE.Mesh(g,new THREE.MeshStandardMaterial({map:tex,vertexColors:true,roughness:1,side:THREE.DoubleSide}));S.add(MAP3D.terrain);
  // lift lines
  const lm=new THREE.LineBasicMaterial({color:0x22262d});
  for(const L of w.lifts){const pts=L.up.filter((p,i)=>i%3===0).map(p=>p.clone().setY(p.y+8));S.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts),lm))}
  // fake tree dots on forests are in the vertex colours; add a few low cones for scale
  MAP3D.cam=new THREE.PerspectiveCamera(36,innerWidth/innerHeight,10,30000);
  // icons
  const layer=$('mapIcons');layer.innerHTML='';MAP3D.icons=[];
  const icon=(kind,label,x,z,act,diff)=>{const b=document.createElement('button');b.className='mi '+kind;b.title=label;
    if(diff){const c=document.createElement('canvas');c.width=c.height=36;diffIcon(c.getContext('2d'),diff,18,18,20);b.append(c)}else{const s=document.createElement('span');s.textContent=kind==='lift'?'⇡':kind==='peak'?'▲':kind==='home'?'⌂':kind==='shop'?'🔧':kind==='race'?'⏱':'';b.append(s)}
    const t=document.createElement('em');t.textContent=label;b.append(t);if(act)b.onclick=act;b.oncontextmenu=e=>{e.preventDefault();e.stopPropagation();if(window.NAV)NAV.setWaypoint(x,z,label)};layer.append(b);MAP3D.icons.push({el:b,p:V3(x,w.Hbase(x,z)+30,z)})};
  for(const L of LIFTS){icon('lift',L.name,L.B.x,L.B.z,()=>{const l=Math.hypot(L.T.x-L.B.x,L.T.z-L.B.z),dx=(L.T.x-L.B.x)/l,dz=(L.T.z-L.B.z)/l;travel(L.B.x-dx*8,L.B.z-dz*8,Math.atan2(dx,dz))})}
  for(const run of RUNS){const pa=w.paths[run.id],i=run.kind==='trail'?3:5;icon('run',run.name,pa.xs[i],pa.zs[i],()=>travel(pa.xs[i],pa.zs[i],Math.atan2(pa.xs[i+3]-pa.xs[i],pa.zs[i+3]-pa.zs[i])),run.diff)}
  for(const R of RACES){const G=raceGates(R);icon('race',R.name,G.start.x,G.start.z,()=>startRace(R))}
  for(const m of MOUNTAINS)icon('peak',m.name,m.x,m.z,null);
  for(const v of VILLAGES)icon('home',v.name,v.x,v.z,()=>travel(v.x+20,v.z-80,Math.PI));
  icon('shop','Yelo Shak Tuning (garage)',SHOP.x,SHOP.z+12,()=>travel(SHOP.x,SHOP.z-6,0));
  MAP3D.me=document.createElement('div');MAP3D.me.className='mme';layer.append(MAP3D.me);
  const cv=renderer.domElement;
  cv.addEventListener('pointerdown',e=>{if(state!=='map')return;MAP3D.moved=false;MAP3D.drag={x:e.clientX,y:e.clientY,yaw:MAP3D.yaw,pitch:MAP3D.pitch,b:e.button,t:MAP3D.target.clone()}});
  addEventListener('pointermove',e=>{const d=MAP3D.drag;if(!d||state!=='map')return;const dx=e.clientX-d.x,dy=e.clientY-d.y;if(Math.abs(dx)+Math.abs(dy)>6)MAP3D.moved=true;
    if(d.b===2||e.shiftKey){const k=MAP3D.dist/900,c=Math.cos(MAP3D.yaw),s=Math.sin(MAP3D.yaw);MAP3D.target.set(d.t.x-(dx*c+dy*s)*k,d.t.y,d.t.z-(-dx*s+dy*c)*k)}
    else{MAP3D.yaw=d.yaw-dx*.005;MAP3D.pitch=clamp(d.pitch+dy*.004,.35,1.35)}});
  addEventListener('pointerup',()=>MAP3D.drag=null);
  cv.addEventListener('contextmenu',e=>{if(state!=='map')return;e.preventDefault();if(MAP3D.moved)return;if(window.NAV)NAV.mapClick(e,MAP3D.cam,MAP3D.terrain)});
  cv.addEventListener('wheel',e=>{if(state!=='map')return;MAP3D.dist=clamp(MAP3D.dist*(1+Math.sign(e.deltaY)*.1),1200,12000)},{passive:true});
  MAP3D.built=true;
}
function travel(x,z,yaw){if(curLift&&curLift.own)curLift.own.visible=false;resumeTo='ride';placeAt(x,z,yaw,0);state='ride';show(null);flash(.4)}
function renderMap3D(){
  $('mapIcons').classList.toggle('far',MAP3D.dist>3600);
  const c=MAP3D.cam,t=MAP3D.target,d=MAP3D.dist,p=MAP3D.pitch,y=MAP3D.yaw;
  {const off=innerWidth>760?Math.min(380,innerWidth*.4):0;c.aspect=(innerWidth+off)/innerHeight;if(off)c.setViewOffset(innerWidth+off,innerHeight,off,0,innerWidth,innerHeight);else c.clearViewOffset()}c.updateProjectionMatrix();
  c.position.set(t.x+Math.sin(y)*Math.cos(p)*d,t.y+Math.sin(p)*d,t.z+Math.cos(y)*Math.cos(p)*d);c.up.set(0,1,0);c.lookAt(t);
  renderer.setClearColor(0x2a3b52,1);renderer.render(MAP3D.scene,c);
  const v=V3(),W=innerWidth,H=innerHeight;
  for(const ic of MAP3D.icons){v.copy(ic.p).project(c);const on=v.z<1&&Math.abs(v.x)<1.05&&Math.abs(v.y)<1.05;ic.el.style.display=on?'':'none';if(on){ic.el.style.transform=`translate(${(v.x*.5+.5)*W}px,${(-v.y*.5+.5)*H}px)`}}
  if(window.NAV)NAV.mapDraw(c,W,H,$('mapIcons'));
  v.copy(P.p).setY(P.p.y+40).project(c);MAP3D.me.style.transform=`translate(${(v.x*.5+.5)*W}px,${(-v.y*.5+.5)*H}px) rotate(${-P.yaw+Math.PI}rad)`;
}
