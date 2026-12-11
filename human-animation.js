import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {clone as skeletonClone} from 'three/addons/utils/SkeletonUtils.js';
import {ASSET_SOURCE,localAsset,REQUIRED_CLIPS} from './human-assets.js';
const loader=new GLTFLoader(), cache=new Map();
function load(path){
 if(!cache.has(path)){
  const promise=loader.loadAsync(localAsset(path)).catch(()=>loader.loadAsync(ASSET_SOURCE+path));
  cache.set(path,promise);promise.catch(()=>cache.delete(path));
 }
 return cache.get(path);
}
/** Clone a fresh skeleton and independent materials. Shared geometry is retained in the cache. */
export async function createHuman(fighter){
 const [model,animation]=await Promise.all([load(fighter.model),load('anims/anims_'+fighter.gender+'.glb')]);
 const object=skeletonClone(model.scene);object.updateMatrixWorld(true);
 const nodes=new Set();let skins=0;
 object.traverse(o=>{nodes.add(o.name);if(o.isSkinnedMesh)skins++;if(o.isMesh){o.castShadow=true;o.receiveShadow=false;o.frustumCulled=false;o.material=Array.isArray(o.material)?o.material.map(m=>m.clone()):o.material.clone();}});
 if(!skins)throw Error('Human mesh has no skeleton');
 const bounds=new T.Box3().setFromObject(object,true),size=bounds.getSize(new T.Vector3());
 if(!Number.isFinite(size.y)||size.y<.01)throw Error('Invalid human bounds');
 // Preserve proportions, normalize only overall scale. Game units use 2.22 as fighter height.
 const wrapper=new T.Group(), scale=2.22/size.y;object.scale.multiplyScalar(scale);object.position.y-=bounds.min.y*scale;wrapper.add(object);
 const mixer=new T.AnimationMixer(object),clips=new Map();
 for(const clip of animation.animations){
   // Ignore tracks not present in this rig instead of creating a wall of binding warnings.
   const tracks=clip.tracks.filter(t=>{try{return nodes.has(T.PropertyBinding.parseTrackName(t.name).nodeName);}catch{return false;}});
   if(tracks.length<clip.tracks.length*.80)continue;
   clips.set(clip.name,mixer.clipAction(new T.AnimationClip(clip.name,clip.duration,tracks)));
 }
 for(const name of REQUIRED_CLIPS)if(!clips.has(name))throw Error('Missing compatible animation: '+name);
 const result={wrapper,object,mixer,clips,current:null,signature:'',lastAttackTime:-1,lastY:0,landing:0,dispose(){
   mixer.stopAllAction();mixer.uncacheRoot(object);wrapper.removeFromParent();
   object.traverse(o=>{if(o.isMesh)for(const m of Array.isArray(o.material)?o.material:[o.material])m.dispose();});
 }};
 return result;
}
const attackNames={punch:'jab',kick:'kick_front',heavy:'cross',special:'kick_round'};
/** Play attacks once at game-clock speed; locomotion loops; knockouts stay on their final frame. */
export function animateHuman(actor,p,dt){
 const moving=Math.hypot(p.mx,p.mz)>.1,forward=p.mx*Math.sin(p.face)+p.mz*Math.cos(p.face);
 const speed=Math.hypot(p.mx,p.mz),air=p.y>.025;
 if(actor.lastY>.025&&!air)actor.landing=.15;
 actor.landing=Math.max(0,actor.landing-dt);actor.lastY=p.y;
 let name,loop=false,rate=1,fade=.10,reverse=false;
 if(p.hp<=0){name='ko';fade=.09;}
 else if(p.attack){name=attackNames[p.attack];fade=.055;rate=actor.clips.get(name).getClip().duration/Math.max(.1,p.duration);}
 else if(p.hit){name='hit_head';fade=.055;rate=2.1;}
 else if(p.guard){name='block';fade=.08;rate=1.8;}
 else if(air){name=p.vy>2.5?'jump_start':'jump_loop';loop=name==='jump_loop';rate=1.3;}
 else if(actor.landing){name='jump_land';rate=2;}
 else if(moving){name='walk';loop=true;reverse=forward<-.15;rate=(reverse?-1:1)*Math.max(.8,Math.min(2.2,speed*1.5));}
 else{name='guard';loop=true;}
 const action=actor.clips.get(name)||actor.clips.get('guard');
 const signature=name+(reverse?':reverse':'');
 const restart=p.attack&&p.at+.06<actor.lastAttackTime;
 if(actor.signature!==signature||restart){
  const previous=actor.current;action.reset();action.enabled=true;action.setEffectiveWeight(1);action.setEffectiveTimeScale(rate);
  action.setLoop(loop?T.LoopRepeat:T.LoopOnce,loop?Infinity:1);action.clampWhenFinished=!loop;
  if(reverse)action.time=Math.max(0,action.getClip().duration-.001);
  if(p.attack)action.time=Math.min(action.getClip().duration,Math.max(0,p.at*rate));
  action.play();if(previous&&previous!==action)previous.crossFadeTo(action,fade,false);
  actor.current=action;actor.signature=signature;
 }else action.setEffectiveTimeScale(rate);
 actor.lastAttackTime=p.attack?p.at:-1;
 actor.mixer.update(dt);
}
