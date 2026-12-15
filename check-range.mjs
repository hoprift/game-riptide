import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({viewport:{width:1152,height:648}})
  const errors=[]
  page.on('pageerror',err=>{errors.push(err);console.error(err)})
  page.setDefaultTimeout(20000)
  // Instrument only this test tab, leaving the game build free of debug controls.
  await page.route('**/main.js*',async route=>{
    const response=await route.fetch()
    const body=await response.text()
    await route.fulfill({response,body:body+'\n'+`
      window.checkRange={
        view(x,z,az=0,tilt=0){player.position.set(x,0,z);yaw=az;pitch=tilt;recoil.reset()},
        targets,discs,boxes,visibility,player,loadout,render:animate
      }
    `})
  })
  await page.goto('http://127.0.0.1:5218/')
  await page.waitForFunction(()=>!!window.checkRange)
  await page.click('#play')
  await page.waitForFunction(()=>document.pointerLockElement && document.querySelector('#start').hidden)
  const frame=()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))))
  async function shot(name,...pos){
    await page.evaluate(args=>window.checkRange.view(...args),pos)
    await frame()
    await page.screenshot({path:'progress/'+name+'.jpg',quality:91})
  }
  await shot('66-Platz',0,18)
  await shot('67-Hof',-2,-12,-.1,.08)
  await shot('68-Halle',-3.2,-35)
  await shot('69-Galerie',11,-36)
  const result=await page.evaluate(()=>{
    const {targets,discs,boxes,player}=window.checkRange
    const blocked=(x,z)=>boxes.some(b=>b.min.y<1.8&&b.max.y>.36&&x>b.min.x-.34&&x<b.max.x+.34&&z>b.min.z-.34&&z<b.max.z+.34)
    // Flood-fill the actual movement boxes at half-metre intervals.
    const queue=[[0,18]],seen=new Set(['0,18'])
    for(const [x,z] of queue)for(const [dx,dz] of [[.5,0],[-.5,0],[0,.5],[0,-.5]]){
      const a=x+dx,b=z+dz,k=a+','+b
      if(a< -15.5||a>15.5||b< -67.5||b>20.5||seen.has(k)||blocked(a,b))continue
      queue.push([a,b])
      seen.add(k)
    }
    const unreachable=targets.filter(t=>!queue.some(([x,z])=>Math.hypot(x-t.x,z-t.z)<1.5))
    return {actors:targets.length,plates:discs.length,unreachable:unreachable.map(t=>[t.x,t.z]),
      hall:seen.has('-3,-35'),gallery:seen.has('11,-36'),overlap:targets.filter(t=>blocked(t.x,t.z)).map(t=>[t.x,t.z])}
  })
  console.log(result)
  assert.equal(result.actors,20)
  assert.equal(result.plates,6)
  assert.deepEqual(result.unreachable,[])
  assert.deepEqual(result.overlap,[])
  assert.ok(result.gallery&&result.hall)
  assert.deepEqual(errors,[])
}finally{await browser.close()}
