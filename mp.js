'use strict';
// ================= multiplayer: host a lobby, friends join with a code, ride and race together =================
// Peer-to-peer over WebRTC (PeerJS). The host's browser is the hub: everyone sends their state to the host,
// the host sends everyone's state back. No game server needed; PeerJS's free broker only introduces the browsers.
(function(){
const PFX='ridgeline-skibike-v1-',MP_VER='9.9';
const MAXP=8,SEND_HZ=15,INTERP=.12;
const Q=new URLSearchParams(location.search);
// for local testing: ?peerhost=localhost&peerport=9000 points at your own PeerJS server
// STUN finds each player's public address; TURN relays the game when a router or school network blocks direct connections
const ICE={iceServers:[
  {urls:['stun:stun.l.google.com:19302','stun:stun1.l.google.com:19302']},{urls:'stun:stun.cloudflare.com:3478'},
  {urls:['turn:eu-0.turn.peerjs.com:3478','turn:us-0.turn.peerjs.com:3478'],username:'peerjs',credential:'peerjsp'},
  {urls:['turn:openrelay.metered.ca:80','turn:openrelay.metered.ca:443','turn:openrelay.metered.ca:443?transport=tcp','turns:openrelay.metered.ca:443?transport=tcp'],username:'openrelayproject',credential:'openrelayproject'}],sdpSemantics:'unified-plan'};
const PEER_OPTS=Q.get('peerhost')?{host:Q.get('peerhost'),port:+(Q.get('peerport')||9000),path:Q.get('peerpath')||'/',secure:Q.get('peersecure')==='1',key:'peerjs',debug:1,config:ICE}:{debug:1,config:ICE};
const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const clean=s=>String(s||'').replace(/[^\p{L}\p{N} _\-.!?']/gu,'').trim().slice(0,16)||'Rider';
const VEH={bike:'Ski bike',scoot:'Snow scooter',skate:'Snowskate'};

const MP=window.MP={active:false,host:false,code:null,me:null,peer:null,conns:new Map(),hostConn:null,
  players:{},lobby:{mode:'free',race:'bunny-sl',weather:'auto',started:false,round:0},remotes:new Map(),
  results:{},chat:[],sendT:0,snapT:0,clockOff:0,raceRound:-1};
let myName='';try{myName=localStorage.getItem('rl2-name')||''}catch(e){}

// ---------- helpers ----------
function hostNow(){return performance.now()+MP.clockOff}
function myBuild(){return{vehicle:BUILD.vehicle,frame:BUILD.frame,fork:BUILD.fork,shock:BUILD.shock,skis:BUILD.skis,board:BUILD.board,bars:BUILD.bars,livery:BUILD.livery,outfit:BUILD.outfit,frameCol:BUILD.frameCol,accentCol:BUILD.accentCol}}
function withBuild(b,fn){const old=BUILD;BUILD=Object.assign({},old,b||{});try{return fn()}finally{BUILD=old}}
const rq=new THREE.Quaternion();
function myState(){
  if(!(state==='ride'||state==='crash'||state==='lift'||state==='paused'||state==='raceDone'||state==='map'))return null;
  riderQuat(rq);const c=poseParams(),y=P.p.y-(P.onGround?P.sink*.9:0);
  return[+P.p.x.toFixed(2),+y.toFixed(2),+P.p.z.toFixed(2),+rq.x.toFixed(3),+rq.y.toFixed(3),+rq.z.toFixed(3),+rq.w.toFixed(3),
    +c.steer.toFixed(2),+c.whip.toFixed(2),+c.crouch.toFixed(2),+c.lean.toFixed(2),+(c.man||0).toFixed(2),
    state==='lift'?2:state==='crash'?3:1,Math.round(P.v.length()*3.6),RACE&&RACE.run?1:0,state==='lift'&&curLift?curLift.id:-1,state==='lift'?+liftS.toFixed(1):0,liftRev?1:0,+seatOff.toFixed(2),+((c.push||0)*(c.pushSide||1)).toFixed(2),Object.entries(c.tk||{}).map(([k,v])=>k+':'+v.toFixed(2)).join(',')]}

// ---------- networking ----------
function newPeer(id){return new Promise((res,rej)=>{const p=id?new Peer(id,PEER_OPTS):new Peer(PEER_OPTS);let done=false;
  p.on('open',()=>{done=true;res(p)});p.on('call',c=>onCall(c));p.on('error',e=>{if(!done){done=true;rej(e);try{p.destroy()}catch(_){}}else onPeerError(e)});
  setTimeout(()=>{if(!done){done=true;rej(new Error('timeout'));try{p.destroy()}catch(_){}}},12000)})}
function onPeerError(e){console.warn('peer',e);if(e&&e.type==='network')status('Lost the connection to the lobby service. Your game keeps going.')}
function code5(){const A='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';let s='';for(let i=0;i<5;i++)s+=A[Math.floor(Math.random()*A.length)];return s}

async function hostGame(){
  myName=clean($('mpName').value);try{localStorage.setItem('rl2-name',myName)}catch(e){}
  status('Creating your lobby...');
  for(let tries=0;tries<4;tries++){const code=code5();
    try{MP.peer=await newPeer(PFX+code);MP.code=code;break}catch(e){if(e&&e.type==='unavailable-id')continue;status(netMsg(e));return}}
  if(!MP.peer){status('Could not create a lobby. Try again.');return}
  MP.active=true;MP.host=true;MP.me='host';MP.players={host:{name:myName,build:myBuild(),host:true}};MP.results={};
  MP.lobby={mode:'free',race:'bunny-sl',weather:WX.pick,started:false,round:0};
  MP.peer.on('connection',conn=>{
    setTimeout(()=>{if(!conn.open&&MP.active)addChat(null,'Someone tried to join but the connection was blocked (often school wifi). Try a phone hotspot or home wifi.')},30000);
    if(Object.keys(MP.players).length>=MAXP){conn.on('open',()=>{conn.send({t:'full'});setTimeout(()=>conn.close(),300)});return}
    conn.on('data',m=>hostHandle(conn,m));
    conn.on('close',()=>dropPlayer(conn.peer));conn.on('error',()=>dropPlayer(conn.peer))});
  MP.peer.on('disconnected',()=>{try{MP.peer.reconnect()}catch(e){}});
  status('');renderLobby();
}
async function joinGame(){
  myName=clean($('mpName').value);try{localStorage.setItem('rl2-name',myName)}catch(e){}
  const code=($('mpCode').value||'').toUpperCase().replace(/[^A-Z0-9]/g,'');if(code.length!==5){status('Lobby codes are 5 letters and numbers.');return}
  if(MP.peer)leave(true);
  status('Step 1 of 3: contacting the lobby service...');
  try{MP.peer=await newPeer()}catch(e){status(netMsg(e));return}
  status('Step 2 of 3: looking for lobby '+code+'...');
  let opened=false,failed=false,ice='';
  const fail=t=>{if(opened||failed)return;failed=true;status(t);leave(true)};
  MP.peer.on('error',e=>{if(!opened&&e&&e.type==='peer-unavailable')fail('No lobby with code '+code+'. Check the code, and make sure the host is still on the lobby screen or in the game with the tab open.')});
  const conn=MP.peer.connect(PFX+code,{reliable:true});
  conn.on('iceStateChanged',s=>{ice=s;if(opened)return;
    if(s==='checking')status('Step 3 of 3: found the lobby, connecting to the host...');
    if(s==='failed')fail('Found the lobby but could not connect to the host. One of your networks (often school wifi) blocks player-to-player connections. Try a phone hotspot or home wifi on one side.')});
  conn.on('open',()=>{opened=true;status('');MP.hostConn=conn;MP.code=code;MP.active=true;MP.host=false;conn.send({t:'hello',ver:MP_VER,resort:RES_ID,name:myName,build:myBuild(),now:performance.now()})});
  conn.on('data',m=>clientHandle(m));
  conn.on('close',()=>{if(MP.active){toast('The host closed the lobby');leave(true);status('The host closed the lobby.')}});
  conn.on('error',e=>{if(!opened)fail('Connection error: '+(e&&e.type||e))});
  setTimeout(()=>{if(!opened)fail(!ice?'Found lobby '+code+' but could not start a connection to the host. Something is blocking it: a VPN (like Opera\'s built-in VPN), Opera\'s WebRTC privacy setting, a firewall, or the network (school wifi). Try Chrome on both sides, or a phone hotspot.':ice?'Found the lobby but the connection timed out (stuck at "'+ice+'"). One of your networks probably blocks player-to-player connections. Try a phone hotspot or home wifi.':'Could not reach lobby '+code+'. Check the code, and that the host still has the game open.')},30000);
}
function netMsg(e){const t=e&&e.type;if(t==='browser-incompatible')return'This browser cannot do peer-to-peer connections.';
  if(t==='network'||t==='server-error'||t==='socket-error'||(e&&e.message==='timeout'))return'Could not reach the lobby service (0.peerjs.com). Check your internet, or the network may block it.';return'Connection problem: '+(t||e)}
function sendAll(m,except){for(const[id,c]of MP.conns)if(id!==except&&c.open)try{c.send(m)}catch(e){}}
function toHost(m){if(MP.hostConn&&MP.hostConn.open)try{MP.hostConn.send(m)}catch(e){}}
function lobbyMsg(){return{t:'lobby',lobby:MP.lobby,players:MP.players,results:MP.results}}

// ---------- host side ----------
function hostHandle(conn,m){const id=conn.peer;
  if(m.t==='hello'&&m.ver!==MP_VER){conn.send({t:'ver',host:MP_VER});addChat(null,'Someone tried to join with a different version of the game ('+(m.ver||'old')+'). They need to reload the page.');setTimeout(()=>conn.close(),500);return}
  if(m.t==='hello'&&(m.resort||'ridgeline')!==RES_ID){conn.send({t:'resort',id:RES_ID,name:RES.name,code:MP.code});setTimeout(()=>conn.close(),800);return}
  if(m.t==='hello'){MP.conns.set(id,conn);MP.players[id]={name:clean(m.name),build:m.build||{}};
    conn.send({...lobbyMsg(),t:'welcome',id,hostNow:performance.now(),echo:m.now});sendAll(lobbyMsg(),id);
    addChat(null,MP.players[id].name+' joined');sendAll({t:'chat',from:null,txt:MP.players[id].name+' joined'});renderLobby();
    if(MP.lobby.started)conn.send({t:'start',lobby:MP.lobby,at:performance.now()+800,late:true});return}
  const pl=MP.players[id];if(!pl)return;
  if(m.t==='st'){pl.st=m.s;pl.stT=performance.now()}
  else if(m.t==='build'){pl.build=m.build||{};sendAll(lobbyMsg());renderLobby();dropModel(id)}
  else if(m.t==='chat'){const txt=String(m.txt||'').slice(0,140);addChat(pl.name,txt);sendAll({t:'chat',from:pl.name,txt})}
  else if(m.t==='voice'){pl.voice=!!m.on;sendAll(lobbyMsg());renderLobby()}
  else if(m.t==='fin'){recordResult(id,m);}
  else if(m.t==='out'){lmsRecord(id,m)}
  else if(m.t==='ping'){conn.send({t:'pong',echo:m.now,hostNow:performance.now()})}
}
function dropPlayer(id){if(!MP.players[id])return;const n=MP.players[id].name;delete MP.players[id];MP.conns.delete(id);dropModel(id);
  addChat(null,n+' left');sendAll({t:'chat',from:null,txt:n+' left'});sendAll(lobbyMsg());renderLobby()}
function recordResult(id,m){if(!MP.lobby.started||MP.lobby.mode!=='race'||m.round!==MP.lobby.round)return;
  MP.results[id]={t:+m.time,medal:m.medal||'',missed:m.missed|0,name:(MP.players[id]||{}).name};sendAll({t:'results',results:MP.results,round:MP.lobby.round});renderBoard()}
function startForAll(){const L=MP.lobby;L.started=true;L.round++;MP.results={};const at=performance.now()+(L.mode==='race'?1500:L.mode==='lms'?4500:600);
  sendAll({t:'start',lobby:L,at});sendAll(lobbyMsg());beginRound(L,at)}

// ---------- client side ----------
function clientHandle(m){
  if(m.t==='welcome'){MP.me=m.id;MP.clockOff=m.hostNow-performance.now()+(performance.now()-m.echo)/2;applyLobby(m);status('');renderLobby();addChat(null,'You joined lobby '+MP.code)}
  else if(m.t==='lobby')applyLobby(m);
  else if(m.t==='snap'){const now=performance.now();for(const id in m.p){if(id===MP.me)continue;const pl=MP.players[id];if(pl){pl.st=m.p[id];pl.stT=now}}
    if(m.wk&&m.wk!==WX.kind&&WXK[m.wk]){setWeather(m.wk);toast('Weather from the host: '+WXK[m.wk].name)}if(m.wx!=null)WX.depth=m.wx}
  else if(m.t==='start'){MP.lobby=m.lobby;beginRound(m.lobby,m.at-MP.clockOff)}
  else if(m.t==='results'){MP.results=m.results;renderBoard()}
  else if(m.t==='chat'){addChat(m.from,m.txt)}
  else if(m.t==='ver'){status('Your game is a different version from the host\'s (host has v'+m.host+', you have v'+MP_VER+'). Both of you reload the page (Cmd+Shift+R) and check the version number on the title screen matches.');leave(true)}
  else if(m.t==='resort'){status('This lobby is at '+m.name+'. Loading '+m.name+' and joining…');const q=new URLSearchParams(location.search);q.set('resort',m.id);q.set('join',m.code);q.set('name',myName);try{localStorage.setItem('rl2-resort',m.id)}catch(e){}MP.active=false;setTimeout(()=>{location.search=q.toString()},600)}
  else if(m.t==='full'){status('That lobby is full ('+MAXP+' players).');leave(true)}
  else if(m.t==='pong'){const rtt=performance.now()-m.echo;MP.clockOff=m.hostNow-performance.now()+rtt/2}
}
function applyLobby(m){const old=MP.lobby;MP.lobby=m.lobby;const keep={};for(const id in m.players){if(MP.players[id]&&JSON.stringify(MP.players[id].build)!==JSON.stringify(m.players[id].build))dropModel(id);keep[id]=Object.assign(MP.players[id]||{},m.players[id])}
  for(const id in MP.players)if(!keep[id])dropModel(id);MP.players=keep;MP.results=m.results||{};
  if(m.lobby.weather!==old.weather||!MP.wxSet){MP.wxSet=true;applyWeather(m.lobby.weather)}
  renderLobby();renderBoard()}
function applyWeather(w){if(w==='auto'||!w)return;if(WXK[w]){WX.pick=w;setWeather(w)}}

// ---------- rounds: free ride or a race everyone starts together ----------
function beginRound(L,atLocal){
  if(!fixedWorld||!fixedWorld.ready){toast('Still loading the mountain...');setTimeout(()=>beginRound(L,atLocal),1000);return}
  if(MP.host)applyWeather(L.weather);
  MP.lms=null;$('mpCount').hidden=true;
  if(L.mode==='lms'){endRace();MP.raceRound=-1;startMode('endless');const ids=Object.keys(MP.players).sort(),i=Math.max(0,ids.indexOf(MP.me)),s=world.spawn,off=(i-(ids.length-1)/2)*3;
    placeAt(s.x+off,s.z,s.yaw,0);MP.lms={at:atLocal,x:s.x+off,z:s.z,yaw:s.yaw,out:false,round:L.round};MP.results={};state='ride';show(null);renderBoard();return}
  if(mode!=='fixed'||state==='title'||state==='mp'){startMode('fixed')}
  endRace();MP.raceRound=-1;
  if(L.mode==='race'){const R=RACES.find(r=>r.id===L.race)||RACES[0];startRace(R);MP.raceRound=L.round;
    RACE.count=Math.max(1,(atLocal-performance.now())/1000+3);if(ghostModel)ghostModel.root.visible=false;RACE.best=null;
    // stagger riders side by side on the start line so nobody spawns inside someone else
    const ids=Object.keys(MP.players).sort(),i=Math.max(0,ids.indexOf(MP.me)),G=RACE.G,off=(i-(ids.length-1)/2)*2.4;
    const sx=G.start.x-G.start.dx*3-G.start.dz*off,sz=G.start.z-G.start.dz*3+G.start.dx*off;placeAt(sx,sz,Math.atan2(G.start.dx,G.start.dz),0);RACE.G.start={...G.start,x:G.start.x-G.start.dz*off,z:G.start.z+G.start.dx*off};
    toast('Race: '+R.name+' · everyone starts together')}
  else{const s=world.spawn,ids=Object.keys(MP.players).sort(),i=Math.max(0,ids.indexOf(MP.me));placeAt(s.x+(i%4)*3-4.5,s.z+Math.floor(i/4)*3,s.yaw,2);toast('Free ride with '+(ids.length-1)+' friend'+(ids.length===2?'':'s'))}
  state='ride';show(null);renderBoard()}
MP.lmsOut=d=>{if(!MP.active||!MP.lms||MP.lms.out)return;MP.lms.out=true;const m={t:'out',dist:d,round:MP.lms.round};if(MP.host)lmsRecord('host',m);else toHost(m);
  const e=$('oWhy');if(e)e.textContent+=' · you\'re out! Standings are on the right'};
function lmsRecord(id,m){if(MP.lobby.mode!=='lms'||m.round!==MP.lobby.round||MP.results[id])return;const outN=Object.keys(MP.results).length,n=Object.keys(MP.players).length;
  MP.results[id]={t:m.dist,place:n-outN,name:(MP.players[id]||{}).name};
  const alive=Object.keys(MP.players).filter(k=>!MP.results[k]);
  if(alive.length<=1&&n>1){if(alive.length===1){const w=alive[0],st=MP.players[w].st;MP.results[w]={t:st?Math.round(st[2]-world.spawn.z):0,place:1,name:MP.players[w].name,win:true}}
    const wn=alive.length===1?MP.players[alive[0]].name:MP.results[id].name;addChat(null,'🏆 '+wn+' is the last rider standing!');sendAll({t:'chat',from:null,txt:'🏆 '+wn+' is the last rider standing!'})}
  sendAll({t:'results',results:MP.results,round:MP.lobby.round});renderBoard()}
MP.raceFinished=(raceId,t,medal,missed)=>{if(!MP.active||MP.raceRound<0||MP.lobby.mode!=='race')return;
  const m={t:'fin',race:raceId,time:t,medal,missed,round:MP.raceRound};if(MP.host)recordResult('host',m);else toHost(m);MP.raceRound=-1;
  const e=$('rdTimes');if(e)e.textContent+=' · Lobby standings are on the right'};

// ---------- remote riders ----------
function dropModel(id){const r=MP.remotes.get(id);if(!r)return;scene.remove(r.model.root);r.tag.remove();if(r.line){scene.remove(r.line);r.line.geometry.dispose()}NAV.drop('pb'+id);MP.remotes.delete(id)}
function ensureModel(id,pl){let r=MP.remotes.get(id);if(r)return r;
  const model=withBuild(pl.build,()=>makeBike());model.root.traverse(o=>{if(o.isMesh)o.castShadow=true});scene.add(model.root);
  const tag=document.createElement('div');tag.className='mptag';$('mpTags').append(tag);
  const TN=700,geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(new Float32Array(TN*3),3));geo.setDrawRange(0,0);
  const line=new THREE.Line(geo,new THREE.LineBasicMaterial({color:new THREE.Color(MP.colorOf(id)),transparent:true,opacity:.85}));line.frustumCulled=false;scene.add(line);
  r={model,tag,buf:[],shown:false,trail:[],line,tT:0};MP.remotes.set(id,r);return r}
function addTrail(r,s){const t=r.trail,last=t[t.length-1];if(s[12]===2){return}if(last&&Math.hypot(last[0]-s[0],last[2]-s[2])<3)return;
  if(last&&Math.hypot(last[0]-s[0],last[2]-s[2])>60)t.length=0;t.push([s[0],s[1]+.25,s[2]]);if(t.length>700)t.shift();
  const a=r.line.geometry.attributes.position;t.forEach((p,i)=>a.setXYZ(i,p[0],p[1],p[2]));a.needsUpdate=true;r.line.geometry.setDrawRange(0,t.length)}
function parseTk(t){const o={};if(t)for(const p of String(t).split(',')){const[k,v]=p.split(':');if(k&&v)o[k]=+v}return o}
const qa=new THREE.Quaternion(),qb=new THREE.Quaternion(),pv=V3();
function updRemotes(){const now=performance.now(),rt=now-INTERP*1000;
  for(const id in MP.players){if(id===MP.me)continue;const pl=MP.players[id];if(!pl.st)continue;const r=ensureModel(id,pl);
    const b=r.buf;if(!b.length||b[b.length-1].t!==pl.stT){b.push({t:pl.stT,s:pl.st});if(b.length>8)b.shift()}
    let A=b[0],B=b[b.length-1];for(let i=0;i<b.length-1;i++)if(b[i].t<=rt&&b[i+1].t>=rt){A=b[i];B=b[i+1];break}
    const u=B.t>A.t?clamp((rt-A.t)/(B.t-A.t),0,1.2):1,a=A.s,s=B.s;
    const big=Math.hypot(s[0]-a[0],s[2]-a[2])>40; // teleports (lifts, warps) snap
    pv.set(lerp(a[0],s[0],big?1:u),lerp(a[1],s[1],big?1:u),lerp(a[2],s[2],big?1:u));
    qa.set(a[3],a[4],a[5],a[6]);qb.set(s[3],s[4],s[5],s[6]);qa.slerp(qb,big?1:Math.min(1,u));
    const M=r.model;M.root.position.copy(pv);M.root.quaternion.copy(qa);M.root.visible=s[12]!==2||true;
    poseBike(M,{cf:M.restF,cr:M.restR,frameY:0,framePitch:0,steer:s[7],whip:s[8],crouch:s[9],lean:s[10],absorb:0,skiF:0,skiR:0,push:Math.abs(s[19]||0),pushSide:s[19]<0?-1:1,tk:parseTk(s[20]),crash:s[12]===3?1:0,spd:(s[13]||0)/3.6});
    if(s[12]===3&&!r.crashed){r.crashed=true;for(let q=0;q<40;q++)emit(s[0]+(Math.random()-.5),s[1]+.2,s[2]+(Math.random()-.5),(Math.random()-.5)*6,1+Math.random()*3,(Math.random()-.5)*6)}else if(s[12]!==3)r.crashed=false;M.tiltG.rotation.x=s[11]||0;
    if(s[12]===2){M.root.position.y-=.45;poseBike(M,{cf:M.restF,cr:M.restR,frameY:0,framePitch:0,steer:0,whip:0,crouch:.9,lean:0,absorb:.25,skiF:0,skiR:0})} // sitting on the chair
    // name tag
    const d=camera.position.distanceTo(pv);tmp.copy(pv);tmp.y+=2.5;tmp.project(camera);
    const vis=tmp.z<1&&d<900&&now-pl.stT<5000&&(state==='ride'||state==='crash'||state==='lift'||state==='raceDone');
    if(vis){r.tag.style.display='block';r.tag.style.transform=`translate(${(tmp.x*.5+.5)*innerWidth}px,${(-tmp.y*.5+.5)*innerHeight}px) translate(-50%,-100%)`;
      r.tag.textContent=(VC.lvl[id]?'🔊 ':'')+pl.name+(d>60?' · '+uDist(d):'')+(s[12]===3?' 💥':s[14]?' ⏱':'');r.tag.style.opacity=d>400?.65:1}
    else r.tag.style.display='none';
    M.root.visible=now-pl.stT<5000;addTrail(r,s);r.tag.style.background=MP.colorOf(id);
    NAV.beam('pb'+id,MP.colorOf(id),pv.x,pv.y,pv.z,NAV.on&&M.root.visible&&d>80&&(state==='ride'||state==='crash'||state==='lift'))}
  for(const[id]of MP.remotes)if(!MP.players[id])dropModel(id)}

// ---------- tick ----------
MP.tick=dt=>{if(!MP.active)return;voiceTick(dt);
  // stay on the same chair as the friend you hopped on with
  if(state==='lift'&&MP.rideWith&&curLift){const pl=MP.players[MP.rideWith],s=pl&&pl.st;
    if(s&&s[12]===2&&s[15]===curLift.id){const r=MP.remotes.get(MP.rideWith),b=r&&r.buf;let ls=s[16];if(b&&b.length>1){const rt=performance.now()-INTERP*1000;for(let i=b.length-1;i>0;i--){if(b[i-1].t<=rt){const A=b[i-1],B=b[i],u=B.t>A.t?clamp((rt-A.t)/(B.t-A.t),0,1):1;ls=lerp(A.s[16],B.s[16],u);break}}}
      liftS=ls}else MP.rideWith=null}
  else if(state!=='lift')MP.rideWith=null;
  if(state==='lift'&&curLift&&!MP.rideWith&&Math.abs(seatOff)<.01)for(const id in MP.players){if(id===MP.me)continue;const s=MP.players[id].st;
    if(s&&s[12]===2&&s[15]===curLift.id&&Math.abs(s[16]-liftS)<8&&Math.abs(s[18]||0)>.05){seatOff=-Math.sign(s[18])*Math.abs(s[18]);break}}
  if(MP.lms&&!MP.lms.out){const left=(MP.lms.at-performance.now())/1000,c=$('mpCount');if(left>0){placeAt(MP.lms.x,MP.lms.z,MP.lms.yaw,0);P.v.set(0,0,0);c.hidden=false;c.textContent=Math.ceil(left)}else if(left>-1){c.hidden=false;c.textContent='GO!';P.dist0=MP.lms.z}else c.hidden=true}
  MP.sendT+=dt;if(MP.sendT>=1/SEND_HZ){MP.sendT=0;const s=myState();
    if(MP.host){if(s){MP.players.host.st=s;MP.players.host.stT=performance.now()}
      const p={};for(const id in MP.players)if(MP.players[id].st)p[id]=MP.players[id].st;sendAll({t:'snap',p,wx:+WX.depth.toFixed(3),wk:WX.kind})}
    else if(s)toHost({t:'st',s})}
  MP.pingT=(MP.pingT||0)+dt;if(!MP.host&&MP.pingT>4){MP.pingT=0;toHost({t:'ping',now:performance.now()})}
  // the host drops riders that went silent
  if(MP.host){const now=performance.now();for(const[id,c]of MP.conns)if(!c.open)dropPlayer(id)}
  updRemotes();
  $('mpHud').hidden=!(state==='ride'||state==='crash'||state==='lift');
  if(MP.lobby.mode==='lms'&&MP.lobby.started){MP.bT=(MP.bT||0)+dt;if(MP.bT>.5){MP.bT=0;renderBoard()}}
  $('mpHudTxt').textContent=`Lobby ${MP.code} · ${Object.keys(MP.players).length} riding`};
MP.colorOf=id=>{const ids=Object.keys(MP.players).sort();return NAV.colors[Math.max(0,ids.indexOf(id))%NAV.colors.length]};
MP.drawMini=(x,k,sx,sz,S)=>{if(!MP.active)return;
  for(const[id,r]of MP.remotes){if(!r.trail||r.trail.length<2)continue;x.strokeStyle=MP.colorOf(id);x.globalAlpha=.8;x.lineWidth=2.5;x.beginPath();r.trail.forEach((p,i)=>{const a=((p[0]-FX.x0)/MAPS*2-sx)*k,b=((p[2]-FX.z0)/MAPS*2-sz)*k;i?x.lineTo(a,b):x.moveTo(a,b)});x.stroke();x.globalAlpha=1}x.font='700 13px Barlow, sans-serif';x.textAlign='center';
  for(const id in MP.players){if(id===MP.me)continue;const s=MP.players[id].st;if(!s)continue;const a=((s[0]-FX.x0)/MAPS*2-sx)*k,b=((s[2]-FX.z0)/MAPS*2-sz)*k;
    const ca=clamp(a,8,S-8),cb=clamp(b,8,S-8);x.fillStyle=MP.colorOf(id);x.strokeStyle='#fff';x.lineWidth=3;x.beginPath();x.arc(ca,cb,7,0,TAU);x.fill();x.stroke();
    x.fillStyle='#fff';x.fillText((MP.players[id].name||'?')[0].toUpperCase(),ca,cb+4.5)}};
MP.share=true;try{MP.share=localStorage.getItem('rl2-sharelift')!=='off'}catch(e){}
// hop onto a friend's chair or cabin: anywhere on the way up when sharing is on, otherwise only if they just got on
MP.onBoard=L=>{if(!MP.active)return;const len=L.surf?L.len:L.cumUp[L.cumUp.length-1];let best=null;
  for(const id in MP.players){if(id===MP.me)continue;const s=MP.players[id].st;if(!s||s[12]!==2||s[15]!==L.id||s[17]!==(liftRev?1:0))continue;
    const ls=s[16]+(performance.now()-MP.players[id].stT)/1000*LIFT_SPD[L.type];if(ls<0||ls>len-25||(!MP.share&&ls>45))continue;if(!best||ls<best.ls)best={id,ls,s}}
  MP.rideWith=null;if(best){MP.rideWith=best.id;liftS=best.ls;seatOff=((best.s[18]||0)>0?-1:1)*(L.surf?.5:.31);toast((liftS>45?'Hopped on with ':'Riding up with ')+MP.players[best.id].name)}};
MP.onBuildChanged=()=>{if(!MP.active)return;const b=myBuild();if(MP.host){MP.players.host.build=b;sendAll(lobbyMsg())}else toHost({t:'build',build:b});renderLobby()};

// ---------- lobby UI ----------
function status(t){$('mpStatus').textContent=t;$('mpStatus').hidden=!t}
function addChat(from,txt){MP.chat.push({from,txt});if(MP.chat.length>60)MP.chat.shift();const L=$('mpChat');if(!L)return;
  const d=document.createElement('div');if(from){const b=document.createElement('b');b.textContent=from+': ';d.append(b)}else d.className='sys';d.append(document.createTextNode(txt));L.append(d);L.scrollTop=1e9;
  const F=$('chatFeed');if(F){const e=document.createElement('div');if(from){const b=document.createElement('b');b.textContent=from;b.style.color=MP.colorOf?MP.colorOf(Object.keys(MP.players).find(k=>MP.players[k].name===from)||MP.me):'#fff';e.append(b)}else e.className='sys';
    e.append(document.createTextNode(txt));F.append(e);while(F.children.length>6)F.firstChild.remove();setTimeout(()=>{e.style.opacity=0},9000);setTimeout(()=>e.remove(),10000)}}
function renderLobby(){
  const inL=MP.active;$('mpJoin').hidden=inL;$('mpLobby').hidden=!inL;if(!inL)return;
  $('mpCodeBig').textContent=MP.code;
  const ul=$('mpPlayers');ul.innerHTML='';
  for(const id in MP.players){const p=MP.players[id],li=document.createElement('li');
    const n=document.createElement('b');n.textContent=p.name+(id===MP.me?' (you)':'');li.append(n);
    if(p.voice){const mi=document.createElement('span');mi.className='vcIco';mi.dataset.vid=id;mi.textContent='🎙';mi.title='In voice chat';n.append(' ',mi)}
    const v=document.createElement('span');v.textContent=(p.host?'Host · ':'')+(VEH[p.build&&p.build.vehicle]||'Ski bike');li.append(v);
    if(id!==MP.me&&MP.lobby.started&&p.st){const g=document.createElement('button');g.className='chip';g.textContent='Go to';g.onclick=()=>{const s=p.st;placeAt(s[0]+2,s[2]-3,0,0);state='ride';show(null)};li.append(g)}
    ul.append(li)}
  // everyone picks what they ride, right from the lobby
  const vb=$('mpVeh');vb.innerHTML='';for(const v of VEHICLES){const b=document.createElement('button');b.className='chip'+((BUILD.vehicle||'bike')===v.id?' on':'');b.textContent=v.name;b.title=v.desc;
    b.onclick=()=>{BUILD.vehicle=v.id;saveBuild();if(typeof buildBikes==='function'&&world)buildBikes();MP.onBuildChanged();toast('You\'ll ride: '+v.name);renderLobby()};vb.append(b)}
  const L=MP.lobby,host=MP.host;
  $('mpMode').value=L.mode;$('mpRace').value=L.race;$('mpWx').value=L.weather;$('mpRaceRow').hidden=L.mode!=='race';$('mpStart').textContent=L.started?({race:'Start a new race for everyone',lms:'Start a new endless round',free:'Restart free ride for everyone'}[L.mode]):'Start game';
  for(const id of['mpMode','mpRace','mpWx'])$(id).disabled=!host;
  $('mpStart').hidden=!host;$('mpStart').textContent=L.started?({race:'Start a new race for everyone',lms:'Start a new endless round',free:'Restart free ride for everyone'}[L.mode]):'Start game';
  $('mpWait').hidden=host;$('mpWait').textContent=L.started?'Game in progress':'Waiting for the host to start...';
  $('mpBack').hidden=!L.started;
}
function renderBoard(){const el=$('mpBoard');if(!MP.active||!MP.lobby.started||(MP.lobby.mode!=='race'&&MP.lobby.mode!=='lms')){el.hidden=true;return}
  if(MP.lobby.mode==='lms'){el.hidden=false;el.innerHTML='';const h=document.createElement('h4');h.textContent='Last rider standing';el.append(h);
    const rows=Object.keys(MP.players).map(id=>{const r=MP.results[id],st=MP.players[id].st;return{id,name:MP.players[id].name,r,d:r?r.t:(st?Math.round(st[2]-world.spawn.z):0)}});
    rows.sort((a,b)=>(a.r&&!a.r.win?1:0)-(b.r&&!b.r.win?1:0)||(a.r&&b.r?a.r.place-b.r.place:b.d-a.d));
    rows.forEach(w=>{const d=document.createElement('div'),n=document.createElement('span'),t=document.createElement('b');n.textContent=(w.r?(w.r.win?'🏆 ':w.r.place+'. '):'🟢 ')+w.name+(w.id===MP.me?' (you)':'');t.textContent=uDist(Math.max(0,w.d))+(w.r&&!w.r.win?' · out':'');d.append(n,t);el.append(d)});return}
  const R=RACES.find(r=>r.id===MP.lobby.race);el.hidden=false;const rows=Object.keys(MP.players).map(id=>({id,name:MP.players[id].name,r:MP.results[id]}));
  rows.sort((a,b)=>(a.r?a.r.t:1e9)-(b.r?b.r.t:1e9));
  el.innerHTML='';const h=document.createElement('h4');h.textContent=(R?R.name:'Race')+' · lobby';el.append(h);
  rows.forEach((w,i)=>{const d=document.createElement('div');const n=document.createElement('span');n.textContent=(w.r?(i+1)+'. ':'– ')+w.name+(w.id===MP.me?' (you)':'');
    const t=document.createElement('b');t.textContent=w.r?fmtT(w.r.t)+(w.r.medal?' '+({Gold:'🥇',Silver:'🥈',Bronze:'🥉'}[w.r.medal]||''):''):'racing';d.append(n,t);el.append(d)})}
function leave(silent){
  try{if(MP.hostConn)MP.hostConn.close()}catch(e){}for(const[,c]of MP.conns)try{c.close()}catch(e){}
  try{if(MP.peer)MP.peer.destroy()}catch(e){}
  for(const[id]of MP.remotes)dropModel(id);
  Object.assign(MP,{active:false,host:false,code:null,me:null,peer:null,hostConn:null,players:{},results:{},raceRound:-1,wxSet:false});MP.conns=new Map();
  voiceOff(true);$('mpBoard').hidden=true;$('mpHud').hidden=true;$('mpChat').innerHTML='';MP.chat=[];renderLobby()}

// ---------- voice chat: a direct audio call between every pair of players in voice ----------
// Push to talk (hold V) or open mic. In the game, friends get quieter the farther away they are on the mountain.
const VC={on:false,mode:'ptt',prox:true,mic:null,micTrack:null,out:null,calls:new Map(),talking:false,ac:null,lvl:{},an:{},syncT:0,me:0};
MP.voice=VC;
try{const s=JSON.parse(localStorage.getItem('rl2-voice')||'{}');if(s.mode==='open')VC.mode='open';if(s.prox===false)VC.prox=false}catch(e){}
const vSave=()=>{try{localStorage.setItem('rl2-voice',JSON.stringify({mode:VC.mode,prox:VC.prox}))}catch(e){}};
const pidOf=key=>key==='host'?PFX+MP.code:key,keyOf=peer=>peer===PFX+MP.code?'host':peer;
function vAC(){if(!VC.ac){const A=window.AudioContext||window.webkitAudioContext;VC.ac=new A()}if(VC.ac.state==='suspended')VC.ac.resume();return VC.ac}
function silentTrack(){const ac=vAC(),d=ac.createMediaStreamDestination(),o=ac.createOscillator(),g=ac.createGain();g.gain.value=0;o.connect(g);g.connect(d);o.start();return d.stream.getAudioTracks()[0]}
function outStream(){if(!VC.out)VC.out=new MediaStream([VC.micTrack||silentTrack()]);return VC.out}
function meter(stream){try{const ac=vAC(),src=ac.createMediaStreamSource(stream),an=ac.createAnalyser();an.fftSize=512;src.connect(an);return{an,buf:new Float32Array(512)}}catch(e){return null}}
function rms(m){if(!m)return 0;m.an.getFloatTimeDomainData(m.buf);let s=0;for(const v of m.buf)s+=v*v;return Math.sqrt(s/m.buf.length)}
function applyTalk(){const live=VC.on&&VC.micTrack&&(VC.mode==='open'||VC.talking);if(VC.micTrack)VC.micTrack.enabled=!!live;updVoiceUI()}
function tellVoice(){if(!MP.active)return;if(MP.host){MP.players.host.voice=VC.on;sendAll(lobbyMsg())}else toHost({t:'voice',on:VC.on});if(MP.players[MP.me])MP.players[MP.me].voice=VC.on;renderLobby()}
async function voiceOn(){if(VC.on)return;VC.on=true;vAC();updVoiceUI();
  try{VC.mic=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true}});VC.micTrack=VC.mic.getAudioTracks()[0];VC.myMeter=meter(VC.mic)}
  catch(e){VC.micTrack=null;toast('No microphone access, so you can listen but not talk. Allow the microphone for this site to talk.')}
  if(!VC.on){if(VC.mic)VC.mic.getTracks().forEach(t=>t.stop());return}
  VC.out=null;applyTalk();tellVoice();voiceSync();
  toast(VC.micTrack?(VC.mode==='ptt'?'Voice chat on · hold V to talk':'Voice chat on · open mic'):'Voice chat on · listening only')}
