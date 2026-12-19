import {chromium} from 'playwright'
import {createServer} from 'vite'
import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const vite=await createServer({server:{hmr:false,port:5496,host:'127.0.0.1',strictPort:true},cacheDir:'node_modules/.vite-skinui'})
await vite.listen()
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||process.env.LOCALAPPDATA+'/ms-playwright/chromium_headless_shell-1243/chrome-headless-shell-win64/chrome-headless-shell.exe',args:['--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({viewport:{width:1088,height:650}})
 const errors=[]
 page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
 await page.route('**/preview',r=>r.fulfill({contentType:'text/html',body:'<!doctype html>'}))
 const base=vite.resolvedUrls.local[0]
 await page.goto(base+'preview')
 const imgs=await page.evaluate(async()=>{
  const T=await import('/node_modules/three/build/three.module.js')
  const {createWeapon}=await import('/arsenal.js')
  const renderer=new T.WebGLRenderer({antialias:true,alpha:true})
  renderer.setSize(520,260)
  const scene=new T.Scene()
  const key=new T.DirectionalLight(0xfff4db,2.1)
  key.position.set(-2,4,1)
  scene.add(key,new T.HemisphereLight(0xeafaff,0xd7b5a3,1.8))
  const cam=new T.OrthographicCamera(-1,1,.5,-.5,.01,20)
  cam.position.set(0,0,4)
  const images=[]
  for(let id=0;id<13;id++)for(const skin of id===5?[0,2]:[2]){
   const {root}=createWeapon(id,false,skin)
   if(id===8)root.children[1].position.set(0,-.091,.23)
   root.rotation.set(.16,id===5?Math.PI-.09:Math.PI/2-.09,0)
   scene.add(root)
   root.updateMatrixWorld(true)
   const box=new T.Box3()
   root.traverseVisible(mesh=>{
    if(!mesh.isMesh||mesh.isInstancedMesh)return
    if(!mesh.geometry.boundingBox)mesh.geometry.computeBoundingBox()
    box.union(mesh.geometry.boundingBox.clone().applyMatrix4(mesh.matrixWorld))
   })
   const size=box.getSize(new T.Vector3())
   root.position.sub(box.getCenter(new T.Vector3()))
   cam.zoom=1.83/Math.max(size.x,size.y*2)
   cam.updateProjectionMatrix()
   renderer.render(scene,cam)
   images.push([id,skin,renderer.domElement.toDataURL().split(',')[1]])
   scene.remove(root)
  }
  return images
 })
 for(const [id,v,b] of imgs)writeFileSync('public/live/look-'+id+'-'+v+'.png',Buffer.from(b,'base64'))
 console.log('Rendered',imgs.length)
 if(process.argv.includes('--check')){
  await page.goto(base)
  const open=async()=>{await page.click('#options');await page.click('[data-tab="3"]');await page.locator('.st-looks img').evaluateAll(imgs=>Promise.all(imgs.map(img=>img.decode())))}
  await open()
  assert.equal(await page.locator('.st-looks img').count(),38)
  for(const btn of await page.locator('.st-looks [data-variant="2"]').all())await btn.click()
  await page.click('[data-done]')
  await page.reload()
  await open()
  assert.equal(await page.locator('.st-looks [data-variant="2"][aria-pressed=true]').count(),13)
  await page.screenshot({path:'progress/feel-preview/skin-settings.jpg',quality:94})
  const profile=await page.locator('.rt-knife').evaluate(el=>el.style.getPropertyValue('--profile'))
  assert.match(profile,/look-5-2/)
  assert.deepEqual(errors,[])
  console.log('13 skins persisted after reload')
 }
} finally {await browser.close();await vite.close()}
