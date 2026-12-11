import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {clone as skeletonClone} from 'three/addons/utils/SkeletonUtils.js';
import {ASSET_SOURCE,localAsset,REQUIRED_CLIPS} from './human-assets.js';
import {loadCaptureLibrary,retargetCapture} from './mocap-retarget.js';
const loader=new GLTFLoader(), cache=new Map();
let customManifest;
async function customMotion(fighter){
 const id=fighter.model.split('/').pop().replace(/\.glb$/,'');
 customManifest??=fetch('./assets/mocap/manifest.json').then(r=>r.ok?r.json():[]).catch(()=>[]);
 const list=await customManifest;
 if(!Array.isArray(list)||!list.includes(id))return null;
 return loader.loadAsync('./assets/mocap/'+id+'.glb').catch(error=>{console.warn('Optional capture unavailable',id,error);return null;});
}
const v=()=>new T.Vector3();
const q=()=>new T.Quaternion();
/** Resolve common Rocketbox/Mixamo lower-limb aliases without relying on mesh names. */
function findLegs(object){
 const bones=[];object.traverse(o=>{if(o.isBone)bones.push(o);});
 const normalize=name=>name.toLowerCase().replace(/[^a-z0-9]/g,'');
 const find=(side,terms)=>bones.find(b=>{const n=normalize(b.name);return terms.some(term=>n.endsWith(side+term)||n.endsWith((side==='l'?'left':'right')+term)||n.endsWith(term+side));});
 return ['l','r'].map(side=>({hip:find(side,['thigh','upleg','upperleg']),knee:find(side,['calf','leg','lowerleg','shin']),foot:find(side,['foot','ankle']),lock:null})).filter(l=>l.hip&&l.knee&&l.foot&&l.hip!==l.knee&&l.knee!==l.foot);
}
/** Rotate one joint toward a target using world-space CCD, preserving its local hierarchy. */
function aim(joint,foot,target,weight){
 const origin=joint.getWorldPosition(v()),from=foot.getWorldPosition(v()).sub(origin),to=target.clone().sub(origin);
 if(from.lengthSq()<1e-7||to.lengthSq()<1e-7)return;
 const delta=q().setFromUnitVectors(from.normalize(),to.normalize());
 const world=joint.getWorldQuaternion(q()),parent=joint.parent?.getWorldQuaternion(q())||q();
 const desired=parent.invert().multiply(delta.multiply(world));
 joint.quaternion.slerp(desired,weight);joint.updateMatrixWorld(true);
}
/** Ground-contact correction; feet lock only during low, planted phases.
 * Animated kicks and airborne frames are intentionally left untouched. */
