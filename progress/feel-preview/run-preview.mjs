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
 code+='\nwindow.captureFrame=()=>{renderer.setAnimationLoop(null);animate(.05,true);return [renderer.domElement.toDataURL("image/jpeg",.92),player.position.toArray()]}'
 await route.fulfill({response,body:code})
})
await page.goto('http://127.0.0.1:5374')
await page.click('#mode')
await page.click('.lb-choice')
await page.click('#play')
await page.waitForFunction(()=>document.pointerLockElement&&document.querySelector('#start').hidden)
for(let i=0;i<64;i++){
 if(i===2)await page.keyboard.press('3')
 if(i===8){await page.keyboard.down('Shift');await page.keyboard.down('w')}
 if(i===20)await page.keyboard.down('c')
 if(i===24)await page.keyboard.down('Space')
 if(i===26){await page.keyboard.up('Space');await page.keyboard.up('c');await page.keyboard.down('d')}
 if(i===33){await page.keyboard.up('d');await page.keyboard.down('a')}
 if(i===42)await page.keyboard.up('a')
 if(i===54){await page.keyboard.up('w');await page.keyboard.up('Shift')}
 const [img,pos]=await page.evaluate(()=>window.captureFrame())
 if(i%4===0)console.log(i,pos)
 writeFileSync('progress/feel-preview/run-'+i+'.jpg',Buffer.from(img.split(',')[1],'base64'))
}
}finally{await browser.close();await server.close()}
