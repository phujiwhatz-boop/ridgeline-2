'use strict';
// Live USGS 3DEP 1-meter DEM loader for Bear Valley.
// It queries the official USGS 1m coverage index, downloads only intersecting GeoTIFF windows,
// and resamples the bare-earth elevations onto the game's terrain grid.
window.BEAR_DEM_STATUS = 'Checking USGS 1-meter elevation coverage…';

function bvLocalToLonLat(x,z){
  // Affine fit from the supplied OSM piste endpoints to the game-space trail coordinates.
  const a=65375.4745,b=33.2474059,c=7847176.33;
  const d=31.820095,e=-83300.1988,f=3209960.62;
  const det=a*e-b*d,xx=x-c,zz=z-f;
  return {lon:(xx*e-b*zz)/det,lat:(a*zz-xx*d)/det};
}
function bvUtm(lon,lat,zone){
  const a=6378137,e2=0.00669437999014,k0=0.9996,ep2=e2/(1-e2);
  const latR=lat*Math.PI/180,lonR=lon*Math.PI/180,lon0=((zone-1)*6-180+3)*Math.PI/180;
  const s=Math.sin(latR),c=Math.cos(latR),t=Math.tan(latR),N=a/Math.sqrt(1-e2*s*s),T=t*t,C=ep2*c*c,A=c*(lonR-lon0);
  const M=a*((1-e2/4-3*e2*e2/64-5*e2*e2*e2/256)*latR-(3*e2/8+3*e2*e2/32+45*e2*e2*e2/1024)*Math.sin(2*latR)+(15*e2*e2/256+45*e2*e2*e2/1024)*Math.sin(4*latR)-(35*e2*e2*e2/3072)*Math.sin(6*latR));
  const E=500000+k0*N*(A+(1-T+C)*A**3/6+(5-18*T+T*T+72*C-58*ep2)*A**5/120);
  let north=k0*(M+N*t*(A*A/2+(5-T+9*C+4*C*C)*A**4/24+(61-58*T+T*T+600*C-330*ep2)*A**6/720));
  if(lat<0)north+=10000000;
  return [E,north];
}
function bvPointInPoly(x,z,poly){let inside=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const a=poly[i],b=poly[j];if(((a[1]>z)!==(b[1]>z))&&(x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0]))inside=!inside}return inside}
async function loadBearValleyUSGS1m(){
  if(!window.GeoTIFF||!window.GeoTIFF.fromUrl)throw new Error('GeoTIFF decoder did not load');
  const corners=[[FX.x0,FX.z0],[FX_X1,FX.z0],[FX.x0,FX_Z1],[FX_X1,FX_Z1]].map(p=>bvLocalToLonLat(p[0],p[1]));
  const west=Math.min(...corners.map(p=>p.lon)),east=Math.max(...corners.map(p=>p.lon)),south=Math.min(...corners.map(p=>p.lat)),north=Math.max(...corners.map(p=>p.lat));
  const geom=[west,south,east,north].join(',');
  const q=new URL('https://index.nationalmap.gov/arcgis/rest/services/USGS_Seamless1m_Index/MapServer/0/query');
  q.search=new URLSearchParams({where:'current=1',geometry:geom,geometryType:'esriGeometryEnvelope',inSR:'4326',outSR:'4326',spatialRel:'esriSpatialRelIntersects',returnGeometry:'true',outFields:'tile,dataset_link,horiz_crs_epsg,z_min,z_max,current',f:'json'}).toString();
  const response=await fetch(q.toString());if(!response.ok)throw new Error('USGS coverage index returned HTTP '+response.status);
  const json=await response.json();if(json.error)throw new Error(json.error.message||'USGS coverage query failed');
  const features=(json.features||[]).filter(f=>f.attributes&&f.attributes.dataset_link);
  if(!features.length)throw new Error('USGS has no 1-meter DEM tiles intersecting the Bear Valley map extent');

  const tiles=[];
  for(const feature of features){
    const a=feature.attributes,epsg=Number(a.horiz_crs_epsg)||26910,zone=epsg%100||10,url=a.dataset_link;
    const tiff=await GeoTIFF.fromUrl(url,{cacheSize:32});const image=await tiff.getImage();
    const origin=image.getOrigin(),res=image.getResolution(),width=image.getWidth(),height=image.getHeight();
    const projected=[[west,south],[west,north],[east,south],[east,north]].map(p=>bvUtm(p[0],p[1],zone));
    const px=projected.map(p=>(p[0]-origin[0])/res[0]),py=projected.map(p=>(p[1]-origin[1])/res[1]);
    const left=Math.max(0,Math.floor(Math.min(...px))-2),right=Math.min(width,Math.ceil(Math.max(...px))+3);
    const top=Math.max(0,Math.floor(Math.min(...py))-2),bottom=Math.min(height,Math.ceil(Math.max(...py))+3);
    if(right<=left||bottom<=top)continue;
    const rasters=await image.readRasters({window:[left,top,right,bottom],interleave:true});
    tiles.push({zone,origin,res,left,top,width:right-left,height:bottom-top,data:rasters,nodata:image.getGDALNoData?image.getGDALNoData():null});
  }
  if(!tiles.length)throw new Error('The USGS index listed tiles, but none could be read as GeoTIFFs');
  const sample=(x,z)=>{
    const p=bvLocalToLonLat(x,z);
    for(const t of tiles){
      const [E,N]=bvUtm(p.lon,p.lat,t.zone),ix=Math.floor((E-t.origin[0])/t.res[0])-t.left,iy=Math.floor((N-t.origin[1])/t.res[1])-t.top;
      if(ix<0||iy<0||ix>=t.width||iy>=t.height)continue;
      const v=t.data[iy*t.width+ix];if(Number.isFinite(v)&&(t.nodata===null||v!==t.nodata))return v;
    }
    return null;
  };
  const {nx,nz,x0,z0,res}=FX,N=nx*nz,grid=new Float32Array(N);let min=Infinity,covered=0;
  // Require real DEM values throughout the playable OSM resort polygon; never silently fake missing terrain.
  for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){
    const x=x0+i*res,z=z0+j*res,k=j*nx+i;
    if(!bvPointInPoly(x,z,BOUNDARY))continue;
    const h=sample(x,z);if(h===null)throw new Error('The 1-meter DEM does not fully cover the playable resort boundary');
    grid[k]=h;min=Math.min(min,h);covered++;
  }
  if(!covered||!Number.isFinite(min))throw new Error('No usable 1-meter elevations found inside the resort');
  // Outside the playable boundary is only a presentation margin; extend the edge with the existing low-relief fallback.
  for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){
    const k=j*nx+i,x=x0+i*res,z=z0+j*res;
    if(bvPointInPoly(x,z,BOUNDARY))grid[k]-=min;
    else {const h=sample(x,z);grid[k]=h===null?Math.max(0,terrainRaw(x,z)-4):h-min;}
  }
  window.BEAR_DEM_STATUS='USGS 1-meter DEM loaded for Bear Valley ('+covered.toLocaleString()+' terrain samples; elevations referenced to the local minimum).';
  return {grid,baseElevation:min};
}
window.loadBearValleyUSGS1m=loadBearValleyUSGS1m;
