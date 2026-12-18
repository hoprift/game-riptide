import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({viewport:{width:1088,height:650}})
  const errors=[]
  page.on('pageerror',e=>{errors.push(e);console.error(e)})
  await page.route('**/main.js*',async route=>{
    const response=await route.fetch()
    await route.fulfill({response,body:await response.text()+'\n'+`
      window.checkFX=async()=>{
        renderer.setAnimationLoop(null)
        const {createArena}=await import('/duel.js')
        arena=await createArena(sound)
        moveTo(arena)
        arena.spawn({you:'a',players:[{id:'a',team:0},{id:'b',team:1,start:[0,0,-17]}]},1)
        const m=createMovement(arena.boxes,-21)
        resetPlayer(m)
        m.position.set(4.85,0,12.92)
        third=true
        for(let i=0;i<6;i++)m.update(.035,new Set(['Space','KeyW']),0)
        animate(0)
        return {mantle:m.mantle,metal:surfaceAt(new V(11,.05,2)),snow:surfaceAt(new V(0,0,17))}
      }
      window.checkStreak=()=>{
        hud.resetFeedback()
        hud.hit(true,false)
        return hud.hit(true,true)
      }
      window.testImpact=()=>{
        moveTo(solo)
        third=false
        resetPlayer(createMovement(boxes))
        player.position.set(-4.8,0,-34.2)
        animate(0)
        pulse(0,0)
        animate(.05)
        animate(.05)
        animate(.05)
        for(const a of document.querySelector('#rt-hud').getAnimations({subtree:true})){
          a.pause()
          a.currentTime=170
        }
        return {kills,count:scene.getObjectByName('Impact shards').count}
      }
    `})
  })
  await page.goto('http://127.0.0.1:5218/')
  await page.click('#play')
  await page.waitForFunction(()=>!!document.pointerLockElement)
  const pose=await page.evaluate(()=>checkFX())
  console.log(pose)
  assert.ok(pose.mantle>0&&pose.mantle<1)
  assert.equal(pose.metal,'metal')
  assert.equal(pose.snow,'snow')
  await page.screenshot({path:'progress/97-Klettern.jpg',quality:94})
  const result=await page.evaluate(()=>testImpact())
  console.log(result)
  assert.equal(result.kills,1)
  assert.ok(result.count>0)
  assert.ok(await page.locator('.rt-hit.rt-final.rt-critical').count())
  assert.ok((await page.locator('.rt-damage-number:visible').first().textContent()).includes('100'))
  await page.screenshot({path:'progress/133-Treffer.jpg',quality:94})
  await page.emulateMedia({reducedMotion:'reduce'})
  assert.equal(await page.evaluate(()=>window.checkStreak()),2)
  assert.deepEqual(errors,[])
}finally{await browser.close()}