function voiceOff(quiet){const was=VC.on;VC.on=false;for(const[,c]of VC.calls)try{c.close()}catch(e){}VC.calls.clear();
  if(VC.mic)VC.mic.getTracks().forEach(t=>t.stop());VC.mic=null;VC.micTrack=null;VC.out=null;VC.myMeter=null;VC.talking=false;
  document.querySelectorAll('audio.vcA').forEach(a=>{a.srcObject=null;a.remove()});VC.lvl={};VC.an={};
  if(was&&!quiet)tellVoice();updVoiceUI()}
function wire(call,key){VC.calls.set(key,call);let got=false;
  call.on('stream',s=>{if(got)return;got=true;const a=document.createElement('audio');a.className='vcA';a.autoplay=true;a.srcObject=s;a.dataset.vid=key;document.body.append(a);a.play().catch(()=>{});call._a=a;VC.an[key]=meter(s)});
  const end=()=>{if(VC.calls.get(key)===call)VC.calls.delete(key);if(call._a){call._a.srcObject=null;call._a.remove()}delete VC.an[key];delete VC.lvl[key]};
  call.on('close',end);call.on('error',end)}
function onCall(call){const key=keyOf(call.peer);if(!VC.on||!MP.active||!MP.players[key]){try{call.close()}catch(e){}return}
  const old=VC.calls.get(key);if(old)try{old.close()}catch(e){}
  call.answer(outStream());wire(call,key)}
