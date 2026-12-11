import * as T from 'three';
import {RGBELoader} from 'three/addons/loaders/RGBELoader.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {createHuman,animateHuman} from './human-animation.js';
import {fighters,stages} from './config.js';
/** Renderer owns all visuals; the simulation never depends on loaded assets. */
export function createGraphics(canvas,{experimental=false}={}){
const scene=new T.Scene(), camera=new T.PerspectiveCamera(42,innerWidth/innerHeight,.1,100);
const renderer=new T.WebGLRenderer({canvas,antialias:false,powerPreference:'high-performance'});
renderer.shadowMap.enabled=false;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.14;renderer.outputColorSpace=T.SRGBColorSpace;
// Prefilter real HDR lighting once per stage; a local studio probe keeps offline builds usable.
let pmrem=null,fallback=null,disposed=false,highQuality=false;
function ensureProbe(){if(!pmrem){pmrem=new T.PMREMGenerator(renderer);const roomProbe=new RoomEnvironment();try{fallback=pmrem.fromScene(roomProbe,.04);}finally{roomProbe.dispose?.();}}return fallback;}
const environments=new Map(),hdrNames=['industrial_workshop_foundry','hotel_rooftop_balcony','courtyard'];
let environmentTicket=0;
function environment(i){
 const ticket=++environmentTicket;if(!highQuality||disposed){scene.environment=null;return;}try{scene.environment=ensureProbe().texture;}catch(error){console.warn('HDR probe unavailable',error);return;}scene.environmentIntensity=.7;
 if(!environments.has(i)){
  const load=new RGBELoader().loadAsync('./assets/hdr/'+hdrNames[i]+'.hdr').then(hdr=>{
   if(disposed){hdr.dispose();throw Error('Renderer disposed');}const probe=pmrem.fromEquirectangular(hdr);hdr.dispose();return probe;
  });environments.set(i,load);load.catch(()=>environments.delete(i));
 }
 environments.get(i).then(probe=>{if(!disposed&&ticket===environmentTicket&&highQuality){scene.environment=probe.texture;scene.environmentIntensity=.85;}}).catch(()=>{});
}
const hemi=new T.HemisphereLight(0xd5e1ff,0x514035,1.65);scene.add(hemi);
function light(color,intensity,x,y,z){let l=new T.DirectionalLight(color,intensity);l.position.set(x,y,z);scene.add(l);return l}
const key=light(0xffd6b3,2.5,-5,8,6),rim=light(0x689cff,1.7,5,4,-5);key.castShadow=true;Object.assign(key.shadow.camera,{left:-10,right:10,top:8,bottom:-8});key.shadow.bias=-.0003;key.shadow.normalBias=.025;
function resize(){camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);}
function quality(high){highQuality=!!high;renderer.shadowMap.enabled=highQuality;renderer.setPixelRatio(Math.min(devicePixelRatio||1,high?1.5:1));key.shadow.mapSize.set(high?1024:512,high?1024:512);key.shadow.map?.dispose();key.shadow.map=null;resize();if(stageId>=0)environment(stageId);}
function initialQuality(){renderer.setPixelRatio(Math.min(devicePixelRatio||1,1));resize();}initialQuality();addEventListener('resize',resize);
const mat=(color,metalness=.06,roughness=.68)=>new T.MeshStandardMaterial({color,metalness,roughness});
function group(parent,x=0,y=0,z=0){let g=new T.Group();g.position.set(x,y,z);parent.add(g);return g}
function mesh(parent,geo,m,x=0,y=0,z=0){let o=new T.Mesh(geo,m);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o}
const box=(p,m,w,h,d,x,y,z)=>mesh(p,new T.BoxGeometry(w,h,d),m,x,y,z);
const oval=(p,m,x,y,z,a,b,c)=>{let o=mesh(p,new T.SphereGeometry(1,24,16),m,x,y,z);o.scale.set(a,b,c);return o};
function dispose(root){root.removeFromParent();root.traverse(o=>{o.geometry?.dispose();if(o.material){for(let m of Array.isArray(o.material)?o.material:[o.material])m.dispose();}});}
function grain(){let c=document.createElement('canvas');c.width=c.height=128;let ctx=c.getContext('2d'),im=ctx.createImageData(128,128);let seed=27;for(let i=0;i<im.data.length;i+=4){seed=(seed*1664525+1013904223)>>>0;let v=170+(seed%80);im.data[i]=im.data[i+1]=im.data[i+2]=v;im.data[i+3]=255;}ctx.putImageData(im,0,0);let t=new T.CanvasTexture(c);t.wrapS=t.wrapT=T.RepeatWrapping;return t;}const texture=grain();
let stageRoot,stageId=-1,models=[],ids=[];
/** Batch static geometry by material: hundreds of decorative objects become a handful
 * of draw calls. Keep lights and instanced floor meshes untouched. */
