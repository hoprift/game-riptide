import {chromium} from 'playwright'
import {createServer} from 'vite'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
const vite=await createServer({server:{port:5466,host:'127.0.0.1'},cacheDir:'node_modules/.vite-gunfx'})
await vite.listen()
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||process.env.LOCALAPPDATA+'/ms-playwright/chromium_headless_shell-1243/chrome-headless-shell-win64/chrome-headless-shell.exe',args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage()
  await page.route('**/preview',r=>r.fulfill({contentType:'text/html',body:'<html></html>'}))
  await page.goto('http://127.0.0.1:5466/preview')
  await page.evaluate(async()=>{
    const T=await import('/node_modules/three/build/three.module.js')
    const {createWeapon}=await import('/arsenal.js')
    const scene=new T.Scene()
    const renderer=new T.WebGLRenderer({antialias:true})
    renderer.setSize(896,504)
    const cam=new T.PerspectiveCamera(42,896/504,.01,20)
    const fill=new T.DirectionalLight(0xfff4db,2.1)
    fill.position.set(-2,4,1)
    scene.add(fill,new T.HemisphereLight(0xeafaff,0xd7b5a3,1.8))
    scene.background=new T.Color(0x263953)
    const gun=createWeapon(1,true)
    scene.add(gun.root)
    if(!gun.root.getObjectByName('spentCases'))throw Error('integration pending')
    gun.update({})
    const center=gun.root.position.clone()
    center.z-=.18
    center.y+=.10
    cam.position.copy(center).add(new T.Vector3(.84,.24,.46))
    cam.lookAt(center)
    window.frame=f=>{
      const elapsed=(f-12)/100
      const fire=elapsed<0?0:Math.max(0,1-(f<42?((f-12)%10)/100:elapsed-.2)/.15)
      gun.update({dt:.01,time:f/100,fire})
      renderer.render(scene,cam)
      return renderer.domElement.toDataURL('image/jpeg',.95).split(',')[1]
    }
  })
  const ff=spawn(process.env.LOCALAPPDATA+'/ms-playwright/ffmpeg-1013/ffmpeg-win64.exe',['-y','-loglevel','error','-f','image2pipe','-framerate','25','-c:v','mjpeg','-i','pipe:0','-c:v','libvpx-vp9','-pix_fmt','yuv420p','-deadline','realtime','-cpu-used','6','-b:v','3M','progress/feel-preview/gunfx.webm'],{stdio:['pipe','inherit','inherit'],windowsHide:true})
  const done=once(ff,'exit')
  for(let f=0;f<90;f++){
    const buf=Buffer.from(await page.evaluate(f=>window.frame(f),f),'base64')
    if(f===23)(await import('node:fs')).writeFileSync('progress/feel-preview/gunfx.jpg',buf)
    if(!ff.stdin.write(buf))await once(ff.stdin,'drain')
  }
  ff.stdin.end()
  console.log(await done)
}finally{await browser.close();await vite.close()}
