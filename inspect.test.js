import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Group,Vector3} from 'three'
import {applyInspection} from './inspect.js'
import {catalog} from './gameplay.js'

function hand(){
  const root=new Group(),sleeve=new Group()
  sleeve.name='sleeve'
  root.add(sleeve)
  return root
}
test('all twelve inspections differ and preserve finite, continuous wrist paths',()=>{
  const signatures=new Set()
  for(const [index,item] of catalog.entries()){
    if(item.melee)continue
    const signature=[]
    let previous
    for(let i=0;i<=280;i++){
      const root=hand()
      if(index===8)root.clear().add(hand(),hand())
      const t=i/100
      applyInspection(root,index,t)
      const grip=index===8?root.children[0]:root
      root.updateMatrixWorld()
      root.traverse(o=>assert.ok(o.matrixWorld.elements.every(Number.isFinite)))
      if(previous){
        assert.ok(previous.position.distanceTo(grip.position)<.035,item.name)
        assert.ok(previous.quaternion.angleTo(grip.quaternion)<.13,item.name)
      }
      if(i%40===0)signature.push(...grip.position.toArray(),...grip.quaternion.toArray())
      previous=grip
    }
    signatures.add(signature.join(','))
    assert.equal(previous.position.length(),0)
    assert.equal(previous.quaternion.w,1)
  }
  assert.equal(signatures.size,12)
})

test('dual wrists take turns, keep the barrels separate and aim elbows down',()=>{
  const root=new Group().add(hand(),hand())
  root.children[1].scale.x=-1
  for(const t of [.5,1.5]){
    applyInspection(root,8,t)
    root.updateMatrixWorld()
    const [right,left]=root.children
    assert.equal(right.position.y>left.position.y,t===.5)
    for(const gun of [right,left]){
      const elbow=new Vector3(22,-16,41).transformDirection(gun.children[0].matrixWorld)
      assert.ok(elbow.y<-.7)
      const muzzle=new Vector3(0,.063,-.19).applyMatrix4(gun.matrixWorld)
      assert.ok(muzzle.x*Math.sign(gun.position.x)>.04)
    }
  }
})

test('no change to bayonet, inactive inspection or invalid timestamp',()=>{
  const root=new Group()
  applyInspection(root,5,1.3)
  for(const t of [NaN,-1,0,2.8,3])applyInspection(root,1,t)
  assert.equal(root.position.length(),0)
  assert.equal(root.quaternion.w,1)
})
