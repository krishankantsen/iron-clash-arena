import * as T from 'three';
import {BVHLoader} from 'three/addons/loaders/BVHLoader.js';

/** Original human capture, not the robot-policy data. Source clips are downloaded at build time.
 * The simulation owns translation, timing and damage; these tracks affect rendering only. */
const loader=new BVHLoader();
let library;
export function loadCaptureLibrary(){
 if(!library)library=fetch('./assets/capture/manifest.json').then(r=>r.ok?r.json():[]).then(async entries=>{
  if(!Array.isArray(entries))return [];
  return (await Promise.all(entries.map(async entry=>{
   try{const response=await fetch('./assets/capture/'+entry.file);if(!response.ok)throw Error('HTTP '+response.status);
    const motion=loader.parse(await response.text());return {...entry,motion};
   }catch(e){console.warn('Capture unavailable:',entry.name,e);return null;}
  }))).filter(Boolean);
 }).catch(()=>[]);
 return library;
}
const vec=()=>new T.Vector3(),quat=()=>new T.Quaternion();
const clean=name=>name.toLowerCase().replace(/[^a-z0-9]/g,'').replace(/^(mixamorig|bip0?1|biped|armature)/,'');
const center={hips:['hips','hip','pelvis'],spine:['spine','spine0','lowerback'],chest:['spine1','chest','upperback','spine2'],neck:['neck','neck1'],head:['head']};
const limbs={shoulder:['clavicle','collar','shoulder'],upperarm:['upperarm','arm','humerus'],forearm:['forearm','lowerarm','elbow'],hand:['hand','wrist'],thigh:['upleg','upperleg','thigh'],shin:['leg','lowerleg','calf','shin','knee'],foot:['foot','ankle'],toe:['toe','toebase']};
function semantic(bones){
 const map=new Map(),get=names=>bones.find(b=>names.includes(clean(b.name)));
 for(const [key,aliases] of Object.entries(center)){const b=get(aliases);if(b)map.set(key,b);}
 for(const side of ['left','right']){
  const short=side[0];for(const [key,aliases] of Object.entries(limbs)){
   const b=get(aliases.flatMap(n=>[side+n,short+n,n+side,n+short]));if(b)map.set(side+key,b);
  }
 }
 return map;
}
const required=['hips','leftupperarm','rightupperarm','leftforearm','rightforearm','lefthand','righthand','leftthigh','rightthigh','leftshin','rightshin','leftfoot','rightfoot'];
/** Find the dominant strike by measuring limb speed relative to the pelvis, then keep a compact
 * lead-in and follow-through. This is automatic segmentation, not hand-labelled contact timing. */
function strikeWindow(samples,entry){
 const keys=entry.limb==='foot'?['leftfoot','rightfoot']:['lefthand','righthand'];
 let best=-Infinity,peak=0;
 for(let i=3;i<samples.length-4;i++){
  let score=0;for(const key of keys){
   const current=samples[i].positions.get(key),previous=samples[i-2].positions.get(key);
   const hip=samples[i].positions.get('hips'),oldHip=samples[i-2].positions.get('hips');
   if(current&&previous&&hip&&oldHip){
    const rel=current.clone().sub(hip),old=previous.clone().sub(oldHip);
    score=Math.max(score,rel.distanceTo(old));
   }
  }
  if(score>best){best=score;peak=i;}
 }
 if(!(best>1e-5))throw Error('Capture contains no measurable strike');
 const pre=entry.limb==='foot'?.48:.34,post=entry.limb==='foot'?.48:.40;
 const from=Math.max(0,peak-Math.round(pre*30)),to=Math.min(samples.length-1,peak+Math.round(post*30));
 if(to-from<9)throw Error('Capture window too short');
 return {from,to,peak};
}
/** Rotation-only world-space transfer. Source rest orientation and target bind orientation
 * are retained separately, so the target's proportions and bone lengths never change. */
