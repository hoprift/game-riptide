import {chromium} from 'playwright'
import {execFileSync,spawn} from 'node:child_process'
import {once} from 'node:events'
import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,args:['--enable-unsafe-swiftshader']})
const errors=[]
try{
  for(const old of [true,false]){
    const page=await browser.newPage({viewport:{width:768,height:432}})
    page.on('pageerror',e=>{errors.push(e);console.error(e)})
    await page.routeWebSocket('**/*',()=>{})
    await page.addInitScript(()=>localStorage.setItem('riptide.settings.v1',JSON.stringify({shadows:false})))
    await page.route(/\/(main|avatar|arsenal|movement)\.js(\?|$)/,async route=>{
      const response=await route.fetch()
      const name=new URL(route.request().url()).pathname.slice(1)
      let body=await response.text()
      if(old){
        const prior=execFileSync('git',['show','19b5580:'+name],{encoding:'utf8'})
        // Keep Vite's resolved imports and use the original animation and movement code.
        body=body.split('\n').filter(line=>line.startsWith('import ')).join('\n')+'\n'+prior.replace(/^import .*$/gm,'')
      }
      if(name==='main.js')body+='\n'+`
        renderer.setAnimationLoop(null)
        setPlaying(true)
        window.motionFrame=i=>{
          const t=i%60
          if(!t){resetPlayer(createMovement(boxes));third=i>=60}
          keys.clear()
          if(t<49)keys.add('KeyW')
          if(t>=5&&t<43)keys.add('ShiftLeft')
          if(t>=14&&t<25)keys.add('KeyD')
          if(t===30)keys.add('Space')
          yaw=-.16*Math.sin(Math.PI*t/50)
          for(let n=0;n<2;n++)animate(1/48)
          if(!Number.isFinite(camera.position.y)||!Number.isFinite(camera.fov))throw Error('Camera pose')
          return canvas.toDataURL('image/jpeg',.91).split(',')[1]
        }
      `
      await route.fulfill({response,body})
    })
    await page.goto('http://127.0.0.1:5218/')
    await page.waitForFunction(()=>!!window.motionFrame)
    const path=process.env.FFMPEG_PATH||process.env.PLAYWRIGHT_BROWSERS_PATH+'/ffmpeg-1013/ffmpeg-win64.exe'
    const label=old?'131-Vorher':'132-Nachher'
    const ff=spawn(path,['-y','-loglevel','error','-f','image2pipe','-r','24','-c:v','mjpeg','-i','pipe:0','-an','-c:v','libvpx-vp9','-threads','4','-speed','5','-b:v','1550k','-pix_fmt','yuv420p','progress/'+label+'.webm'],{windowsHide:true,stdio:['pipe','ignore','inherit']})
    const done=once(ff,'close')
    try{
      for(let i=0;i<120;i++){
        const frame=Buffer.from(await page.evaluate(i=>window.motionFrame(i),i),'base64')
        if([20,76,96].includes(i))writeFileSync('progress/'+label+i+'.jpg',frame)
        if(!ff.stdin.write(frame))await once(ff.stdin,'drain')
      }
    }finally{ff.stdin.end()}
    assert.equal((await done)[0],0)
    await page.close()
    console.log(label,'120 frames')
  }
  assert.deepEqual(errors,[])
}finally{await browser.close()}
