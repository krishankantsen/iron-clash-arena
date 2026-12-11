import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {fighters,stages} from './config.js';
/** Renderer owns all visuals; the simulation never depends on loaded assets. */
export function createGraphics(canvas){
const scene=new T.Scene(), camera=new T.PerspectiveCamera(42,innerWidth/innerHeight,.1,100);
const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.14;renderer.outputColorSpace=T.SRGBColorSpace;
const hemi=new T.HemisphereLight(0xd5e1ff,0x514035,1.8);scene.add(hemi);
function light(color,intensity,x,y,z){let l=new T.DirectionalLight(color,intensity);l.position.set(x,y,z);scene.add(l);return l}
const key=light(0xffd6b3,3.4,-5,8,6),rim=light(0x689cff,3.1,5,4,-5);key.castShadow=true;Object.assign(key.shadow.camera,{left:-10,right:10,top:8,bottom:-8});key.shadow.bias=-.0003;key.shadow.normalBias=.025;
function resize(){camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);}
function quality(high){renderer.setPixelRatio(Math.min(devicePixelRatio,high?1.8:1));key.shadow.mapSize.set(high?2048:512,high?2048:512);key.shadow.map?.dispose();key.shadow.map=null;resize();}
quality(true);addEventListener('resize',resize);
const mat=(color,metalness=.06,roughness=.68)=>new T.MeshStandardMaterial({color,metalness,roughness});
function group(parent,x=0,y=0,z=0){let g=new T.Group();g.position.set(x,y,z);parent.add(g);return g}
function mesh(parent,geo,m,x=0,y=0,z=0){let o=new T.Mesh(geo,m);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o}
const box=(p,m,w,h,d,x,y,z)=>mesh(p,new T.BoxGeometry(w,h,d),m,x,y,z);
const oval=(p,m,x,y,z,a,b,c)=>{let o=mesh(p,new T.SphereGeometry(1,24,16),m,x,y,z);o.scale.set(a,b,c);return o};
function dispose(root){root.removeFromParent();root.traverse(o=>{o.geometry?.dispose();if(o.material){for(let m of Array.isArray(o.material)?o.material:[o.material])m.dispose();}});}
function grain(){let c=document.createElement('canvas');c.width=c.height=128;let ctx=c.getContext('2d'),im=ctx.createImageData(128,128);let seed=27;for(let i=0;i<im.data.length;i+=4){seed=(seed*1664525+1013904223)>>>0;let v=170+(seed%80);im.data[i]=im.data[i+1]=im.data[i+2]=v;im.data[i+3]=255;}ctx.putImageData(im,0,0);let t=new T.CanvasTexture(c);t.wrapS=t.wrapT=T.RepeatWrapping;return t;}const texture=grain();
let stageRoot,stageId=-1,models=[],ids=[];
function arena(i){if(i===stageId)return;stageId=i;if(stageRoot)dispose(stageRoot);stageRoot=group(scene);let s=stages[i];scene.background=new T.Color(s.bg);scene.fog=new T.FogExp2(s.bg,.034);key.color.setHex(s.key);rim.color.setHex(s.rim);
let ground=mat(s.ground,.34,.72);ground.bumpMap=texture;ground.bumpScale=.045;const plane=mesh(stageRoot,new T.PlaneGeometry(100,100),ground,0,-.12,0);plane.rotation.x=-Math.PI/2;
let tile=mat(s.ground,.32,.65),tile2=mat(new T.Color(s.ground).multiplyScalar(.78),.18,.83);tile.bumpMap=tile2.bumpMap=texture;tile.bumpScale=tile2.bumpScale=.025;
for(let x=-8;x<=8;x++)for(let z=-4;z<=4;z++){let o=box(stageRoot,(x+z)%2?tile:tile2,.985,.12,.985,x,-.06,z);o.castShadow=false;}
let glow=new T.MeshBasicMaterial({color:s.glow}),steel=mat(i===2?0x7a6550:0x293443,.53,.46),dark=mat(i===2?0x574b3d:0x151d2b,.3,.75);
let ring=mesh(stageRoot,new T.RingGeometry(6.1,6.15,96),glow,0,.012,0);ring.rotation.x=-Math.PI/2;
for(let j=-7;j<=7;j++){let x=j*2.2;if(i===2){mesh(stageRoot,new T.CylinderGeometry(.37,.51,5,20),steel,x,2.4,-6);box(stageRoot,dark,1.2,.25,1.2,x,5,-6);}else if(i===0){box(stageRoot,steel,1.1,4.8,1,x,2.4,-6);box(stageRoot,glow,.075,1.9,.08,x,2.65,-5.46);}else{let h=2+(Math.abs(j*37)%9);box(stageRoot,dark,1.8,h,2,x,h/2,-10);for(let k=1;k<h;k++)if((j+k)%3===0)box(stageRoot,glow,.35,.1,.05,x,k,-8.98);}}
box(stageRoot,steel,35,.32,.75,0,i===2?5.25:1,-5.5);
for(let j=-1;j<=1;j++){let l=new T.PointLight(s.glow,18,8);l.position.set(j*5,2,-4.4);stageRoot.add(l);}
}
const loader=new GLTFLoader();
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
let model={root,b,arms,legs,external:null,dead:false};
if(d.model)loader.load(d.model,gltf=>{if(model.dead){dispose(gltf.scene);return;}let obj=gltf.scene;let bounds=new T.Box3().setFromObject(obj),size=bounds.getSize(new T.Vector3());if(size.y<.001)return;obj.scale.multiplyScalar(2.22/size.y);bounds.setFromObject(obj);obj.position.y-=bounds.min.y;obj.rotation.y=d.rotation||0;obj.traverse(o=>{if(o.isMesh){o.castShadow=o.receiveShadow=true;}});root.add(obj);let mixer=new T.AnimationMixer(obj),clips=new Map(gltf.animations.map(c=>[c.name.toLowerCase(),mixer.clipAction(c)]));if(!clips.has('idle')){root.remove(obj);dispose(obj);return;}model.external={obj,mixer,clips,current:null};},undefined,()=>{/* Fallback remains available. */});
return model;}
function pair(next){if(ids.join()===next.join())return;models.forEach(m=>{m.dead=true;dispose(m.root)});models=next.map(build);ids=next.slice();}
const sparks=[];let sm=new T.MeshBasicMaterial({color:0xffc16f});for(let i=0;i<32;i++){let o=mesh(scene,new T.SphereGeometry(.038,6,5),sm);o.visible=false;sparks.push({o,v:new T.Vector3(),life:0});}
let shake=0,lastHit=0;
function pose(m,p,t,dt){m.root.position.set(p.x,p.y,p.z);m.root.rotation.y=p.face;m.root.rotation.z=p.hp<=0?-1.45:0;if(!p.hp)m.root.position.y=.4;
let moving=Math.hypot(p.mx,p.mz)>.1,clip=!p.hp?'knockout':p.attack|| (p.hit?'hit':p.guard?'guard':moving?'walk':'idle');
let ext=m.external,action=ext?.clips.get(clip);m.b.visible=!action;if(ext){ext.obj.visible=!!action;if(action){if(ext.current!==action){ext.current?.fadeOut(.12);action.reset().fadeIn(.12).play();ext.current=action;}ext.mixer.update(dt);}}
let w=moving?Math.sin(t*13):0;m.b.position.y=1.13+Math.abs(w)*.035+Math.sin(t*3)*.012;m.b.rotation.set(p.hit?-.13:0,0,p.hit?.07:0);for(let i=0;i<2;i++){let [a,e]=m.arms[i],[h,k]=m.legs[i];a.rotation.set(-.85+w*.12*(i?1:-1),0,i?-.17:.17);e.rotation.x=-1.4;h.rotation.x=w*.47*(i?1:-1);k.rotation.x=Math.max(0,-h.rotation.x*.8);}if(p.guard)for(let [a,e] of m.arms){a.rotation.x=-1.55;e.rotation.x=-1.5;}
if(p.attack){let f=Math.sin(Math.min(1,p.at/p.duration)*Math.PI);if(p.attack==='kick'||p.attack==='special'){m.legs[1][0].rotation.x=-f*1.95;m.legs[1][1].rotation.x=.2*(1-f);m.b.rotation.y=f*(p.attack==='special'?.62:.22);}else{let [a,e]=m.arms[p.attack==='heavy'?1:0];a.rotation.x=-.8-f*.86;e.rotation.x=-1.4*(1-f);m.b.rotation.y=f*.4;}}}
camera.position.set(0,3,9);
function render(state,dt,t,menu){arena(state.arena);pair(state.ids);if(state.hits!==lastHit){if(state.hits>lastHit){shake=.18;for(let p of sparks){p.life=.23+Math.random()*.23;p.o.position.set(...state.impact);p.v.set((Math.random()-.5)*8,Math.random()*5,(Math.random()-.5)*6);p.o.visible=true;}}lastHit=state.hits;}for(let p of sparks)if(p.life>0){p.life-=dt;p.o.position.addScaledVector(p.v,dt);p.v.y-=dt*9;p.o.visible=p.life>0;}
models.forEach((m,i)=>pose(m,state.p[i],t,dt));const [a,b]=state.p,mid=(a.x+b.x)/2,z=(a.z+b.z)/2;shake=Math.max(0,shake-dt);let target=menu?new T.Vector3(-1.5,2.7,7.8):new T.Vector3(mid+(Math.random()-.5)*shake,3.1,Math.max(7.8,Math.abs(a.x-b.x)*1.18+4.5)*(innerWidth/innerHeight<1.1?1.4:1)+z*.4);camera.position.lerp(target,.09);camera.lookAt(menu?-1.5:mid,1.28,z);renderer.render(scene,camera);}
return {render,quality};}
