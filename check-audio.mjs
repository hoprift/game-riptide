import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { writeFile } from 'node:fs/promises'
import { createAudio } from './audio.js'

const browser = await chromium.launch({executablePath:process.env.CHROME_PATH})
try {
  const page = await browser.newPage()
  await page.addScriptTag({content:createAudio.toString()})
  const render = mode => page.evaluate(async mode=>{
    const rate=44100
    const preview=mode==='preview'
    const ctx=new OfflineAudioContext(2,rate*(preview?8:1),rate)
    window.AudioContext=function(){return ctx}
    const sound=window.createAudio()
    sound.volumes({volFeedback:mode==='feedbackOff'?0:1,volSelf:.55,volOpponent:.8})
    sound.unlock()
    const at=(time,fn)=>ctx.suspend(time).then(()=>{fn();return ctx.resume()})
    const finish=()=>sound.round({phase:'finished',winner:'a',you:'a'})
    if(mode==='open'||mode==='covered'){
      const blocked=mode==='covered'
      const mix={distance:5,pan:.5,gain:blocked?.38:.88,cutoff:blocked?1400:14000}
      sound.play('remoteShot',{weapon:2,...mix})
      sound.remoteStep({surface:'metal',speed:6,...mix})
    }else if(mode==='impact'){
      sound.play('impact',{pitch:3200,pan:-.4,gain:.7})
    }else if(mode==='victory'){
      sound.round({phase:'break',winner:'a',you:'a'})
      finish()
    }else if(mode==='shield'){
      sound.play('damage',{shielded:true})
      sound.play('damage',{shielded:true,broken:true})
    }else if(mode==='silent'){
      sound.play('step',{speed:4,silent:true})
      sound.remoteStep({distance:1,speed:5,pan:.8,silent:true})
    }else if(!preview){
      sound.mute(mode==='muted')
      sound.play('ui')
      sound.play('hit',{head:true})
      sound.play('kill')
      finish()
    }else{
      sound.environment({active:false})
      sound.play('ui')
      at(.29,()=>sound.play('purchase'))
      at(.8,()=>sound.round({phase:'countdown'}))
      at(1.6,()=>sound.round({phase:'live'}))
      at(1.9,()=>sound.environment({zone:'mountain',active:true,indoor:false}))
      at(2,()=>sound.play('step',{speed:7,surface:'snow'}))
      at(2.27,()=>sound.play('step',{speed:8,surface:'snow'}))
      at(2.54,()=>sound.play('jump'))
      at(3.13,()=>sound.play('land',{surface:'metal',strength:.88}))
      at(3.5,()=>sound.remoteStep({distance:3,surface:'metal',speed:6,pan:-.7}))
      at(3.8,()=>sound.remoteStep({distance:2,surface:'metal',speed:6,pan:.6}))
      at(4.3,()=>sound.play('hit'))
      at(4.53,()=>sound.play('hit'))
      at(4.79,()=>sound.play('hit',{head:true}))
      at(5.18,()=>{sound.play('kill');finish()})
    }
    const result=await ctx.startRendering()
    const pcm=new Int16Array(result.length*2)
    let peak=0
    for(let i=0;i<2;i++){
      const channel=result.getChannelData(i)
      channel.forEach((v,j)=>{
        peak=Math.max(peak,Math.abs(v))
        pcm[2*j+i]=Math.round(v*32767)
      })
    }
    const blob=new Blob([pcm])
    const data=await new Promise(resolve=>{
      const reader=new FileReader()
      reader.onload=()=>resolve(reader.result.split(',')[1])
      reader.readAsDataURL(blob)
    })
    return {peak,data,rate}
  },mode)
  for(const mode of ['silent','muted','feedbackOff','victory'])
    assert.equal((await render(mode)).peak,0,mode)
  assert.ok((await render('shield')).peak>.01)
  const open=(await render('open')).peak, covered=(await render('covered')).peak
  assert.ok(open>covered&&covered>0)
  assert.ok((await render('impact')).peak>0)
  console.log('Open and covered peak',open,covered)
  const {peak,data,rate}=await render('preview')
  assert.ok(peak>.1 && peak<1)
  const pcm=Buffer.from(data,'base64')
  const header=Buffer.alloc(44)
  header.write('RIFF')
  header.writeUInt32LE(pcm.length+36,4)
  header.write('WAVEfmt ',8)
  header.writeUInt32LE(16,16)
  header.writeUInt16LE(1,20)
  header.writeUInt16LE(2,22)
  header.writeUInt32LE(rate,24)
  header.writeUInt32LE(rate*4,28)
  header.writeUInt16LE(4,32)
  header.writeUInt16LE(16,34)
  header.write('data',36)
  header.writeUInt32LE(pcm.length,40)
  if(!process.argv.includes('--check'))await writeFile('progress/sounddesign.wav',Buffer.concat([header,pcm]))
  console.log('Silent walk, mute, feedback gain and preview OK',peak)
} finally {
  await browser.close()
}
