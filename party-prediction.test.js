import test from 'node:test'
import assert from 'node:assert/strict'
import {createPrediction} from './party-prediction.js'
import {createMovement} from './movement.js'

test('Kern prediction restores the full snapshot, replays unconfirmed batches silently and ignores stale packets',()=>{
  const pred=createPrediction(),local=createMovement([],-21),server=createMovement([],-21)
  const sent=[],send=data=>{sent.push(data);return true}
  let effects=0
  const run=(...keys)=>pred.predict(local,.01,new Set(keys),0,()=>effects++,0)
  run('KeyW')
  pred.send({},send)
  run('Space','KeyD')
  pred.send({},send)
  run('KeyD')
  assert.equal(effects,1)
  server.position.x=2
  server.step(sent[0].inputs[0])
  const ack={seq:1,motion:[...server.snapshot()]}
  assert.ok(pred.reconcile(ack))
  assert.equal(effects,1)
  server.step(sent[1].inputs[0])
  server.update(.01,new Set(['KeyD']),0)
  assert.deepEqual(server.snapshot(),local.snapshot())
  assert.equal(pred.reconcile(ack),false)
  assert.equal(pred.reconcile({...ack,seq:4}),false)
  assert.equal(pred.reconcile({seq:2,motion:[NaN]}),false)
  pred.suspend()
  assert.ok(pred.reconcile(ack))
  assert.deepEqual([...local.snapshot()],ack.motion)
  pred.send({},send)
  assert.equal(sent.at(-1).seq,3)
  assert.deepEqual(sent.at(-1).inputs,[])
  pred.reset()
  pred.send({},send)
  assert.equal(sent.at(-1).seq,1)
})

test('failed sends retain inputs but client prediction remains bounded under backpressure',()=>{
  const pred=createPrediction(),player=createMovement([])
  for(let i=0;i<200;i++)pred.predict(player,.01,new Set(['KeyW']),0)
  assert.equal(pred.due,true)
  assert.equal(pred.send({},()=>false),false)
  let first
  assert.ok(pred.send({},data=>!!(first=data)))
  assert.equal(first.inputs.length,24)
  assert.equal(first.seq,1)
  for(let i=1;i<16;i++)assert.ok(pred.send({},()=>true))
  const before=player.snapshot()
  pred.predict(player,.01,new Set(['Space']),0)
  assert.deepEqual(player.snapshot(),before)
  assert.equal(pred.send({},()=>true),false)
  assert.ok(pred.reconcile({seq:16,motion:[...before]}))
  assert.ok(pred.send({},()=>true))
})