// the player with the smaller peer id rings the other, so each pair gets exactly one call
function voiceSync(){if(!VC.on||!MP.active||!MP.peer||!MP.peer.id)return;const me=MP.peer.id;
  for(const key in MP.players){if(key===MP.me)continue;const p=MP.players[key],pid=pidOf(key),c=VC.calls.get(key);
    if(!p.voice){if(c)try{c.close()}catch(e){}continue}
    if(!c&&me<pid){try{const call=MP.peer.call(pid,outStream());if(call)wire(call,key)}catch(e){}}}
  for(const[key,c]of VC.calls)if(!MP.players[key])try{c.close()}catch(e){}}
function voiceTick(dt){if(!VC.on)return;VC.syncT+=dt;if(VC.syncT>1.5){VC.syncT=0;voiceSync()}
  const playing=state==='ride'||state==='lift'||state==='crash'||state==='over'||state==='paused';
  for(const[key,c]of VC.calls){const a=c._a;if(!a)continue;let vol=1;const s=MP.players[key]&&MP.players[key].st;
    if(VC.prox&&playing&&s&&MP.lobby.started){const d=Math.hypot(s[0]-P.p.x,s[1]-P.p.y,s[2]-P.p.z);vol=clamp(1-(d-40)/560,.12,1)}
    a.volume=vol;VC.lvl[key]=rms(VC.an[key])>.02}
  VC.me=VC.micTrack&&VC.micTrack.enabled?rms(VC.myMeter):0;updVoiceHud()}
