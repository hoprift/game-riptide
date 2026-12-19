import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {renderCue} from './weapon-sounds.js'
import {createAudio} from './audio.js'

// Capture the scheduled Web Audio events without requiring a sound device.
function setup(t,decodeAudioData){
  const starts=[],frequencies=[],pans=[],buffers=[]
  const finite=(...values)=>assert.ok(values.every(Number.isFinite))
  const connect=node=>node
  const param={cancelScheduledValues:finite,setValueAtTime:finite,linearRampToValueAtTime:finite,
    exponentialRampToValueAtTime:finite,setTargetAtTime:finite}
  const frequency={...param,setValueAtTime(hz,at){finite(hz,at); frequencies.push(hz)}}
  const source=()=>({connect,frequency,start(at){finite(at); starts.push(at); buffers.push(this.buffer)},stop:finite})
  let context
  class AudioContext {
    constructor(){context=this}
    decodeAudioData=decodeAudioData
    currentTime=0
    sampleRate=44100
    createGain(){return {connect,gain:{...param}}}
    createDynamicsCompressor(){return {connect,threshold:{},knee:{},ratio:{},attack:{},release:{}}}
    createBuffer(channels,length){return {getChannelData:()=>new Float32Array(length)}}
    createStereoPanner(){return {connect,pan:{set value(x){finite(x); pans.push(x)}}}}
    createOscillator=source
    createBufferSource=source
    createBiquadFilter(){return {connect,Q:{},frequency}}
  }
  globalThis.window={AudioContext}
  t.after(()=>delete globalThis.window)
  t.mock.method(Math,'random',()=>.5)
  const audio=createAudio()
  audio.unlock()
  const play=(...args)=>{
    starts.length=frequencies.length=pans.length=buffers.length=0
    audio.play(...args)
    assert.ok(starts.length>0)
    return {starts:[...starts],signature:frequencies.join(','),pans:[...pans],buffers:[...buffers]}
  }
  play.advance=seconds=>{context.currentTime+=seconds}
  return play
}

test('Tactical magazine swaps skip the closing action',t=>{
  const play=setup(t)
  assert.equal(play('reload',1,1.32,12).starts.length,2)
  assert.equal(play('reload',1,1.65,0).starts.length,3)
})

test('Rapid hits use four cached impacts and kills never stack extra chimes',t=>{
  const play=setup(t)
  const hits=Array.from({length:5},()=>{
    play.advance(.095)
    const {buffers}=play('hit',{head:true})
    assert.equal(buffers.length,1)
    return buffers[0]
  })
  assert.equal(new Set(hits).size,4)
  assert.equal(hits[3],hits[4])
  play.advance(.5)
  assert.equal(play('hit').buffers[0],hits[0])
  const [kill]=play('kill').buffers
  assert.ok(kill && !hits.includes(kill))
  assert.deepEqual(play('kill',{head:true,duel:true,streak:4}).buffers,[kill])
})

test('Solo and duel kills play only the selected normal or headshot sample',async t=>{
  t.mock.method(globalThis,'fetch',async url=>({ok:true,arrayBuffer:async()=>readFileSync(url)}))
  const play=setup(t,async wav=>wav)
  await new Promise(resolve=>setImmediate(resolve))
  for(const head of [false,true]){
    const file=head?'headshot':'kill'
    const {buffers}=play('kill',{head})
    assert.deepEqual(buffers,[readFileSync(new URL('./forma-media/sounds/'+file+'.wav',import.meta.url))])
    const duel=play('kill',{head,duel:true,streak:4})
    assert.equal(duel.buffers.length,1)
    assert.equal(duel.buffers[0],buffers[0])
  }
})

