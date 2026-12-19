import test from 'node:test'
import assert from 'node:assert/strict'
import {createWeapon} from './arsenal.js'
import {Matrix4,Vector3} from 'three'

test('spent brass leaves each receiver and clears after flight',()=>{
  for(const fp of [true,false])for(const index of [0,1,2,6,7,9,10]){
    const gun=createWeapon(index,fp)
    const cases=gun.root.getObjectByName('spentCases')
    gun.update({dt:.016,time:0,fire:1})
    assert.equal(cases.count,1)
    const position=()=>{
      const m=new Matrix4()
      cases.getMatrixAt(0,m)
      return new Vector3().setFromMatrixPosition(m.premultiply(gun.root.matrixWorld))
    }
    const start=position()
    gun.update({dt:.016,time:.016,fire:.87})
    assert.equal(cases.count,1)
    assert.ok(position().distanceTo(start)>.01)
    gun.update({time:1,fire:0})
    assert.equal(cases.count,0)
  }
})
test('manual actions wait for extraction and revolver releases six cases at reload',()=>{
  for(const index of [3,4,11]){
    const gun=createWeapon(index,true)
    const cases=gun.root.getObjectByName('spentCases')
    gun.update({fire:1,dt:.016,time:0})
    assert.equal(cases.count,0)
    gun.update({fire:0,dt:.15,time:.15})
    assert.equal(cases.count,0)
    gun.update({dt:.15,time:.3,reload:index===11?.26:0})
    assert.equal(cases.count,index===11?6:1)
  }
})
test('dual pistols alternate ejection and muzzle glow',()=>{
  const gun=createWeapon(8,true)
  const [a,b]=gun.root.children
  gun.update({fire:1,rightShot:true,dt:.01,time:.01})
  assert.equal(a.getObjectByName('spentCases').count,1)
  assert.equal(b.getObjectByName('spentCases').count,0)
  gun.update({fire:1,rightShot:false,dt:.01,time:.02})
  assert.equal(b.getObjectByName('spentCases').count,1)
  assert.equal(b.getObjectByName('muzzleGlow').visible,true)
  assert.equal(a.getObjectByName('muzzleGlow').visible,false)
})
