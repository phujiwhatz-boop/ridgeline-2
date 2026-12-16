'use strict';
// ================= soundtrack: shuffled playlist, fades between tracks, N skips, settings remembered =================
(function(){
const TRACKS=[["Alpine Descent","music/alpine-descent.m4a"],["Alpine Game II","music/alpine-game-ii.m4a"],["Alpine Game","music/alpine-game.m4a"],["Alpine Glide","music/alpine-glide.m4a"],
  ["Downhill Serenity","music/downhill-serenity.m4a"],["Easy Descent II","music/easy-descent-ii.m4a"],["Easy Descent","music/easy-descent.m4a"],["Fresh Powder Glide","music/fresh-powder-glide.m4a"],
  ["Fresh Snow Turns","music/fresh-snow-turns.m4a"],["Gliding Downhill","music/gliding-downhill.m4a"]];
const M=window.MUSIC={on:true,vol:.55,order:[],i:-1,a:null,started:false,fade:null};
try{const s=JSON.parse(localStorage.getItem('rl2-music')||'{}');if(s.on===false)M.on=false;if(typeof s.vol==='number')M.vol=s.vol}catch(e){}
function save(){try{localStorage.setItem('rl2-music',JSON.stringify({on:M.on,vol:M.vol}))}catch(e){}}
function shuffle(){const prev=M.order.length?M.order[M.order.length-1]:(()=>{try{return +localStorage.getItem('rl2-lasttrack')}catch(e){return -1}})();M.order=TRACKS.map((_,i)=>i);
  const rnd=()=>{try{const a=new Uint32Array(1);crypto.getRandomValues(a);return a[0]/4294967296}catch(e){return Math.random()}};
  for(let i=M.order.length-1;i>0;i--){const j=Math.floor(rnd()*(i+1));[M.order[i],M.order[j]]=[M.order[j],M.order[i]]}if(M.order[0]===prev)M.order.push(M.order.shift())}
shuffle();
function fadeTo(a,target,ms,done){const from=a.volume,t0=performance.now();clearInterval(a._f);a._f=setInterval(()=>{const u=Math.min(1,(performance.now()-t0)/ms);a.volume=from+(target-from)*u;if(u>=1){clearInterval(a._f);done&&done()}},40)}
function play(next){
  if(!M.on)return;
  M.i=(M.i+1)%M.order.length;if(M.i===0&&M.started)shuffle();
  const [title,src]=TRACKS[M.order[M.i]],old=M.a,a=new Audio(src);try{localStorage.setItem('rl2-lasttrack',M.order[M.i])}catch(e){}a.preload='auto';a.volume=0;
  a.addEventListener('ended',()=>play(true));a.addEventListener('error',()=>{if(M.a===a)setTimeout(()=>play(true),500)});
  M.a=a;M.started=true;
  a.play().then(()=>{fadeTo(a,M.vol,1800);if(typeof toast==='function'&&next!=='silent')toast('♪ '+title)}).catch(()=>{M.started=false});
  if(old)fadeTo(old,0,1200,()=>{old.pause();old.src=''});
  ui()}
M.next=()=>{if(!M.on){M.toggle();return}play(true)};
M.toggle=()=>{M.on=!M.on;save();if(M.on){play(true)}else if(M.a){const a=M.a;fadeTo(a,0,600,()=>a.pause())}ui()};
M.setVol=v=>{M.vol=v;save();if(M.a&&M.on){clearInterval(M.a._f);M.a.volume=v}ui()};
function ui(){const t=M.on?(M.a&&M.order.length?TRACKS[M.order[M.i]][0]:'On'):'Off';
  for(const id of['optMusic','pMusic']){const e=document.getElementById(id);if(e)e.textContent='Music: '+(M.on?'On':'Off')}
  const n=document.getElementById('pNow');if(n)n.textContent=M.on&&M.a?'Now playing: '+t:'';
  const v=document.getElementById('pVol');if(v&&+v.value!==Math.round(M.vol*100))v.value=Math.round(M.vol*100)}
// browsers only allow sound after you click or press a key
function kick(){if(!M.started&&M.on)play('silent')}
addEventListener('pointerdown',kick);addEventListener('keydown',e=>{kick();if(isKey(e,'song')&&!(e.target&&/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)))M.next()});
document.addEventListener('visibilitychange',()=>{if(!M.a||!M.on)return;if(document.hidden)M.a.pause();else M.a.play().catch(()=>{})});
function init(){
  const o=document.getElementById('optMusic');if(o)o.onclick=()=>M.toggle();
  const p=document.getElementById('pMusic');if(p)p.onclick=()=>M.toggle();
  const s=document.getElementById('pNext');if(s)s.onclick=()=>M.next();
  const v=document.getElementById('pVol');if(v)v.oninput=e=>M.setVol(+e.target.value/100);
  ui()}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();

// soft piano chime on a crash: a ~1 s rolled Fmaj9, music ducks underneath
M.chime=()=>{try{if(typeof SFX_ON!=='undefined'&&!SFX_ON)return;const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;const c=M.ctx||(M.ctx=new AC());if(c.state==='suspended')c.resume();
  const t0=c.currentTime+.02,out=c.createGain();out.gain.value=Math.max(.15,M.vol)*.5;
  const lp=c.createBiquadFilter();lp.type='lowpass';lp.frequency.value=2600;out.connect(lp);lp.connect(c.destination);
  [174.61,261.63,329.63,392.0,523.25].forEach((f,i)=>{const t=t0+i*.075,g=c.createGain();g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.32-i*.03,t+.012);g.gain.exponentialRampToValueAtTime(.0008,t+1.25);g.connect(out);
    [[1,1],[2,.35],[3,.12],[4,.06]].forEach(([h,a])=>{const o=c.createOscillator(),og=c.createGain();o.type='sine';o.frequency.value=f*h*(h>1?1.0015:1);og.gain.value=a;o.connect(og);og.connect(g);o.start(t);o.stop(t+1.3)})});
  if(M.a&&M.on){const a=M.a;clearInterval(a._f);a.volume=M.vol*.35;setTimeout(()=>fadeTo(a,M.vol,1500),1100)}}catch(e){}};
})();
