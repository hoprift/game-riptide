import test from 'node:test'
import assert from 'node:assert/strict'
import {Box3,Vector3} from 'three'
import {createMovement} from './movement.js'
import maps from './backend/maps.json' with {type:'json'}

const {boxes,spawns,minZ}=maps.nordkai
const solids=[]
for(let i=0;i<boxes.length;i+=6){
  solids.push(new Box3(new Vector3().fromArray(boxes,i),new Vector3().fromArray(boxes,i+3)))
}

test('Nordkai keeps four clear starts connected through both flanks',()=>{
  assert.equal(21-minZ,84)
  assert.equal(spawns.length,4)
  const open=(x,z)=>solids.every(b=>b.min.y>=1.8||b.max.y<=0||
    x<b.min.x-.34||x>b.max.x+.34||z<b.min.z-.34||z>b.max.z+.34)
  for(const [x,,z] of spawns){
    assert.ok(open(x,z))
    const p=createMovement(solids,minZ)
    p.position.set(x,0,z)
    const keys=new Set(['KeyW'])
    for(let i=0;i<30;i++)p.update(1/60,keys,z<minZ/2?Math.PI:0)
    assert.ok(Math.abs(p.position.z-z)>1)
  }
  for(const side of [-1,1]){
    const queue=[[0,spawns[0][2]]],seen=new Set()
    for(const [x,z] of queue){
      for(const [a,b] of [[x+.5,z],[x-.5,z],[x,z+.5],[x,z-.5]]){
        const key=a+','+b
        if(seen.has(key)||a*side<0||Math.abs(a)>15.5||b<minZ+.5||b>20.5||!open(a,b))continue
        seen.add(key)
        queue.push([a,b])
      }
    }
    for(const [x,,z] of spawns)if(x*side>0)assert.ok(seen.has(x+','+z))
  }
})

test('Nordkai has four walkable workshops with three entrances and four open windows each',()=>{
  function cross(x,z,yaw,distance){
    const player=createMovement(solids,minZ)
    player.position.set(x,0,z)
    const keys=new Set(['KeyW'])
    for(let i=0;i<240;i++){
      player.update(1/60,keys,yaw)
      if(Math.hypot(player.position.x-x,player.position.z-z)>distance)return
    }
    assert.fail('Blocked path from '+[x,z]+' at yaw '+yaw)
  }
  for(const sign of [-1,1]){
    for(const [x,z] of [[-8*sign,-21+23*sign],[8*sign,-21+10*sign]]){
      const inward=-Math.sign(x)
      cross(x,z,inward*Math.PI/-2,5)
      cross(x+5*inward,z,inward*Math.PI/2,5)
      for(const dir of [-1,1]){
        cross(x,z+dir*6,dir===1?0:Math.PI,11.8)
        for(const dx of [-2.4,2.4]){
          const blocked=y=>solids.some(b=>b.containsPoint(new Vector3(x+dx,y,z+dir*4.82)))
          assert.ok(blocked(.9))
          assert.ok(!blocked(1.61))
        }
      }
    }
  }
})
