import {chromium} from 'playwright'
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,args:['--enable-unsafe-swiftshader']})
try{
  const p=await browser.newPage({viewport:{width:960,height:540}})
  p.on('pageerror',console.error)
  await p.route('**/main.js*',async route=>{
    const response=await route.fetch()
    await route.fulfill({response,body:await response.text()+'\n'+`
      window.profileScene=async()=>{
        renderer.setAnimationLoop(null)
        renderer.info.autoReset=false
        const results={}
        function measure(name){
          renderer.info.reset()
          animate(1/60)
          const {calls,triangles}=renderer.info.render
          results[name]={calls,triangles}
        }
        measure('plaza')
        player.position.set(-3.2,0,-35)
        measure('hall')
        const {createArena}=await import('/duel.js')
        arena=await createArena(sound)
        moveTo(arena)
        arena.spawn({you:'a',players:[{id:'a',team:0},{id:'b',team:1,start:[0,0,-17]}]},1)
        player.position.set(0,0,17)
        measure('duel')
        third=true
        measure('third')
        return results
      }
    `})
  })
  await p.goto('http://127.0.0.1:5218/')
  await p.waitForFunction(()=>!!window.profileScene)
  console.log(await p.evaluate(()=>profileScene()))
}finally{await browser.close()}
