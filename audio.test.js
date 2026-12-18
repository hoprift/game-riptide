import test from 'node:test'
import assert from 'node:assert/strict'
import {renderCue} from './weapon-sounds.js'
import {createAudio} from './audio.js'

// Capture the scheduled Web Audio events without requiring a sound device.
function setup(t){
  const starts=[],frequencies=[],pans=[]
  const finite=(...values)=>assert.ok(values.every(Number.isFinite))
  const connect=node=>node
  const param={setValueAtTime:finite,linearRampToValueAtTime:finite,
    exponentialRampToValueAtTime:finite,setTargetAtTime:finite}
  const frequency={...param,setValueAtTime(hz,at){finite(hz,at); frequencies.push(hz)}}
  const source=()=>({connect,frequency,start(at){finite(at); starts.push(at)},stop:finite})
  class AudioContext {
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
  return (...args)=>{
    starts.length=frequencies.length=pans.length=0
    audio.play(...args)
    assert.ok(starts.length>0)
    return {starts:[...starts],signature:frequencies.join(','),pans:[...pans]}
  }
}

test('New firearms have distinct local, positional, draw and reload cues',t=>{
  const play=setup(t)
  for(const name of ['shot','remoteShot','switch','reload']){
    const signatures=new Set()
    for(const weapon of [6,7,8,9]){
      const {starts,signature,pans}=play(name,name==='remoteShot'?{weapon,distance:10,pan:-.6}:weapon,1.5)
      if(name==='remoteShot')assert.ok(pans.every(p=>p<0))
      if(name==='reload')assert.ok(starts.some(at=>at>1)&&Math.max(...starts)<1.5)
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
