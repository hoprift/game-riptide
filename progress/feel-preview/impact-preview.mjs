import {chromium} from 'playwright'
import {createServer} from 'vite'
import {writeFileSync,mkdirSync} from 'node:fs'
const server=await createServer({server:{port:5413,host:'127.0.0.1'},cacheDir:'node_modules/.vite-impact'})
await server.listen()
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage()
  await page.route('**/preview',r=>r.fulfill({contentType:'text/html',body:'<html></html>'}))
  await page.goto('http://127.0.0.1:5413/preview')
  await page.evaluate(async()=>{
    const T=await import('/node_modules/three/build/three.module.js')
    const {createHitEffects}=await import('/hit-effects.js')
    const fx=createHitEffects(),scene=new T.Scene()
    const renderer=new T.WebGLRenderer({antialias:true})
    renderer.setSize(1000,320)
    const cam=new T.OrthographicCamera(-4,4,1.28,-1.28,.01,20)
    cam.position.z=4
    scene.background=new T.Color(0x102335)
    const ray=new T.Ray(new T.Vector3(),new T.Vector3(0,0,-1))
    const panel=new T.Group()
    const names=['Produce Cart','Cargo','Wall','Shield']
    for(let i=0;i<4;i++){
      const m=new T.Mesh(new T.PlaneGeometry(1.96,2.52),new T.MeshBasicMaterial({color:[0x533523,0x354752,0x636260,0x132f45][i]}))
      m.name=names[i]
      m.position.x=-3+i*2
      panel.add(m)
    }
    scene.add(panel)
    scene.updateMatrixWorld()
    fx.attach(scene)
    const output=document.createElement('canvas')
    output.width=1000;output.height=320
    const ctx=output.getContext('2d')
    window.frame=f=>{
      if(f===5||f===30){
        for(let i=0;i<4;i++){
          const x=-3+i*2+(f===5?-.14:.14),y=f===5?-.12:.12
          ray.origin.set(x,y,3)
          const point=new T.Vector3(x,y,0)
          if(i===3)fx.shieldBreak(point)
          else fx.surface(panel,ray,point,undefined,[new T.Box3(new T.Vector3(-4,-2,-1),new T.Vector3(4,2,0))])
        }
      }
      fx.update(1/40,cam)
      renderer.render(scene,cam)
      ctx.drawImage(renderer.domElement,0,0)
      ctx.fillStyle='#fff'
      ctx.font='bold 17px Segoe UI'
      ctx.textAlign='center'
      ;['HOLZ','METALL','BETON','SCHILDBRUCH'].forEach((label,i)=>ctx.fillText(label,i*250+125,39))
      return output.toDataURL().split(',')[1]
    }
  })
  const folder='progress/feel-preview/impact-frames'
  mkdirSync(folder,{recursive:true})
  for(let f=0;f<58;f++)writeFileSync(folder+'/'+String(f).padStart(2,'0')+'.png',Buffer.from(await page.evaluate(f=>window.frame(f),f),'base64'))
}finally{await browser.close();await server.close()}

