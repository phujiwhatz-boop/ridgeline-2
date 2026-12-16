"use strict";
// ================= fixed-world builder: turns a resort's data (resorts/*.js) into terrain, runs, lifts, props =================
const TILE=128;
function rawDet(x,z){return 1.6*N3(x/70,z/70)+.5*N4(x/23+5,z/23)+.16*N1(x/7.5+11,z/7.5+3)}
// depression filling on a coarse grid so every slope drains (no dead-end pits)
function buildFill(){
  const st=12,x0=FX.x0,z0=FX.z0,W=Math.round((FX_X1-FX.x0)/st)+1,H=Math.round((FX_Z1-FX.z0)/st)+1,h=new Float32Array(W*H);
  for(let j=0;j<H;j++)for(let i=0;i<W;i++)h[j*W+i]=terrainRaw(x0+i*st,z0+j*st);
  const done=new Uint8Array(W*H),f=new Float32Array(h),hv=[],hk=[];
  const push=(k,v)=>{hv.push(v);hk.push(k);let i=hv.length-1;while(i>0){const p=(i-1)>>1;if(hv[p]<=hv[i])break;[hv[p],hv[i]]=[hv[i],hv[p]];[hk[p],hk[i]]=[hk[i],hk[p]];i=p}};
  const pop=()=>{const k=hk[0],v=hv[0],lv=hv.pop(),lk=hk.pop();if(hv.length){hv[0]=lv;hk[0]=lk;let i=0;for(;;){const a=2*i+1,b=a+1;let m=i;if(a<hv.length&&hv[a]<hv[m])m=a;if(b<hv.length&&hv[b]<hv[m])m=b;if(m===i)break;[hv[m],hv[i]]=[hv[i],hv[m]];[hk[m],hk[i]]=[hk[i],hk[m]];i=m}}return[v,k]};
  for(let j=0;j<H;j++)for(let i=0;i<W;i++)if(i==0||j==0||i==W-1||j==H-1){done[j*W+i]=1;push(j*W+i,h[j*W+i])}
  while(hv.length){const[v,k]=pop();const i=k%W,j=(k/W)|0;for(const[di,dj]of[[1,0],[-1,0],[0,1],[0,-1]]){const a=i+di,b=j+dj;if(a<0||b<0||a>=W||b>=H)continue;const n=b*W+a;if(done[n])continue;done[n]=1;f[n]=Math.max(h[n],v+st*.025);push(n,f[n])}}
  const D=new Float32Array(W*H);for(let k=0;k<W*H;k++)D[k]=f[k]-h[k];
  return(x,z)=>{let fx=(x-x0)/st,fz=(z-z0)/st;fx=fx<0?0:fx>W-1.001?W-1.001:fx;fz=fz<0?0:fz>H-1.001?H-1.001:fz;const i=fx|0,j=fz|0,u=fx-i,w=fz-j,k=j*W+i;const a=D[k],b=D[k+1],c=D[k+W],d=D[k+W+1];return a+(b-a)*u+((c+(d-c)*u)-(a+(b-a)*u))*w};
}
const RUNS=RUN_META.map(([name,diff,kind,w],i)=>({id:i+1,name,diff,kind,w,pts:ROUTES[i]}));
const RUNI={};RUNS.forEach(r=>RUNI[r.id]=r);
for(const L of LIFTS)L.exit={x:L.T.x,z:L.T.z,yaw:0};
const POLEU={h:{value:1},w:{value:1}};
const LIFT_SPD={gondola:26,chair6:24,chair4:20,chair2:16,tbar:11,carpet:4.5};
const hsh=(a,b,c)=>{const s=Math.sin(a*127.1+b*311.7+c*74.7)*43758.5453;return s-Math.floor(s)};
class FixedWorld{
  constructor(){this.kind='fixed';this.tiles=new Map();this.group=new THREE.Group();scene.add(this.group);this.spawn=null;this.ready=false}
  async build(progress){
    const{nx,nz,x0,z0,res}=FX,N=nx*nz;
    progress(.02);await sleep();
    let dem=null;
    if(RES.id==='bearvalley'&&window.loadBearValleyUSGS1m){try{dem=await window.loadBearValleyUSGS1m();}catch(err){window.BEAR_DEM_STATUS='USGS 1-meter DEM unavailable: '+(err&&err.message?err.message:String(err))+'; using the included terrain fallback.';console.warn(window.BEAR_DEM_STATUS);}}
    const fill=dem?(()=>0):buildFill();
    const low=new Float32Array(N),det=new Float32Array(N);
    this.h=new Float32Array(N);this.gr=new Float32Array(N);this.gdx=new Float32Array(N);this.gdz=new Float32Array(N);
    this.pd=new Float32Array(N).fill(1e9);this.pid=new Uint8Array(N);this.free=new Uint8Array(N);
    for(let j=0;j<nz;j++){const z=z0+j*res;for(let i=0;i<nx;i++){const x=x0+i*res,k=j*nx+i;low[k]=dem?dem.grid[k]:terrainRaw(x,z)+fill(x,z);det[k]=dem?0:rawDet(x,z)}
      if(j%60===0){progress(.05+.42*j/nz);await sleep()}}
    const lowAt=(x,z)=>{let fx=clamp((x-x0)/res,0,nx-1.001),fz=clamp((z-z0)/res,0,nz-1.001);const i=fx|0,j=fz|0,u=fx-i,w=fz-j,k=j*nx+i;
      const a=low[k],b=low[k+1],c=low[k+nx],d=low[k+nx+1];return a+(b-a)*u+((c+(d-c)*u)-(a+(b-a)*u))*w};
    this.lowAt=lowAt;
    const cH=new Float32Array(N);this.paths={};let ri=0;
    for(const run of RUNS){
      const curve=new THREE.CatmullRomCurve3(run.pts.map(p=>V3(p[0],0,p[1])),false,'centripetal');
      const len=curve.getLength(),n=Math.ceil(len/4),pts=curve.getSpacedPoints(n);
      const xs=new Float32Array(n+1),zs=new Float32Array(n+1);let hs=new Float32Array(n+1);
      pts.forEach((p,i)=>{xs[i]=p.x;zs[i]=p.z;hs[i]=lowAt(p.x,p.z)});
      const sm=run.kind==='trail'||run.kind==='powder'||run.diff==='black'||run.diff==='double'?3:6;
      for(let pass=0;pass<3;pass++){const o=new Float32Array(n+1);for(let i=0;i<=n;i++){let s=0,c=0;for(let q=-sm;q<=sm;q++){s+=hs[clamp(i+q,0,n)];c++}o[i]=s/c}hs=o}
      this.paths[run.id]={xs,zs,hs,n,len,run};
      const hw=run.w/2,R=hw+(run.kind==='trail'?10:22);
      for(let s=0;s<n;s++){
        const ax=xs[s],az=zs[s],bx=xs[s+1],bz=zs[s+1],dx=bx-ax,dz=bz-az,L2=dx*dx+dz*dz,L=Math.sqrt(L2)||1;
        const i0=Math.max(0,Math.floor((Math.min(ax,bx)-R-x0)/res)),i1=Math.min(nx-1,Math.ceil((Math.max(ax,bx)+R-x0)/res));
        const j0=Math.max(0,Math.floor((Math.min(az,bz)-R-z0)/res)),j1=Math.min(nz-1,Math.ceil((Math.max(az,bz)+R-z0)/res));
        for(let j=j0;j<=j1;j++){const z=z0+j*res;for(let i=i0;i<=i1;i++){const x=x0+i*res;
          let t=((x-ax)*dx+(z-az)*dz)/(L2||1);t=t<0?0:t>1?1:t;const d=Math.hypot(x-ax-dx*t,z-az-dz*t)-hw,k=j*nx+i;
          if(d<this.pd[k]){this.pd[k]=d;this.pid[k]=run.id;cH[k]=hs[s]+(hs[s+1]-hs[s])*t;this.gdx[k]=dx/L;this.gdz[k]=dz/L}}}
      }
      progress(.47+.23*(++ri)/RUNS.length);if(ri%4===0)await sleep();
    }
    const PR={gondola:42,chair6:40,chair4:36,chair2:28,tbar:26,carpet:9};
    const plats=LIFTS.map(L=>({x:L.T.x,z:L.T.z,r:L.both?Math.max(9,PR[L.type]-12):PR[L.type]})).concat(LIFTS.map(L=>({x:L.B.x,z:L.B.z-6,r:Math.max(9,PR[L.type]-12)})));
    plats.forEach(p=>p.h=lowAt(p.x,p.z));
    for(const v of VILLAGES)v.h=lowAt(v.x,v.z);
    const lifts=LIFTS.map(L=>({bx:L.B.x,bz:L.B.z,dx:L.T.x-L.B.x,dz:L.T.z-L.B.z,L2:(L.T.x-L.B.x)**2+(L.T.z-L.B.z)**2}));
    for(let j=0;j<nz;j++){const z=z0+j*res;for(let i=0;i<nx;i++){const x=x0+i*res,k=j*nx+i;
      const d=this.pd[k],run=RUNI[this.pid[k]],trail=run&&run.kind==='trail',pow=run&&run.kind==='powder';
      const w=trail?(d<7?1-ss((d+1)/8):0):pow?(d<14?(1-ss((d+2)/14))*.45:0):(d<22?1-ss((d+2)/20):0);
      let gr=trail?(d<.5?.35:0):pow?0:(d<4?1-ss((d+1)/4):0);
      let h=lerp(low[k],cH[k],w)+det[k]*lerp(1,trail?.15:.1,w);
      for(const p of plats){if(Math.abs(x-p.x)>p.r+160||Math.abs(z-p.z)>p.r+160)continue;const dp=Math.hypot(x-p.x,z-p.z);if(dp<p.r+160){const e=Math.max(0,dp-p.r+10);
          // flat pad, then a cut/fill cone that eases from the pad into the natural slope (no cliff at the edge)
          h=clamp(h,p.h-.26*e-.011*e*e,p.h+.45*e+.011*e*e);if(dp<p.r){h=lerp(h,p.h+det[k]*.08,1-ss((dp-p.r+10)/10));gr=Math.max(gr,1-ss((dp-p.r+12)/12));this.free[k]=1}}}
      for(const v of VILLAGES){const dv=Math.max(Math.abs(x-v.x)-v.hw,Math.abs(z-v.z)-v.hd);if(dv<70){const wv=1-ss(dv/70);h=lerp(h,v.h+(h-v.h)*.22+det[k]*.1,wv);if(dv<8){gr=Math.max(gr,.7);this.free[k]=1;this.gdx[k]=0;this.gdz[k]=1}}}
      for(const l of lifts){let t=((x-l.bx)*l.dx+(z-l.bz)*l.dz)/l.L2;if(t<-.02||t>1.02)continue;t=clamp(t,0,1);if(Math.hypot(x-l.bx-l.dx*t,z-l.bz-l.dz*t)<14)this.free[k]=1}
      if(trail?d<1.2:pow?false:d<6)this.free[k]=1;
      if(RES.noTrees&&RES.noTrees(x,z))this.free[k]=1;
      this.h[k]=h;this.gr[k]=gr}
      if(j%100===0){progress(.7+.14*j/nz);await sleep()}}
    // kickers
    this.kickers=[];let gid=0;
    for(const pid in PARKS){const pk=this.paths[pid];PARKS[pid].forEach(([s,h,len,hw,size])=>{
      const k=clamp(Math.round(s/pk.len*pk.n),3,pk.n-3),dx=pk.xs[k+2]-pk.xs[k-2],dz=pk.zs[k+2]-pk.zs[k-2],L=Math.hypot(dx,dz);
      this.kickers.push({id:gid++,park:+pid,x:pk.xs[k],z:pk.zs[k],dx:dx/L,dz:dz/L,h,len,hw,size})})}
    // mogul fields (procedural staggered bumps)
    this.moguls=[];
    const mf=(id,s0,s1,w0,w1,A)=>{const pa=this.paths[id],a=Math.round(s0/pa.len*pa.n),b=Math.round(s1/pa.len*pa.n),x0=pa.xs[a],z0=pa.zs[a],x1=pa.xs[b],z1=pa.zs[b],L=Math.hypot(x1-x0,z1-z0),dx=(x1-x0)/L,dz=(z1-z0)/L;
      const wc=(w0+w1)/2;this.moguls.push({x:(x0+x1)/2-dz*wc,z:(z0+z1)/2+dx*wc,dx,dz,hl:L/2,hw:(w1-w0)/2,A,seed:id,run:id})};
    for(const a of RES.moguls||[])mf(...a);
    this.Hbase=(x,z)=>this.gridH(x,z);this.roofIdx=new Map();this.H=(x,z)=>{const g=this.gridH(x,z)+this.K(x,z);if(!this.roofIdx.size)return g;const r=this.roofH(x,z);return r>g?r:g};this.relief=(x,z)=>this.mog(x,z);
    for(const k of this.kickers)this.group.add(makeKickerMesh(k,this.H,this.Hbase));
    for(const m of this.moguls)this.group.add(makeMogulMesh(m,this));
    progress(.88);await sleep();
    this.buildProps();
    this.collectProps();
    {const pa=this.paths[RES.spawn.run],i=RES.spawn.i;this.spawn={x:pa.xs[i],z:pa.zs[i],yaw:Math.atan2(pa.xs[i+4]-pa.xs[i],pa.zs[i+4]-pa.zs[i])}}
    progress(.97);await sleep();
    this.ready=true;
  }
  gridH(x,z){const{nx,nz,x0,z0,res}=FX;let fx=(x-x0)/res,fz=(z-z0)/res;fx=fx<0?0:fx>nx-1.001?nx-1.001:fx;fz=fz<0?0:fz>nz-1.001?nz-1.001:fz;
    const i=fx|0,j=fz|0,u=fx-i,w=fz-j,k=j*nx+i,H=this.h;const a=H[k],b=H[k+1],c=H[k+nx],d=H[k+nx+1];return a+(b-a)*u+((c+(d-c)*u)-(a+(b-a)*u))*w}
  cell(x,z){const{nx,nz,x0,z0,res}=FX;return clamp(Math.round((z-z0)/res),0,nz-1)*nx+clamp(Math.round((x-x0)/res),0,nx-1)}
  K(x,z){let s=0;for(const k of this.kickers){const rx=x-k.x,rz=z-k.z;if(rx*rx+rz*rz>(k.len+8)**2)continue;
      const u=rx*k.dx+rz*k.dz;if(u>0||u<-k.len)continue;const w=Math.abs(-rx*k.dz+rz*k.dx);if(w>k.hw+1.5)continue;
      const t=(u+k.len)/k.len;s+=k.h*Math.pow(t,1.7)*(w<k.hw?1:1-ss((w-k.hw)/1.5))}return s}
  // moguls: staggered rows of rounded bumps, a bit wider across the fall line, random size and jitter, troughs in between
  mog(x,z){let s=0;for(const f of this.moguls){const rx=x-f.x,rz=z-f.z,u=rx*f.dx+rz*f.dz;if(u<-f.hl||u>f.hl)continue;const w=-rx*f.dz+rz*f.dx;if(w<-f.hw||w>f.hw)continue;
      const e=ss((f.hl-Math.abs(u))/10)*ss((f.hw-Math.abs(w))/3.5),RS=3.4,CS=4,j=Math.round(u/RS);let m=0;
      for(let jj=j-1;jj<=j+1;jj++){const off=(jj&1)?CS/2:0,kk0=Math.round((w-off)/CS);
        for(let kk=kk0-1;kk<=kk0+1;kk++){const h1=hsh(jj,kk,f.seed),h2=hsh(kk,jj,f.seed+7),h3=hsh(jj+kk,jj-kk,f.seed+3);
          const cu=jj*RS+(h1-.5)*1.1,cw=kk*CS+off+(h2-.5)*1.2,r=1.45+h3*.5,du=(u-cu)*1.15,dw=(w-cw)*.85,d=Math.sqrt(du*du+dw*dw);
          if(d<r){const c=Math.cos(d/r*Math.PI/2);m=Math.max(m,(.65+.55*h3)*c*c)}}}
      s+=f.A*m*e}return s}
  // rideable rooftops: pitched chalet roofs and flat station roofs are part of the ground
  addRoof(o){o.ca=Math.cos(o.ry);o.sa=Math.sin(o.ry);o.hx=o.w/2+(o.ov||0);o.hz=o.d/2+(o.ovz||0);o.eave=o.y0+o.h;const R=Math.hypot(o.hx,o.hz);
    for(let a=Math.floor((o.x-R)/32);a<=Math.floor((o.x+R)/32);a++)for(let b=Math.floor((o.z-R)/32);b<=Math.floor((o.z+R)/32);b++){const k=a*100003+b;let L=this.roofIdx.get(k);if(!L)this.roofIdx.set(k,L=[]);L.push(o)}
    // keep trees off the roof
    for(let x=-o.hx;x<=o.hx;x+=3)for(let z=-o.hz;z<=o.hz;z+=3)this.free[this.cell(o.x+x*o.ca+z*o.sa,o.z-x*o.sa+z*o.ca)]=1;return o}
  roofH(x,z){const L=this.roofIdx.get(Math.floor(x/32)*100003+Math.floor(z/32));if(!L)return -1e9;let best=-1e9;
    for(const o of L){const dx=x-o.x,dz=z-o.z,lx=o.ca*dx-o.sa*dz,lz=o.sa*dx+o.ca*dz;if(Math.abs(lx)>o.hx||Math.abs(lz)>o.hz)continue;
      const y=o.flat?o.y0+o.h:o.y0+o.h+.43+.613*(o.w*.4545-Math.abs(lx));if(y>best)best=y}return best}
  roofAt(x,z){const L=this.roofIdx.get(Math.floor(x/32)*100003+Math.floor(z/32));if(!L)return null;for(const o of L){const dx=x-o.x,dz=z-o.z,lx=o.ca*dx-o.sa*dz,lz=o.sa*dx+o.ca*dz;if(Math.abs(lx)<=o.hx&&Math.abs(lz)<=o.hz)return o}return null}
  // small props (signs, markers, chevrons, huts, stations) are hidden when far away: they are tiny on screen but each costs a draw
  collectProps(){this.props=[];const b=new THREE.Box3(),s=new THREE.Sphere();
    for(const o of this.group.children){if(o.isInstancedMesh||o.isLine||(o.isMesh&&o.frustumCulled===false))continue;b.setFromObject(o);if(b.isEmpty())continue;b.getBoundingSphere(s);if(s.radius>45)continue;
      this.props.push({o,x:s.center.x,z:s.center.z,d:s.radius>8?1000:s.radius>2.5?650:420})}this.propAt=null}
  cullProps(x,z){if(!this.props)return;if(this.propAt&&Math.hypot(x-this.propAt[0],z-this.propAt[1])<15)return;this.propAt=[x,z];
    for(const p of this.props){const dx=p.x-x,dz=p.z-z;p.o.visible=dx*dx+dz*dz<p.d*p.d}}
  inMoguls(x,z){return this.moguls.some(f=>{const rx=x-f.x,rz=z-f.z;return Math.abs(rx*f.dx+rz*f.dz)<f.hl&&Math.abs(-rx*f.dz+rz*f.dx)<f.hw})}
  groom(x,z){return this.inMoguls(x,z)?.3:this.gr[this.cell(x,z)]}
  runAt(x,z){const k=this.cell(x,z);return this.pd[k]<3?RUNI[this.pid[k]]:null}
  zone(x,z){const k=this.cell(x,z),mt=areaOf(x,z);
    if(!inPoly(x,z,BOUNDARY))return{name:'Out of bounds',sub:'Head back inside the ropes',diff:'none',oob:true};
    for(const v of VILLAGES)if(Math.abs(x-v.x)<v.hw&&Math.abs(z-v.z)<v.hd+10)return{name:v.name,sub:'Village',diff:'none'};
    if(this.pd[k]<4){const r=RUNI[this.pid[k]];return{name:r.name+(this.inMoguls(x,z)?' · moguls':r.kind==='powder'?' · ungroomed':''),sub:mt,diff:r.diff,kind:r.kind}}
    for(const L of LIFTS)if(Math.hypot(x-L.T.x,z-L.T.z)<55)return{name:L.name+' top',sub:mt,diff:'none'};
    const GL=RES.glade;if(GL&&x>GL.x0&&x<GL.x1&&z>GL.z0&&z<GL.z1)return{name:GL.name+' glades',sub:mt,diff:'black'};
    return{name:RES.offName?RES.offName(mt):'Off piste',sub:mt,diff:'none'}}
  inBounds(p){p.x=clamp(p.x,FX.x0+20,FX_X1-20);p.z=clamp(p.z,FX.z0+20,FX_Z1-20)}
  attr(x,z,h,slope,col,ag,o){const k=this.cell(x,z),g=this.gr[k];
    const curv=h-(this.gridH(x+6,z)+this.gridH(x-6,z)+this.gridH(x,z+6)+this.gridH(x,z-6))*.25;
    snowColor(g,slope,curv,col,o);if(h<-1){col[o]*=.7;col[o+1]*=.75;col[o+2]*=.8}ag[o]=g;ag[o+1]=this.gdx[k];ag[o+2]=this.gdz[k]}
  scatter(tx,tz){
    const r=rng(tx*7919+tz*104729+5),trees=[],rocks=[],x0=FX.x0+tx*TILE,z0=FX.z0+tz*TILE;
    const addTree=(x,z,s,v)=>{if(v<2&&r()<.14)v=2;if(v<2)s=Math.max(s,.85);const h=this.gridH(x,z);trees.push({x,z,y:h-.25,s,a:r()*6.3,v,tx:(r()-.5)*.08,tz:(r()-.5)*.08,sy:.9+r()*.3,r:treeR(v,s)})};
    for(let n=0;n<300;n++){const x=x0+r()*TILE,z=z0+r()*TILE,k=this.cell(x,z),rv=r(),rv2=r();
      if(x<FX.x0+10||x>FX_X1-10||z<FX.z0+10||z>FX_Z1-10)continue;
      const h=this.gridH(x,z),gx=(this.gridH(x+1.5,z)-this.gridH(x-1.5,z))/3,gz=(this.gridH(x,z+1.5)-this.gridH(x,z-1.5))/3,slope=Math.hypot(gx,gz);
      if(slope>.8&&rv<.2&&!this.free[k]){rocks.push({x,z,y:h-.4,s:.8+rv2*2.6,sx:1+r()*.6,sy:.6+r()*.5,sz:1+r()*.5,a:r()*6,rx:r()*.4,rz:r()*.4});continue}
      if(this.free[k]||slope>.95||h<2)continue;
      const run=RUNI[this.pid[k]],pd=this.pd[k];
      let d=RES.treeD?RES.treeD(x,z):.7;
      if(run&&run.kind==='powder'&&pd<12)d*=.3;else if(run&&run.kind!=='trail'&&pd<26)d*=.12+.88*ss((pd-6)/20);
      const tl=treeline(x);if(h>tl)d*=1-ss((h-tl)/110);
      const GL=RES.glade,gl=!!GL&&x>GL.x0&&x<GL.x1&&z>GL.z0&&z<GL.z1;if(gl)d=Math.min(d,.34);
      if(rv>d)continue;
      addTree(x,z,(.75+rv2*.75)*(gl?1.4:1),h>420&&r()<.5?1:0);
      if(h>470&&r()<.025)rocks.push({x:x+3,z,y:this.gridH(x+3,z)-.3,s:.5+r(),sx:1,sy:.6,sz:1,a:r()*6,rx:0,rz:0});
    }
    for(const run of RUNS){if(run.kind!=='trail')continue;const pa=this.paths[run.id],hw=run.w/2,inside=run.id===RES.tightTrail?.12:.07;
      for(let i=3;i<pa.n-3;i++){const x=pa.xs[i],z=pa.zs[i];if(x<x0||x>=x0+TILE||z<z0||z>=z0+TILE)continue;
        const dx=pa.xs[i+1]-pa.xs[i-1],dz=pa.zs[i+1]-pa.zs[i-1],L=Math.hypot(dx,dz)||1,px=-dz/L,pz=dx/L;
        for(const sd of[-1,1]){if(r()<.85){const o=hw+.6+r()*1.8,a=(r()-.5)*3;addTree(x+px*o*sd+dx/L*a,z+pz*o*sd+dz/L*a,.7+r()*.6,0)}
          if(r()<.5){const o=hw+4+r()*5;addTree(x+px*o*sd,z+pz*o*sd,.8+r()*.7,0)}}
        if(i>8&&i<pa.n-8&&r()<inside){const o=(r()<.5?-1:1)*(hw*.35+r()*hw*.4);addTree(x+px*o,z+pz*o,.6+r()*.3,0)}}}
    return{trees,rocks};
  }
  buildProps(){
    this.buildings=[];
    const G=this.group,H=this.H;
    const poles={};const pm=new THREE.Matrix4();this.poles=[];
    for(const run of RUNS){if(run.kind==='trail')continue;const pa=this.paths[run.id],every=run.kind==='powder'?16:11;for(let i=4;i<pa.n;i+=every){const dx=pa.xs[i+1]-pa.xs[i],dz=pa.zs[i+1]-pa.zs[i],L=Math.hypot(dx,dz)||1;
      for(const s of[-1,1]){const x=pa.xs[i]-dz/L*s*(run.w/2+1.5),z=pa.zs[i]+dx/L*s*(run.w/2+1.5);(poles[run.diff]=poles[run.diff]||[]).push([x,H(x,z)-.2,z])}}}
    // boundary rope poles
    const bp=[];for(let i=0;i<BOUNDARY.length;i++){const a=BOUNDARY[i],b=BOUNDARY[(i+1)%BOUNDARY.length],L=Math.hypot(b[0]-a[0],b[1]-a[1]);for(let t=0;t<L;t+=26){const x=a[0]+(b[0]-a[0])*t/L,z=a[1]+(b[1]-a[1])*t/L;bp.push([x,this.Hbase(x,z)-.2,z])}}
    poles.rope=bp;
    // poles grow and their reflective dots light up the faster you go (POLEU is set every frame)
    const poleG=new THREE.CylinderGeometry(.05,.05,2,5);poleG.translate(0,1,0);
    const dotG=mergeParts([{g:new THREE.CylinderGeometry(.075,.075,.09,10),m:M4(0,1.45,0,0,0,0,1,1,1)},{g:new THREE.CylinderGeometry(.075,.075,.09,10),m:M4(0,1.8,0,0,0,0,1,1,1)},{g:new THREE.SphereGeometry(.09,10,6),m:M4(0,2.02,0,0,0,0,1,1,1)}]);
    const grow=mat=>{mat.onBeforeCompile=sh=>{sh.uniforms.uH=POLEU.h;sh.uniforms.uW=POLEU.w;sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nuniform float uH;uniform float uW;').replace('#include <begin_vertex>','vec3 transformed=vec3(position.x*uW,position.y*uH,position.z*uW);')};return mat};
    const dotM=new THREE.MeshBasicMaterial({color:0xff5a10,toneMapped:false});dotM.onBeforeCompile=sh=>{sh.uniforms.uH=POLEU.h;sh.uniforms.uW=POLEU.w;sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nuniform float uH;uniform float uW;').replace('#include <begin_vertex>','vec3 transformed=vec3(position.x*uW*1.15,position.y*uH,position.z*uW*1.15);')};this.dotMat=dotM;
    const pc={green:0x2fa84f,blue:0x2d6fd6,black:0x1a1a1a,double:0x1a1a1a,park:0xff7a1a,rope:0xff3b1f};
    for(const d in poles){const L=poles[d],im=new THREE.InstancedMesh(poleG,grow(M(pc[d],.6)),L.length),dots=d==='rope'?null:new THREE.InstancedMesh(dotG,dotM,L.length);
      L.forEach((p,i)=>{pm.makeTranslation(p[0],p[1],p[2]);im.setMatrixAt(i,pm);if(dots)dots.setMatrixAt(i,pm);if(d!=='rope')this.poles.push({x:p[0],z:p[2],r:.25})});im.frustumCulled=false;im.castShadow=true;G.add(im);if(dots){dots.frustumCulled=false;G.add(dots)}}
    for(const run of RUNS){const pa=this.paths[run.id],i=run.kind==='trail'?3:6,x=pa.xs[i],z=pa.zs[i],dx=pa.xs[i+1]-x,dz=pa.zs[i+1]-z,L=Math.hypot(dx,dz)||1;
      const s=makeSign(run.name,run.diff,run.kind==='trail'?'Tree trail · watch your speed':run.kind==='park'?'Terrain park':run.kind==='cat'?'Cat track':run.kind==='powder'?'Ungroomed · powder when it snows':null),off=run.w/2+(run.kind==='trail'?2:3),sx=x-dz/L*off,sz=z+dx/L*off;
      s.position.set(sx,H(sx,sz),sz);s.rotation.y=Math.atan2(-dx,-dz)+.5;G.add(s)}
    if(RES.glade){const GL=RES.glade,s=makeSign(GL.name,'black','Gladed trees');const x=(GL.x0+GL.x1)/2,z=GL.z0+15;s.position.set(x,H(x,z),z);s.rotation.y=Math.PI;G.add(s)}
    const PRr={gondola:42,chair6:40,chair4:36,chair2:28,tbar:26,carpet:9};
    for(const L of LIFTS){if(L.type==='carpet')continue;let best=null,bd=1e9;
      const hT=this.Hbase(L.T.x,L.T.z);for(const id in this.paths){const pa=this.paths[id];for(let i=0;i<Math.min(pa.n,30);i++){const d=Math.hypot(pa.xs[i]-L.T.x,pa.zs[i]-L.T.z),rise=(()=>{let m=-1e9;for(let t=.15;t<=1;t+=.085)m=Math.max(m,this.Hbase(L.T.x+(pa.xs[i]-L.T.x)*t,L.T.z+(pa.zs[i]-L.T.z)*t)-hT);return m})(),sc=d+Math.max(0,rise+1)*40+({green:0,blue:20,black:110,double:220,park:60}[RUNI[+id].diff]||0)+(RUNI[+id].kind==='powder'?80:0);if(sc<bd&&d>PRr[L.type]*.6&&d<320){bd=sc;best=[pa.xs[i],pa.zs[i]]}}}
      if(best&&!L.both){const dx=best[0]-L.T.x,dz=best[1]-L.T.z,l=Math.hypot(dx,dz),o=Math.max(14,Math.min(PRr[L.type]-8,l*.6));L.exit={x:L.T.x+dx/l*o,z:L.T.z+dz/l*o,yaw:Math.atan2(dx,dz)}}
      else if(L.both||!best){const dx=L.T.x-L.B.x,dz=L.T.z-L.B.z,l=Math.hypot(dx,dz);L.exit={x:L.T.x+dx/l*18,z:L.T.z+dz/l*18,yaw:Math.atan2(dx,dz)}}
      if(L.both){const dx=L.B.x-L.T.x,dz=L.B.z-L.T.z,l=Math.hypot(dx,dz);L.exitB={x:L.B.x+dx/l*18,z:L.B.z+dz/l*18,yaw:Math.atan2(dx,dz)}}}
    this.lifts=LIFTS.map(L=>this.buildLift(L));
    // junction signposts at every lift top, one finger per run, pointing the way
    for(const L of LIFTS){if(L.type==='carpet')continue;const ex=L.exit,items=[];
      for(const run of RUNS){const pa=this.paths[run.id],d=Math.hypot(pa.xs[0]-ex.x,pa.zs[0]-ex.z);if(d<300){const i=Math.min(pa.n,8);items.push({name:run.name,kind:run.diff,d,x:pa.xs[i],z:pa.zs[i]})}}
      if(!items.length)continue;items.sort((a,b)=>a.d-b.d);items.length=Math.min(items.length,6);
      const px=ex.x+Math.cos(ex.yaw)*7,pz=ex.z-Math.sin(ex.yaw)*7;
      items.forEach(it=>it.yaw=Math.atan2(it.x-px,it.z-pz));
      const sp=makeSignpost(items,L.name);sp.position.set(px,this.Hbase(px,pz)-.1,pz);sp.rotation.y=0;G.add(sp);this.buildings.push({x:px,z:pz,r:.3})}
    // chevron arrows on the outside of big corners
    for(const run of RUNS){if(run.kind==='trail'||run.kind==='cat')continue;const pa=this.paths[run.id],sp=pa.len/pa.n,K=Math.max(3,Math.round(22/sp));let lastAt=-1e9;
      for(let i=K;i<pa.n-K;i++){const h1=Math.atan2(pa.xs[i]-pa.xs[i-K],pa.zs[i]-pa.zs[i-K]),h2=Math.atan2(pa.xs[i+K]-pa.xs[i],pa.zs[i+K]-pa.zs[i]);let dh=h2-h1;dh=Math.atan2(Math.sin(dh),Math.cos(dh));
        if(Math.abs(dh)<.85||i*sp-lastAt<90)continue;lastAt=i*sp;
        // outside of the turn: the side opposite the way the run bends; board faces riders coming down
        const dx=pa.xs[i]-pa.xs[i-K],dz=pa.zs[i]-pa.zs[i-K],L=Math.hypot(dx,dz)||1,turn=Math.sign(dh),o=run.w/2+2.5,s=-turn,x=pa.xs[i]+dz/L*s*o,z=pa.zs[i]-dx/L*s*o;
        const c=makeChevron(-turn);c.position.set(x,this.Hbase(x,z)-.1,z);c.rotation.y=Math.atan2(-dx,-dz);G.add(c);this.buildings.push({x,z,r:.5})}}
    // small run markers along the way so you always know where you are
    for(const run of RUNS){const pa=this.paths[run.id];if(run.kind==='trail'||pa.n<10)continue;const step=Math.round(480/(pa.len/pa.n));
      for(let i=step;i<pa.n-step*.6;i+=step){const dx=pa.xs[i+1]-pa.xs[i],dz=pa.zs[i+1]-pa.zs[i],L=Math.hypot(dx,dz)||1,o=run.w/2+3,sx=pa.xs[i]-dz/L*o,sz=pa.zs[i]+dx/L*o;
        const s=makeSign(run.name,run.diff,'');s.scale.setScalar(.55);s.position.set(sx,this.Hbase(sx,sz)-.1,sz);s.rotation.y=Math.atan2(-dx,-dz);G.add(s)}}
    // lake
    for(const lk of[].concat(RES.lake||[])){const g=new THREE.CircleGeometry(1,64);g.rotateX(-Math.PI/2);const m=new THREE.Mesh(g,new THREE.MeshStandardMaterial({color:C(0x3f6f9a),roughness:.15,metalness:.3,transparent:true,opacity:.92}));
      m.scale.set(lk.rx,1,lk.rz);m.position.set(lk.x,lk.y??-2,lk.z);G.add(m)}
    // village
    const r=rng(99),walls=[C(0x8a5a3a),C(0x9c6b45),C(0x7a4b30),C(0xb08560)];
    const spots=RES.huts||[];
    spots.forEach(([x,z,w,d,h],i)=>{const m=new THREE.Mesh(chaletGeo(w,d,h,walls[i%4]),vcSmooth),y0=this.Hbase(x,z)-.2;m.position.set(x,y0,z);m.rotation.y=(r()-.5)*.5+(i%2?Math.PI/2:0);m.castShadow=true;m.receiveShadow=true;G.add(m);
      const rf=this.addRoof({x,z,ry:m.rotation.y,w,d,h,y0,ov:.6,ovz:.6});this.buildings.push({x,z,r:Math.max(w,d)*.6,roof:rf})});
    this.buildRampHuts(G,walls);
    {const m=new THREE.Mesh(chaletGeo(13,10,6,C(0xffd400)),new THREE.MeshStandardMaterial({vertexColors:true,roughness:.6,emissive:0x5a4200}));const y0=this.Hbase(SHOP.x,SHOP.z+12)-.2;m.position.set(SHOP.x,y0,SHOP.z+12);m.castShadow=true;m.receiveShadow=true;G.add(m);this.buildings.push({x:SHOP.x,z:SHOP.z+12,r:7.8,roof:this.addRoof({x:SHOP.x,z:SHOP.z+12,ry:0,w:13,d:10,h:6,y0,ov:.6,ovz:.6})});
      const s=makeSign('Yelo Shak Tuning','none','Garage · press Enter');s.position.set(SHOP.x+9,this.Hbase(SHOP.x+9,SHOP.z+3),SHOP.z+3);s.rotation.y=Math.PI*1.1;s.scale.setScalar(1.5);G.add(s)}
    for(const[t,sub,x,z,sc]of RES.signs||[]){const s=makeSign(t,'none',sub);s.position.set(x,this.Hbase(x,z),z);s.rotation.y=Math.PI*.9;s.scale.setScalar(sc||1.5);G.add(s)}
  }
  buildRampHuts(G,walls){const r=rng(314),cands=[];
    for(const run of RUNS){if(run.kind==='trail'||run.kind==='powder'||!(run.diff==='green'||run.diff==='blue'||run.diff==='park'))continue;const pa=this.paths[run.id],e=[pa.xs[pa.n],pa.zs[pa.n]];
      if(!VILLAGES.some(v=>Math.hypot(e[0]-v.x,e[1]-v.z)<v.hw+260))continue;
      for(const back of[170,300]){const i=Math.round(clamp(pa.n-back/(pa.len/pa.n),8,pa.n-8));cands.push({pa,i,run})}}
    let made=0;const used=[];
    for(const c of cands)for(const side of[-1,1]){if(made>=7)break;const {pa,i,run}=c,dx=pa.xs[i+3]-pa.xs[i-3],dz=pa.zs[i+3]-pa.zs[i-3],L=Math.hypot(dx,dz)||1,fx=dx/L,fz=dz/L;
      const w=11,d=9,h=4.5,ox=run.w/2+20,x=pa.xs[i]-fz*side*ox,z=pa.zs[i]+fx*side*ox;
      if(used.some(u=>Math.hypot(u[0]-x,u[1]-z)<120))continue;if(VILLAGES.some(v=>Math.abs(x-v.x)<v.hw+20&&Math.abs(z-v.z)<v.hd+20))continue;
      // keep the hut and its ramp off every run, lift line and building
      if(!inPoly(x,z,BOUNDARY)||[[0,0],[-fx*20,-fz*20],[-fx*40,-fz*40],[fx*8,fz*8]].some(([a,b])=>this.pd[this.cell(x+a,z+b)]<9))continue;
      if(LIFTS.some(L=>{const lx=L.T.x-L.B.x,lz=L.T.z-L.B.z,l2=lx*lx+lz*lz,t=clamp(((x-L.B.x)*lx+(z-L.B.z)*lz)/l2,0,1);return Math.hypot(x-L.B.x-lx*t,z-L.B.z-lz*t)<40})||this.buildings.some(b=>Math.hypot(b.x-x,b.z-z)<30))continue;
      // ridge across the fall line: local +x points downhill along the run
      const ry=Math.atan2(-fz,fx),y0=this.Hbase(x,z)-.4,m=new THREE.Mesh(chaletGeo(w,d,h,walls[made%4]),vcSmooth);m.position.set(x,y0,z);m.rotation.y=ry;m.castShadow=true;m.receiveShadow=true;G.add(m);
      const rf=this.addRoof({x,z,ry,w,d,h,y0,ov:.6,ovz:.6});this.buildings.push({x,z,r:Math.max(w,d)*.6,roof:rf});
      const lx=x-fx*(w/2+.6),lz=z-fz*(w/2+.6),kh=Math.max(1.2,y0+h-.12-this.Hbase(lx,lz)),k={id:1000+made,park:-1,x:lx,z:lz,dx:fx,dz:fz,h:kh,len:Math.max(12,kh*3),hw:d/2,size:'Roof'};
      this.kickers.push(k);G.add(makeKickerMesh(k,this.H,this.Hbase));for(let u=0;u<k.len;u+=3)for(let q=-k.hw;q<=k.hw;q+=3)this.free[this.cell(lx-fx*u-fz*q,lz-fz*u+fx*q)]=1;
      used.push([x,z]);made++}
    this.rampHuts=made;this.rampHutAt=used}
  buildLift(L){
    const G=this.group,B=L.B,T=L.T,dir=V3(T.x-B.x,0,T.z-B.z),len=dir.length();dir.normalize();const perp=V3(-dir.z,0,dir.x),yaw=Math.atan2(dir.x,dir.z);
    const type=L.type,surf=type==='tbar'||type==='carpet';
    const NS=Math.max(4,Math.ceil(len/10)),ter=[];for(let i=0;i<=NS;i++){const t=i/NS;ter.push(this.Hbase(B.x+(T.x-B.x)*t,B.z+(T.z-B.z)*t))}
    if(type==='carpet'){
      const g=new THREE.BoxGeometry(1.3,.16,1),belt=M(0x2b2e33,.9),rail=M(0xffc21a,.6),rg=new THREE.BoxGeometry(.12,.35,1);
      for(let i=0;i<NS;i++){const t=(i+.5)/NS,x=B.x+(T.x-B.x)*t,z=B.z+(T.z-B.z)*t,y=(ter[i]+ter[i+1])/2+.14,pitch=-Math.atan2(ter[i+1]-ter[i],len/NS);
        const m=new THREE.Mesh(g,belt);m.position.set(x,y,z);m.scale.z=len/NS+.05;m.rotation.set(0,yaw,0);m.rotateX(pitch);m.receiveShadow=true;G.add(m);
        for(const s of[-1,1]){const r=new THREE.Mesh(rg,rail);r.position.set(x+perp.x*s*.75,y+.12,z+perp.z*s*.75);r.scale.z=len/NS+.05;r.rotation.set(0,yaw,0);r.rotateX(pitch);G.add(r)}}
      {const roof=new THREE.Mesh(new THREE.BoxGeometry(2.6,.15,4),rail);roof.position.set(B.x+dir.x*2,ter[0]+2.6,B.z+dir.z*2);roof.rotation.y=yaw;G.add(roof);
        for(const s of[-1,1])for(const e of[0,4]){const p=new THREE.Mesh(new THREE.BoxGeometry(.12,2.6,.12),M(0x6b4a33,.9));p.position.set(B.x+dir.x*e+perp.x*s*1.2,ter[0]+1.3,B.z+dir.z*e+perp.z*s*1.2);G.add(p)}}
      const s=makeSign(L.name,'none','Magic carpet · press Enter');s.position.set(B.x+perp.x*4,this.Hbase(B.x+perp.x*4,B.z+perp.z*4),B.z+perp.z*4);s.rotation.y=yaw+Math.PI;G.add(s);
      return{...L,dir,perp,len,up:[],dn:[],cumUp:[0],cumDn:[0],chairs:null,n:0,yaw,ter,NS,surf:true};
    }
    // cable: straight spans between towers with a little sag; towers are added where the cable gets too close to the snow
    const drop=type==='gondola'?3.7:surf?4.2:2.3,stH=surf?5.5:drop+2.8,need=surf?5:drop+6,tH=surf?6:type==='gondola'?17:12,dS=len/NS;
    const posts=[{i:0,y:ter[0]+stH},{i:NS,y:ter[NS]+stH}];
    {const maxSpan=Math.round((surf?90:type==='gondola'?240:180)/dS);for(let k=1;k<Math.ceil(NS/maxSpan);k++){const i=Math.round(k*NS/Math.ceil(NS/maxSpan));posts.push({i,y:ter[i]+tH})}posts.sort((p,q)=>p.i-q.i)}
    const cableAt=()=>{const cy=new Array(NS+1);for(let k=0;k<posts.length-1;k++){const p=posts[k],q=posts[k+1],n=q.i-p.i,sag=Math.min(3,n*dS*.012);
      for(let i=p.i;i<=q.i;i++){const t=n?(i-p.i)/n:0;cy[i]=lerp(p.y,q.y,t)-sag*4*t*(1-t)}}return cy};
    let cy=cableAt();
    for(let it=0;it<60;it++){let worst=0,wi=-1;
      for(let i=1;i<NS;i++){const nearSt=Math.min(i,NS-i)*dS<25,req=nearSt?drop+1.2:need,def=ter[i]+req-cy[i];if(def>worst){worst=def;wi=i}}
      if(wi<0)break;
      const near=posts.find(p=>Math.abs(p.i-wi)*dS<35&&p.i>0&&p.i<NS);
      if(near)near.y=Math.max(near.y,ter[near.i]+tH)+Math.min(6,worst+.5);else{posts.push({i:wi,y:ter[wi]+Math.max(tH,need+2)});posts.sort((p,q)=>p.i-q.i)}
      cy=cableAt()}
    const tg=towerGeo(),tm=[];
    for(const p of posts){if(p.i===0||p.i===NS)continue;const t=p.i/NS,x=B.x+(T.x-B.x)*t,z=B.z+(T.z-B.z)*t,y=ter[p.i],sc=surf?.6:type==='gondola'?1.3:1;tm.push({g:tg,m:M4(x,y,z,0,yaw,0,sc,(cy[p.i]-y)/14,sc)})}
    if(tm.length){const tw=new THREE.Mesh(mergeParts(tm),vcSmooth);tw.castShadow=true;G.add(tw)}
    const off=type==='gondola'?3.4:surf?1.4:type==='chair2'?2.2:2.6;
    const cable=o=>cy.map((y,i)=>{const t=i/NS;return V3(B.x+(T.x-B.x)*t,y,B.z+(T.z-B.z)*t).addScaledVector(perp,o)});
    const up=cable(off),dn=cable(-off),cm=M(0x2a2d33,.5,.6);
    for(const c of[up,dn])G.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(c),c.length,.045,5,false),cm));
    const geo=type==='gondola'?CABIN_GEO:surf?TBAR_GEO:chairGeoW(type==='chair6'?6:type==='chair4'?4:2);
    const n=Math.max(8,Math.round(len/(type==='gondola'?70:surf?22:38))),chairs=new THREE.InstancedMesh(geo,vcSmooth,n);chairs.frustumCulled=false;chairs.castShadow=true;G.add(chairs);
    let riders=null;if(!surf&&type!=='gondola'){const st=type==='chair6'?6:type==='chair4'?4:2;riders=[0,1,2].map(sd=>{const im=new THREE.InstancedMesh(riderGeoW(st,sd+L.id),vcSmooth,n);im.frustumCulled=false;im.castShadow=true;G.add(im);return im})}
    let own=null;if(!surf){own=new THREE.Mesh(geo,vcSmooth);own.visible=false;own.castShadow=true;G.add(own)}
    for(const top of[false,true]){const p=top?T:B,m=new THREE.Mesh(stationGeo(top),vcSmooth);m.position.set(p.x,this.Hbase(p.x,p.z),p.z);m.rotation.y=yaw;const sc=surf?.45:type==='gondola'?1.3:type==='chair2'?.8:1;m.scale.set(sc,sc,sc);m.castShadow=true;m.receiveShadow=true;G.add(m);
      const rf=this.addRoof({x:p.x,z:p.z,ry:yaw,w:10.6*sc,d:9*sc,h:6.07*sc,y0:this.Hbase(p.x,p.z),flat:true});this.buildings.push({x:p.x,z:p.z,r:5.2*sc,roof:rf})}
    const label={gondola:'Gondola',chair6:'Six-seat chairlift',chair4:'Quad chairlift',chair2:'Double chairlift',tbar:'T-bar'}[type];
    const s=makeSign(L.name,'none',(L.both?'Gondola to '+L.link:label)+' · press Enter');const sx=B.x+perp.x*9+dir.x*12,sz=B.z+perp.z*9+dir.z*12;s.position.set(sx,this.Hbase(sx,sz),sz);s.rotation.y=yaw+Math.PI+.4;G.add(s);
    if(L.both){const s2=makeSign(L.name,'none','Gondola to '+RES.mainVillage+' · press Enter');const tx=T.x+perp.x*9-dir.x*12,tz=T.z+perp.z*9-dir.z*12;s2.position.set(tx,this.Hbase(tx,tz),tz);s2.rotation.y=yaw+.4;G.add(s2)}
    return{...L,own,dir,perp,len,up,dn,cumUp:this.cum(up),cumDn:this.cum(dn),chairs,riders,n,yaw,ter,NS,surf};
  }
  cum(pts){const c=[0];for(let i=1;i<pts.length;i++)c.push(c[i-1]+pts[i].distanceTo(pts[i-1]));return c}
  along(pts,cum,s,out){s=clamp(s,0,cum[cum.length-1]);let i=1;while(i<cum.length-1&&cum[i]<s)i++;const t=(s-cum[i-1])/(cum[i]-cum[i-1]||1);return out.copy(pts[i-1]).lerp(pts[i],t)}
  updateLift(time,hp){const ZS=V3(1e-4,1e-4,1e-4);
    const m=new THREE.Matrix4(),p=V3(),q=new THREE.Quaternion(),e=new THREE.Euler(0,0,0,'YXZ'),one=V3(1,1,1),wv=clamp(typeof WX!=='undefined'?WX.wind:1,0,6);
    for(const L of this.lifts){if(!L.chairs)continue;const L1=L.cumUp[L.cumUp.length-1],L2=L.cumDn[L.cumDn.length-1],tot=L1+L2;
      const sp=LIFT_SPD[L.type]||5;for(let i=0;i<L.n;i++){const s=(time*sp+i*tot/L.n)%tot,up=s<L1;if(up)this.along(L.up,L.cumUp,s,p);else this.along(L.dn,L.cumDn,L2-(s-L1),p);
        e.set(L.surf?0:wv*.012*Math.sin(time*.9+i*2.3),up?L.yaw+Math.PI:L.yaw,L.surf?0:wv*.03*Math.sin(time*1.1+i*1.7)+wv*.012);q.setFromEuler(e);const near=hp&&Math.hypot(p.x-hp.x,p.z-hp.z)<7&&Math.abs(p.y-hp.y)<9;m.compose(p,q,near?ZS:one);L.chairs.setMatrixAt(i,m)
        if(L.riders){const v=(i*7+L.id)%10,full=up&&!near&&v<7;for(let k=0;k<3;k++){m.compose(p,q,full&&v%3===k?one:ZS);L.riders[k].setMatrixAt(i,m)}}}
      L.chairs.instanceMatrix.needsUpdate=true;if(L.riders)for(const r of L.riders)r.instanceMatrix.needsUpdate=true}
  }
  tileLOD(d){return d<230?3:d<520?6:d<1000?12:24}
  update(px,pz,budget=2){
    const ntx=Math.ceil((FX.nx-1)*FX.res/TILE),ntz=Math.ceil((FX.nz-1)*FX.res/TILE);
    if(!this.order){this.order=[];for(let tz=0;tz<ntz;tz++)for(let tx=0;tx<ntx;tx++){const T={tx,tz,meshes:{},cur:null,forest:null,lvl:0,d:0};this.tiles.set(tz*100+tx,T);this.order.push(T)}}
    for(const T of this.order){const cx=FX.x0+(T.tx+.5)*TILE,cz=FX.z0+(T.tz+.5)*TILE;T.d=Math.max(0,Math.hypot(px-cx,pz-cz)-TILE*.7)}
    // far away, 4x4 tiles are drawn as one coarse super tile (one draw instead of sixteen)
    if(!this.supers){this.supers=new Map();for(const T of this.order){const k=(T.tz>>2)*100+(T.tx>>2);let S=this.supers.get(k);if(!S){S={sx:T.tx>>2,sz:T.tz>>2,mesh:null,far:false,d:0};this.supers.set(k,S)}T.sup=S}}
    let sbuilt=0;for(const S of this.supers.values()){const cx=FX.x0+(S.sx*4+2)*TILE,cz=FX.z0+(S.sz*4+2)*TILE;S.d=Math.max(0,Math.hypot(px-cx,pz-cz)-TILE*2.9);
      const far=S.d>1050;if(far&&!S.mesh&&(sbuilt<2||budget>50)){S.mesh=buildTerrain(FX.x0+S.sx*4*TILE,FX.z0+S.sz*4*TILE,TILE*4,32,this.Hbase,this.attr.bind(this));this.group.add(S.mesh);sbuilt++}
      S.far=far&&!!S.mesh;if(S.mesh)S.mesh.visible=S.far}
    this.order.sort((a,b)=>a.d-b.d);
    let built=0;
    for(const T of this.order){const d=T.d;if(T.sup.far){if(T.cur){for(const l in T.meshes)T.meshes[l].visible=false;T.cur=null;T.lvl=0}if(T.forest)T.forest.grp.visible=false;continue}
      if(T.forest)T.forest.grp.visible=true;const want=this.tileLOD(d);
      if(want&&T.lvl!==want){
        if(!T.meshes[want]&&(built<budget||!T.cur)){T.meshes[want]=buildTerrain(FX.x0+T.tx*TILE,FX.z0+T.tz*TILE,TILE,want,this.Hbase,this.attr.bind(this));this.group.add(T.meshes[want]);built++}
        if(T.meshes[want]){for(const l in T.meshes)T.meshes[l].visible=(+l===want);T.cur=T.meshes[want];T.lvl=want}
      }
      if(d<1150&&!T.forest&&built<budget+1){const s=this.scatter(T.tx,T.tz);T.trees=s.trees;T.forest=makeForest(s.trees,s.rocks);this.group.add(T.forest.grp);built++}
      if(T.forest)setForestLOD(T.forest,d<(QUALITY.high?340:240)?2:d<1150?1:0,d<90);
    }
  }
  nearObstacles(x,z,cb){
    const tx=Math.floor((x-FX.x0)/TILE),tz=Math.floor((z-FX.z0)/TILE);
    for(let a=tz-1;a<=tz+1;a++)for(let b=tx-1;b<=tx+1;b++){const T=this.tiles.get(a*100+b);if(T&&T.trees)for(const t of T.trees)if(Math.abs(t.x-x)<6&&Math.abs(t.z-z)<6)cb(t)}
    for(const p of this.poles)if(Math.abs(p.x-x)<4&&Math.abs(p.z-z)<4)cb(p);
    for(const b of this.buildings)if(Math.abs(b.x-x)<20&&Math.abs(b.z-z)<20)cb(b);
  }
  dispose(){scene.remove(this.group)}
}
