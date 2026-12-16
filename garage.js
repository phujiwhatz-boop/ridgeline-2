'use strict';
// ================= garage: pick parts, liveries and outfits, with a turntable preview =================
const GAR={scene:null,cam:null,model:null,tab:'vehicle',a:0};
function openGarage(from){
  GAR.from=from;state='garage';show('garage');
  if(!GAR.scene){const S=new THREE.Scene();GAR.scene=S;S.add(new THREE.HemisphereLight(C(0xdde8ff),C(0x5d6f8f),1.1));
    const d=new THREE.DirectionalLight(C(0xfff0dc),2.4);d.position.set(-2,4,3);S.add(d);
    const fl=new THREE.Mesh(new THREE.CylinderGeometry(2.2,2.4,.2,48),new THREE.MeshStandardMaterial({color:C(0xe9eef4),roughness:.9}));fl.position.y=-.1;S.add(fl);
    GAR.cam=new THREE.PerspectiveCamera(32,1,.1,100)}
  garModel();renderGarageUI();
}
function garModel(){if(GAR.model)GAR.scene.remove(GAR.model.root);GAR.model=makeBike();GAR.scene.add(GAR.model.root);
  poseBike(GAR.model,{cf:GAR.model.restF,cr:GAR.model.restR,frameY:0,framePitch:0,steer:.2,whip:0,crouch:.15,lean:0,absorb:0,skiF:0,skiR:0})}
function renderGarage(dt){GAR.a+=dt*.35;const c=GAR.cam;c.aspect=innerWidth/innerHeight;c.updateProjectionMatrix();
  const r=6.2,off=V3(-1,0,0).applyAxisAngle(UP,GAR.a);c.position.set(Math.sin(GAR.a)*r,2.2,Math.cos(GAR.a)*r).add(off);c.lookAt(off.x,.85,off.z);
  GAR.model.root.position.set(0,0,0);renderer.setClearColor(0xcfdced,1);renderer.render(GAR.scene,c)}
function renderGarageUI(){
  const veh=BUILD.vehicle||'bike',hide=id=>(veh!=='bike'&&['frame','fork','shock','bars'].includes(id))||(id==='skis'&&(veh==='board'||veh==='skate'))||(id==='board'&&veh!=='board');if(hide(GAR.tab))GAR.tab='vehicle';
  const tabs=[['vehicle','Vehicle'],['frame','Frame'],['fork','Fork'],['shock','Shock'],['skis','Skis'],['board','Board'],['bars','Bars'],['livery','Livery'],['outfit','Rider']];
  const t=$('garTabs');t.innerHTML='';tabs.forEach(([id,n])=>{if(id==='shock'&&!part('frame').rear)return;if(hide(id))return;const b=document.createElement('button');b.textContent=n;b.className=GAR.tab===id?'on':'';b.onclick=()=>{GAR.tab=id;renderGarageUI()};t.append(b)});
  const L=$('garList');L.innerHTML='';
  const card=(sel,name,desc,onclick,sw)=>{const b=document.createElement('button');b.className='gcard'+(sel?' on':'');if(sw){const s=document.createElement('i');s.style.background=sw;b.append(s)}
    const n=document.createElement('b');n.textContent=name;b.append(n);if(desc){const d=document.createElement('span');d.textContent=desc;b.append(d)}b.onclick=onclick;L.append(b)};
  if(GAR.tab==='vehicle')VEHICLES.forEach(v=>card(veh===v.id,v.name,v.desc,()=>{BUILD.vehicle=v.id;changed()}));
  else if(GAR.tab==='skis'&&veh==='ski')PARTS.alpine.forEach(p=>card(BUILD.skis===p.id,p.name,p.desc,()=>{BUILD.skis=p.id;changed()}));
  else if(GAR.tab==='board')PARTS.board.forEach(p=>card((BUILD.board||'all')===p.id,p.name,p.desc,()=>{BUILD.board=p.id;changed()}));
  else if(PARTS[GAR.tab])PARTS[GAR.tab].forEach(p=>card(BUILD[GAR.tab]===p.id,p.name,p.desc,()=>{BUILD[GAR.tab]=p.id;changed()}));
  else if(GAR.tab==='livery'){LIVERIES.forEach(l=>card(BUILD.livery===l.id&&!BUILD.frameCol,l.name,'',()=>{BUILD.livery=l.id;BUILD.frameCol=BUILD.accentCol=null;changed()},`linear-gradient(135deg,${l.frame} 55%,${l.accent} 55%)`));
    const row=document.createElement('div');row.className='gcol';
    for(const[k,lab]of[['frameCol','Frame colour'],['accentCol','Accent colour']]){const lb=document.createElement('label');lb.textContent=lab;const i=document.createElement('input');i.type='color';
      const Lv=LIVERIES.find(l=>l.id===BUILD.livery)||LIVERIES[0];i.value=BUILD[k]||(k==='frameCol'?Lv.frame:Lv.accent);i.oninput=()=>{BUILD[k]=i.value;changed(true)};lb.append(i);row.append(lb)}
    L.append(row)}
  else OUTFITS.forEach(o=>card(BUILD.outfit===o.id,o.name,'',()=>{BUILD.outfit=o.id;changed()},`linear-gradient(135deg,${o.jacket} 60%,${o.pants} 60%)`));
  const S=$('garStats');S.innerHTML='';statBars().forEach(([n,v])=>{const d=document.createElement('div');const l=document.createElement('span');l.textContent=n;const bar=document.createElement('i');const f=document.createElement('u');f.style.width=Math.round(v*100)+'%';bar.append(f);d.append(l,bar);S.append(d)});
  {const v=BUILD.vehicle||'bike';$('garName').textContent=v==='bike'?`${part('frame').name} · ${part('skis').name}`:VEHICLES.find(q=>q.id===v).name}
}
function changed(keepUI){challenge('tune');saveBuild();garModel();if(!keepUI)renderGarageUI();else{const S=$('garStats');S.innerHTML='';statBars().forEach(([n,v])=>{const d=document.createElement('div');const l=document.createElement('span');l.textContent=n;const bar=document.createElement('i');const f=document.createElement('u');f.style.width=Math.round(v*100)+'%';bar.append(f);d.append(l,bar);S.append(d)})}}
function closeGarage(){buildBikes();if(window.MP)MP.onBuildChanged();if(GAR.from==='title'){state='title';show('title')}else if(GAR.from==='ride'){state='ride';show(null)}else{state='paused';show('pause')}}
