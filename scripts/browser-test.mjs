/** Real Chromium smoke test of the built game on a loopback HTTP server.
 * Uses only local game files. The networking test intentionally does not contact public signalling.
 * CHROME_PATH can point at an installed Chromium for local development. */
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import puppeteer from 'puppeteer-core';
// Vercel build workers do not always expose Lambda runtime detection variables.
// Set them for the local test process only, before loading the Chromium package.
if(process.env.VERCEL&&!process.env.CHROME_PATH){
 process.env.AWS_EXECUTION_ENV='AWS_Lambda_nodejs22.x';
 process.env.AWS_LAMBDA_JS_RUNTIME='nodejs22.x';
 process.env.LD_LIBRARY_PATH=['/tmp/al2023/lib','/tmp/al2/lib','/tmp/aws/lib',process.env.LD_LIBRARY_PATH].filter(Boolean).join(':');
}
const {default:chromium}=await import('@sparticuz/chromium');
const root=resolve('dist');
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.glb':'model/gltf-binary','.hdr':'application/octet-stream','.bvh':'text/plain','.wasm':'application/wasm'};
const server=createServer(async(req,res)=>{
 try{
  const url=new URL(req.url,'http://localhost'),path=resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname));
  if(!path.startsWith(root+sep))throw Error('Invalid path');
  const body=await readFile(path);res.writeHead(200,{'Content-Type':types[extname(path)]||'application/octet-stream'});res.end(body);
 }catch{res.writeHead(404);res.end('Not found');}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
let browser;
try{
 const local=process.env.CHROME_PATH;
 browser=await puppeteer.launch({executablePath:local||await chromium.executablePath(),headless:local?true:'shell',args:local?['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader']:chromium.args,timeout:30000});
 const page=await browser.newPage();await page.setViewport({width:960,height:600});
 const errors=[];page.on('pageerror',error=>errors.push(error.message));
 await page.goto('http://127.0.0.1:'+server.address().port+'/?diagnostics',{waitUntil:'domcontentloaded'});
 const inspect=()=>page.evaluate(()=>window.ironClashDiagnostics());
 const wait=(fn,timeout=12000)=>page.waitForFunction(fn,{timeout});
 await wait(()=>typeof window.ironClashDiagnostics==='function');
 await page.select('#quality','safe');
 await wait(()=>window.ironClashDiagnostics().renderer==='safe');
 await page.click('#local');await wait(()=>window.ironClashDiagnostics().state.phase==='fight');
 const before=(await inspect()).state.p[0].x;
 await page.keyboard.down('d');
 await wait(()=>window.ironClashDiagnostics().state.p[0].x> -0.2);
 await page.keyboard.up('d');
 assert.ok((await inspect()).state.p[0].x>before+.6);
 const hp=(await inspect()).state.p[1].hp;
 await page.keyboard.press('f');
 await wait(()=>window.ironClashDiagnostics().state.p[1].hp<115);
 assert.ok((await inspect()).state.p[1].hp<hp);
 const p2=(await inspect()).state.p[1].x;
 await page.keyboard.down('ArrowRight');
 await wait(()=>window.ironClashDiagnostics().state.p[1].x>1.65);
 await page.keyboard.up('ArrowRight');
 assert.ok((await inspect()).state.p[1].x>p2);
 const pixels=await page.evaluate(()=>Array.from(document.querySelector('#scene').getContext('2d').getImageData(20,20,1,1).data));
 assert.equal(pixels[3],255,'Safe canvas actually paints');
 await page.click('#showControls');assert.equal(await page.$eval('#touch',el=>getComputedStyle(el).display),'flex');
 await page.click('#exit');await page.click('#cpu');
 await wait(()=>window.ironClashDiagnostics().mode==='cpu'&&window.ironClashDiagnostics().state.phase==='fight');
 await page.click('#exit');
 console.log('BROWSER PASS: local match, real keyboard movement, quick-tap punch, P2 input, canvas rendering, control panel, CPU match and menu.');
 // WebGL is a secondary capability: lack of GPU support is not a gameplay failure.
 await page.select('#quality','low');
 await wait(()=>window.ironClashDiagnostics().renderer==='3d'||document.querySelector('#quality').value==='safe',15000);
 if((await inspect()).renderer==='3d'){
  await wait(()=>document.querySelector('#assetStatus').textContent.includes('3D fighters ready')||document.querySelector('#assetStatus').textContent.includes('fallback')||window.ironClashDiagnostics().renderer==='safe',20000);
  if((await inspect()).renderer==='3d'){
   const assetStatus=await page.$eval('#assetStatus',el=>el.textContent);
   assert.ok(assetStatus.includes('3D fighters ready'),'Actual skinned fighters did not load: '+assetStatus);
   await page.click('#cpu');await wait(()=>window.ironClashDiagnostics().state.phase==='fight',20000);
   const start=(await inspect()).state.p[0].x;await page.keyboard.down('d');
   await wait(()=>window.ironClashDiagnostics().state.p[0].x>-.4,20000);await page.keyboard.up('d');
   assert.ok((await inspect()).state.p[0].x>start);
   await page.click('#switchGraphics');await wait(()=>window.ironClashDiagnostics().renderer==='safe');
   console.log('BROWSER PASS: WebGL skinned fighters loaded, 3D match responds to input, live safe-mode switch.');
  }else console.log('BROWSER INFO: WebGL failed, gameplay recovered to safe graphics.');
 }else console.log('BROWSER INFO: WebGL unavailable in this environment; safe gameplay verified.');
 assert.deepEqual(errors,[],'Uncaught browser errors');
 console.log('BROWSER PASS: no uncaught JavaScript errors.');
}finally{
 await browser?.close();await new Promise(resolve=>server.close(resolve));
}
