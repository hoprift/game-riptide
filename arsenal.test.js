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

test('new models support both finishes, firing, inspecting and reloading in both views',()=>{
  for(const id of [6,7,8,9])for(const fp of [false,true])for(const variant of [0,1]){
    const {root,update}=createWeapon(id,fp,variant)
    for(const state of [{fire:1},{reload:.35},{reload:.65},{aim:1},{mantle:.4},{}]){
      update({dt:1/60,...state},state.aim?1:0)
      root.updateMatrixWorld()
      root.traverse(o=>assert.ok(o.matrixWorld.elements.every(Number.isFinite)))
    }
    assert.ok(root.getObjectByName('charge').visible)
  }
})

test('dual pistols alternate slides and keep both hands apart when aiming',()=>{
  const {root,update}=createWeapon(8,true)
  const [right,left]=root.children
  for(const rightShot of [true,false]){
    update({rightShot,fire:1,aim:1})
    assert.equal(right.getObjectByName('action').position.z>0,rightShot)
    assert.equal(left.getObjectByName('action').position.z>0,!rightShot)
    assert.ok(left.position.x<0&&right.position.x>0)
    for(const hand of root.children)assert.equal(hand.getObjectByName('glove').visible,false)
  }
})

test('animated parts travel during reload and reset on interruption',()=>{
  for(const fp of [true,false])for(const finish of [0,1]){
    for(const [id,part] of [[10,'magazine'],[11,'cylinder'],[12,'barrels']]){
      const {root,update}=createWeapon(id,fp,finish)
      const moving=root.getObjectByName(part)
      moving.updateMatrix()
      const rest=moving.matrix.clone()
      update({reload:.31})
      moving.updateMatrix()
      assert.ok(!moving.matrix.equals(rest))
      if(id===12)assert.ok(root.getObjectByName('shell0').visible)
      update({draw:.3})
      moving.updateMatrix()
      assert.ok(moving.matrix.equals(rest))
      if(id===12)assert.ok(!root.getObjectByName('shell0').visible)
      if(id===11){
        update({fire:1})
        assert.equal(moving.rotation.x,0)
        update({fire:.4})
        assert.equal(moving.rotation.x,Math.PI/3)
      }
    }
  }
})