function batchStage(root){
 root.updateMatrixWorld(true);const batches=new Map();
 for(const object of root.children){
  if(!object.isMesh||object.isInstancedMesh||Array.isArray(object.material))continue;
  const key=object.material.uuid;if(!batches.has(key))batches.set(key,[]);
  batches.get(key).push(object);
 }
 for(const objects of batches.values()){
  if(objects.length<2)continue;
  const geos=objects.map(o=>o.geometry.clone().applyMatrix4(o.matrixWorld));let combined;
  try{combined=mergeGeometries(geos,false);}catch{}finally{geos.forEach(g=>g.dispose());}
  if(!combined)continue;
  const result=new T.Mesh(combined,objects[0].material);result.receiveShadow=true;result.castShadow=false;
  root.add(result);for(const o of objects){o.removeFromParent();o.geometry.dispose();}
 }
}
const shadowCanvas=document.createElement('canvas');shadowCanvas.width=shadowCanvas.height=64;
const shadowCtx=shadowCanvas.getContext('2d'),shadowGradient=shadowCtx.createRadialGradient(32,32,3,32,32,32);
shadowGradient.addColorStop(0,'rgba(0,0,0,.65)');shadowGradient.addColorStop(.5,'rgba(0,0,0,.3)');shadowGradient.addColorStop(1,'rgba(0,0,0,0)');shadowCtx.fillStyle=shadowGradient;shadowCtx.fillRect(0,0,64,64);
const shadowTexture=new T.CanvasTexture(shadowCanvas);