function updVoiceHud(){const h=$('vcHud');if(!h)return;if(!VC.on||!MP.active){h.hidden=true;return}
  const who=Object.keys(VC.lvl).filter(k=>VC.lvl[k]&&MP.players[k]).map(k=>MP.players[k].name);
  const talking=VC.micTrack&&VC.micTrack.enabled;
  h.hidden=false;h.classList.toggle('live',!!talking);
  h.textContent=(talking?'🎙 '+(VC.me>.02?'Talking…':'Mic on'):VC.micTrack?(VC.mode==='ptt'?'🎙 Hold V to talk':'🎙 Muted'):'🎧 Listening')+(who.length?'  ·  🔊 '+who.join(', '):'')}
function updVoiceUI(){const t=VC.on?'Voice chat: On':'Voice chat: Off',m=VC.mode==='ptt'?'Mic: Push to talk (V)':'Mic: Open',p='Fade with distance: '+(VC.prox?'On':'Off');
  for(const[id,txt]of[['mpVoice',t],['pVoice',t],['mpVoiceMode',m],['pVoiceMode',m],['pVoiceProx',p]]){const e=$(id);if(e){e.textContent=txt;e.classList.toggle('on',id.includes('Mode')?VC.mode==='open':id.includes('Prox')?VC.prox:VC.on)}}
  updVoiceHud()}
