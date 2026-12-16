import {chromium} from 'playwright'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,args:['--enable-unsafe-swiftshader']})
const path=process.env.FFMPEG_PATH||process.env.PLAYWRIGHT_BROWSERS_PATH+'/ffmpeg-1013/ffmpeg-win64.exe'
try{
  const page=await browser.newPage({viewport:{width:960,height:540}})
  page.on('pageerror',console.error)
  await page.route('**/main.js*',async route=>{
    const response=await route.fetch()
    await route.fulfill({response,body:await response.text()+'\n'+`
      // Render the live first-person model at fixed time intervals for the preview.
      renderer.setAnimationLoop(null)
      loadout.switchTo(2)
      const model=weapons[2].fp
      for(const {fp} of weapons)fp.root.visible=fp===model
      camera.position.set(0,1.61,18)
      camera.rotation.set(-.04,0,0)
      renderer.clear()
      renderer.render(scene,camera)
      const backdrop=document.createElement('canvas')
      backdrop.width=canvas.width;backdrop.height=canvas.height
      backdrop.getContext('2d').drawImage(canvas,0,0)
      hands.background=new T.CanvasTexture(backdrop)
      hands.background.colorSpace=T.SRGBColorSpace
      window.renderPreview=(i)=>{
        model.root.visible=true
        const t=i/30,item=catalog[loadout.index]
        const hit=t>=1.15&&t<1.15+item.animation?1-(t-1.15)/item.animation:0
        const inspect=t>2&&t<8?t-2:0
        model.update({dt:1/30,time:t,speed:0,draw:Math.min(1,t/item.draw),fire:hit},inspect)
        renderer.clear()
        renderer.render(hands,bayonetView)
        model.root.traverse(node=>{if(!node.matrixWorld.elements.every(Number.isFinite))throw Error('Invalid pose')})
        return canvas.toDataURL('image/jpeg',.92).split(',')[1]
      }
    `})
  })
  await page.goto('http://127.0.0.1:5218/')
  await page.waitForFunction(()=>!!window.renderPreview)
  const ff=spawn(path,['-y','-loglevel','error','-f','image2pipe','-r','30','-c:v','mjpeg','-i','pipe:0','-an','-c:v','libvpx-vp9','-threads','4','-speed','5','-b:v','1900k','-pix_fmt','yuv420p','progress/128-Bayonet.webm'],{windowsHide:true,stdio:['pipe','ignore','inherit']})
  const done=once(ff,'close')
  const sizes=new Set()
  try{
    for(let i=0;i<246;i++){
      const frame=Buffer.from(await page.evaluate(i=>window.renderPreview(i),i),'base64')
      sizes.add(frame.length)
      if([8,12,25,37,39,42,45,47,61,83,104,121,174].includes(i))writeFileSync('progress/knife-'+i+'.jpg',frame)
      if(!ff.stdin.write(frame))await once(ff.stdin,'drain')
    }
  }finally{ff.stdin.end()}
  assert.equal((await done)[0],0)
  assert.ok(sizes.size>70,'Expected animated foreground')
  console.log('246 finite frames, 30 fps')
}finally{await browser.close()}