function arena(i){if(i===stageId)return;stageId=i;if(stageRoot)dispose(stageRoot);stageRoot=group(scene);let s=stages[i];scene.background=new T.Color(s.bg);scene.fog=new T.FogExp2(s.bg,.034);key.color.setHex(s.key);rim.color.setHex(s.rim);environment(i);
let ground=mat(s.ground,.34,.72);ground.bumpMap=texture;ground.bumpScale=.045;const plane=mesh(stageRoot,new T.PlaneGeometry(100,100),ground,0,-.12,0);plane.rotation.x=-Math.PI/2;
let tile=mat(s.ground,.32,.65),tile2=mat(new T.Color(s.ground).multiplyScalar(.78),.18,.83);tile.bumpMap=tile2.bumpMap=texture;tile.bumpScale=tile2.bumpScale=.025;
const tileGeometry=new T.BoxGeometry(.985,.12,.985),matrix=new T.Matrix4();for(let parity=0;parity<2;parity++){const inst=new T.InstancedMesh(tileGeometry,parity?tile:tile2,77);let n=0;for(let x=-8;x<=8;x++)for(let z=-4;z<=4;z++)if(Math.abs(x+z)%2===parity){matrix.makeTranslation(x,-.06,z);inst.setMatrixAt(n++,matrix);}inst.count=n;inst.receiveShadow=true;stageRoot.add(inst);}
let glow=new T.MeshBasicMaterial({color:s.glow}),steel=mat(i===2?0x7a6550:0x293443,.53,.46),dark=mat(i===2?0x574b3d:0x151d2b,.3,.75);
let ring=mesh(stageRoot,new T.RingGeometry(6.1,6.15,96),glow,0,.012,0);ring.rotation.x=-Math.PI/2;
for(let j=-7;j<=7;j++){let x=j*2.2;if(i===2){mesh(stageRoot,new T.CylinderGeometry(.37,.51,5,20),steel,x,2.4,-6);box(stageRoot,dark,1.2,.25,1.2,x,5,-6);}else if(i===0){box(stageRoot,steel,1.1,4.8,1,x,2.4,-6);box(stageRoot,glow,.075,1.9,.08,x,2.65,-5.46);}else{let h=2+(Math.abs(j*37)%9);box(stageRoot,dark,1.8,h,2,x,h/2,-10);for(let k=1;k<h;k++)if((j+k)%3===0)box(stageRoot,glow,.35,.1,.05,x,k,-8.98);}}
box(stageRoot,steel,35,.32,.75,0,i===2?5.25:1,-5.5);
// Layered scene silhouettes, structural detail and practical lights.
if(i===0){
 for(let j=-3;j<=3;j++){const x=j*4.5;box(stageRoot,steel,.22,5,.22,x,2.5,-4.9);box(stageRoot,steel,4.5,.18,.24,x,4.95,-4.9);box(stageRoot,dark,3.5,1.3,.18,x,1,-5.4);for(let k=0;k<4;k++)box(stageRoot,steel,3.2,.035,.06,x,.55+k*.27,-5.27);}
 for(let j=-2;j<=2;j++){box(stageRoot,steel,2.6,.16,.8,j*5,5.4,-3.7);box(stageRoot,glow,2.2,.07,.35,j*5,5.28,-3.7);}
}else if(i===1){
 for(let j=-10;j<=10;j++){const h=4+(Math.abs(j*17)%11),x=j*2.8;box(stageRoot,dark,2.35,h,2.7,x,h/2,-17);for(let k=1;k<h;k+=2)for(let w=-1;w<=1;w++)if((j+k+w)%3)box(stageRoot,glow,.12,.18,.035,x+w*.65,k,-15.62);}
 for(let j=-7;j<=7;j++){box(stageRoot,steel,.12,1.1,.14,j*2,.55,-4.7);}box(stageRoot,steel,30,.12,.12,0,1.12,-4.7);
}else{
 for(let j=-3;j<=3;j++){const x=j*4.6;box(stageRoot,dark,4.4,.25,2,x,4.9,-6);box(stageRoot,steel,4.3,.22,2.45,x,5.2,-6);box(stageRoot,dark,3.8,.18,2.9,x,5.42,-6);for(let k=0;k<3;k++)box(stageRoot,steel,1.15+k*.4,.16,.95+k*.25,x,.08+k*.12,-5.25);}
}
for(let j=-1;j<=1;j++){let l=new T.PointLight(s.glow,9,8);l.position.set(j*5,2,-4.4);stageRoot.add(l);}batchStage(stageRoot);
}
// Human assets are loaded lazily and cached by human-animation.js.
/** Anatomical fallback with tapered limbs, textured clothing and physically based materials. */
function build(id){let d=fighters[id],root=group(scene),b=group(root,0,1.13,0),skin=mat(d.skin,0,.75),cloth=mat(0x272a31,0,.91),armor=mat(d.color,.32,.41),black=mat(0x161820,.08,.83),trim=mat(0xb6a080,.56,.48);cloth.bumpMap=texture;cloth.bumpScale=.024;armor.bumpMap=texture;armor.bumpScale=.009;
let bulk=d.hp>110?1.15:d.hp<96?.93:1;b.scale.x=bulk;
oval(b,cloth,0,.25,0,.33,.42,.22);oval(b,armor,0,.45,0,.36,.25,.235);oval(b,armor,-.15,.42,.09,.22,.19,.17);oval(b,armor,.15,.42,.09,.22,.19,.17);
for(let j=0;j<3;j++)oval(b,cloth,0,.24-j*.07,.205,.24-j*.025,.052,.035);
box(b,black,.52,.13,.42,0,-.04,0);box(b,trim,.17,.11,.07,0,-.04,.24);
oval(b,skin,0,.71,0,.102,.15,.10);let head=group(b,0,.91,0);oval(head,skin,0,.02,0,.18,.235,.168);oval(head,skin,0,-.09,.065,.142,.126,.12);oval(head,black,0,.134,-.022,.183,.125,.17);oval(head,skin,0,-.014,.16,.036,.066,.047);
for(let k of [-1,1]){oval(head,skin,k*.18,-.02,0,.037,.066,.046);oval(head,black,k*.072,.025,.151,.045,.016,.02);oval(head,mat(0xd0c9bd),k*.072,.017,.166,.023,.009,.008);oval(head,black,k*.072,.016,.173,.008,.008,.005);}
oval(head,black,0,-.105,.169,.055,.006,.006);
if([2,3,7].includes(id))oval(head,cloth,0,-.075,.09,.153,.072,.09);if([4,6].includes(id))box(head,armor,.33,.045,.06,0,.11,.145);
const arms=[],legs=[];for(let k of [-1,1]){let a=group(b,k*.35,.53,0);oval(a,armor,0,-.025,0,.16,.17,.18);oval(a,skin,0,-.20,0,.11,.21,.115);let e=group(a,0,-.37,0);oval(e,cloth,0,-.14,0,.105,.17,.112);oval(e,armor,0,-.25,0,.117,.14,.119);oval(e,black,0,-.35,.015,.115,.095,.11);box(e,trim,.18,.038,.19,0,-.21,0);arms.push([a,e]);let h=group(b,k*.16,-.04,0);oval(h,cloth,0,-.22,0,.143,.27,.155);let knee=group(h,0,-.48,0);oval(knee,armor,0,.01,.06,.126,.13,.12);oval(knee,cloth,0,-.20,0,.105,.24,.11);oval(knee,black,0,-.41,.075,.115,.10,.20);legs.push([h,knee]);}
const shadow=new T.Mesh(new T.PlaneGeometry(1.25,.85),new T.MeshBasicMaterial({map:shadowTexture,transparent:true,depthWrite:false,opacity:.9}));shadow.rotation.x=-Math.PI/2;scene.add(shadow);
let model={root,b,arms,legs,shadow,external:null,dead:false};
if(d.model)createHuman(d,{experimental}).then(human=>{
 if(model.dead){human.dispose();return;}
 root.add(human.wrapper);model.external=human;b.visible=false;
}).catch(error=>{if(!model.dead){console.error('Human asset failed:',d.name,error);model.failed=true;document.getElementById('assetStatus').textContent='Some human assets could not load; fallback characters are active.';}});
return model;}
function pair(next){if(ids.join()===next.join())return;models.forEach(m=>{m.dead=true;m.external?.dispose();dispose(m.shadow);dispose(m.root)});document.getElementById('assetStatus').textContent='Loading human fighters…';models=next.map(build);ids=next.slice();}
const sparks=[];let sm=new T.MeshBasicMaterial({color:0xffc16f});for(let i=0;i<32;i++){let o=mesh(scene,new T.SphereGeometry(.038,6,5),sm);o.visible=false;sparks.push({o,v:new T.Vector3(),life:0});}
let shake=0,lastHit=0,history=[],replay=null,previousPhase='',previousRound=0,previousIds='',sampleTime=0;
function pose(m,p,t,dt){
m.root.position.set(p.x,p.y,p.z);m.root.rotation.y=p.face;m.shadow.position.set(p.x,.018,p.z);m.shadow.rotation.z=-p.face;m.shadow.material.opacity=Math.max(.25,.9-p.y*.45);
const moving=Math.hypot(p.mx,p.mz)>.1;
if(m.external){m.root.rotation.z=T.MathUtils.lerp(m.root.rotation.z,p.hp>0&&p.hit&&p.hitKind!=='block'?-.035:0,1-Math.exp(-dt*14));m.b.visible=false;try{animateHuman(m.external,p,dt);return;}catch(error){console.warn('Fighter animation failed; using fallback',error);m.external.dispose();m.external=null;m.failed=true;m.b.visible=true;}}
m.root.rotation.z=p.hp<=0?-1.45:0;if(!p.hp)m.root.position.y=.4;m.b.visible=true;
let w=moving?Math.sin(t*13):0;m.b.position.y=1.13+Math.abs(w)*.035+Math.sin(t*3)*.012;m.b.rotation.set(p.hit?-.13:0,0,p.hit?.07:0);for(let i=0;i<2;i++){let [a,e]=m.arms[i],[h,k]=m.legs[i];a.rotation.set(-.85+w*.12*(i?1:-1),0,i?-.17:.17);e.rotation.x=-1.4;h.rotation.x=w*.47*(i?1:-1);k.rotation.x=Math.max(0,-h.rotation.x*.8);}if(p.guard)for(let [a,e] of m.arms){a.rotation.x=-1.55;e.rotation.x=-1.5;}
if(p.attack){let f=Math.sin(Math.min(1,p.at/p.duration)*Math.PI);if(p.attack==='kick'||p.attack==='special'){m.legs[1][0].rotation.x=-f*1.95;m.legs[1][1].rotation.x=.2*(1-f);m.b.rotation.y=f*(p.attack==='special'?.62:.22);}else{let [a,e]=m.arms[p.attack==='heavy'?1:0];a.rotation.x=-.8-f*.86;e.rotation.x=-1.4*(1-f);m.b.rotation.y=f*.4;}}}
camera.position.set(0,2.35,6.2);
/** Store the final 1.35 seconds of authoritative snapshots for a visual-only KO replay.
 * Replays never rewind the actual simulation, clock, scores or network messages. */
