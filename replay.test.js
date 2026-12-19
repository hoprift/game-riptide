import test from 'node:test'
import assert from 'node:assert/strict'
import {createReplay} from './replay.js'

function setup(mode){
  const replay=createReplay()
  const state={phase:'live',mode,you:'a',players:['a','b','c','d'].map((id,i)=>({id,name:id,team:i%2,hp:i?100:0}))}
  for(let t=0;t<=4000;t+=50){
    for(const {id} of state.players)replay.record(id,{x:t,yaw:t<2500?3.1:-3.1},t)
  }
  replay.killed({target:'a',by:'b'},state,4000)
  return [replay,state]
}

test('Replays only last three seconds, freezes final frame and then follows live killer',()=>{
  const [replay,state]=setup('ffa')
  assert.equal(replay.update(state,4000).pose.x,1000)
  replay.record('b',{x:-10},4500)
  const half=replay.update(state,4000+1475*.925)
  assert.ok(Math.abs(half.pose.yaw-Math.PI)<.001)
  assert.equal(half.poses.get('a').x,2475)
  assert.equal(replay.update(state,6900).pose.x,4000)
  assert.equal(replay.update(state,7000).mode,'spectator')
  replay.nextViewer()
  assert.equal(replay.update(state,7010).id,'c')
  state.players[2].hp=0
  assert.equal(replay.update(state,7030).id,'b')
})

test('Team matches only allow live teammate POV until the round ends',()=>{
  const [replay,state]=setup('2v2')
  assert.equal(replay.update(state,4000).id,'c')
  replay.nextViewer()
  assert.equal(replay.update(state,8000).id,'c')
  state.phase='break'
  assert.equal(replay.update(state,9500).mode,'killcam')
  replay.nextViewer()
  assert.equal(replay.update(state,9600),null)
  replay.reset()
  assert.equal(replay.update(state,9700),null)
})

test('Arena renders victim and weapon in replay, restores live actors and audio when skipped',async t=>{
  const {createArena}=await import('./duel.js')
  const {PerspectiveCamera}=await import('three')
  const {GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js')
  const {readFile}=await import('node:fs/promises')
  t.mock.method(GLTFLoader.prototype,'loadAsync',async function(path){
    return this.parseAsync(Uint8Array.from(await readFile('public'+path)).buffer,'')
  })
  t.mock.method(globalThis,'fetch',async path=>new Response(await readFile('public'+path)))
  const sounds=[]
  const arena=await createArena({play:name=>sounds.push(name)})
  const camera=new PerspectiveCamera()
  const state={phase:'live',mode:'ffa',you:'a',players:['a','b','c'].map((id,team)=>({id,team,start:[team,0,17],hp:100}))}
  const local={index:1,x:0,y:0,z:17,yaw:0,pitch:0,speed:0,grounded:true,fire:0,
    strafe:0,forward:0,vertical:0,land:0,mantle:0,aim:0,reload:0,draw:1}
  const tick=()=>arena.update(1/60,1,local,{state,live:!!state.players[0].hp,publish(){}},camera)
  arena.spawn(state,1)
  tick()
  arena.receive({...local,id:'b',x:1,fire:1})
  arena.killed({by:'b',target:'a'},state)
  state.players[0].hp=0
  tick()
  assert.equal(arena.watching.mode,'killcam')
  assert.equal(arena.find('b').bot.root.visible,false)
  assert.equal(camera.position.x,1)
  arena.receive({...local,id:'c',x:2,fire:1})
  assert.equal(sounds.filter(name=>name==='remoteShot').length,1)
  arena.drawViewer({clearDepth(){},render(scene){assert.ok(scene.children.length)}},camera)
  arena.nextViewer()
  tick()
  assert.equal(arena.watching.mode,'spectator')
  arena.nextViewer()
  tick()
  assert.equal(arena.find('b').bot.root.visible,true)
  assert.equal(arena.find('c').bot.root.visible,false)
  assert.equal(camera.position.x,2)
  state.players[2].connected=false
  tick()
  assert.equal(arena.watching.id,'b')
})
