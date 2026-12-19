import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {createArena} from './duel.js'
import {createMotionBuffer,createPoseSender} from './remote-motion.js'

const idle={x:0,y:0,z:0,pitch:0,yaw:0,index:1,speed:0,aim:0,steps:0,grounded:true}
test('Stationary emote advances between updates and stops on cancellation',()=>{
  const sender=createPoseSender(), motion=createMotionBuffer()
  for(const [t,emoteTime] of [[0,undefined],[30,0],[330,.3],[355,undefined]]){
    sender.update({...idle,emoteTime},t,packet=>motion.push(packet,t))
    if(t===30)assert.equal(motion.sample(185).emoteTime,.1)
  }
  assert.equal(motion.sample(420).emoteTime,undefined)
})
test('Jitter buffer uses sender spacing, wraps heading and rejects old poses',()=>{
  const motion=createMotionBuffer()
  motion.push({...idle,stamp:1250,yaw:3.1,mantle:.8},100)
  motion.push({...idle,stamp:1300,x:.4,yaw:-3.1,mantle:0},175)
  assert.equal(motion.push({...idle,stamp:1250,x:2},176),false)
  const middle=motion.sample(180)
  assert.ok(Math.abs(middle.x-.2)<.01)
  assert.ok(Math.abs(middle.yaw-Math.PI)<.01)
  assert.ok(Math.abs(middle.mantle-.9)<.01)
  assert.equal(motion.sample(210).mantle,0)
  assert.equal(motion.sample(230).x,.4)
})
test('Gaps settle animation and discontinuities snap instead of crossing walls',()=>{
  const motion=createMotionBuffer()
  motion.push({...idle,stamp:0,speed:8,fire:1},0)
  const stale=motion.sample(260)
  assert.equal(stale.fire,0)
  assert.equal(stale.speed,0)
  motion.push({...idle,stamp:400,x:.1},400)
  assert.equal(motion.sample(400).x,.1)
  motion.push({...idle,stamp:450,x:12},450)
  assert.equal(motion.sample(450).x,12)
  motion.reset()
  assert.equal(motion.sample(500),null)
})
test('Stationary poses only send heartbeats, edges and failed sends are retried',()=>{
  const sender=createPoseSender(),sent=[]
  const publish=packet=>sent.push(packet)
  for(let t=0;t<1000;t+=10)sender.update(idle,t,publish)
  assert.equal(sent.length,4)
  sender.update({...idle,steps:1},1000,()=>false)
  sender.update({...idle,steps:1},1010,publish)
  sender.update({...idle,steps:1,silent:true},1030,publish)
  assert.equal(sent[4].steps,1)
  assert.equal(sent[5].silent,true)
})
test('Frostwerk batches repeated GLBs, plays a remote step once and clears history on spawn',async t=>{
  t.mock.method(GLTFLoader.prototype,'loadAsync',async function(path){
    const bytes=await readFile('public'+path)
    return this.parseAsync(Uint8Array.from(bytes).buffer,'')
  })
  // Frostwerk loads its Forma export (manifest, colliders, markers, lights) through fetch.
  t.mock.method(globalThis,'fetch',async path=>new Response(await readFile('public'+path)))
  const sounds=[]
  const arena=await createArena({remoteStep:event=>sounds.push(event)})
  // Repeated props arrive as instanced meshes inside the Forma world root.
  const batches=[]
  arena.scene.traverse(node=>{if(node.isInstancedMesh)batches.push(node)})
  const copies=batches.reduce((n,b)=>n+b.count,0)
  assert.ok(copies>50)
  t.diagnostic(copies+' repeated meshes rendered in '+batches.length+' batches')
  const tick=()=>arena.update(1/60,1,idle,{live:true,publish(){}})
  arena.spawn({you:'a',players:[{id:'a',team:0},{id:'b',team:1,start:[0,0,-17]}]},1)
  arena.receive({...idle,id:"b",steps:1,surface:'metal',x:-2,speed:5})
  tick()
  tick()
  assert.equal(sounds.length,1)
  assert.equal(sounds[0].surface,'metal')
  assert.equal(sounds[0].pan,-1)
  arena.spawn({you:'a',players:[{id:'a',team:0},{id:'b',team:1,start:[0,0,17]}]},1)
  tick()
  assert.equal(arena.targets[0].bot.root.position.z,17)
  arena.receive({...idle,id:"b",silent:true,steps:2,speed:2.8})
  tick()
  assert.equal(sounds.length,1)

  const players=['a','b','c','d'].map((id,i)=>({id,team:i%2,start:[i,0,17]}))
  arena.spawn({you:'a',players},1)
  tick()
  assert.deepEqual(arena.targets.map(t=>t.id),['b','d'])
  assert.equal(arena.find('c').ally,true)
  arena.removeOpponent('b')
  assert.deepEqual(arena.opponents.map(p=>p.active),[false,true,true])
  assert.equal(arena.find('d').bot.root.visible,true)
  arena.spawn({you:'a',players:players.map((p,team)=>({...p,team}))},1)
  assert.equal(arena.targets.length,3)
  assert.ok(arena.targets.every(t=>t.bot.root.visible&&!t.wait))
})

test('emote and weapon cosmetics preserve legacy packets and packed input steps',async()=>{
  const {networkLink}=await import('@kern/runtime')
  const {encodeMotion}=await import('./remote-motion.js')
  const link=networkLink()
  const packet={type:'pose',...idle,emoteTime:.2,emoteId:4,variant:2,inputs:[[.01,0,0,0,0,0,0,0,0]]}
  assert.deepEqual(JSON.parse(encodeMotion(link,packet,false)),packet)
  for(const packed of [false,true]){
    link.pong(30,1,packed)
    const legacy=JSON.parse(encodeMotion(link,packet,false))
    assert.equal(legacy[0],packed?'p2':'p1')
    assert.equal(legacy.length,24)
    assert.deepEqual(JSON.parse(encodeMotion(link,packet,true)),[...legacy,4,2])
    assert.equal(JSON.parse(encodeMotion(link,{...packet,variant:0,emoteId:0},true)).length,24)
  }
})

test('stationary players can swap active emotes, restart them and change skins',()=>{
  const sender=createPoseSender(), motion=createMotionBuffer()
  const frames=[]
  for(const [t,emoteId,emoteTime,variant] of [[0,2,.2,0],[20,3,.3,0],[40,3,0,0],[60,3,.02,2]]){
    sender.update({...idle,emoteId,emoteTime,variant},t,p=>{frames.push(p);motion.push(p,t)})
  }
  assert.equal(frames.length,4)
  assert.equal(motion.sample(119).variant,2)
  assert.equal(motion.sample(120).emoteId,3)
  motion.push({...idle,stamp:90,emoteId:12,variant:-1},90)
  assert.equal(motion.sample(180).emoteId,0)
  assert.equal(motion.sample(181).variant,0)
})
