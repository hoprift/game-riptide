import test from 'node:test'
import assert from 'node:assert/strict'
import {Box3,Ray,Vector3} from 'three'
import {createMovement} from './movement.js'
import maps from './backend/maps.json' with {type:'json'}

const {boxes,spawns,minZ}=maps.zephyr
const solids=[]
for(let i=0;i<boxes.length;i+=6){
  solids.push(new Box3(new Vector3().fromArray(boxes,i),new Vector3().fromArray(boxes,i+3)))
}

test('Zephyr has four distinct walkable starts in two opposing teams',()=>{
  assert.equal(minZ,-63)
  assert.equal(spawns.length,4)
  assert.equal(new Set(spawns.map(p=>p.join())).size,4)
  for(const [i,[x,y,z]] of spawns.entries()){
    assert.equal(z,i<2?16:-58)
    const body=new Box3(new Vector3(x-.34,y+.01,z-.34),new Vector3(x+.34,y+1.8,z+.34))
    assert.ok(!solids.some(b=>body.intersectsBox(b)),'Spawn blocked at '+[x,z])
    const player=createMovement(solids,minZ)
    player.position.set(x,y,z)
    const keys=new Set(['KeyW'])
    for(let frame=0;frame<30;frame++)player.update(1/60,keys,i<2?0:Math.PI)
    assert.ok(Math.abs(player.position.z-z)>1,'No first step at '+[x,z])
  }
})

test('Zephyr blocks all four direct lines of sight between team starts',()=>{
  const eyes=spawns.map(([x,y,z])=>new Vector3(x,y+1.61,z))
  for(const a of eyes.slice(0,2))for(const b of eyes.slice(2)){
    const ray=new Ray(a,b.clone().sub(a).normalize())
    assert.ok(solids.some(box=>{
      const hit=ray.intersectBox(box,new Vector3())
      return hit&&a.distanceTo(hit)<a.distanceTo(b)
    }))
  }
})

test('Zephyr galleries are reachable from both ends of each staircase without jumping',()=>{
  const keys=new Set(['KeyW'])
  for(const x of [-11,11])for(const side of [-1,1]){
    const player=createMovement(solids,minZ)
    player.position.set(x,0,-21+side*19)
    for(let i=0;i<360&&(player.position.z+21)*side>0;i++){
      player.update(1/60,keys,side===1?0:Math.PI)
    }
    assert.ok((player.position.z+21)*side<=0,'Route blocked at '+player.position.toArray())
    assert.ok(Math.abs(player.position.y-3)<.01,'Wrong height at '+player.position.toArray())
  }
})
