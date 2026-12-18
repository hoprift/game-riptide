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

test('delayed, missing and reordered acknowledgements converge without replaying effects',()=>{
  const pred=createPrediction(),local=createMovement([],-21),server=createMovement([],-21)
  const replies=[]
  for(let i=1;i<=80;i++){
    pred.predict(local,.016,new Set([i%2?'KeyW':'KeyD']),0,()=>{},0)
    assert.ok(pred.send({},({seq,inputs})=>{
      if(seq%7)for(const input of inputs)server.step(input)
      replies.push({seq,motion:[...server.snapshot()]})
      return true
    }))
    if(i%8===0){
      assert.ok(pred.reconcile(replies[i-3]))
      assert.equal(pred.reconcile(replies[i-5]),false)
    }
  }
  assert.ok(pred.reconcile(replies.at(-1)))
  assert.deepEqual(local.snapshot(),server.snapshot())
})

test('camera alone eases small corrections and snaps after large errors',()=>{
  const pred=createPrediction(),player=createMovement([],-21)
  function correct(x){
    pred.predict(player,.01,new Set(),0,()=>{},0)
    pred.send({},()=>true)
    const motion=[...player.snapshot()]
    motion[0]=x
    assert.ok(pred.reconcile({seq:pred.sent,motion}))
    assert.equal(player.position.x,x)
    const camera=player.position.clone()
    pred.smooth(camera,.016)
    return camera.x
  }
  const x=correct(.1)
  assert.ok(x>0&&x<.1)
  assert.equal(correct(2),2)
  correct(2.1)
  pred.reset()
  const camera=player.position.clone()
  pred.smooth(camera,.016)
  assert.equal(camera.x,2.1)
})

test('disconnect clears a snapshot received before the player was ready',()=>{
  const pred=createPrediction(),player=createMovement([],-21)
  const motion=[...player.snapshot()]
  const initial=player.position.x
  motion[0]=initial+5
  assert.ok(pred.reconcile({seq:0,motion}))
  pred.suspend()
  pred.predict(player,0,new Set(),0,()=>{},0)
  assert.equal(player.position.x,initial)
})

test('movement edges flush early and survive transport backpressure',()=>{
  const pred=createPrediction(),player=createMovement([],-21)
  const step=(...keys)=>pred.predict(player,.01,new Set(keys),0,()=>{},0)
  step()
  pred.send({},()=>true)
  step('KeyW')
  assert.equal(pred.due,false)
  step('KeyW')
  assert.ok(pred.due)
  assert.equal(pred.send({},()=>false),false)
  assert.ok(pred.due)
  pred.send({},packet=>packet.inputs.length===2)
  assert.equal(pred.due,false)
  step();step()
  assert.ok(pred.due)
  pred.reset()
  assert.equal(pred.due,false)
})
