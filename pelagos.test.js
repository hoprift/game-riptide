import test from 'node:test'
import assert from 'node:assert/strict'
import {Box3,Ray,Vector3} from 'three'
import {createMovement} from './movement.js'
import maps from './backend/maps.json' with {type:'json'}

const {boxes,spawns,minZ}=maps.pelagos
const solids=[]
for(let i=0;i<boxes.length;i+=6){
  solids.push(new Box3(new Vector3().fromArray(boxes,i),new Vector3().fromArray(boxes,i+3)))
}

test('Pelagos shields duel spawns and leaves room to move at each duel and FFA start',()=>{
  assert.deepEqual(spawns,[[0,0,17],[0,0,-17]])
  const ray=new Ray(new Vector3(0,1.61,17),new Vector3(0,0,-1))
  assert.ok(solids.some(box=>{
    const point=ray.intersectBox(box,new Vector3())
    return point&&point.z>-17
  }))
  for(const [,,z] of spawns)for(const x of [0,-9,9]){
    const body=new Box3(new Vector3(x-.34,.01,z-.34),new Vector3(x+.34,1.8,z+.34))
    assert.ok(!solids.some(b=>body.intersectsBox(b)),'Spawn blocked at '+[x,z])
    const player=createMovement(solids,minZ)
    player.position.set(x,0,z)
    const keys=new Set(['KeyW'])
    for(let i=0;i<30;i++)player.update(1/60,keys,z<0?Math.PI:0)
    assert.ok(Math.abs(player.position.z-z)>1,'No first step at '+[x,z])
  }
})

test('Pelagos allows both teams to climb the stairs and cross below the bridge without jumping',()=>{
  const keys=new Set(['KeyW'])
  for(const side of [-1,1])for(const [x,z,height] of [[8,11,3],[0,4,0]]){
    const player=createMovement(solids,minZ)
    player.position.set(side*x,0,side*z)
    for(let i=0;i<180&&player.position.z*side>0;i++){
      player.update(1/60,keys,side===1?0:Math.PI)
    }
    assert.ok(player.position.z*side<=0,'Route blocked at '+player.position.toArray())
    assert.ok(Math.abs(player.position.y-height)<.01)
  }
})
