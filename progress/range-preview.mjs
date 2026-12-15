import {chromium} from "playwright"
import fs from 'node:fs'
const b=await chromium.launch({executablePath:'C:/Users/Marius/AppData/Local/ms-playwright/chromium_headless_shell-1243/chrome-headless-shell-win64/chrome-headless-shell.exe',args:['--enable-unsafe-swiftshader']})
const p=await b.newPage({viewport:{width:1200,height:720}})
p.on('pageerror',console.log)
await p.route('http://preview/**',r=>{let f=r.request().url().slice(15); return f?r.fulfill({contentType:'text/javascript',body:fs.readFileSync(f)}):r.fulfill({contentType:'text/html',body:'<body style="margin:0;"><script type=importmap>{"imports":{"three":"/node_modules/three/build/three.module.js","three/addons/":"/node_modules/three/examples/jsm/"}}</script>'})})
await p.goto('http://preview/')
try{
await p.evaluate(async()=>{
const T=await import('three'),{createAvatar}=await import('/avatar.js'),{createMap}=await import('/map.js'),{createRange,stations}=await import('/range.js')
const r=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
r.setSize(1200,720)
document.body.appendChild(r.domElement)
let s=new T.Scene(),cam=new T.PerspectiveCamera(60,1200/720,.02,300)
let sun=new T.DirectionalLight(0xffefd7,2);sun.position.set(-18,27,17)
s.add(sun,new T.HemisphereLight(0xcbefff,0xfac7a0,1.72))
await createMap(s,()=>{})
createRange(s,()=>{})
for(let [x,z] of stations){let a=createAvatar(1);s.add(a.root);a.root.position.set(x,0,z);a.root.rotation.y=Math.PI}
window.view=(x,y,z,dx,dy,dz)=>{cam.position.set(x,y,z);cam.lookAt(dx,dy,dz);r.render(s,cam)}
window.view(0,2.3,-10,0,4,-32)
})
await p.screenshot({path:'progress/view.jpg'})
await p.evaluate(()=>window.view(-3.2,2.1,-35,-3.2,2.8,-54))
await p.screenshot({path:'progress/view2.jpg'})
await p.evaluate(()=>window.view(11,2,-36,11,2.5,-50))
await p.screenshot({path:'progress/view3.jpg'})
}finally{await b.close()}




