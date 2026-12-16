'use strict';
// ================= navigation: waypoints, beacons for friends and lifts, labels that point the way =================
(function(){
const $=id=>document.getElementById(id);
const NAV=window.NAV={wp:null,on:true,lifts:true,wpOn:true,beams:new Map(),labels:new Map()};
try{NAV.on=localStorage.getItem('rl2-beacons')!=='off';NAV.lifts=localStorage.getItem('rl2-lifttags')!=='off';NAV.wpOn=localStorage.getItem('rl2-wp')!=='off'}catch(e){}
NAV.colors=['#1fa0ff','#ff5a3c','#2fd36b','#ffcc00','#c45cff','#ff7bd0','#00d1c1','#ff9b2f'];
// a tall soft beam of light you can see from across the mountain
function makeBeam(col,r=1.4){const g=new THREE.CylinderGeometry(r,r*.6,260,10,1,true);g.translate(0,130,0);
  const m=new THREE.MeshBasicMaterial({color:new THREE.Color(col),transparent:true,opacity:.38,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide,fog:false,toneMapped:false});
  const b=new THREE.Mesh(g,m);b.frustumCulled=false;b.renderOrder=3;scene.add(b);return b}
NAV.beam=(key,col,x,y,z,show)=>{let b=NAV.beams.get(key);if(!show){if(b)b.visible=false;return}
  if(!b){b=makeBeam(col);NAV.beams.set(key,b)}b.visible=true;b.position.set(x,y,z);
  const d=camera.position.distanceTo(b.position);b.scale.set(clamp(d/120,1,14),1,clamp(d/120,1,14));b.material.opacity=d<40?.12:.38};
NAV.drop=key=>{const b=NAV.beams.get(key);if(b){scene.remove(b);NAV.beams.delete(key)}const l=NAV.labels.get(key);if(l){l.remove();NAV.labels.delete(key)}};
// an on-screen label; edge=true keeps it pinned to the screen edge when it's behind you
const pv=new THREE.Vector3();
NAV.label=(key,text,x,y,z,show,cls,edge)=>{let el=NAV.labels.get(key);
  if(!show){if(el)el.style.display='none';return}
  if(!el){el=document.createElement('div');el.className='navtag '+(cls||'');$('mpTags').append(el);NAV.labels.set(key,el)}
  pv.set(x,y,z).project(camera);let sx=(pv.x*.5+.5)*innerWidth,sy=(-pv.y*.5+.5)*innerHeight,behind=pv.z>1;
  if(behind){if(!edge){el.style.display='none';return}sx=innerWidth-sx;sy=innerHeight*.75}
  const off=sx<20||sx>innerWidth-20||sy<20||sy>innerHeight-20||behind;
  if(off&&!edge){el.style.display='none';return}
  sx=clamp(sx,70,innerWidth-70);sy=clamp(sy,60,innerHeight-60);
  el.style.display='block';el.textContent=(off?(sx<innerWidth/2?'◀ ':'')+text+(sx>=innerWidth/2?' ▶':''):text);
  el.style.transform=`translate(${sx}px,${sy}px) translate(-50%,-100%)`};
const km=d=>uDist(d);
NAV.setWaypoint=(x,z,name)=>{NAV.wp={x,z,name:name||'Waypoint'};if(!NAV.wpOn){NAV.wpOn=true;try{localStorage.setItem('rl2-wp','on')}catch(e){}}toast('📍 Waypoint set: '+NAV.wp.name+' · follow the gold beam');updUI()};
NAV.clear=()=>{NAV.wp=null;NAV.beam('wp','',0,0,0,false);NAV.label('wp','',0,0,0,false);updUI()};
function updUI(){const b=$('pBeacons');if(b)b.textContent='Friend beacons: '+(NAV.on?'On':'Off');const lt=$('pLiftTags');if(lt)lt.textContent='Lift labels: '+(NAV.lifts?'On':'Off');const wo=$('pWpOn');if(wo)wo.textContent='Waypoints: '+(NAV.wpOn?'On':'Off');const c=$('pClearWp');if(c)c.hidden=!NAV.wp;const m=$('mapClearWp');if(m)m.hidden=!NAV.wp}
NAV.tick=()=>{
  const playing=world&&(state==='ride'||state==='crash'||state==='lift');
  // waypoint
  if(NAV.wp&&world){const w=NAV.wp,y=world.Hbase?world.Hbase(w.x,w.z):world.H(w.x,w.z),d=Math.hypot(P.p.x-w.x,P.p.z-w.z);
    NAV.beam('wp','#ffc21a',w.x,y,w.z,playing&&NAV.wpOn);NAV.label('wp','📍 '+w.name+' · '+km(d),w.x,y+6,w.z,playing&&NAV.wpOn,'wp',true);
    if(d<30&&state==='ride'){toast('📍 You made it to '+w.name);NAV.clear()}}
  // lift labels when you're looking for a lift
  if(world&&world.kind==='fixed'){for(const L of world.lifts){const d=Math.hypot(P.p.x-L.B.x,P.p.z-L.B.z),show=playing&&NAV.lifts&&state!=='lift'&&d>45&&d<1100;
    NAV.label('lift'+L.id,'⇡ '+L.name+' · '+km(d),L.B.x,(world.Hbase(L.B.x,L.B.z))+14,L.B.z,show,'lift',false)}}
};
// the big map: right-click anywhere (or on any icon) to set a waypoint; friends and your waypoint are shown
NAV.mapClick=(e,cam,mesh)=>{const r=renderer.domElement.getBoundingClientRect(),m=new THREE.Vector2((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);
  const rc=new THREE.Raycaster();rc.setFromCamera(m,cam);const hit=rc.intersectObject(mesh,false)[0];if(hit)NAV.setWaypoint(hit.point.x,hit.point.z,'Map pin')};
const mapEls=new Map();
NAV.mapDraw=(cam,W,H,layer)=>{const items=[];if(NAV.wp)items.push({key:'wp',txt:'📍',name:NAV.wp.name,x:NAV.wp.x,z:NAV.wp.z,col:'#ffc21a'});
  if(window.MP&&MP.active)for(const id in MP.players){if(id===MP.me)continue;const p=MP.players[id];if(p.st)items.push({key:'p'+id,txt:(p.name||'?')[0].toUpperCase(),name:p.name,x:p.st[0],z:p.st[2],col:MP.colorOf(id)})}
  const seen=new Set(),v=new THREE.Vector3();
  for(const it of items){seen.add(it.key);let el=mapEls.get(it.key);if(!el){el=document.createElement('div');el.className='mfriend';layer.append(el);mapEls.set(it.key,el)}
    el.textContent=it.txt;el.title=it.name;el.style.background=it.col;v.set(it.x,(world.Hbase?world.Hbase(it.x,it.z):0)+45,it.z).project(cam);
    el.style.display=v.z<1?'':'none';el.style.transform=`translate(${(v.x*.5+.5)*W}px,${(-v.y*.5+.5)*H}px) translate(-50%,-50%)`}
  for(const[k,el]of mapEls)if(!seen.has(k)){el.remove();mapEls.delete(k)}};
function init(){const sv=(k,v)=>{try{localStorage.setItem(k,v?'on':'off')}catch(e){}};
  $('pLiftTags').onclick=()=>{NAV.lifts=!NAV.lifts;sv('rl2-lifttags',NAV.lifts);updUI()};$('pWpOn').onclick=()=>{NAV.wpOn=!NAV.wpOn;sv('rl2-wp',NAV.wpOn);updUI()};
  const b=$('pBeacons');if(b)b.onclick=()=>{NAV.on=!NAV.on;try{localStorage.setItem('rl2-beacons',NAV.on?'on':'off')}catch(e){}updUI()};
  const c=$('pClearWp');if(c)c.onclick=()=>NAV.clear();const m=$('mapClearWp');if(m)m.onclick=()=>NAV.clear();updUI()}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
