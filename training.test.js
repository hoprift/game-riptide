import test from 'node:test'
import assert from 'node:assert/strict'
import {Scene,Ray,Vector3} from 'three'
import {createRange,stations} from './range.js'
import {createHolograms,updateTargets,updateDiscs} from './training.js'
import {createSight} from './sight.js'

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
  const discs=createRange(new Scene(),()=>{})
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
