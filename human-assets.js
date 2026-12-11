/** Pinned, licensed Rocketbox models and retargeted Quaternius motion from IRONBLOOD.
 * The production build vendors all GLBs; unbuilt local development can use the same pinned source.
 */
export const ASSET_REVISION = '8ff90098d7f5a26f438b924c7e69c4727fc3d071';
export const ASSET_SOURCE = 'https://raw.githubusercontent.com/RaulJaspal/ironblood/'+ASSET_REVISION+'/web/assets/';
export const HUMAN_CAST = [
 ['brawler','male'], ['bruiser','male'], ['heroine','female'], ['agent','male'],
 ['street','male'], ['soldier_m','male'], ['soldier_f','female'], ['enforcer','male']
];
export const assetPaths = [...HUMAN_CAST.map(([id])=>'characters/'+id+'.glb'), 'anims/anims_male.glb', 'anims/anims_female.glb'];
export const REQUIRED_CLIPS = ['guard','walk','jog','jab','cross','kick_front','kick_round','block','hit_head','ko','jump_start','jump_loop','jump_land'];
export function localAsset(path){return './assets/'+path;}
