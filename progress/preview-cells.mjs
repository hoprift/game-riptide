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
for(let i=0;i<12;i++){
let s=new T.Scene(),cam=new T.PerspectiveCamera(50,300/240,.02,30)
s.background=new T.Color(i%2?0x486684:0x507491)
let sun=new T.DirectionalLight(0xfffaf0,2);sun.position.set(-5,5,-2)
s.add(sun,new T.HemisphereLight(0xfffaff,0xddddff,1.8))
let a=createAvatar(),w=createWeapon(Math.floor(i/4),true)
if(false){s.add(a.root);a.socket.add(w.root);cam.position.set(-2.7,1,-1.46);cam.lookAt(0,.92,-.12)}
else {s.add(w.root);cam.position.set(-.12,-.06,.025);cam.lookAt(.02,-.16,-.33)}
for(let j=0;j<90;j++){
const dt=1/60,reload=[.23,.37,.52,.65][i%4],params={dt,speed:0,grounded:i!==1,sneak:i===2,vertical:1,reload}
a.update(params);w.update(params)
}
r.setViewport(i%4*300,480-Math.floor(i/4)*240,300,240)
r.setScissor(i%4*300,480-Math.floor(i/4)*240,300,240)
r.render(s,cam)
}
})
await p.screenshot({path:'progress/check-cells.jpg'})
await b.close()


