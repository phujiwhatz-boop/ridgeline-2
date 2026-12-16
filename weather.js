'use strict';
// ================= weather: a new day rolls sunny, cloudy, snowing, storm or a bluebird powder day =================
const WXK={
  bluebird:{hs:0xb5cdf5,hg:0x6a7fa3,name:'Bluebird powder day',icon:'☀',sub:'Clear skies after an overnight dump',depth:.36,grow:0,fall:0,wind:.5,sun:2.9,hemi:.62,zen:0x2a6cc6,hor:0xcfe1f2,fog:.00042,cov:0,exp:.8,fresh:.25},
  sunny:{hs:0xb5cdf5,hg:0x5d7296,name:'Sunny',icon:'☀',sub:'Packed powder and fast groomers',depth:.06,grow:0,fall:0,wind:.4,sun:2.9,hemi:.62,zen:0x2c6fc4,hor:0xcfe1f2,fog:.00042,cov:0,exp:.8,fresh:0},
  cloudy:{hs:0xe4eaf2,hg:0xa3afc2,name:'Cloudy',icon:'☁',sub:'Flat light, read the terrain',depth:.1,grow:0,fall:.06,wind:1,sun:1.15,hemi:1.0,zen:0x8c9cb2,hor:0xc7d0dc,fog:.0009,cov:.75,exp:.86,fresh:.1},
  snowing:{hs:0xeef2f7,hg:0xb3bdcc,name:'Snowing',icon:'❄',sub:'Fresh snow piling up off piste',depth:.16,grow:.012,max:.55,fall:.6,wind:2,sun:.6,hemi:1.12,zen:0x9aa6b6,hor:0xd2d9e2,fog:.0024,cov:1,exp:.9,fresh:.7},
  storm:{hs:0xeef1f5,hg:0xb8c1cf,name:'Snowstorm',icon:'🌨',sub:'Deep and getting deeper. Low visibility',depth:.3,grow:.022,max:.8,fall:1,wind:6,sun:.3,hemi:1.18,zen:0x8f99a6,hor:0xc9d0d8,fog:.0052,cov:1,exp:.92,fresh:1},
};
const WX_ORDER=['auto','sunny','bluebird','cloudy','snowing','storm'];
const WX={pick:'auto',kind:'sunny',depth:.06,fall:0,wind:.4,t:0};
try{WX.pick=localStorage.getItem('rl2-wx')||'auto'}catch(e){}
// the "day" changes every real day, so some days it's snowing when you open the game
function dayRoll(seed){const r=rng(seed);const x=r()*100;return x<34?'sunny':x<50?'bluebird':x<66?'cloudy':x<90?'snowing':'storm'}
let WX_DAY=(()=>{const d=new Date();return d.getFullYear()*400+d.getMonth()*32+d.getDate()})();
function setWeather(kind){
  const k=WXK[kind];WX.kind=kind;WX.depth=k.depth;WX.fall=k.fall;WX.wind=k.wind;WX.t=0;
  sun.intensity=k.sun;hemi.intensity=k.hemi;hemi.color.set(k.hs);hemi.groundColor.set(k.hg);ZEN.set(k.zen);HOR.set(k.hor);scene.fog.color.copy(HOR);scene.fog.density=k.fog;
  skyMat.uniforms.cov.value=k.cov;renderer.toneMappingExposure=k.exp;SNOWU.fresh.value=k.fresh;SNOWU.glint.value=k.cov>.5?.15:1;
  sun.shadow.radius=k.cov>.5?6:1;if(typeof ranges!=='undefined')ranges.visible=k.fog<.002;
  wxUI()}
function applyPick(){setWeather(WX.pick==='auto'?dayRoll(WX_DAY):WX.pick)}
function cycleWeather(){const i=WX_ORDER.indexOf(WX.pick);WX.pick=WX_ORDER[(i+1)%WX_ORDER.length];try{localStorage.setItem('rl2-wx',WX.pick)}catch(e){}applyPick()}
function newDay(){const was=WX.kind;WX_DAY++;WX.pick='auto';try{localStorage.setItem('rl2-wx','auto')}catch(e){}
  let k=dayRoll(WX_DAY);if((was==='snowing'||was==='storm')&&Math.random()<.6)k='bluebird';setWeather(k);if(k==='bluebird'&&(was==='storm'))WX.depth=.5}
function wxLabel(){const k=WXK[WX.kind];return `${k.icon} ${k.name}`}
function depthCm(){return Math.round(WX.depth*100)}
function wxUI(){const k=WXK[WX.kind],e=document.getElementById('wxChip');if(e)e.textContent='Weather: '+(WX.pick==='auto'?'today ('+k.name+')':k.name);
  const f=document.getElementById('forecast');if(f)f.textContent=`${k.icon} ${k.name} · ${k.sub} · ${uDepth(WX.depth)} of soft snow off piste`;
  const p=document.getElementById('pWx');if(p)p.textContent='Weather: '+k.name}
// snowfall keeps adding powder while you ride
function updWeather(dt){const k=WXK[WX.kind];WX.t+=dt;if(k.grow)WX.depth=Math.min(k.max,WX.depth+k.grow*dt/60);
  const h=document.getElementById('wxHud');if(h){const d=world&&state==='ride'?P.pow:WX.depth;h.textContent=`${WXK[WX.kind].icon} ${uDepth(d)}`}}
// powder depth under you: deep off piste and on ungroomed runs, a dusting on groomers, wind-loaded in places
const PN=perlin(141);
function powderAt(x,z){const g=world&&world.groom?world.groom(x,z):1;let d=WX.depth*lerp(1,.12,clamp(g,0,1));
  return d*(.78+.44*(.5+.5*PN(x/70,z/70)))}
