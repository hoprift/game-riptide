import {createServer} from 'vite'
import {chromium} from 'playwright'
import {writeFileSync} from 'node:fs'
const server=await createServer({server:{host:'127.0.0.1',port:5374,hmr:false}})
await server.listen()
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,args:['--enable-unsafe-swiftshader']})
try{
const page=await browser.newPage({viewport:{width:640,height:360}})
page.on('pageerror',err=>console.log(err))
await page.route('**/main.js*',async route=>{
 const response=await route.fetch()
 let code=await response.text()
 if(!code.includes('peek.update(')&&!code.includes('quickPeek.update(')){
 code=code.replace('createCameraFeel,','createCameraFeel,createQuickPeek,').replace('const cameraFeel=createCameraFeel()', 'const cameraFeel=createCameraFeel(),peek=createQuickPeek()').replace('party.predict(player,dt,keys,yaw','party.predict(player,dt,peek.update(dt,keys,player,yaw,active),yaw')
 }
 if(!code.includes('applyHands'))code=code.replace('fp.update(pose,','cameraFeel.applyHands(hands);fp.update(pose,')
 code+='\nwindow.findCover=()=>{renderer.setAnimationLoop(null); for(const b of boxes){if(b.max.y>1.15||b.max.y<.6||b.max.z>17||b.min.y>.1)continue;const x=(b.min.x+b.max.x)/2,z=b.max.z+2.7; const probe=createMovement(boxes);probe.position.set(x,0,z);for(let i=0;i<15;i++){const keys=new Set(["ShiftLeft","KeyW"]);if(probe.position.z-b.max.z<.56)keys.add("Space");probe.update(.05,keys,0);if(probe.snapshot()[33]>0){for(let n=0;n<14;n++)probe.update(.05,new Set(["ShiftLeft","KeyW"]),0);if(probe.position.z>b.min.z-.6)break;player.position.set(x,0,z);pitch=-.25;return [x,z,i,b.max.y]}}} };window.captureFrame=()=>{renderer.setAnimationLoop(null);animate(.05,true);return [renderer.domElement.toDataURL("image/jpeg",.92),[...player.position.toArray(),player.snapshot()[33]]]}'
 await route.fulfill({response,body:code})
})
await page.goto('http://127.0.0.1:5374')
await page.click('#mode')
await page.click('.lb-choice')
await page.click('#play')
await page.waitForFunction(()=>document.pointerLockElement&&document.querySelector('#start').hidden)
const cover=await page.evaluate(()=>window.findCover())
console.log(cover)
if(!cover)throw Error('No cover')
for(let i=0;i<40;i++){
 if(i===4){await page.keyboard.down('Shift');await page.keyboard.down('w')}
 if(i===4+cover[2])await page.keyboard.down('Space')
 if(i===6+cover[2])await page.keyboard.up('Space')
 if(i===24){await page.keyboard.up('w');await page.keyboard.up('Shift')}
 const [img,pos]=await page.evaluate(()=>window.captureFrame())
 if(i%2===0)console.log(i,pos)
 writeFileSync('progress/feel-preview/vault-'+i+'.jpg',Buffer.from(img.split(',')[1],'base64'))
}
}finally{await browser.close();await server.close()}


