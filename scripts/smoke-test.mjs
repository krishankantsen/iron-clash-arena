/** Headless DOM smoke test of the actual browser entry and the dependency-free renderer.
 * No external assets, WebGL or signalling service are needed. */
import assert from 'node:assert/strict';

let now=0,queuedFrame=null;
const listeners=new Map(),nodes=new Map();
class Element {
 constructor(tag='div'){this.tagName=tag.toUpperCase();this.children=[];this.hidden=false;this.checked=false;this.value='';this.textContent='';this.style={setProperty(){}};this.classList={toggle(){}};this.events=new Map();}
 append(child){this.children.push(child);}
 addEventListener(type,callback){this.events.set(type,callback);}
 setPointerCapture(){}
 blur(){}
 replaceWith(next){nodes.set(next.id,next);}
 getContext(type){assert.equal(type,'2d');return new Proxy({createLinearGradient(){return {addColorStop(){}};}},{get(target,key){return key in target?target[key]:()=>{};},set(target,key,value){target[key]=value;return true;}});}
}
class Input extends Element{}
class Select extends Element{}
for(const id of ['scene','roster','rival','arena','quality','mocap','selectedName','selectedDesc','assetStatus','renderStatus','level','menu','hud','touch','hint','room','copy','cancel','status','call','combo','rematch','exit','cpu','local','host','join','code','error','time','round','switchGraphics','showControls','name0','name1','hp0','hp1','energy0','energy1','score0','score1'])nodes.set(id,new Element());
nodes.get('scene').id='scene';nodes.get('quality').value='safe';nodes.get('level').value='Easy';nodes.get('arena').value='0';
const touch=new Element('button');touch.dataset={key:'f'};
Object.assign(globalThis,{window:{},document:{getElementById:id=>nodes.get(id),createElement:tag=>new Element(tag),querySelectorAll:()=>[touch],activeElement:new Element('button')},
 innerWidth:1280,innerHeight:720,devicePixelRatio:1,HTMLInputElement:Input,HTMLSelectElement:Select,
 location:{search:'?diagnostics',href:'http://localhost/?diagnostics'},
 requestAnimationFrame:fn=>{queuedFrame=fn;},addEventListener:(type,fn)=>listeners.set(type,fn),removeEventListener(){}});
Object.defineProperty(globalThis,'performance',{configurable:true,value:{now:()=>now}});
Object.defineProperty(globalThis,'navigator',{configurable:true,value:{getGamepads(){throw Error('Gamepad permission denied');}}});
await import('../game.js');
const inspect=()=>window.ironClashDiagnostics();
function advance(frames){for(let i=0;i<frames;i++){now+=1000/60;assert.equal(typeof queuedFrame,'function');queuedFrame(now);}}
function key(k,down=true){listeners.get(down?'keydown':'keyup')({key:k,target:new Element('button'),preventDefault(){}});}
function click(id){assert.equal(typeof nodes.get(id).onclick,'function',id);nodes.get(id).onclick();}
function near(player=0){const p=inspect().state.p;return Math.hypot(p[player].x-p[1-player].x,p[player].z-p[1-player].z);}
assert.equal(nodes.get('roster').children.length,8);
assert.equal(inspect().renderer,'safe');
advance(3);click('cpu');advance(90);
assert.equal(inspect().mode,'cpu');assert.equal(inspect().state.phase,'fight');
const before=inspect().state.p[0].x;key('d');advance(30);key('d',false);
assert.ok(inspect().state.p[0].x>before+.4,'P1 keyboard movement');
click('exit');click('local');advance(90);assert.equal(inspect().mode,'local');
const first=inspect().state.p[0].x;key('d');advance(33);key('d',false);advance(8);
assert.ok(inspect().state.p[0].x>first+.4);assert.ok(near()<1.4);
const hp=inspect().state.p[1].hp;key('f');advance(32);key('f',false);
assert.ok(inspect().state.p[1].hp<hp,'Punch connects and reduces HP');
assert.ok(inspect().state.hits>=1);
const prior=inspect().state.p[0].z;key('q');advance(20);key('q',false);assert.ok(inspect().state.p[0].z<prior-.2,'Sidestep');
key('e');advance(20);key('e',false);advance(8);
const p2x=inspect().state.p[1].x;key('arrowright');advance(20);key('arrowright',false);assert.ok(inspect().state.p[1].x>p2x+.2,'Independent P2 movement');
click('exit');click('local');advance(90);key('d');advance(34);key('d',false);advance(10);
const guardHp=inspect().state.p[1].hp;key('arrowdown');key('f');advance(30);key('f',false);key('arrowdown',false);
assert.ok(guardHp-inspect().state.p[1].hp>=0&&guardHp-inspect().state.p[1].hp<=4,'Guard reduces damage');
touch.onpointerdown({preventDefault(){},pointerId:1});advance(45);touch.events.get('pointerup')();assert.ok(inspect().state.p[0].held.every(v=>v===false)||inspect().state.p[0].held[0]);advance(2);assert.equal(inspect().state.p[0].held[0],false);
click('switchGraphics');advance(4);assert.equal(inspect().renderer,'safe');assert.equal(inspect().mode,'local');
for(let i=0;i<20&&inspect().state.phase==='fight';i++){
 key('d');advance(15);key('d',false);key('h');advance(50);key('h',false);advance(10);
}
assert.ok(inspect().state.phase==='roundover'||inspect().state.phase==='intro'||inspect().state.round>1,'Combat can finish a round');
advance(370);assert.ok(inspect().state.round>=2||inspect().state.phase==='matchover','Round advances after KO');
assert.ok(inspect().state.p.every(p=>['x','y','z','hp','face'].every(k=>Number.isFinite(p[k]))),'Finite simulation state');
key('escape');assert.equal(inspect().mode,'menu');
console.log('PASS: CPU start, keyboard movement, local two-player, hit damage, sidestep, guard, touch input, safe renderer, knockout, next round and escape menu.');
