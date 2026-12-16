'use strict';
// ---------------- Endless ----------------
const E_L=160,E_W=320;
const ecx=z=>28*Math.sin(z*.0035)+12*Math.sin(z*.0091+1);
const EK0=200,EKS=220,EKICK=[0,-9,9,5,-5];
function eland(z){const j=Math.floor((z-EK0)/EKS);if(j<0)return 0;return-4*(j+ss((z-EK0-EKS*j)/35))}
function eH0(x,z){const u=x-ecx(z);let h=-.3*z-9*Math.sin(z*.0045);h+=.0016*u*u+.008*Math.max(0,Math.abs(u)-40)**2;
  const g=Math.abs(u)<22?.35:1;h+=.8*N3(u/40,z/40)*g+.25*N4(u/12,z/12)*g;return h+eland(z)}
class EndlessWorld{
  constructor(){this.kind='endless';this.chunks=new Map();this.group=new THREE.Group();scene.add(this.group);this.kickers=[];this.spawn={x:ecx(20),z:20,yaw:Math.atan2(ecx(25)-ecx(20),5)};this.ready=true;
    this.Hbase=eH0;this.H=(x,z)=>eH0(x,z)+this.K(x,z);this.relief=()=>0}
  kick(i){const zk=EK0+EKS*i,x=ecx(zk)+EKICK[i%5],dx=(ecx(zk+1)-ecx(zk-1))/2,L=Math.hypot(dx,1);return{id:i,x,z:zk,dx:dx/L,dz:1/L,h:2.4+(i%3)*.6,len:12,hw:4.5}}
  K(x,z){const i=Math.round((z-EK0)/EKS);if(i<0)return 0;const k=this.kick(i),rx=x-k.x,rz=z-k.z,u=rx*k.dx+rz*k.dz;if(u>0||u<-k.len)return 0;const w=Math.abs(-rx*k.dz+rz*k.dx);if(w>k.hw+1.5)return 0;
    return k.h*Math.pow((u+k.len)/k.len,1.7)*(w<k.hw?1:1-ss((w-k.hw)/1.5))}
  groom(x,z){return 1-ss((Math.abs(x-ecx(z))-18)/8)}
  zone(){return{name:'Endless run',diff:'none'}}
  inBounds(){}
  attr(x,z,h,slope,col,ag,o){const g=this.groom(x,z);const curv=h-(eH0(x+6,z)+eH0(x-6,z)+eH0(x,z+6)+eH0(x,z-6))*.25;snowColor(g,slope,curv,col,o);
    const d=(ecx(z+1)-ecx(z-1))/2,L=Math.hypot(d,1);ag[o]=g;ag[o+1]=d/L;ag[o+2]=1/L}
  buildChunk(c){
    const z0=c*E_L,mid=ecx(z0+E_L/2),grp=new THREE.Group(),r=rng(c*9973+11),trees=[],rocks=[];
    for(let i=0;i<2;i++){const m=buildTerrain(mid-E_W/2+i*E_W/2,z0,E_W/2,2.5,eH0,this.attr.bind(this));grp.add(m)}
    // kickers
    for(let i=Math.max(0,Math.ceil((z0-EK0)/EKS));EK0+EKS*i<z0+E_L;i++){const k=this.kick(i);this.kickers.push(k);grp.add(makeKickerMesh(k,this.H,this.Hbase))}
    for(let n=0;n<220;n++){const z=z0+r()*E_L,u=(r()*2-1)*150,au=Math.abs(u),x=ecx(z)+u;
      if(au<17&&(z<320||r()<.97))continue;if(au<28&&r()<.55)continue;
      const ki=Math.round((z-EK0)/EKS),kz=EK0+EKS*ki;if(ki>=0&&au<24&&z>kz-45&&z<kz+60)continue;
      const s=.85+r()*.7,v=r()<.14?2:r()<.4?1:0;trees.push({x,z,y:eH0(x,z)-.3,s,a:r()*6.3,v,sy:.9+r()*.3,r:treeR(v,s)});
      if(au>45&&r()<.12)rocks.push({x:x+2,z,y:eH0(x+2,z)-.3,s:.6+r()*1.5,sx:1.2,sy:.7,sz:1,a:r()*6,rx:0,rz:0})}
    const f=makeForest(trees,rocks);grp.add(f.grp);
    const poles=[],pg=new THREE.CylinderGeometry(.05,.05,2,5);pg.translate(0,1,0);
    for(let z=z0+8;z<z0+E_L;z+=26){const ki=Math.round((z-EK0)/EKS);if(ki>=0&&Math.abs(z-(EK0+EKS*ki))<20)continue;for(const s of[-1,1]){const x=ecx(z)+s*21;poles.push({x,z,y:eH0(x,z)-.2,r:.25})}}
    const im=new THREE.InstancedMesh(pg,M(0xff7a1a,.6),poles.length),m=new THREE.Matrix4();poles.forEach((p,i)=>{m.makeTranslation(p.x,p.y,p.z);im.setMatrixAt(i,m)});im.frustumCulled=false;im.castShadow=true;grp.add(im);
    this.group.add(grp);this.chunks.set(c,{grp,forest:f,obs:trees.concat(poles)});
  }
  update(px,pz){const pc=Math.floor(pz/E_L);
    for(const [c,ch] of this.chunks)if(c<pc-1||c>pc+4){this.group.remove(ch.grp);ch.grp.traverse(o=>{if(o.geometry&&o.isMesh&&!o.isInstancedMesh&&o.material===snowMat)o.geometry.dispose()});this.chunks.delete(c)}
    let b=0;for(let c=pc-1;c<=pc+4;c++){if(!this.chunks.has(c)&&b<1){this.buildChunk(c);b++}const ch=this.chunks.get(c);if(ch){const d=Math.abs((c+.5)*E_L-pz);setForestLOD(ch.forest,d<330?2:1,d<120)}}
    this.kickers=this.kickers.filter(k=>k.z>pz-400);
  }
  prime(px,pz){const pc=Math.floor(pz/E_L);for(let c=pc-1;c<=pc+4;c++)if(!this.chunks.has(c))this.buildChunk(c)}
  nearObstacles(x,z,cb){const pc=Math.floor(z/E_L);for(let c=pc-1;c<=pc+1;c++){const ch=this.chunks.get(c);if(ch)for(const t of ch.obs)cb(t)}}
  dispose(){scene.remove(this.group)}
}
