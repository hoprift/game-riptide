import {chromium} from 'playwright'
import {createServer} from 'vite'
import {writeFileSync} from 'node:fs'
import {spawnSync} from 'node:child_process'
const server=await createServer({server:{port:5462,host:'127.0.0.1'},cacheDir:'node_modules/.vite-reload'})
await server.listen()
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||process.env.LOCALAPPDATA+'/ms-playwright/chromium_headless_shell-1243/chrome-headless-shell-win64/chrome-headless-shell.exe',args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage()
  page.on('pageerror',console.error)
  await page.route('**/preview',r=>r.fulfill({contentType:'text/html',body:'<html></html>'}))
  await page.goto(server.resolvedUrls.local[0]+'preview')
  await page.evaluate(async()=>{
    const T=await import('/node_modules/three/build/three.module.js')
    const {createWeapon}=await import('/arsenal.js')
    const {createLoadout}=await import('/gameplay.js')
    const renderer=new T.WebGLRenderer({antialias:true})
    renderer.setSize(520,360)
    const cam=new T.PerspectiveCamera(74,520/360,.025,4)
    const guns=[false,true].map(empty=>{
      const scene=new T.Scene()
      scene.background=new T.Color(0x243b51)
      const key=new T.DirectionalLight(0xfff4db,2.1)
      key.position.set(-2,4,1)
      scene.add(key,new T.HemisphereLight(0xeafaff,0xd7b5a3,1.8))
      const weapon=createWeapon(1,true,1),kit=createLoadout()
      scene.add(weapon.root)
      do{kit.shoot()}while(empty&&kit.ammo)
      return {scene,weapon,kit}
    })
    const canvas=document.createElement('canvas')
    canvas.width=1040;canvas.height=360
    const ctx=canvas.getContext('2d')
    window.frame=f=>{
      guns.forEach(({scene,weapon,kit},i)=>{
        if(f===6)kit.refill()
        kit.update(.04)
        weapon.update({dt:.04,time:f*.04,reload:kit.reload,ammo:kit.ammo,reloadEmpty:kit.reloadEmpty})
        renderer.render(scene,cam)
        const x=i*520
        ctx.drawImage(renderer.domElement,x,0)
        ctx.fillStyle='#061726';ctx.fillRect(x,0,520,46)
        ctx.fillStyle=i?'#ffa261':'#71f8d7'
        ctx.font='bold 17px Segoe UI'
        ctx.fillText(i?'LEER   /   1,65 s':'TAKTISCH   /   1,32 s',x+18,29)
        ctx.fillStyle='#fff'
        ctx.fillText(kit.ammo+' / 30',x+431,29)
        ctx.fillStyle='#061726';ctx.fillRect(519,0,2,360)
      })
      return canvas.toDataURL('image/jpeg',.94).split(',')[1]
    }
  })
  const frames=[]
  for(let f=0;f<58;f++)frames.push(Buffer.from(await page.evaluate(f=>frame(f),f),'base64'))
  writeFileSync('progress/feel-preview/reload.jpg',frames[37])
  const result=spawnSync(process.env.LOCALAPPDATA+'/ms-playwright/ffmpeg-1013/ffmpeg-win64.exe',['-y','-loglevel','error','-f','image2pipe','-framerate','14','-c:v','mjpeg','-i','pipe:0','-c:v','libvpx-vp9','-pix_fmt','yuv420p','-deadline','realtime','-cpu-used','6','-b:v','3M','progress/feel-preview/charging-handle.webm'],{input:Buffer.concat(frames),windowsHide:true})
  if(result.status)throw Error(result.stderr)
}finally{await browser.close();await server.close()}