MP.toggleVoice=()=>{if(!MP.active){toast('Join or host a lobby first, then turn on voice chat');return}VC.on?voiceOff():voiceOn()};
MP.voiceMode=()=>{VC.mode=VC.mode==='ptt'?'open':'ptt';VC.talking=false;vSave();applyTalk()};
MP.voiceProx=()=>{VC.prox=!VC.prox;vSave();updVoiceUI()};
const typing=e=>e.target&&/INPUT|TEXTAREA|SELECT/.test(e.target.tagName);
addEventListener('keydown',e=>{if(isKey(e,'talk')&&!e.repeat&&!typing(e)&&VC.on&&VC.mode==='ptt'){VC.talking=true;applyTalk()}});
addEventListener('keyup',e=>{if(isKey(e,'talk')&&VC.talking){VC.talking=false;applyTalk()}});
addEventListener('blur',()=>{if(VC.talking){VC.talking=false;applyTalk()}});
MP.embedded=(()=>{try{return window.self!==window.top}catch(e){return true}})();
MP.open=()=>{state='mp';show('mp');$('mpEmbed').hidden=!MP.embedded;$('mpName').value=myName;renderLobby();if(!MP.active)status('')};

function init(){
  const rs=$('mpRace');RACES.forEach(R=>{const o=document.createElement('option');o.value=R.id;o.textContent=R.name;rs.append(o)});
  const ws=$('mpWx');[['auto','Today\'s weather'],...Object.keys(WXK).map(k=>[k,WXK[k].name])].forEach(([v,n])=>{const o=document.createElement('option');o.value=v;o.textContent=n;ws.append(o)});
  for(const id of['mpVoice','pVoice'])$(id).onclick=()=>MP.toggleVoice();for(const id of['mpVoiceMode','pVoiceMode'])$(id).onclick=()=>MP.voiceMode();$('pVoiceProx').onclick=()=>MP.voiceProx();updVoiceUI();
  $('goMulti').onclick=()=>MP.open();$('pLobby').onclick=()=>MP.open();
  $('mpHost').onclick=()=>hostGame();$('mpJoinBtn').onclick=()=>joinGame();
  $('mpCode').addEventListener('keydown',e=>{if(e.key==='Enter')joinGame();e.stopPropagation()});
  $('mpName').addEventListener('keydown',e=>e.stopPropagation());
  $('mpMode').onchange=e=>{MP.lobby.mode=e.target.value;sendAll(lobbyMsg());renderLobby()};
  $('mpRace').onchange=e=>{MP.lobby.race=e.target.value;sendAll(lobbyMsg())};
  $('mpWx').onchange=e=>{MP.lobby.weather=e.target.value;applyWeather(e.target.value);sendAll(lobbyMsg())};
  $('mpStart').onclick=()=>startForAll();
  $('mpLeave').onclick=()=>{leave();status('You left the lobby.')};
  $('mpBack').onclick=()=>{state='ride';show(null)};
  $('mpClose').onclick=()=>{if(MP.active&&MP.lobby.started&&mode==='fixed'){state='ride';show(null)}else{state='title';show('title')}};
  $('mpCopy').onclick=()=>{const t=MP.code;try{navigator.clipboard.writeText(t);toast('Code copied: '+t)}catch(e){toast('Lobby code: '+t)}};
  // in-game chat: T to type, Enter to send, Esc to close
  const say=txt=>{txt=txt.trim().slice(0,140);if(!txt||!MP.active)return;if(MP.host){addChat(myName,txt);sendAll({t:'chat',from:myName,txt})}else toHost({t:'chat',txt})};
  const gi=$('chatIn');
  addEventListener('keydown',e=>{if(isKey(e,'chat')&&MP.active&&!gi.hidden===false&&(state==='ride'||state==='lift'||state==='crash'||state==='over')&&document.activeElement!==gi&&!(e.target&&/INPUT|TEXTAREA|SELECT/.test(e.target.tagName))){e.preventDefault();for(const k in keys)keys[k]=false;gi.hidden=false;gi.value='';gi.focus();if(document.exitPointerLock)document.exitPointerLock()}},true);
  gi.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Enter'){say(gi.value);gi.value='';gi.hidden=true;gi.blur()}else if(e.key==='Escape'){gi.hidden=true;gi.blur()}});
  gi.addEventListener('keyup',e=>e.stopPropagation());
  const ci=$('mpChatIn');ci.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Enter'&&ci.value.trim()){const txt=ci.value.trim().slice(0,140);ci.value='';
    if(MP.host){addChat(myName,txt);sendAll({t:'chat',from:myName,txt})}else toHost({t:'chat',txt})}});
  addEventListener('beforeunload',()=>{if(MP.active)leave(true)});
  {const jc=Q.get('join');if(jc){const nm=Q.get('name');const q=new URLSearchParams(location.search);q.delete('join');q.delete('name');history.replaceState(null,'','?'+q.toString());
    const go=()=>{if(!(typeof fixedWorld!=='undefined'&&fixedWorld&&fixedWorld.ready))return setTimeout(go,400);MP.open();if(nm)$('mpName').value=nm;$('mpCode').value=jc;joinGame()};setTimeout(go,300)}}
  if(typeof Peer==='undefined'){$('goMulti').disabled=true;$('goMulti').title='Multiplayer library failed to load'}
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
