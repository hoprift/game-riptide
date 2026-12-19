import test from 'node:test'
import assert from 'node:assert/strict'
import {Group} from 'three'
import {bindBolt} from './weapon-bolt.js'
import {reloadBeats} from './forma-media/handling-sounds.js'

function rig(id){
  const root=new Group()
  const action=new Group()
  action.name='action'
  root.add(action)
  if(id===8)root.add(action.clone())
  const update=bindBolt(root,id,false)
  return {root,update,part:root.getObjectByName('boltCarrier')??action}
}

test('self loading actions cycle and only supported receivers lock open',()=>{
  for(const id of [0,1,2,6,7,9,10]){
    const {part,update}=rig(id)
    update({fire:1,ammo:2})
    assert.ok(part.position.z>0)
    update({ammo:2})
    assert.equal(part.position.z,0)
    update({ammo:0})
    assert.equal(part.position.z>0,![1,10].includes(id))
    const close=reloadBeats[id][2]
    update({ammo:0,reload:close-.06})
    assert.ok(part.position.z>0)
    update({ammo:0,reload:close})
    assert.equal(part.position.z,0)
    update({ammo:1,reload:close-.06})
    assert.equal(part.position.z,0)
  }
})
test('sniper handle lifts, pulls back with carrier and locks down',()=>{
  const {root,update,part}=rig(3)
  const handle=root.getObjectByName('boltHandle')
  update({time:1,fire:1})
  update({time:1.13})
  assert.ok(handle.rotation.z<0)
  assert.equal(part.position.z,0)
  update({time:1.35})
  assert.ok(part.position.z>0)
  update({time:1.7})
  assert.equal(part.position.z,0)
  assert.equal(handle.rotation.z,0)
})
test('dual pistols lock open independently, then release on reload',()=>{
  const {root,update}=rig(8)
  const positions=()=>root.children.map(o=>o.position.z)
  update({ammo:1})
  assert.deepEqual(positions(),[4.5,0])
  update({ammo:0})
  assert.deepEqual(positions(),[4.5,4.5])
  update({ammo:0,reload:.9})
  assert.deepEqual(positions(),[0,0])
})
test('remote pump and bolt travel together',()=>{
  const {root,update,part}=rig(4)
  update({time:1,fire:1})
  update({time:1.3})
  assert.equal(part.position.z,9)
  assert.equal(root.getObjectByName('action').position.z,9)
  update({time:1.6})
  assert.equal(part.position.z,0)
})

test('long gun carriers face the camera and the sniper lever lifts on the left',()=>{
  for(const id of [1,2,3,4,6,7,10]){
    const {root,part}=rig(id)
    for(const mesh of [part,root.getObjectByName('boltChannel')]){
      mesh.geometry.computeBoundingBox()
      assert.ok(mesh.geometry.boundingBox.max.x<0,'camera side for weapon '+id)
    }
    if(id===3)assert.ok(root.getObjectByName('boltHandle').position.x<0)
  }
})
