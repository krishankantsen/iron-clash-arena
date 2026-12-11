/** Dependency-free emergency renderer. Uses the same authoritative combat state as 3D.
 * It is intentionally stylized, not a photorealistic substitute. */
import {fighters} from './config.js';
export function createSafeGraphics(canvas){
 const ctx=canvas.getContext('2d');if(!ctx)throw Error('Canvas 2D unavailable');
 let w=1,h=1,scale=1,high=false,lastHit=0,flash=0;
 function resize(){
  w=Math.max(1,innerWidth);h=Math.max(1,innerHeight);
  const dpr=Math.min(devicePixelRatio||1,high?1.5:1);
  canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
  ctx.setTransform(dpr,0,0,dpr,0,0);scale=Math.min(w/11,h/5.8);
 }
 resize();
 function segment(x1,y1,x2,y2,width,color){
  ctx.strokeStyle=color;ctx.lineWidth=width;ctx.lineCap='round';
  ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();
 }
 function fighter(p,t,project){
  const d=fighters[p.id],color='#'+d.color.toString(16).padStart(6,'0');
  const skin='#'+d.skin.toString(16).padStart(6,'0'),base=project(p.x,p.z),s=scale*(1+p.z*.035),dir=Math.sin(p.face)>=0?1:-1;
  const wave=Math.sin(t*12)*Math.min(1,Math.hypot(p.mx,p.mz));
  ctx.save();ctx.translate(base.x,base.y);ctx.fillStyle='#0007';ctx.beginPath();ctx.ellipse(0,0,s*.43,s*.10,0,0,Math.PI*2);ctx.fill();
  ctx.translate(0,-p.y*s);ctx.scale(dir*s,s);
  if(p.hp<=0){ctx.translate(0,-.18);ctx.rotate(Math.PI/2);}
  else if(p.hit&&!p.guard)ctx.rotate(-.11);
  const hip=-.92+Math.abs(wave)*.03,shoulder=hip-.60,head=shoulder-.24;
  const phase=p.attack?Math.sin(Math.PI*Math.min(1,p.at/Math.max(.1,p.duration))):0;
  const kicking=p.attack==='kick'||p.attack==='special';
  const punch=p.attack&&!kicking;
  function limb(x,y,x2,y2,x3,y3,c1,c2,width){segment(x,y,x2,y2,width,c1);segment(x2,y2,x3,y3,width*.75,c2);}
  // Back limbs first, then fitted torso and lead limbs.
  limb(-.12,hip,-.18-wave*.16,hip+.47,-.23-wave*.26,-.07,'#263344','#1c2532',.24);
  segment(-.23-wave*.26,-.07,-.08-wave*.26,-.07,.15,'#10151e');
  limb(.12,hip,.15+wave*.16+(kicking?phase*.56:0),hip+.45-(kicking?phase*.36:0),.20+wave*.25+(kicking?phase*.94:0),-.07-(kicking?phase*1.08:0),'#344458','#263344',.25);
  segment(.20+wave*.25+(kicking?phase*.94:0),-.07-(kicking?phase*1.08:0),.37+wave*.25+(kicking?phase*.94:0),-.07-(kicking?phase*1.08:0),.14,'#10151e');
  limb(-.18,shoulder,-.05,shoulder+.28,.20,shoulder+.02,color,skin,.20);
  ctx.fillStyle=color;ctx.beginPath();ctx.moveTo(-.30,shoulder-.05);ctx.lineTo(.28,shoulder-.05);ctx.lineTo(.20,hip+.04);ctx.lineTo(-.22,hip+.04);ctx.closePath();ctx.fill();
  ctx.fillStyle='#151d29';ctx.fillRect(-.24,hip-.04,.48,.12);
  segment(0,shoulder-.05,0,head+.07,.15,skin);
  ctx.fillStyle=skin;ctx.beginPath();ctx.ellipse(.02,head,.155,.205,0,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#171b24';ctx.beginPath();ctx.ellipse(-.005,head-.115,.157,.105,-.1,0,Math.PI*2);ctx.fill();
  segment(.09,head-.025,.145,head-.025,.025,'#161a20');
  const armEnd=punch?.32+phase*.65:p.guard?.24:.34;
  const armY=punch?shoulder-.04:p.guard?head+.10:shoulder+.03;
  limb(.20,shoulder,.31+phase*.16,shoulder+.22-(punch?phase*.16:0),armEnd,armY,color,skin,.19);
  ctx.fillStyle='#1d2634';ctx.beginPath();ctx.arc(armEnd,armY,.095,0,Math.PI*2);ctx.fill();
  ctx.restore();
  if(p.hp>0){ctx.fillStyle='#fff';ctx.font='600 12px system-ui';ctx.textAlign='center';ctx.fillText(d.name.toUpperCase(),base.x,base.y-2.28*s-p.y*s);}
 }
 function render(state,dt,t,menu){
  if(w!==innerWidth||h!==innerHeight)resize();
  const colors=[['#111c2e','#34495e','#f39b64'],['#0d1730','#28334c','#73a6f4'],['#382d27','#95725c','#ffcc8c']][state.arena];
  const bg=ctx.createLinearGradient(0,0,0,h);bg.addColorStop(0,colors[0]);bg.addColorStop(.65,colors[1]);bg.addColorStop(1,'#111722');ctx.fillStyle=bg;ctx.fillRect(0,0,w,h);
  const horizon=h*.49,floor=h*.76,mid=menu?0:(state.p[0].x+state.p[1].x)/2;
  const project=(x,z)=>({x:w*.5+(x-mid)*scale*(1+z*.035),y:floor+z*scale*.24});
  ctx.fillStyle='#101826';ctx.fillRect(0,horizon,w,h-horizon);
  for(let i=-12;i<=12;i++){const x=w/2+i*scale*.9;ctx.fillStyle=i%2?'#ffffff0b':'#0002';ctx.fillRect(x,horizon-scale*1.7,scale*.45,scale*1.7);}
  ctx.strokeStyle='#ffffff22';ctx.lineWidth=1;
  for(let i=-15;i<=15;i++){ctx.beginPath();ctx.moveTo(w/2+i*scale*.12,horizon);ctx.lineTo(w/2+i*scale*1.3,h);ctx.stroke();}
  for(let z=-3;z<=5;z++){const y=floor+z*scale*.24;ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(w,y);ctx.stroke();}
  ctx.strokeStyle=colors[2];ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(0,horizon);ctx.lineTo(w,horizon);ctx.stroke();
  [...state.p].sort((a,b)=>a.z-b.z).forEach(p=>fighter(p,t,project));
  if(state.hits!==lastHit){flash=state.hits>lastHit?.15:0;lastHit=state.hits;}
  flash=Math.max(0,flash-dt);if(flash){const hit=project(state.impact[0],state.impact[2]);ctx.fillStyle='rgba(255,204,132,'+flash*4+')';ctx.beginPath();ctx.arc(hit.x,hit.y-state.impact[1]*scale,scale*(.12+(.15-flash)*2),0,Math.PI*2);ctx.fill();}
  return false;
 }
 return {render,quality(value){high=!!value;resize();},dispose(){}};
}
