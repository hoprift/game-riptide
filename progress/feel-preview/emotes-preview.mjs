import {chromium} from 'playwright'
import {createServer} from 'vite'
import {writeFileSync} from 'node:fs'
import {spawnSync} from 'node:child_process'
const server=await createServer({server:{port:5467,host:'127.0.0.1'},cacheDir:'node_modules/.vite-emotes'})
await server.listen()
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||process.env.LOCALAPPDATA+'/ms-playwright/chromium_headless_shell-1243/chrome-headless-shell-win64/chrome-headless-shell.exe',args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage()
  await page.route('**/preview',r=>r.fulfill({contentType:'text/html',body:'<html></html>'}))
  await page.goto(server.resolvedUrls.local[0]+'preview')
  await page.evaluate(async()=>{
    const T=await import('/node_modules/three/build/three.module.js')
    const {createAvatar}=await import('/avatar.js')
    const {EMOTES}=await import('/emote.js')
    const renderer=new T.WebGLRenderer({antialias:true})
    renderer.setSize(1080,410)
    const cam=new T.OrthographicCamera(-3.3,3.3,2.4,-.105,.01,12)
    cam.position.z=6
    const scene=new T.Scene()
    scene.background=new T.Color(0x213449)
    const key=new T.DirectionalLight(0xfff4db,2.1)
    key.position.set(-2,4,1)
    scene.add(key,new T.HemisphereLight(0xeafaff,0xd7b5a3,1.8))
    const actors=EMOTES.slice(1).map((_,i)=>{
      const actor=createAvatar(i%2)
      actor.root.position.x=(i-1.5)*1.65
      actor.root.rotation.y=Math.PI+(i===2?.51:.09)
      scene.add(actor.root)
      return actor
    })
    const canvas=document.createElement('canvas')
    canvas.width=1080;canvas.height=456
    const ctx=canvas.getContext('2d')
    window.frame=f=>{
      actors.forEach((actor,i)=>actor.update({emoteId:i+1,emoteTime:f/20,dt:.05}))
      renderer.render(scene,cam)
      ctx.drawImage(renderer.domElement,0,0)
      ctx.fillStyle='#061726';ctx.fillRect(0,410,1080,46)
      ctx.fillStyle='#71f8d7'
      ctx.font='bold 17px Segoe UI'
      ctx.textAlign='center'
      actors.forEach((_,i)=>ctx.fillText(EMOTES[i+1].toUpperCase(),135+270*i,439))
      return canvas.toDataURL('image/jpeg',.94).split(',')[1]
    }
  })
  const frames=[]
  for(let f=0;f<85;f++)frames.push(Buffer.from(await page.evaluate(f=>frame(f),f),'base64'))
  writeFileSync('progress/feel-preview/emotes.jpg',frames[22])
  const result=spawnSync(process.env.LOCALAPPDATA+'/ms-playwright/ffmpeg-1013/ffmpeg-win64.exe',['-y','-loglevel','error','-f','image2pipe','-framerate','20','-c:v','mjpeg','-i','pipe:0','-c:v','libvpx-vp9','-pix_fmt','yuv420p','-deadline','realtime','-cpu-used','6','-b:v','3M','progress/feel-preview/emotes.webm'],{input:Buffer.concat(frames),windowsHide:true})
  if(result.status)throw Error(result.stderr)
}finally{await browser.close();await server.close()}
