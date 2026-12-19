import {createServer} from 'vite'
import {chromium} from 'playwright'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {readFileSync} from 'node:fs'
const server=await createServer({server:{host:'127.0.0.1',port:5379,hmr:false}})
await server.listen()
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||process.env.LOCALAPPDATA+'/ms-playwright/chromium_headless_shell-1243/chrome-headless-shell-win64/chrome-headless-shell.exe',args:['--enable-unsafe-swiftshader']})
try{
  const ui=readFileSync('party-ui.js','utf8').split('<div id="duel-result">')[1].split('`')[0]
  const p=await browser.newPage({viewport:{width:1024,height:576}})
  await p.route('**/preview.html',r=>r.fulfill({contentType:'text/html',body:`<style>*{box-sizing:border-box}body{margin:0;overflow:hidden;background:url('/sirocco.jpg') center/cover}</style><div id="duel-hud" class="pt-finished"><div id="duel-result" class="pt-win">${ui}`}))
  await p.goto(server.resolvedUrls.local[0]+'preview.html')
  await p.evaluate(async()=>{
    for(const f of ['ui','party-ui','death-recap','victory'])await import('/'+f+'.css')
    const {createVictory}=await import('/victory.js')
    const {createRecap}=await import('/death-recap.js')
    const T=await import('/node_modules/three/build/three.module.js')
    const r=new T.WebGLRenderer({alpha:true,antialias:true})
    r.autoClear=false;r.setSize(innerWidth,innerHeight)
    document.body.append(r.domElement)
    const lights=new T.Scene(),fill=new T.DirectionalLight(0xfff4db,2.1)
    fill.position.set(-2,4,1)
    lights.add(fill,new T.HemisphereLight(0xeafaff,0xd7b5a3,1.8))
    const v=createVictory(lights)
    const state={phase:'finished',winner:1,won:true,you:1,mode:'2v2',round:4,players:[{id:1,team:0,hp:80,dealt:242,received:120},{id:2,team:0,hp:0}]}
    const get=id=>document.getElementById('duel-'+id)
    get('replay').hidden=false
    get('outcome').textContent='Sieg'
    get('caption').textContent='Sirocco · 3 : 1'
    get('consent').textContent='1 / 4 bereit für die Revanche'
    createRecap(get('hud')).update(state)
    window.next=()=>{r.clear();v.draw(r,state,null,.05)}
    next()
  })
  await p.waitForTimeout(500)
  const ff=spawn(process.env.LOCALAPPDATA+'/ms-playwright/ffmpeg-1013/ffmpeg-win64.exe',['-y','-loglevel','error','-f','image2pipe','-framerate','20','-c:v','mjpeg','-i','pipe:0','-c:v','libvpx-vp9','-pix_fmt','yuv420p','-deadline','realtime','-cpu-used','6','-b:v','3M','progress/feel-preview/victory.webm'],{stdio:['pipe','inherit','inherit'],windowsHide:true})
  const done=once(ff,'exit')
  for(let i=0;i<55;i++){
    const frame=await p.screenshot({path:i===20?'progress/feel-preview/victory.jpg':undefined,type:'jpeg',quality:94})
    if(!ff.stdin.write(frame))await once(ff.stdin,'drain')
    await p.evaluate(()=>next())
  }
  ff.stdin.end()
  console.log(await done)
}finally{await browser.close();await server.close()}
