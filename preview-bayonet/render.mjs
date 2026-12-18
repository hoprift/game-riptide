import {rolldown} from 'rolldown'
import {chromium} from 'playwright'
import {readFileSync,writeFileSync} from 'node:fs'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {resolve} from 'node:path'

process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const bundle=await rolldown({input:'studio.js'})
const {output}=await bundle.generate({format:'iife',minify:true})
await bundle.close()
const html=readFileSync('index.html','utf8').replace(/<script .*<\/script>/,()=>'<script>'+output[0].code.replaceAll('</script','<\\/script')+'</script>')
writeFileSync('Bayonet.html',html)
const browser=await chromium.launch({channel:'msedge',args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({viewport:{width:960,height:680}})
  page.on('pageerror',console.error)
  await page.goto(pathToFileURL(resolve('Bayonet.html')).href)
  const capture=async (t,width)=>Buffer.from(await page.evaluate(([time,w])=>{
    if(time!==null){
      const input=document.querySelector('input')
      input.value=time
      input.dispatchEvent(new Event('input'))
    }
    const canvas=document.createElement('canvas')
    canvas.width=w
    canvas.height=w*9/16
    canvas.getContext('2d').drawImage(document.querySelector('canvas'),0,0,w,canvas.height)
    return canvas.toDataURL('image/jpeg',.945).split(',')[1]
  },[t,width]),'base64')
  writeFileSync('Modell.jpg',await capture(null,1600))
  await page.click('#players')
  writeFileSync('Spieler.jpg',await capture(null,1600))
  await page.click('#inspect')
  writeFileSync('Haltung.jpg',await capture(0,1600))
  writeFileSync('Inspektion.jpg',await capture(1.9,1600))
  if(process.argv.includes('--video')){
    const ff=spawn(process.env.FFMPEG_PATH||'ffmpeg',['-y','-loglevel','error','-f','image2pipe','-r','30','-c:v','mjpeg','-i','pipe:0','-an','-c:v','libvpx-vp9','-threads','4','-speed','5','-b:v','2600k','-pix_fmt','yuv420p','Animation.webm'],{windowsHide:true,stdio:['pipe','ignore','inherit']})
    const done=once(ff,'close')
    for(let i=0;i<180;i++){
      if(!ff.stdin.write(await capture(i/30,1152)))await once(ff.stdin,'drain')
    }
    ff.stdin.end()
    if((await done)[0])throw Error('Encoding failed')
  }else{
    for(const t of [0,1.2,1.9,3,4.2])writeFileSync('studio-'+t+'.jpg',await capture(t,640))
  }
}finally{await browser.close()}
