import {createServer} from 'vite'
import {chromium} from 'playwright'
import {writeFileSync,readFileSync} from 'node:fs'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
const server=await createServer({server:{host:'127.0.0.1',port:5379,hmr:false,strictPort:true}})
await server.listen()
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||process.env.LOCALAPPDATA+'/ms-playwright/chromium_headless_shell-1243/chrome-headless-shell-win64/chrome-headless-shell.exe',args:['--enable-unsafe-swiftshader']})
try{
const page=await browser.newPage()
page.on('pageerror',err=>console.log(err))
await page.route('http://127.0.0.1:5379/',r=>r.fulfill({contentType:'text/html',body:'<!doctype html>'}))
await page.goto('http://127.0.0.1:5379/')
await page.evaluate(async integrated=>{
const T=await import('/node_modules/three/build/three.module.js')
const {createWeapon}=await import('/arsenal.js')
const {applyInspection}=await import('/inspect.js')
const {catalog}=await import('/gameplay.js')
const renderer=new T.WebGLRenderer({antialias:true})
const cam=new T.PerspectiveCamera(74,16/9,.025,4)
const w=368,h=207
renderer.setSize(w,h)
const board=document.createElement('canvas')
board.width=w*3;board.height=(h+1)*4
const ctx=board.getContext('2d')
ctx.fillStyle='#061320';ctx.fillRect(0,0,board.width,board.height)
const scenes=catalog.flatMap(({name,melee},index)=>{
 if(melee)return []
 const weapon=createWeapon(index,true,1)
 const scene=new T.Scene()
 const fill=new T.DirectionalLight(0xfff4db,2.1)
 fill.position.set(-2,4,1)
 scene.add(fill,new T.HemisphereLight(0xeafaff,0xd7b5a3,1.8),weapon.root)
 scene.background=new T.Color(0x476477)
 return [{index,name,scene,weapon}]
})
window.frame=t=>{
 scenes.forEach(({index,name,scene,weapon},i)=>{
  weapon.update({dt:1/20,time:t,draw:1},t)
  if(!integrated)applyInspection(weapon.root,index,t)
  renderer.render(scene,cam)
  const x=i%3*w,y=Math.floor(i/3)*(h+1)
  ctx.drawImage(renderer.domElement,x,y,w-1,h)
  ctx.fillStyle='#fff';ctx.font='bold 15px Segoe UI'
  ctx.fillText(name,x+12,y+23)
 })
 return board.toDataURL('image/jpeg',.92).split(',')[1]
}
},readFileSync('arsenal.js','utf8').includes('applyInspection'))
const dest='progress/feel-preview/inspect'
const ff=spawn(process.env.LOCALAPPDATA+'/ms-playwright/ffmpeg-1013/ffmpeg-win64.exe',['-y','-loglevel','error','-f','image2pipe','-framerate','20','-c:v','mjpeg','-i','pipe:0','-c:v','libvpx-vp9','-pix_fmt','yuv420p','-deadline','realtime','-cpu-used','6','-b:v','3M',dest+'.webm'],{stdio:['pipe','inherit','inherit'],windowsHide:true})
const done=once(ff,'exit')
for(let i=0;i<60;i++){
 const bytes=Buffer.from(await page.evaluate(t=>frame(t),i/20),'base64')
 if(i===18)writeFileSync(dest+'.jpg',bytes)
 if(!ff.stdin.write(bytes))await once(ff.stdin,'drain')
}
ff.stdin.end()
console.log(await done)
}finally{await browser.close();await server.close()}
