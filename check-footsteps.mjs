import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {createAudio} from './audio.js'

const browser = await chromium.launch({executablePath:process.env.CHROME_PATH})
try {
  const page = await browser.newPage()
  await page.addScriptTag({content: createAudio.toString()})
  const measure = opts => page.evaluate(async opts => {
    // Keep pitch and texture identical when comparing distances.
    let seed = 49
    Math.random = () => (seed = seed * 16807 % 2147483647) / 2147483647
    const ctx = new OfflineAudioContext(2, 14400, 48000)
    window.AudioContext = function(){return ctx}
    const sound = window.createAudio()
    sound.unlock()
    sound.mute(opts.mute)
    if (opts.local) sound.play('step', opts)
    else sound.remoteStep({pan:0, speed:5, ...opts})
    const result = await ctx.startRendering()
    return [0,1].map(i => {
      const channel = result.getChannelData(i)
      return Math.sqrt(channel.reduce((sum,v)=>sum + v*v, 0) / channel.length)
    })
  }, opts)
  const left = await measure({distance:2,pan:-1})
  const right = await measure({distance:2,pan:1})
  assert.ok(left[0] > left[1] * 5 && right[1] > right[0] * 5)
  const levels = []
  for(const distance of [0,3,7,12,22,32]) levels.push((await measure({distance}))[0])
  assert.ok(levels.every((level,i)=>!i || level < levels[i-1]))
  assert.equal(levels.at(-1),0)
  assert.deepEqual(await measure({distance:2,mute:true}),[0,0])
  assert.deepEqual(await measure({distance:2,speed:0}),[0,0])
  const walk = (await measure({local:true}))[0]
  assert.ok((await measure({local:true,speed:8}))[0] > walk)
  const low = (await measure({local:true,sneak:true}))[0]
  assert.ok(low > 0 && low < walk * .4)
  const surfaces=[]
  for(const surface of ['stone','snow','metal']){
    const near=await measure({surface,distance:2,pan:-1})
    const far=await measure({surface,distance:16,pan:-1})
    assert.ok(near[0]>near[1]*5&&near[0]>far[0]*2)
    surfaces.push((await measure({local:true,surface}))[0])
  }
  assert.equal(new Set(surfaces).size,3)
  const scene=opts=>page.evaluate(async opts=>{
    let seed=1209
    Math.random=()=> (seed=seed*16807%2147483647)/2147483647
    const ctx=new OfflineAudioContext(2,48000,48000)
    window.AudioContext=function(){return ctx}
    const sound=window.createAudio()
    sound.unlock()
    const state={zone:'arctic',active:true,indoor:false,yaw:.7,...opts}
    sound.environment(state)
    if(opts.step)sound.remoteStep({surface:'metal',distance:2,pan:1,speed:5})
    if(opts.stop||opts.mute){
      ctx.suspend(.4).then(()=>{
        if(opts.mute)sound.mute(true)
        else sound.environment({...state,active:false})
        ctx.resume()
      })
    }
    const result=await ctx.startRendering()
    function rms(start,end,ch=0){
      const channel=result.getChannelData(ch).slice(start*48000,end*48000)
      return Math.sqrt(channel.reduce((sum,v)=>sum+v*v,0)/channel.length)
    }
    return [rms(0,.15),rms(0,.15,1),rms(.15,.26),rms(.8,1)]
  },opts)
  const outside=await scene({step:true})
  const inside=await scene({step:true,indoor:true})
  // Compare reflected energy against the actual background in each room.
  const air=await scene({}),room=await scene({indoor:true})
  const tail=(step,bed)=>step[2]**2-bed[2]**2
  assert.ok(inside[1]>inside[0]*3&&tail(inside,room)>tail(outside,air))
  const wind=air[3],waves=(await scene({zone:'coast'}))[3]
  assert.ok(wind>0&&waves>0&&wind!==waves&&Math.max(wind,waves)<low)
  for(const key of ['stop','mute'])assert.ok((await scene({[key]:true}))[3]<.00001)
  console.log({surfaces,outside,inside,wind,waves})
  console.log({left,right,levels,walk,low})
} finally {
  await browser.close()
}
