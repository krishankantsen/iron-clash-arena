import { HUMAN_CAST } from './human-assets.js';
/** Original gameplay roster, with licensed skinned human models and shared compatible animations. */
export const fighters=[
['Ronin','Balanced',0xad3928,0xc28f72,3.5,1,100],['Titan','Power',0x285e99,0x9c674d,2.8,1.24,115],['Viper','Speed',0x426d35,0xd2a286,4.5,.86,94],['Phantom','Counter',0x75419b,0x9e775e,3.9,.96,100],['Blaze','Rushdown',0xe27b25,0xb87752,4.1,1.05,96],['Atlas','Tank',0x67717a,0x82573e,2.6,1.29,120],['Frost','Technical',0x4ba7ae,0xe1b29a,3.7,1.02,100],['Raven','All-rounder',0x454b63,0xaa7c65,3.6,1.08,102]
].map(([name,style,color,skin,speed,power,hp],id)=>({name,style,color,skin,speed:speed*.55,power,hp,model:'characters/'+HUMAN_CAST[id][0]+'.glb',gender:HUMAN_CAST[id][1],rotation:0}));
/** Character-specific attack timing, reach, recovery, and stance feel.
 * Values are game-design modifiers, not claims of authentic captured martial arts. */
export const fightingStyles=[
 {name:'Karate',tempo:1,reach:1,recovery:1,step:1,weight:1,guard:.20,kicks:1.12},
 {name:'Heavy boxing',tempo:.88,reach:.97,recovery:1.18,step:.85,weight:1.25,guard:.17,kicks:.86},
 {name:'Taekwondo',tempo:1.14,reach:1.12,recovery:.84,step:1.16,weight:.86,guard:.25,kicks:1.18},
 {name:'Counter boxing',tempo:1.08,reach:.98,recovery:.88,step:1.12,weight:.95,guard:.13,kicks:.90},
 {name:'Kickboxing',tempo:1.10,reach:1.05,recovery:.9,step:1.05,weight:.98,guard:.22,kicks:1.08},
 {name:'Power wrestling',tempo:.84,reach:.98,recovery:1.22,step:.82,weight:1.38,guard:.14,kicks:.90},
 {name:'Technical kung fu',tempo:1.04,reach:1.07,recovery:.88,step:1.12,weight:.95,guard:.16,kicks:1.10},
 {name:'Mixed martial arts',tempo:1.02,reach:1.02,recovery:1,step:1,weight:1.04,guard:.19,kicks:1}
];
/** Models face +Z. All models share the Rocketbox Biped naming convention. */
export const stages=[
{bg:0x111721,ground:0x35383e,key:0xffc4a0,rim:0x599bff,glow:0xff6434},
{bg:0x0a142a,ground:0x30364b,key:0xb1cbff,rim:0x9775ff,glow:0x65aaff},
{bg:0x807163,ground:0x8c7d68,key:0xffdca8,rim:0xff925f,glow:0xffb851}
];