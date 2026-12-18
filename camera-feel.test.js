import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createCameraFeel,lookDelta} from './camera-feel.js'

test('Locked mouse ignores isolated jumps without losing a fast turn in the same frame',()=>{
  const sample=(movementX,movementY)=>({movementX,movementY})
  const samples=[sample(300,5),sample(-960,540),sample(280,-9)]
  assert.deepEqual(lookDelta({...sample(-380,536),getCoalescedEvents:()=>samples}),{x:580,y:-4})
  assert.deepEqual(lookDelta(sample(0,-800)),{x:0,y:0})
  assert.deepEqual(lookDelta(sample(NaN,4)),{x:0,y:0})
  assert.deepEqual(lookDelta({...sample(-3,2),getCoalescedEvents:()=>[]}),{x:-3,y:2})
})

const player={velocity:{x:0,z:0},grounded:true,land:0,crouch:0}
const rest={player,yaw:0}
const moving={player:{...player,velocity:{x:6,z:-6}},yaw:.1}
const zero={height:0,roll:0,fov:0}

test('Camera feedback cancels on pause, scope, reduced motion and reset',()=>{
  const camera=createCameraFeel()
  for(const opt of [{enabled:false},{intensity:0},{aim:1}]){
    assert.ok(camera.update(.02,moving).fov>4)
    assert.deepEqual(camera.update(.02,{...moving,...opt}),zero)
    assert.deepEqual(camera.reset(),zero)
  }
  camera.update(.02,moving)
  camera.update(.02,{...moving,enabled:false})
  assert.deepEqual(camera.update(.02,rest),zero)
})

test('Turn and strafe stay bounded, scale with intensity and settle at rest',()=>{
  const camera=createCameraFeel()
  const sample=intensity=>{
    camera.reset()
    camera.update(.02,rest)
    return {...camera.update(.02,{...moving,intensity})}
  }
  const full=sample(1)
  assert.ok(full.roll<0&&full.roll>-.013)
  const half=sample(.5)
  for(const key of Object.keys(full))assert.equal(half[key],full[key]*.5)
  for(let i=0;i<120;i++)camera.update(1/60,rest)
  for(const value of Object.values(camera.update(1/60,rest)))assert.ok(Math.abs(value)<1e-6)
})

test('Landing dips once and settles consistently across frame rates',()=>{
  for(const hz of [30,60,144]){
    const camera=createCameraFeel()
    camera.update(1/hz,{player:{...player,grounded:false},yaw:0})
    let low=0,height=0
    for(let i=0;i<hz;i++){
      const land=Math.max(0,1-i*5/hz)
      height=camera.update(1/hz,{player:{...player,land},yaw:0}).height
      assert.ok(height<=0)
      low=Math.min(low,height)
    }
    assert.ok(Math.abs(low+.056)<.001)
    assert.ok(Math.abs(height)<.00001)
  }
})
