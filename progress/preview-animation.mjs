import {chromium} from "playwright"
import fs from 'node:fs'
const b=await chromium.launch({executablePath:'C:/Users/Marius/AppData/Local/ms-playwright/chromium_headless_shell-1243/chrome-headless-shell-win64/chrome-headless-shell.exe',args:['--enable-unsafe-swiftshader']})
const p=await b.newPage({viewport:{width:1200,height:720}})
p.on('pageerror',console.log)
await p.route('http://preview/**',r=>{let f=r.request().url().slice(15); return f?r.fulfill({contentType:'text/javascript',body:fs.readFileSync(f)}):r.fulfill({contentType:'text/html',body:'<body style="margin:0;"><script type=importmap>{"imports":{"three":"/node_modules/three/build/three.module.js","three/addons/":"/node_modules/three/examples/jsm/"}}</script>'})})
await p.goto('http://preview/')
await p.evaluate(async()=>{
const T=await import('three'),{createAvatar}=await import('/avatar.js'),{createWeapon}=await import('/arsenal.js')
const r=new T.WebGLRenderer({antialias:true})
r.setSize(1200,720)
document.body.appendChild(r.domElement)
r.setScissorTest(true)
for(let i=0;i<8;i++){
let s=new T.Scene(),cam=new T.PerspectiveCamera(i<4?46:74,300/360,.02,30)
s.background=new T.Color(i%2?0x486684:0x507491)
let sun=new T.DirectionalLight(0xfffaf0,2);sun.position.set(-5,5,-2)
s.add(sun,new T.HemisphereLight(0xfffaff,0xddddff,1.8))
let a=createAvatar(),w=createWeapon(1,i>3)
if(i<4){s.add(a.root);a.socket.add(w.root);cam.position.set(-2.7,1,-1.46);cam.lookAt(0,.92,-.12)}
else s.add(w.root)
for(let j=0;j<90;j++){
const dt=1/60,reload=[0,0,0,.49,.3,.49,.63,0][i],params={dt,speed:[8.6,6,2.4,0,0,0,0,8.6][i],grounded:i!==1,sneak:i===2,vertical:1,reload}
a.update(params);w.update(params)
}
r.setViewport(i%4*300,i<4?360:0,300,360)
r.setScissor(i%4*300,i<4?360:0,300,360)
r.render(s,cam)
}
})
await p.evaluate(()=>{['SPRINT','SPRUNG','SCHLEICHEN','NACHLADEN','01 / ANHEBEN','02 / ABTAUCHEN','03 / IMPULS','SPRINT · EGO'].forEach((text,i)=>{
 const el=document.createElement('span')
 el.style.cssText='position:fixed;left:'+(i%4*300+16)+'px;top:'+(i<4?14:378)+'px;font:bold 15px monospace;letter-spacing:1px;color:#99ffe1;'
 el.textContent=text;document.body.appendChild(el)
})})
await p.screenshot({path:'progress/check-animation.jpg'})
await b.close()

