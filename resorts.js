'use strict';
// ================= resorts: every mountain is its own map. Pick one on the title screen; the page reloads with it =================
const RESORT_LIST=[
  {id:'ridgeline',name:'Ridgeline',blurb:'Three villages, a glacier and 23 lifts. The original.'},
  {id:'maple',name:'Maple Knolls',blurb:'Rolling wooded knolls with long cruisers, glades and tree trails. Great for learning.'},
  {id:'mesa',name:'Sundown Mesa',blurb:'A flat-topped mesa ringed by cliffs, with chutes, open bowls and a long spur run.'},
  {id:'thunder',name:'Thunder Crest',blurb:'One huge alpine peak with a summit tram, a glacier bowl and couloirs. For experts.'},
  {id:'bearvalley',name:'Bear Valley',blurb:'A Sierra resort built from real OpenStreetMap ski runs and lift alignments.'},
];
const RES_ID=(()=>{let id=new URLSearchParams(location.search).get('resort');if(!id)try{id=localStorage.getItem('rl2-resort')}catch(e){}
  if(!RESORT_LIST.some(r=>r.id===id))id='ridgeline';try{localStorage.setItem('rl2-resort',id)}catch(e){}return id})();
function switchResort(id){if(id===RES_ID)return;try{localStorage.setItem('rl2-resort',id)}catch(e){}const q=new URLSearchParams(location.search);q.set('resort',id);q.delete('join');location.search=q.toString()}
const N5=perlin(67);
function cirque(x,z,cx,cz,rx,rUp,rDown,depth,dir){const t=dir*(z-cz),r=t>0?rDown:rUp,dx=(x-cx)/rx,dt=t/r,d=dx*dx+dt*dt;return d<1?-depth*(1-d)*(1-d):0}
function inPoly(x,z,P){let c=false;for(let i=0,j=P.length-1;i<P.length;j=i++){const[xi,zi]=P[i],[xj,zj]=P[j];if((zi>z)!==(zj>z)&&x<(xj-xi)*(z-zi)/(zj-zi)+xi)c=!c}return c}
// load this resort's map data (runs, lifts, villages...) before the world code
{const v=(document.currentScript&&new URL(document.currentScript.src).searchParams.get('v'))||'0';document.write('<script src="resorts/'+RES_ID+'.js?v='+v+'"><\/script>')}
