/** Reproducible static build: vendor pinned, licensed GLBs and validate their skeletons and clips. */
import {mkdir,copyFile,writeFile,readFile,rm} from 'node:fs/promises';
import {dirname,join} from 'node:path';
import {assetPaths,ASSET_SOURCE,HUMAN_CAST,REQUIRED_CLIPS} from '../human-assets.js';
const dist='dist';
await rm(dist,{recursive:true,force:true});await mkdir(dist,{recursive:true});
for(const name of ['index.html','style.css','config.js','game.js','graphics.js','human-assets.js','human-animation.js','THIRD_PARTY_NOTICES.md'])await copyFile(name,join(dist,name));
function inspect(bytes,path){
 if(bytes.length<20||bytes.toString('ascii',0,4)!=='glTF'||bytes.readUInt32LE(4)!==2||bytes.readUInt32LE(8)!==bytes.length)throw Error('Invalid GLB: '+path);
 const len=bytes.readUInt32LE(12);if(len>bytes.length-20||bytes.toString('ascii',16,20)!=='JSON')throw Error('Invalid JSON chunk: '+path);
 return JSON.parse(bytes.toString('utf8',20,20+len).trim());
}
async function download(path){
 const dest=join(dist,'assets',path);await mkdir(dirname(dest),{recursive:true});
 let error;
 for(let attempt=0;attempt<3;attempt++){try{
  const res=await fetch(ASSET_SOURCE+path,{signal:AbortSignal.timeout(45000)});if(!res.ok)throw Error('HTTP '+res.status+' '+path);
  const bytes=Buffer.from(await res.arrayBuffer()),data=inspect(bytes,path);
  await writeFile(dest,bytes);console.log(path,bytes.length,'bytes');return data;
 }catch(e){error=e;}}
 throw error;
}
const manifest=new Map();
for(let start=0;start<assetPaths.length;start+=3)await Promise.all(assetPaths.slice(start,start+3).map(async path=>manifest.set(path,await download(path))));
for(const [id,gender] of HUMAN_CAST){
 const model=manifest.get('characters/'+id+'.glb'),anims=manifest.get('anims/anims_'+gender+'.glb');
 if(!model.skins?.length)throw Error('No skin: '+id);
 const names=new Set(model.nodes.map(n=>n.name));
 for(const clipName of REQUIRED_CLIPS){
  const clip=anims.animations.find(a=>a.name===clipName);if(!clip)throw Error('Missing clip: '+clipName);
  const coverage=clip.channels.filter(c=>names.has(anims.nodes[c.target.node]?.name)).length/clip.channels.length;
  if(coverage<.80)throw Error('Insufficient rig compatibility '+id+' '+clipName+' '+coverage);
 }
}
console.log('All eight character rigs and required animation clips verified.');

/** Optional HDRI lighting: cache small CC0 1K probes in the static deployment.
 * A failed download leaves the built-in studio environment available. */
const hdrNames=['industrial_workshop_foundry','hotel_rooftop_balcony','courtyard'];
await mkdir(join(dist,'assets','hdr'),{recursive:true});
await Promise.all(hdrNames.map(async name=>{
 try{
  const url='https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/'+name+'_1k.hdr';
  const res=await fetch(url,{signal:AbortSignal.timeout(20000)});
  if(!res.ok)throw Error('HTTP '+res.status);
  const bytes=Buffer.from(await res.arrayBuffer());
  if(!/^#\?(RADIANCE|RGBE)/.test(bytes.toString('ascii',0,20)))throw Error('Invalid HDR header');
  await writeFile(join(dist,'assets','hdr',name+'.hdr'),bytes);
  console.log('HDRI',name,bytes.length,'bytes');
 }catch(error){console.warn('HDRI fallback:',name,error.message);}
}));
/** Optional licensed, rig-retargeted motion capture GLBs.
 * Only animation-only files whose named tracks match the selected Rocketbox rig
 * are published. Original bundled animation remains available for missing clips. */
const custom=[];
await mkdir(join(dist,'assets','mocap'),{recursive:true});
for(const [id] of HUMAN_CAST){
 let bytes;try{bytes=await readFile(join('assets','mocap',id+'.glb'));}catch(error){if(error.code==='ENOENT')continue;throw error;}
 const data=inspect(bytes,id+'.glb'),model=manifest.get('characters/'+id+'.glb'),names=new Set(model.nodes.map(n=>n.name));
 if(!data.animations?.length)throw Error('No capture clips in '+id);
 for(const clip of data.animations){
  const coverage=clip.channels.filter(c=>names.has(data.nodes[c.target.node]?.name)).length/clip.channels.length;
  if(!clip.name||!clip.channels.length||coverage<.80)throw Error('Incompatible capture clip '+id+': '+clip.name);
 }
 await writeFile(join(dist,'assets','mocap',id+'.glb'),bytes);custom.push(id);
}
await writeFile(join(dist,'assets','mocap','manifest.json'),JSON.stringify(custom));
console.log('Optional motion capture overrides:',custom.length);
