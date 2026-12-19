import {createServer} from 'vite'
import {chromium} from 'playwright'
import {writeFileSync} from 'node:fs'
const server=await createServer({server:{host:'127.0.0.1',port:5386,hmr:false,strictPort:true}})
await server.listen()
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||process.env.LOCALAPPDATA+'/ms-playwright/chromium_headless_shell-1243/chrome-headless-shell-win64/chrome-headless-shell.exe',args:['--enable-unsafe-swiftshader']})
try{
const page=await browser.newPage()
await page.route('**/preview',r=>r.fulfill({contentType:'text/html',body:'<!doctype html>'}))
await page.goto(server.resolvedUrls.local[0]+'preview')
const result=await page.evaluate(async()=>{
const T=await import('/node_modules/three/build/three.module.js')
const {createWeapon}=await import('/arsenal.js')
const {skinNames,palettes}=await import('/variants.js')
const {catalog}=await import('/gameplay.js')
const renderer=new T.WebGLRenderer({antialias:true})
const w=400,h=192
const board=document.createElement('canvas')
board.width=w*3;board.height=h*5
const ctx=board.getContext('2d')
ctx.fillStyle='#061320';ctx.fillRect(0,0,board.width,board.height)
const order=[1,2,3,4,6,7,10,12,11,0,8,9,5]
order.forEach((id,i)=>{
 const weapon=createWeapon(id,false,2)
 const root=weapon.root
 const scene=new T.Scene()
 const fill=new T.DirectionalLight(0xfff4db,2.1)
 fill.position.set(-2,4,1)
 scene.add(fill,new T.HemisphereLight(0xeafaff,0xd7b5a3,1.8),root)
 scene.background=new T.Color(0x243b51)
 root.rotation.set(.16,id===5?Math.PI-.17:1.39,0,'YXZ')
 if(id===8)root.children[1].position.set(-.12,-.07,.064)
 root.updateMatrixWorld()
 const box=new T.Box3()
 root.traverse(m=>{if(m.isMesh&&m.material.isMeshStandardMaterial&&!m.material.transparent&&!m.isInstancedMesh)box.expandByObject(m,true)})
 root.position.sub(box.getCenter(new T.Vector3()))
 const size=box.getSize(new T.Vector3())
 const width=id===5?w*3:w,height=id===5?h:h
 renderer.setSize(width,height)
 const a=width/height,s=Math.max(size.y*.84,size.x*.57/a)
 const cam=new T.OrthographicCamera(-s*a,s*a,s*1.16,-s*.84,.01,8)
 cam.position.z=3
 renderer.render(scene,cam)
 const x=i%3*w,y=Math.floor(i/3)*h
 ctx.drawImage(renderer.domElement,x,y,width-2,height-2)
 ctx.fillStyle='#fff';ctx.font='bold 15px Segoe UI'
 ctx.fillText(catalog[id].name,x+14,y+23)
 ctx.fillStyle='#'+palettes[id][2].toString(16).padStart(6,'0')
 ctx.textAlign='right';ctx.fillText(skinNames[id].toUpperCase(),x+width-14,y+23);ctx.textAlign='left'
})
return board.toDataURL('image/jpeg',.95).split(',')[1]
})
writeFileSync('progress/feel-preview/skins.jpg',Buffer.from(result,'base64'))
}finally{await browser.close();await server.close()}