export function retargetCapture(entry,object){
 const {skeleton,clip}=entry.motion,source=skeleton.bones,sourceRoot=source[0];
 const target=[];object.traverse(b=>{if(b.isBone)target.push(b);});
 const sm=semantic(source),tm=semantic(target);
 if(required.some(k=>!sm.has(k)||!tm.has(k)))throw Error('Capture rig lacks required named joints');
 const pairs=[...tm].filter(([key])=>sm.has(key));if(pairs.length<12)throw Error('Insufficient bone coverage');
 // BVH loader supplies position offsets and an identity rotation rest pose.
 sourceRoot.updateMatrixWorld(true);object.updateMatrixWorld(true);
 const sourceRest=new Map(source.map(b=>[b,b.getWorldQuaternion(quat())]));
 const targetRest=new Map(target.map(b=>[b,b.getWorldQuaternion(quat())]));
 const targetLocal=new Map(target.map(b=>[b,b.quaternion.clone()]));
 const sourceLocal=new Map(source.map(b=>[b,{q:b.quaternion.clone(),p:b.position.clone()}]));
 const lateral=map=>map.get('leftupperarm').getWorldPosition(vec()).sub(map.get('rightupperarm').getWorldPosition(vec())).setY(0).normalize();
 const from=lateral(sm),to=lateral(tm);
 if(from.lengthSq()<.5||to.lengthSq()<.5)throw Error('Cannot determine rest orientation');
 const align=quat().setFromUnitVectors(from,to),unalign=align.clone().invert();
 const byName=new Map(source.map(b=>[b.name,b]));
 const channels=clip.tracks.map(track=>{
  const binding=T.PropertyBinding.parseTrackName(track.name),bone=byName.get(binding.objectIndex||binding.nodeName);
  return {bone,property:binding.propertyName,interpolant:track.createInterpolant()};
 }).filter(c=>c.bone&&['position','quaternion'].includes(c.property));
 if(channels.length<12||!Number.isFinite(clip.duration)||clip.duration<.3||clip.duration>130)throw Error('Invalid capture channels');
 const frames=Math.ceil(clip.duration*30)+1,samples=[];
 try{
  for(let frame=0;frame<frames;frame++){
   const time=Math.min(clip.duration,frame/30);
   for(const c of channels){const v=c.interpolant.evaluate(time);if(c.property==='position')c.bone.position.fromArray(v);else c.bone.quaternion.fromArray(v).normalize();}
   sourceRoot.updateMatrixWorld(true);
   samples.push({rotations:new Map(pairs.map(([k])=>[k,sm.get(k).getWorldQuaternion(quat())])),positions:new Map(required.map(k=>[k,sm.get(k).getWorldPosition(vec())]))});
  }
 }finally{for(const [b,s] of sourceLocal){b.quaternion.copy(s.q);b.position.copy(s.p);}sourceRoot.updateMatrixWorld(true);}
 const {from:start,to:end,peak}=strikeWindow(samples,entry);
 const hips=sm.get('hips'),first=samples[start].rotations.get('hips');
 const startDelta=align.clone().multiply(first).multiply(sourceRest.get(hips).clone().invert()).multiply(unalign);
 const forward=new T.Vector3(0,0,1).applyQuaternion(startDelta);
 const yaw=Math.atan2(forward.x,forward.z),unturn=quat().setFromAxisAngle(new T.Vector3(0,1,0),-yaw);
 const times=[],values=new Map(pairs.map(([k])=>[k,[]]));
 try{
  for(let i=start;i<=end;i++){
   times.push((i-start)/30);
   const desired=new Map(pairs.map(([k,b])=>{
    const sourceBone=sm.get(k),delta=samples[i].rotations.get(k).clone().multiply(sourceRest.get(sourceBone).clone().invert());
    return [b,unturn.clone().multiply(align).multiply(delta).multiply(unalign).multiply(targetRest.get(b)).normalize()];
   }));
   // Traverse parents before children. Unmapped intermediary bones retain their rest rotation.
   for(const bone of target){const world=desired.get(bone);if(world){const parent=bone.parent?.getWorldQuaternion(quat())||quat();bone.quaternion.copy(parent.invert().multiply(world).normalize());}else bone.quaternion.copy(targetLocal.get(bone));bone.updateWorldMatrix(true,false);}
   for(const [k,b] of pairs){const arr=values.get(k),q=b.quaternion.clone();if(arr.length&&q.dot(quat().fromArray(arr,arr.length-4))<0)q.set(-q.x,-q.y,-q.z,-q.w);if(![q.x,q.y,q.z,q.w].every(Number.isFinite))throw Error('Invalid retarget quaternion');arr.push(q.x,q.y,q.z,q.w);}
  }
 }finally{for(const [b,q] of targetLocal)b.quaternion.copy(q);object.updateMatrixWorld(true);}
 const tracks=pairs.map(([k,b])=>new T.QuaternionKeyframeTrack(b.name+'.quaternion',times,values.get(k)));
 return {clip:new T.AnimationClip('capture_'+entry.name,-1,tracks).optimize(),contact:(peak-start)/Math.max(1,end-start)};
}