test('Local shots reuse the selected WAVs after decoding and retain synthesis while loading',async t=>{
  t.mock.method(globalThis,'fetch',async url=>({ok:true,arrayBuffer:async()=>readFileSync(url)}))
  const play=setup(t,async wav=>wav)
  assert.ok(play('shot',1).starts.length>1)
  await new Promise(resolve=>setImmediate(resolve))
  for(const [id,file] of Object.entries({0:'deagle',1:'ak-47',2:'scar',3:'sniper',4:'pump-v5',7:'mk14'})){
    const index=Number(id)
    const {starts,buffers}=play('shot',index)
    assert.deepEqual(starts,[0])
    assert.deepEqual(buffers[0],readFileSync(new URL('./forma-media/sounds/'+file+'.wav',import.meta.url)))
    assert.equal(play('shot',index).buffers[0],buffers[0])
  }
})

test('All weapons share switch B and all firearms reuse three SCAR impacts',t=>{
  const play=setup(t)
  const draw=play('switch',2)
  const scar=play('reload',2,1.48)
  assert.deepEqual(draw.starts,[0])
  assert.deepEqual(scar.starts,[.26*1.48,.68*1.48,.86*1.48-.022])
  assert.equal(new Set([...draw.buffers,...scar.buffers]).size,4)
  for(let id=0;id<=12;id++){
    const change=play('switch',id)
    assert.deepEqual(change.starts,[0])
    assert.equal(change.buffers[0],draw.buffers[0])
    if(id===5)continue
    const {starts,buffers}=play('reload',id,1.5)
    assert.equal(starts.length,3)
    assert.ok(0<starts[0] && starts[0]<starts[1] && starts[1]<starts[2] && starts[2]<1.5)
    buffers.forEach((buffer,i)=>assert.equal(buffer,scar.buffers[i]))
  }
})

test('New firearms have distinct local and positional shots',t=>{
  const play=setup(t)
  for(const name of ['shot','remoteShot']){
    const signatures=new Set()
    for(const weapon of [6,7,8,9]){
      const {starts,signature,pans}=play(name,name==='remoteShot'?{weapon,distance:10,pan:-.6}:weapon,1.5)
      if(name==='remoteShot')assert.ok(pans.every(p=>p<0))
      signatures.add(signature)
    }
    assert.equal(signatures.size,4,name)
  }
})

test('Dual pistols pan the transient to the firing hand after a switch',t=>{
  const play=setup(t)
  assert.ok(play('shot',8,1,23).pans[0]>0)
  play('switch',6)
  play('switch',8)
  assert.ok(play('shot',8,1,22).pans[0]<0)
})

test('FAMAS, Magnum and Double Barrel play finite stereo cues and remote reports',t=>{
  const play=setup(t)
  for(const id of [10,11,12]){
    for(const event of ['switch','shot','reload']){
      play(event,id)
      for(const samples of renderCue(id-10,event)){
        assert.ok(samples.every(x=>Number.isFinite(x)&&Math.abs(x)<1))
        assert.ok(samples.some(x=>Math.abs(x)>.05))
      }
    }
    assert.ok(play('remoteShot',{weapon:id,distance:5,pan:.5}).pans.every(x=>x>0))
  }
  const energy=channel=>channel.reduce((sum,x)=>sum+x*x,0)
  for(const right of [false,true]){
    const [l,r]=renderCue(2,'shot',right)
    assert.equal(energy(r)>energy(l),right)
  }
})

test('Shield shatter, bullet materials and boot landings use distinct cached buffers',t=>{
  const play=setup(t)
  const [shatter]=play('shieldBreak').buffers
  assert.ok(shatter)
  assert.equal(play('shieldBreak').buffers[0],shatter)
  const materials=['wood','metal','concrete','snow'].map(surface=>{
    const cue=play('impact',{surface,gain:.9,pan:-.42})
    assert.deepEqual(cue.pans,[-.42])
    return cue.buffers[0]
  })
  const boots=['stone','metal','snow'].map(surface=>play('land',{surface,strength:.8}).buffers[0])
  assert.equal(new Set([shatter,...materials,...boots]).size,8)
})
