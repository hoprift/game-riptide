import test from 'node:test'
import assert from 'node:assert/strict'
import {Box3,Vector3} from 'three'
import {createMovement} from './movement.js'
import maps from './backend/maps.json' with {type:'json'}

const {boxes,spawns,minZ}=maps.sirocco
const solids=[]
for(let i=0;i<boxes.length;i+=6){
  solids.push(new Box3(new Vector3().fromArray(boxes,i),new Vector3().fromArray(boxes,i+3)))
}

test('Sirocco keeps four clear starts connected through both flanks',()=>{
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

test('Both market halls allow a standing player through either door and have open sight lines over cover',()=>{
  for(const side of [-1,1]){
    const x=6*side,z=(minZ+21)/2+13*side
    for(const dir of [-1,1]){
      const p=createMovement(solids,minZ)
      p.position.set(x,0,z+4*dir)
      const keys=new Set(['KeyW'])
      for(let i=0;i<180&&(p.position.z-z)*dir>-3.7;i++)p.update(1/60,keys,dir===1?0:Math.PI)
      assert.ok((p.position.z-z)*dir<-3.6)
      for(const dx of [-2.45,2.45]){
        const blocked=y=>solids.some(b=>b.containsPoint(new Vector3(x+dx,y,z+2.8*dir)))
        assert.ok(blocked(.9))
        assert.ok(!blocked(1.61))
      }
    }
  }
})