function replayState(state,dt,menu){
 const identity=state.ids.join(',')+':'+state.arena;
 if(menu||state.round!==previousRound||identity!==previousIds||state.phase==='intro'){history=[];replay=null;sampleTime=0;}
 previousRound=state.round;previousIds=identity;
 if(!menu&&state.phase==='fight'){
  sampleTime+=dt;
  if(!history.length||sampleTime-history[history.length-1].t>=1/30){
   history.push({t:sampleTime,state:structuredClone(state)});
   while(history.length>1&&sampleTime-history[0].t>1.35)history.shift();
  }
 }else if(!menu&&previousPhase==='fight'&&state.phase==='roundover'&&state.p.some(p=>p.hp<=0)&&history.length>1){
  sampleTime+=dt;history.push({t:sampleTime,state:structuredClone(state)});
  replay={frames:history.slice(),clock:history[0].t,hold:.55};lastHit=history[0].state.hits;history=[];
 }
 previousPhase=state.phase;
 if(!replay)return {state,active:false,dt};
 const rate=.38,frames=replay.frames,end=frames[frames.length-1].t;
 replay.clock=Math.min(end,replay.clock+dt*rate);
 if(replay.clock>=end){replay.hold-=dt;if(replay.hold<=0){replay=null;return {state,active:false,dt};}}
 let index=frames.findIndex(f=>f.t>=replay.clock);if(index<0)index=frames.length-1;
 const next=frames[index],prev=frames[Math.max(0,index-1)],ratio=next.t===prev.t?1:(replay.clock-prev.t)/(next.t-prev.t);
 const out=structuredClone(ratio>=1?next.state:prev.state);
 for(let i=0;i<2;i++){const a=prev.state.p[i],b=next.state.p[i],p=out.p[i];for(const k of ['x','y','z'])p[k]=T.MathUtils.lerp(a[k],b[k],ratio);if(a.attack&&a.attack===b.attack)p.at=T.MathUtils.lerp(a.at,b.at,ratio);}
 return {state:out,active:true,dt:dt*rate};
}
function render(state,dt,t,menu){const liveDt=dt;const view=replayState(state,dt,menu);state=view.state;dt=view.dt;arena(state.arena);pair(state.ids);if(state.hits!==lastHit){if(state.hits>lastHit){shake=.18;for(let p of sparks){p.life=.23+Math.random()*.23;p.o.position.set(...state.impact);p.v.set((Math.random()-.5)*8,Math.random()*5,(Math.random()-.5)*6);p.o.visible=true;}}lastHit=state.hits;}for(let p of sparks)if(p.life>0){p.life-=dt;p.o.position.addScaledVector(p.v,dt);p.v.y-=dt*9;p.o.visible=p.life>0;}
models.forEach((m,i)=>pose(m,state.p[i],t,dt));if(models.length===2&&models.every(m=>m.external))document.getElementById('assetStatus').textContent=models.some(m=>m.external.recorded.size)?'Experimental capture active / '+models.map(m=>m.external.recorded.size).join(' + ')+' captured attacks':'3D fighters ready / stable animations';const [a,b]=state.p,mid=(a.x+b.x)/2,z=(a.z+b.z)/2;shake=Math.max(0,shake-dt);let target=menu?new T.Vector3(-1.5,2.35,6.2):new T.Vector3(mid+(Math.random()-.5)*shake,2.25,z+Math.max(5.7,Math.hypot(a.x-b.x,a.z-b.z)*1.25+3.5)*(innerWidth/innerHeight<1.1?1.4:1));if(view.active){const angle=Math.sin(t*.7)*.35;target.set(mid+Math.sin(angle)*5.3,2.1,z+Math.cos(angle)*5.3);if(innerWidth/innerHeight<1.1)target.z+=1.5;}camera.position.lerp(target,1-Math.exp(-liveDt*(view.active?4:6)));camera.fov=T.MathUtils.lerp(camera.fov,view.active?36:42,1-Math.exp(-liveDt*5));camera.updateProjectionMatrix();camera.lookAt(menu?-1.5:mid,view.active?1.05:1.15,z);renderer.render(scene,camera);return view.active;}
return {render,quality,dispose(){disposed=true;environmentTicket++;removeEventListener('resize',resize);models.forEach(m=>{m.dead=true;m.external?.dispose();dispose(m.shadow);dispose(m.root);});if(stageRoot)dispose(stageRoot);fallback?.dispose();for(const promise of environments.values())promise.then(p=>p.dispose()).catch(()=>{});pmrem?.dispose();texture.dispose();shadowTexture.dispose();renderer.dispose();}};}