function groundFeet(actor,p){
 if(p.attack||p.hit||p.hp<=0||p.y>.04){for(const l of actor.legs)l.lock=null;return;}
 actor.wrapper.updateWorldMatrix(true,true);
 const positions=actor.legs.map(l=>l.foot.getWorldPosition(v()));
 if(!positions.length)return;
 const base=actor.wrapper.getWorldPosition(v()).y;
 if(actor.floorOffset===null)actor.floorOffset=Math.max(.015,Math.min(.22,...positions.map(x=>x.y-base)));
 const floor=base+actor.floorOffset;
 actor.legs.forEach((l,i)=>{
  const current=positions[i],height=current.y-floor;
  if(height>.09){l.lock=null;return;}
  if(!l.lock||l.lock.distanceTo(current)>.25)l.lock=new T.Vector3(current.x,floor,current.z);
  const target=l.lock.clone();target.y=floor;
  actor.savedPose.push([l.hip,l.hip.quaternion.clone()],[l.knee,l.knee.quaternion.clone()]);
  for(let n=0;n<3;n++){aim(l.knee,l.foot,target,.65);aim(l.hip,l.foot,target,.55);}
 });
}
function load(path){
 if(!cache.has(path)){
  const promise=Promise.race([loader.loadAsync(localAsset(path)),new Promise((_,reject)=>setTimeout(()=>reject(Error('Local human asset timed out: '+path)),10000))]);
  cache.set(path,promise);promise.catch(()=>cache.delete(path));
 }
 return cache.get(path);
}
/** Clone a fresh skeleton and independent materials. Shared geometry is retained in the cache. */
export async function createHuman(fighter,{experimental=false}={}){
 const [model,animation,capture,recordings]=await Promise.all([load(fighter.model),load('anims/anims_'+fighter.gender+'.glb'),experimental?customMotion(fighter):Promise.resolve(null),experimental?loadCaptureLibrary():Promise.resolve([])]);
 const object=skeletonClone(model.scene);object.updateMatrixWorld(true);
 const nodes=new Set();let skins=0;
 object.traverse(o=>{nodes.add(o.name);if(o.isSkinnedMesh)skins++;if(o.isMesh){o.castShadow=true;o.receiveShadow=false;o.frustumCulled=false;o.material=Array.isArray(o.material)?o.material.map(m=>m.clone()):o.material.clone();for(const material of Array.isArray(o.material)?o.material:[o.material]){const name=(material.name+' '+o.name).toLowerCase();if(/cloth|shirt|jacket|pants|trouser|uniform|suit|vest|robe/.test(name)&&!/skin|face|hair|eye/.test(name)){material.roughness=.88;material.metalness=0;material.color?.lerp(new T.Color(fighter.color),.18);}}}});
 if(!skins)throw Error('Human mesh has no skeleton');
 const bounds=new T.Box3().setFromObject(object,true),size=bounds.getSize(new T.Vector3());
 if(!Number.isFinite(size.y)||size.y<.01)throw Error('Invalid human bounds');
 // Preserve proportions, normalize only overall scale. Game units use 2.22 as fighter height.
 const wrapper=new T.Group(), scale=2.22/size.y;object.scale.multiplyScalar(scale);object.position.y-=bounds.min.y*scale;wrapper.add(object);
 const mixer=new T.AnimationMixer(object),clips=new Map();
 for(const clip of [...animation.animations,...(capture?.animations||[])]){
   // Ignore tracks not present in this rig instead of creating a wall of binding warnings.
   const tracks=clip.tracks.filter(t=>{try{return nodes.has(T.PropertyBinding.parseTrackName(t.name).nodeName);}catch{return false;}});
   if(tracks.length<clip.tracks.length*.80)continue;
   clips.set(clip.name,mixer.clipAction(new T.AnimationClip(clip.name,clip.duration,tracks)));
 }
 for(const name of REQUIRED_CLIPS)if(!clips.has(name))throw Error('Missing compatible animation: '+name);
 const recorded=new Map();
 // Per-character style selection keeps the captured movement category aligned with the input.
 const choices={
  Ronin:{punch:'quick_jab',kick:'front_kick',heavy:'power_burst',special:'side_kick'},
  Titan:{punch:'light_punch',heavy:'power_burst'},
  Viper:{punch:'quick_jab',kick:'snap_kick',special:'side_kick'},
  Phantom:{punch:'light_punch',heavy:'quick_jab'},
  Blaze:{punch:'quick_jab',kick:'snap_kick',heavy:'power_burst',special:'front_kick'},
  Atlas:{heavy:'power_burst'},
  Frost:{punch:'light_punch',kick:'front_kick',special:'side_kick'},
  Raven:{punch:'quick_jab',kick:'front_kick',heavy:'power_burst',special:'side_kick'}
 };
 for(const [move,name] of Object.entries(choices[fighter.name]||{})){
  const entry=recordings.find(r=>r.name===name);
  if(!entry)continue;
  try{const {clip,contact}=retargetCapture(entry,object);clips.set(clip.name,mixer.clipAction(clip));recorded.set(move,{name:clip.name,contact});}
  catch(error){console.warn('Capture rig fallback:',fighter.name,name,error.message);}
 }
 const result={wrapper,object,mixer,clips,recorded,experimental,legs:experimental?findLegs(object):[],floorOffset:null,savedPose:[],current:null,signature:'',lastAttackTime:-1,lastY:0,landing:0,dispose(){
   mixer.stopAllAction();mixer.uncacheRoot(object);wrapper.removeFromParent();
   object.traverse(o=>{if(o.isMesh)for(const m of Array.isArray(o.material)?o.material:[o.material])m.dispose();});
 }};
 return result;
}
const attackNames={punch:'jab',kick:'kick_front',heavy:'cross',special:'kick_round'};
/** Play attacks once at game-clock speed; locomotion loops; knockouts stay on their final frame. */
export function animateHuman(actor,p,dt){
 const moving=Math.hypot(p.mx,p.mz)>.1,forward=p.mx*Math.sin(p.face)+p.mz*Math.cos(p.face);
 const speed=Math.hypot(p.mx,p.mz),air=p.y>.025,lateral=p.mx*Math.cos(p.face)-p.mz*Math.sin(p.face);
 // Undo last frame's procedural correction before evaluating animation tracks.
 for(const [bone,rotation] of actor.savedPose)bone.quaternion.copy(rotation);
 actor.savedPose.length=0;
 if(actor.lastY>.025&&!air)actor.landing=.15;
 actor.landing=Math.max(0,actor.landing-dt);actor.lastY=p.y;
 let name,loop=false,rate=1,fade=.10,reverse=false,capturedTime=null;
 if(p.hp<=0){name='ko';fade=.09;}
 else if(p.attack){
  const capture=actor.recorded.get(p.attack);
  name=capture?.name||attackNames[p.attack];fade=.055;
  const length=actor.clips.get(name).getClip().duration;
  rate=length/Math.max(.1,p.duration);
  if(capture){
   // Warp the estimated recorded contact to the simulation's fixed contact phase.
   const hitPhase={punch:.14/.42,kick:.26/.60,heavy:.22/.60,special:.32/.80}[p.attack];
   const progress=T.MathUtils.clamp(p.at/Math.max(.1,p.duration),0,1);
   const contact=T.MathUtils.clamp(capture.contact,.1,.9);
   const phase=progress<=hitPhase?progress/hitPhase*contact:contact+(progress-hitPhase)/(1-hitPhase)*(1-contact);
   capturedTime=phase*length;rate=0;
  }
 }
 else if(p.hit){name=p.hitKind==='block'?'block':'hit_head';fade=.045;rate=p.hitKind==='special'?1.15:p.hitKind==='heavy'?1.5:2.1;}
 else if(p.guard){name='block';fade=.08;rate=1.8;}
 else if(air){name=p.vy>2.5?'jump_start':'jump_loop';loop=name==='jump_loop';rate=1.3;}
 else if(actor.landing){name='jump_land';rate=2;}
 else if(moving){const side=Math.abs(lateral)>Math.abs(forward)*1.2;
  const sideClip=side?[...actor.clips.keys()].find(n=>new RegExp('(?:strafe|sidestep|side_step).*'+(lateral>0?'right|(?:right).*(?:strafe|sidestep)':'left|(?:left).*(?:strafe|sidestep)'),'i').test(n)):null;
  name=sideClip||'walk';loop=true;reverse=!sideClip&&forward<-.15;rate=(reverse?-1:1)*Math.max(.75,Math.min(2.0,speed*(side?1.15:1.5)));}
 else{name='guard';loop=true;}
 const action=actor.clips.get(name)||actor.clips.get('guard');
 const signature=name+(reverse?':reverse':'');
 const restart=p.attack&&p.at+.06<actor.lastAttackTime;
 if(actor.signature!==signature||restart){
  const previous=actor.current;action.reset();action.enabled=true;action.setEffectiveWeight(1);action.setEffectiveTimeScale(rate);
  action.setLoop(loop?T.LoopRepeat:T.LoopOnce,loop?Infinity:1);action.clampWhenFinished=!loop;
  if(reverse)action.time=Math.max(0,action.getClip().duration-.001);
  if(p.attack)action.time=capturedTime??Math.min(action.getClip().duration,Math.max(0,p.at*rate));
  action.play();if(previous&&previous!==action)previous.crossFadeTo(action,fade,false);
  actor.current=action;actor.signature=signature;
 }else action.setEffectiveTimeScale(rate);
 actor.lastAttackTime=p.attack?p.at:-1;
 if(capturedTime!==null)action.time=capturedTime;
 actor.mixer.update(dt);
 // Keep attack playback on the authoritative clock, including during a replay.
 if(p.attack&&actor.current&&capturedTime===null){const desired=Math.min(actor.current.getClip().duration,p.at*Math.abs(rate));if(Math.abs(actor.current.time-desired)>.09){actor.current.time=desired;actor.mixer.update(0);}}
 actor.wrapper.rotation.y=T.MathUtils.lerp(actor.wrapper.rotation.y,moving&&!p.attack&&!p.hit&&!p.guard?T.MathUtils.clamp(lateral*.32,-.32,.32):0,1-Math.exp(-dt*12));
 if(actor.experimental)groundFeet(actor,p);
}
