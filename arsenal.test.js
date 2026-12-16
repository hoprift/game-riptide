import test from 'node:test'
import assert from 'node:assert/strict'
import {createWeapon} from './arsenal.js'
import {Vector3} from 'three'

test('pump burst fades before the support hand cycles and returns',()=>{
  const {root,update}=createWeapon(4,true)
  const burst=root.getObjectByName('scatterFlash')
  const grip=root.getObjectByName('action')
  const hand=root.getObjectByName('glove')
  const palm=new Vector3(-4,-1,-35)
  const gap=()=>palm.clone().applyMatrix4(hand.matrix).distanceTo(palm.clone().applyMatrix4(grip.matrix))
  assert.equal(burst.visible,false)
  update({time:1,fire:1})
  assert.equal(burst.visible,true)
  assert.ok(burst.count>1)
  update({time:1.3})
  assert.equal(burst.visible,false)
  assert.ok(grip.position.z>0)
  root.updateMatrixWorld()
  assert.ok(gap()<1e-6)
  update({time:1.6})
  assert.equal(grip.position.z,0)
  root.updateMatrixWorld()
  assert.ok(gap()<1e-6)
})

test('heavy sidearm follows through after the initial flash and resets on draw',()=>{
  const {root,update}=createWeapon(0,true)
  const action=root.getObjectByName('action')
  const rest=root.position.z
  update({time:1,fire:1})
  assert.ok(action.position.z>0)
  update({time:1.15})
  assert.equal(action.position.z,0)
  assert.ok(root.position.z>rest)
  update({time:1.16,draw:0})
  assert.equal(root.position.z,rest)
})
