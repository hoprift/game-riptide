import test from 'node:test'
import assert from 'node:assert/strict'
import {createDuelCues,relativeSound} from './audio.js'

test('Opponent sounds track listener yaw and 3D distance even at point blank range',()=>{
  const listener={x:1,y:2,z:3,yaw:0}
  const source={x:4,y:6,z:3}
  assert.deepEqual(relativeSound(source,listener),{distance:5,pan:1})
  assert.equal(relativeSound(source,{...listener,yaw:Math.PI}).pan,-1)
  assert.equal(relativeSound({x:1,y:2,z:7},{...listener,yaw:Math.PI/2}).pan,-1)
  assert.deepEqual(relativeSound(listener,listener),{distance:0,pan:0})
})

function setup(){
  const events=[]
  const update=createDuelCues((...args)=>events.push(args))
  const me={id:'a',hp:100}
  const state={phase:'live',you:'a',players:[{id:'b',hp:1},me]}
  return {events,me,state,tick:(now,on=true)=>update(state,on,now)}
}

test('Heartbeat follows only local low HP and stops on elimination',()=>{
  const {events,me,tick}=setup()
  tick(0)
  me.hp=30
  tick(10)
  tick(869)
  me.hp=6
  tick(870)
  tick(1570)
  me.hp=0
  tick(3000)
  assert.deepEqual(events,[['heartbeat',0],['heartbeat',.8],['heartbeat',.8]])
})

test('Overtime sounds once per live round and skips missed cues',()=>{
  const {events,state,tick}=setup()
  for(const start of [0,60000,120000]){
    state.phase='countdown'
    tick(start)
    state.phase='live'
    tick(start+3000)
    tick(start+47999)
    assert.equal(events.length,start/60000)
    tick(start+48000,start!==120000)
    tick(start+49000)
  }
  assert.deepEqual(events,[['overtime'],['overtime']])
})
