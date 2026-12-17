import test from 'node:test'
import assert from 'node:assert/strict'
import {Quaternion,Vector3} from 'three'
import {nearMiss} from './gameplay.js'
import {createPoseSender} from './remote-motion.js'

const eye=new Vector3(0,1.4,0),rotation=new Quaternion()
const pass=(x,z=10)=>nearMiss([x,1,-10,x,1,z],eye,rotation)

test('only bullets passing the listener trigger a directional streak',()=>{
  assert.equal(pass(.5,-1),undefined)
  assert.equal(pass(2),undefined)
  assert.ok(pass(.4).strength>pass(1).strength)
  assert.ok(Math.cos(pass(.4).angle)>.99)
  assert.ok(Math.cos(pass(-.4).angle)<-.99)
  const reverse=new Quaternion().setFromAxisAngle(new Vector3(0,1,0),Math.PI)
  assert.ok(Math.cos(nearMiss([.4,1,-10,.4,1,10],eye,reverse).angle)<-.99)
})

test('closest pellet wins and invalid network data is ignored',()=>{
  const result=nearMiss([0,1,-10,-2,1,10,1,1,10],eye,rotation)
  assert.ok(Math.cos(result.angle)>.99)
  for(const paths of [true,[],[1,2,3,4,5,null],Array(36).fill(0)]){
    assert.equal(nearMiss(paths,eye,rotation),undefined)
  }
})

test('miss survives pose throttling and sends exactly once',()=>{
  const sender=createPoseSender(),packets=[]
  const miss=[1,1,-10,1,1,10]
  const tick=(now,fire,paths)=>sender.update({index:1,fire,miss:paths},now,p=>packets.push(p))
  tick(0,0)
  tick(7,1,miss)
  tick(14,.9)
  tick(70,.5)
  assert.deepEqual(packets.map(p=>p.miss),[undefined,miss,undefined])
})
