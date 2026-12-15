import {chromium} from 'playwright'
import fs from 'node:fs'
const b=await chromium.launch({executablePath:'C:/Users/Marius/AppData/Local/ms-playwright/chromium_headless_shell-1243/chrome-headless-shell-win64/chrome-headless-shell.exe',args:['--enable-unsafe-swiftshader']})
try{
const p=await b.newPage({viewport:{width:1152,height:648}})
p.on('pageerror',console.log)
p.on('console',m=>{if(m.type()==='error')console.log(m.text())})
await p.route('http://preview/**',r=>{let f=r.request().url().slice(15);return f?r.fulfill({contentType:f.endsWith('.glb')?'model/gltf-binary':'text/javascript',body:fs.readFileSync(f.endsWith('.glb')?'public/'+f:f)}):r.fulfill({contentType:'text/html',body:'<body style="margin:0;"><script type=importmap>{"imports":{"three":"/node_modules/three/build/three.module.js","three/addons/":"/node_modules/three/examples/jsm/"}}</script>'})})
await p.goto('http://preview/')
await p.evaluate(async()=>{
const T=await import('three'),{createMomiji}=await import('/momiji.js')
const r=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
r.shadowMap.enabled=true
r.shadowMap.type=T.PCFShadowMap
r.setSize(1152,648)
document.body.appendChild(r.domElement)
const scene=new T.Scene()
const animate=await createMomiji(scene,()=>{}); animate(4.5)
window.render=([x,y,z,a,h,c,f])=>{const cam=new T.PerspectiveCamera(f,16/9,.025,300);cam.position.set(x,y,z);cam.lookAt(a,h,c);r.render(scene,cam)}
})
const views={poster:[-5,4.7,9,0,6.6,0,78],look:[-1,4,19,0,5.4,0,67],front:[-3,3,18,0,6,0,62],side:[-7,3,10,1,4,0,66],portrait:[-7,4.2,12,1,5,0,65],scene:[-10,6.5,17,0,5,0,62],low:[-2.2,1.62,8,2,4,1,75],yard:[-1,2.1,18,0,3.8,0,68],yard2:[-2.7,2.05,16,2,3.65,0,68],inside:[10.8,1.6,5.3,11,2,0,77],entry:[9.6,1.64,10,11,2,4,70],bay:[4.7,1.64,3.6,9,2,2,69],plan:[12,43,24,0,0,0,51],start:[0,1.64,17,0,4,0,74],hero:[-5,3.8,12,2,4,0,64],lane:[14,1.64,10,7,3,-7,68],top:[-13,17,23,1,2,1,63],back:[0,1.65,-17,0,4,0,74]}
for(const pair of process.argv.slice(2)){
const [n,v]=pair.split(':')
await p.evaluate(pos=>window.render(pos),views[v])
await p.screenshot({path:n==='cover'?'public/momiji.jpg':(n.startsWith('test')?'progress/':'public/live/')+n+'-Momiji.jpg',quality:92})
}
}finally{await b.close()}


