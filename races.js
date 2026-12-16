'use strict';
// ================= races: slalom, giant slalom, downhill and time trials with gates, medals and a ghost =================
// RACES come from the resort file (resorts/*.js)
const RT={slalom:{gap:17,off:.24,width:4.6,pen:2,vref:9.6},gs:{gap:30,off:.27,width:7,pen:3,vref:13.5},gs2:{gap:46,off:.28,width:9,pen:3,vref:17},dh:{gap:130,off:0,width:0,pen:5,vref:20},tt:{gap:110,off:0,width:0,pen:5,vref:8.2}};
let RACE=null,raceGroup=null,ghostModel=null;
let raceBest={};try{raceBest=JSON.parse(localStorage.getItem('rl2-race')||'{}')}catch(e){}
function raceGates(R){
  const w=world,pa=w.paths[R.run],run=RUNI[R.run],t=RT[R.type],gates=[];
  const at=s=>{const f=clamp(s/pa.len*pa.n,0,pa.n-1),i=f|0,u=f-i,dx=pa.xs[i+1]-pa.xs[i],dz=pa.zs[i+1]-pa.zs[i],L=Math.hypot(dx,dz)||1;return{x:lerp(pa.xs[i],pa.xs[i+1],u),z:lerp(pa.zs[i],pa.zs[i+1],u),dx:dx/L,dz:dz/L}};
  let side=1;for(let s=R.s0+t.gap;s<R.s1-t.gap*.5;s+=t.gap){const p=at(s),off=t.off*run.w*side;side=-side;gates.push({...p,off,width:t.width||run.w+2,s,kind:t.width?'gate':'check'})}
  const f=at(R.s1);gates.push({...f,off:0,width:run.w+4,s:R.s1,kind:'finish'});
  const st=at(R.s0);return{start:st,gates,len:R.s1-R.s0};
}
function medalTimes(R,len){const g=len/RT[R.type].vref;return{gold:g,silver:g*1.15,bronze:g*1.32}}
function buildRaceProps(R,G){
  if(raceGroup){scene.remove(raceGroup)}raceGroup=new THREE.Group();scene.add(raceGroup);
  const H=world.H,red=M(0xd8392b,.5),blue=M(0x2d6fd6,.5),post=M(0x30343b,.6),pg=new THREE.CylinderGeometry(.04,.04,1.9,6);pg.translate(0,.95,0);
  const banner=(x,z,dx,dz,w,txt,col)=>{const px=-dz,pz=dx,g=new THREE.Group();for(const s of[-1,1]){const m=new THREE.Mesh(new THREE.CylinderGeometry(.12,.12,4.2,8),post);m.position.set(x+px*s*w/2,H(x+px*s*w/2,z+pz*s*w/2)+2.1,z+pz*s*w/2);g.add(m)}
    const t=canvasTex(1024,128,(c,W,Hh)=>{c.fillStyle=col;c.fillRect(0,0,W,Hh);c.fillStyle='#fff';c.font='800 84px "Barlow Condensed", sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText(txt,W/2,Hh/2+4)});
    const bm=new THREE.MeshStandardMaterial({map:t,roughness:.7});for(const s of[0,1]){const b=new THREE.Mesh(new THREE.PlaneGeometry(w,1.1),bm);b.position.set(x,H(x,z)+3.7,z);b.rotation.y=Math.atan2(dx,dz)+s*Math.PI;g.add(b)}raceGroup.add(g)};
  const st=G.start;banner(st.x,st.z,st.dx,st.dz,RUNI[R.run].w*.6,'START','#1b1d22');
  G.gates.forEach((g,i)=>{if(g.kind==='finish'){banner(g.x,g.z,g.dx,g.dz,g.width,'FINISH','#ff5a1f');return}
    if(g.kind==='check'){banner(g.x,g.z,g.dx,g.dz,g.width,'CHECKPOINT '+(i+1),'#2d6fd6');return}
    const cx=g.x-g.dz*g.off,cz=g.z+g.dx*g.off,m=i%2?red:blue;
    for(const s of[-1,1]){const x=cx-g.dz*s*g.width/2,z=cz+g.dx*s*g.width/2,p=new THREE.Mesh(pg,m);p.position.set(x,H(x,z),z);raceGroup.add(p)}
    if(R.type!=='slalom'){const f=new THREE.Mesh(new THREE.PlaneGeometry(g.width,.55),new THREE.MeshStandardMaterial({color:m.color,side:THREE.DoubleSide,roughness:.7}));f.position.set(cx,H(cx,cz)+1.55,cz);f.rotation.y=Math.atan2(g.dx,g.dz);raceGroup.add(f)}});
}
function openRaces(from){
  if(mode!=='fixed'){startMode('fixed')}
  RACE&&endRace(false);state='races';show('races');GAR.from=from;
  const L=$('raceList');L.innerHTML='';
  RACES.forEach(R=>{const G=raceGates(R),m=medalTimes(R,G.len),b=raceBest[R.id],run=RUNI[R.run];
    const card=document.createElement('button');card.className='rcard';
    const ic=document.createElement('canvas');ic.width=ic.height=40;diffIcon(ic.getContext('2d'),run.diff,20,20,22);
    const tx=document.createElement('div');const n=document.createElement('b');n.textContent=R.name;const d=document.createElement('span');
    d.textContent=`${R.blurb} ${{slalom:'Slalom',gs:'Giant slalom',gs2:'Super-G',dh:'Downhill',tt:'Time trial'}[R.type]} · ${uDist(G.len)} · Gold ${fmtT(m.gold)}`;tx.append(n,d);
    const md=document.createElement('em');md.textContent=b?fmtT(b.t)+(b.medal?' · '+b.medal:''):'Not raced';if(b&&b.medal)md.className=b.medal.toLowerCase();
    card.append(ic,tx,md);card.onclick=()=>startRace(R);L.append(card)});
}
function fmtT(t){const m=Math.floor(t/60),s=t-m*60;return(m?m+':'+(s<10?'0':''):'')+s.toFixed(2)}
// the course is already rutted: earlier racers carved their lines through the gates
let raceTracks=null;
function layRaceTracks(G){if(!raceTracks)raceTracks=new Tracks(9000);raceTracks.clear();
  const pts=[V3(G.start.x-G.start.dx*4,0,G.start.z-G.start.dz*4),V3(G.start.x,0,G.start.z)].concat(G.gates.map(g=>V3(g.x-g.dz*g.off,0,g.z+g.dx*g.off)));
  const cv=new THREE.CatmullRomCurve3(pts,false,'centripetal'),n=Math.ceil(cv.getLength()/1.3),sp=cv.getSpacedPoints(n),rr=rng(G.gates.length*31+7);
  const lines=7;for(let k=0;k<lines;k++){const base=(k-(lines-1)/2)*.32,ph=rr()*6,amp=.15+rr()*.35,skid=k===lines-1;raceTracks.cut();
    for(let i=1;i<sp.length;i++){const a=sp[i-1],b=sp[i],dx=b.x-a.x,dz=b.z-a.z,L=Math.hypot(dx,dz)||1,o=base+Math.sin(i*.07+ph)*amp,x=b.x-dz/L*o,z=b.z+dx/L*o;
      raceTracks.add(x,z,dx/L,dz/L,skid?.45+.25*Math.abs(Math.sin(i*.05+ph)):.1,skid?.1:.26+rr()*.08,world.Hbase)}}
  raceTracks.flush()}
function startRace(R){
  const G=raceGates(R);buildRaceProps(R,G);layRaceTracks(G);
  RACE={R,G,next:0,t:0,pen:0,missed:0,count:3,run:false,ghost:[],ghostT:0,prevU:null,best:raceBest[R.id]};
  placeAt(G.start.x-G.start.dx*3,G.start.z-G.start.dz*3,Math.atan2(G.start.dx,G.start.dz),0);
  state='ride';show(null);$('raceHud').hidden=false;flash(.4);P.combo=0;
  if(RACE.best&&RACE.best.ghost){if(!ghostModel){ghostModel=makeBike();ghostModel.root.traverse(o=>{if(o.isMesh){o.material=o.material.clone();o.material.transparent=true;o.material.opacity=.38;o.castShadow=false}});scene.add(ghostModel.root)}ghostModel.root.visible=true;
    poseBike(ghostModel,{cf:ghostModel.restF,cr:ghostModel.restR,frameY:0,framePitch:0,steer:0,whip:0,crouch:.3,lean:0,absorb:0,skiF:0,skiR:0})}
  else if(ghostModel)ghostModel.root.visible=false;
}
function raceStep(dt){
  if(!RACE)return;const r=RACE;
  if(r.count>0){r.count-=dt;P.v.set(0,0,0);P.p.set(r.G.start.x-r.G.start.dx*3,P.p.y,r.G.start.z-r.G.start.dz*3);const c=Math.ceil(r.count);$('raceTime').textContent=c>0?String(c):'GO';if(r.count<=0){r.run=true;chime()}return}
  if(!r.run)return;r.t+=dt;
  r.ghostT+=dt;if(r.ghostT>=.1){r.ghostT-=.1;r.ghost.push([+P.p.x.toFixed(1),+P.p.y.toFixed(1),+P.p.z.toFixed(1),+P.yaw.toFixed(2)])}
  const g=r.G.gates[r.next];if(!g)return;
  const u=(P.p.x-g.x)*g.dx+(P.p.z-g.z)*g.dz,w=-(P.p.x-g.x)*g.dz+(P.p.z-g.z)*g.dx;
  if(r.prevU!==null&&r.prevU<0&&u>=0){const ok=Math.abs(w-g.off)<g.width/2+(g.kind==='gate'?.3:2);
    if(!ok){r.pen+=RT[r.R.type].pen;r.missed++;toast(`Missed ${g.kind==='gate'?'gate':'checkpoint'} · +${RT[r.R.type].pen} s`)}
    if(g.kind==='finish'){finishRace();return}
    r.next++;r.prevU=null;return}
  if(u>25&&g.kind!=='finish'){r.pen+=RT[r.R.type].pen;r.missed++;toast(`Missed gate · +${RT[r.R.type].pen} s`);r.next++;r.prevU=null;return}
  r.prevU=u;
}
function raceHud(){if(!RACE)return;const r=RACE;if(r.count>0)return;$('raceTime').textContent=fmtT(r.t+r.pen);
  const n=r.G.gates.length;$('raceInfo').textContent=`${r.R.name} · ${Math.min(r.next+1,n)}/${n}`+(r.pen?` · +${r.pen} s`:'')+' · Backspace to quit';
  // ghost playback
  if(ghostModel&&ghostModel.root.visible&&r.best&&r.best.ghost){const gh=r.best.ghost,f=Math.min(gh.length-1,r.t/.1),i=f|0,u=f-i,a=gh[i],b=gh[Math.min(gh.length-1,i+1)];
    ghostModel.root.position.set(lerp(a[0],b[0],u),lerp(a[1],b[1],u),lerp(a[2],b[2],u));ghostModel.root.rotation.set(0,lerp(a[3],b[3],u)+Math.PI,0)}}
function finishRace(){
  const r=RACE,t=r.t+r.pen,m=medalTimes(r.R,r.G.len),medal=t<=m.gold?'Gold':t<=m.silver?'Silver':t<=m.bronze?'Bronze':'';
  const prev=raceBest[r.R.id],isBest=!prev||t<prev.t;
  if(isBest){raceBest[r.R.id]={t,medal,ghost:r.ghost};try{localStorage.setItem('rl2-race',JSON.stringify(raceBest))}catch(e){}}
  else if(medal&&(!prev.medal||['','Bronze','Silver','Gold'].indexOf(medal)>['','Bronze','Silver','Gold'].indexOf(prev.medal))){prev.medal=medal}
  if(medal==='Gold')challenge('gold');chime();{const vs=visited.r;visited.races=visited.races||{};if(visited.races[r.R.id]!=='Gold')visited.races[r.R.id]=medal||visited.races[r.R.id]||'done';saveVisited();const vals=Object.values(visited.races);if(vals.length>=RACES.length)challenge(rid('races'));if(vals.filter(m=>m==='Gold').length>=4)challenge('golds')}
  $('rdName').textContent=r.R.name;$('rdTime').textContent=fmtT(t);$('rdPen').textContent=r.pen?`${fmtT(r.t)} + ${r.pen} s penalties (${r.missed} missed)`:'Clean run, no missed gates';
  $('rdMedal').textContent=medal||'No medal';$('rdMedal').className=medal.toLowerCase();
  $('rdBest').textContent=isBest?'New personal best!':'Best: '+fmtT(prev.t);
  $('rdTimes').textContent=`Gold ${fmtT(m.gold)} · Silver ${fmtT(m.silver)} · Bronze ${fmtT(m.bronze)}`;
  r.done=true;state='raceDone';show('raceDone');if(window.MP)MP.raceFinished(r.R.id,t,medal,r.missed);
}
function endRace(keep){if(raceGroup){scene.remove(raceGroup);raceGroup=null}if(ghostModel)ghostModel.root.visible=false;RACE=null;$('raceHud').hidden=true}
