import test from 'node:test'
import assert from 'node:assert/strict'
import {Scene,Ray,Vector3} from 'three'
import {createRange} from './range.js'
import gallery from './public/worlds/hafen/markers.json' with {type:'json'}
const {markers}=gallery
const {stations,discs}=createRange({markers,group:id=>{
  const root=new Scene()
  root.position.fromArray(markers.find(m=>m.data?.group===id).position)
  return root
}})
import {createHolograms,updateTargets,updateDiscs,hitDisc,hitTarget} from './training.js'
import {createSight} from './sight.js'

test('Both hologram detail levels exclude the badge and gaps beside the head',()=>{
  const [actor]=createHolograms(new Scene(),[[0,0]])
  const sight=createSight([],new Scene())
  const hit=(x,y)=>sight.trace(new Ray(new Vector3(x,y,5),new Vector3(0,0,-1)),null,[actor])
  actor.badge.position.y=2.07
  for(const geometry of [actor.near,actor.far]){
    actor.bot.root.geometry=geometry
    assert.equal(hit(0,2.07).victim,null)
    assert.equal(hit(.24,1.6).victim,null)
    assert.equal(hit(0,1.6).head,true)
    assert.equal(hit(0,1.2).head,false)
    assert.equal(hit(0,1.2).victim,actor)
  }
})

test('Market actors disappear independently and return at full health',()=>{
  const actors=createHolograms(new Scene(),stations)
  assert.equal(actors.length,20)
  const actor=actors[0]
  const eye=actor.bot.root.position.clone().add(new Vector3(0,1,2))
  const ray=new Ray(eye,new Vector3(0,0,-1))
  const sight=createSight([],new Scene())
  const hit=()=>sight.trace(ray,null,actors).victim
  assert.equal(hit(),actor)
  actor.wait=2.4
  actor.hp=0
  actor.bot.root.visible=false
  let bursts=0
  const tick=dt=>updateTargets(actors,dt,0,eye,()=>bursts++)
  tick(2.39)
  assert.notEqual(hit(),actor)
  assert.equal(actors.filter(a=>a.bot.root.visible).length,19)
  tick(.02)
  assert.equal(hit(),actor)
  assert.equal(actor.hp,100)
  assert.equal(bursts,1)
})

test('Gallery discs reject corners and stay inactive until respawn',()=>{
  assert.equal(discs.length,6)
  const d=discs[0], eye=d.root.position.clone()
  eye.z+=3
  const sight=createSight([],new Scene())
  const ray=new Ray(eye.clone(),new Vector3(0,0,-1))
  const hit=()=>sight.trace(ray,null,[],[d]).disc
  assert.equal(hit(),d)
  ray.origin.add(new Vector3(.8,.8,0).multiplyScalar(d.radius))
  assert.equal(hit(),null)
  ray.origin.copy(eye)
  d.wait=1.3
  updateDiscs(discs,1.29,0,eye)
  assert.equal(hit(),null)
  assert.ok(!d.root.visible)
  updateDiscs(discs,.02,0,eye)
  assert.ok(d.root.visible)
  assert.equal(hit(),d)
})

test('Kern caps damage and scores each target only once per life',()=>{
  const [actor]=createHolograms(new Scene(),[[0,0]])
  assert.deepEqual(hitTarget(actor,60,4),{score:4,damage:60,killed:false})
  assert.deepEqual(hitTarget(actor,60,4),{score:5,damage:40,killed:true})
  assert.equal(hitTarget(actor,60,5),null)
  assert.equal(actor.wait,2.4)
  assert.equal(actor.bot.root.visible,false)
})

test('Kern moves gallery discs from their authored poses and scores the center separately',()=>{
  const plates=discs.map(d=>({root:d.root.clone(),radius:d.radius}))
  const player=new Vector3(3,0,4)
  const base=plates.map(d=>d.root.position.y)
  for(const time of [0,.5,1.5,8]){
    updateDiscs(plates,1/60,time,player)
    for(const [i,{root}] of plates.entries()){
      const {baseX,travel}=root.userData
      assert.ok(Math.abs(root.position.x-(baseX+travel*Math.sin(time*.83+i*1.7)))<1e-10)
      assert.ok(Math.abs(root.position.y-(base[i]+.12*Math.sin(time*1.6+i)))<1e-10)
    }
  }
  const [d]=plates
  assert.equal(hitDisc(d,d.radius*1.1,0),null)
  assert.deepEqual(hitDisc(d,0,0),{score:1,center:true})
  assert.equal(hitDisc(d,0,1),null)
  updateDiscs(plates,1.3,1.3,player)
  assert.deepEqual(hitDisc(d,d.radius*.19,1),{score:2,center:false})
})

test('instancing leaves hidden targets and hit meshes intact between draws',()=>{
  const scene=new Scene()
  const targets=createHolograms(scene,[[0,0],[1,1],[2,2]])
  targets[1].bot.root.visible=false
  targets.batch.begin()
  assert.deepEqual(scene.children.filter(o=>o.isInstancedMesh&&o.visible).map(o=>o.count),[2,2])
  targets.batch.end()
  assert.deepEqual(targets.map(t=>t.bot.root.visible),[true,false,true])
  assert.ok(targets.every(t=>t.bot.hitMeshes[0]===t.bot.root))
})

test('Kern excludes missed stations before mesh raycasts at any yaw',()=>{
  const targets=createHolograms(new Scene(),[[0,0],[4,0],[-4,0]])
  const sight=createSight([],new Scene())
  for(const t of targets.slice(1))t.bot.root.raycast=()=>assert.fail('miss reached triangles')
  for(const yaw of [0,.5,1.8,Math.PI]){
    targets[0].bot.root.rotation.y=yaw
    const hit=sight.trace(new Ray(new Vector3(0,1.2,5),new Vector3(0,0,-1)),null,targets)
    assert.equal(hit.victim,targets[0])
  }
})
