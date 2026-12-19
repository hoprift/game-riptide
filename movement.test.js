import test from 'node:test'
import assert from 'node:assert/strict'
import { Box3, Vector3 } from 'three'
import { createMovement } from './movement.js'

test('Duel movement blocks a sprint and follows the opponent even with cached map bounds',()=>{
  const opponent={active:true,x:0,y:0,z:16,crouch:0}
  const player=createMovement([],-21,true,opponent)
  const sprint=new Set(['KeyW','ShiftLeft'])
  const run=()=>{for(let i=0;i<8;i++)player.update(.1,sprint,0)}
  run()
  assert.ok(Math.abs(player.position.z-16.62)<.0001)
  opponent.crouch=1
  run()
  assert.ok(Math.abs(player.position.z-16.62)<.0001)
  opponent.x=2
  run()
  assert.ok(player.position.z<16)
  opponent.x=0
  opponent.z=player.position.z-1
  opponent.active=false
  run()
  assert.ok(player.position.z<opponent.z)
})

function simulate(boxes=[], fps=60) {
  const player = createMovement(boxes)
  const events = []
  function run(frames, ...inputs) {
    const keys = new Set(inputs)
    for (let i=0; i<frames; i++) player.update(1/fps, keys, 0, e => events.push(e))
  }
  return { player, run, events }
}

test('Zoom slows all eight directions equally relative to each walking pace',()=>{
  function move(inputs,aim){
    const player=createMovement([])
    player.position.z=0
    const keys=new Set(inputs)
    for(let i=0;i<60;i++) player.update(1/60,keys,.7,undefined,aim)
    return player
  }
  for(const x of ['', 'KeyA','KeyD']) for(const z of ['', 'KeyW','KeyS']){
    if(!x&&!z) continue
    for(const mode of ['', 'KeyC','KeyG']){
      const inputs=[x,z,mode].filter(Boolean)
      const normal=move(inputs,0).velocity
      const zoomed=move(inputs,1).velocity
      assert.ok(zoomed.distanceTo(normal.multiplyScalar(.6))<1e-6)
    }
    for(const shift of ['ShiftLeft','ShiftRight']){
      const inputs=[x,z,shift].filter(Boolean)
      const sprint=move(inputs,1)
      assert.ok(sprint.sprinting)
      assert.ok(sprint.velocity.equals(move(inputs,0).velocity))
    }
  }
  for(const inputs of [['ShiftLeft'],['ShiftLeft','KeyG','KeyW'],['ShiftLeft','KeyC','KeyW']])
    assert.equal(move(inputs,1).sprinting,false)
})

test('Strafing slows both sides equally without reducing diagonal forward speed',()=>{
  for(const [speed,keys] of [[5.3,[]],[7.5,['ShiftLeft']]]){
    const {player,run}=simulate()
    for(const [key,sign] of [['KeyA',-1],['KeyD',1]]){
      run(30,key,...keys)
      assert.ok(Math.abs(player.velocity.x-sign*speed*.85)<1e-6)
      run(30,key,'KeyW',...keys)
      assert.ok(Math.abs(player.velocity.x-sign*speed*.85/Math.SQRT2)<1e-6)
      assert.ok(Math.abs(player.velocity.z+speed/Math.SQRT2)<1e-6)
    }
  }
})

test('Sprint turns shed old momentum without a speed boost or a long skid',()=>{
  for(const fps of [20,30,60,144,240]){
    const {player,run}=simulate([],fps)
    run(fps,'KeyW','ShiftLeft')
    const start=player.position.z
    run(Math.ceil(.15*fps),'KeyD','ShiftLeft')
    assert.ok(start-player.position.z < .5)
    assert.ok(Math.abs(player.velocity.x-7.5*.85)<.3 && Math.abs(player.velocity.z)<.13)
    const keys=new Set(['KeyW','ShiftLeft'])
    for(let i=0;i<fps;i++){
      player.update(1/fps,keys,i*.04-Math.PI/2)
      assert.ok(player.velocity.length()<=7.5+1e-8)
    }
    run(Math.ceil(.23*fps))
    assert.equal(player.velocity.length(),0)
  }
})

test('Diagonal runs along a wall preserve the intended parallel speed',()=>{
  const {player,run}=simulate([new Box3(new Vector3(.34,0,0),new Vector3(1,2,20))])
  run(60,'KeyD','KeyW','ShiftLeft')
  assert.ok(Math.abs(player.velocity.z+7.5/Math.SQRT2)<.001)
  assert.ok(Math.abs(player.position.x)<1e-6)
})

test('Jump apex, time aloft and landing recovery stay consistent across frame rates',()=>{
  for(const fps of [20,30,60,144,240]){
    const {player,run,events}=simulate([],fps)
    const apex=Math.round(.35*fps)
    run(apex,'Space')
    assert.ok(Math.abs(player.position.y-1.47)<.004)
    const frames=Math.ceil(.7*fps)
    run(frames-apex-1)
    assert.ok(!player.grounded)
    run(1)
    assert.ok(player.grounded && player.land>.7)
    for(let i=0;i<Math.ceil(.2*fps);i++){
      const last=player.land
      run(1)
      assert.ok(player.land<=last)
    }
    assert.equal(player.land,0)
    assert.deepEqual(events,['jump','land'])
  }
})

test('Air strafing redirects sprint momentum consistently without extra speed',()=>{
  for(const fps of [20,30,60,144,240]){
    const {player,run}=simulate([],fps)
    run(fps,'KeyW','ShiftLeft')
    run(Math.round(.1*fps),'Space')
    assert.equal(player.velocity.z,-7.5)
    run(Math.round(.2*fps),'KeyD')
    assert.ok(player.position.x>.6 && player.velocity.x>5.8)
    assert.ok(Math.abs(player.velocity.z+2.97)<.06)
    run(Math.round(.2*fps),'KeyD')
    assert.ok(Math.abs(player.position.x-1.95)<.06)
    assert.ok(Math.abs(player.velocity.z)<.2)
    for(let i=0;i<Math.floor(.18*fps);i++){
      player.update(1/fps,new Set(['KeyW','ShiftLeft']),i*7/fps)
      assert.ok(Math.hypot(player.velocity.x,player.velocity.z)<=7.5+1e-8)
    }
  }
})

test('A standing jump accepts late steering and countersteering before landing',()=>{
  for(const fps of [20,30,60,144,240]){
    const {player,run,events}=simulate([],fps)
    run(Math.round(.2*fps),'Space')
    run(Math.round(.15*fps),'KeyA')
    assert.ok(player.velocity.x < -4)
    run(Math.round(.2*fps),'KeyD')
    assert.ok(player.velocity.x > 2.5 && !player.grounded)
    run(Math.round(.4*fps))
    assert.deepEqual(events,['jump','land'])
    assert.equal(player.velocity.length(),0)
  }
})

test('Jump from sneak only stands until a fresh jump, even with crouch held',()=>{
  for(const fps of [30,60,144]){
    const {player,run,events}=simulate([],fps)
    run(fps,'KeyC')
    run(fps,'KeyC','Space')
    assert.equal(player.crouch,0)
    assert.equal(player.position.y,0)
    assert.deepEqual(events,[])
    run(1,'KeyC')
    run(1,'KeyC','Space')
    assert.deepEqual(events,['jump'])
    run(fps)
    run(fps,'KeyC')
    assert.ok(player.sneak)
  }
})

test('Standing under a ceiling waits for headroom without queuing a jump',()=>{
  const boxes=[]
  const {player,run,events}=simulate(boxes)
  run(20,'KeyC')
  boxes.push(new Box3(new Vector3(-2,1.3,17),new Vector3(2,2,19)))
  run(30,'KeyC','Space')
  assert.ok(player.crouch>.75)
  boxes.pop()
  run(30,'KeyC','Space')
  assert.equal(player.crouch,0)
  assert.deepEqual(events,[])
})

test('Sprint and slide maintain direction with keys released', () => {
  const { player, run, events } = simulate()
  run(30,'KeyW','ShiftLeft')
  assert.equal(player.velocity.z,-7.5)
  run(8,'KeyC')
  assert.ok(player.slide && player.velocity.z < -7.5)
  assert.equal(player.velocity.x,0)
  assert.deepEqual(events,['step','slide'])
  run(30)
  assert.ok(!player.slide && !player.crouch)
})

test('Only a recent, held crouch carries a sprint into a landing slide',()=>{
  for(const fps of [30,60,144]){
    for(const lead of [.08,.2]){
      const {player,run,events}=simulate([],fps)
      const sprint=['KeyW','ShiftLeft']
      run(fps,...sprint)
      run(Math.round((.7-lead)*fps),...sprint,'Space')
      run(Math.ceil((lead+.06)*fps),...sprint,'KeyC')
      assert.equal(player.slide,lead===.08)
      assert.equal(events.filter(e=>e==='slide').length,lead===.08?1:0)
    }
  }
})

test('Jump input just before landing triggers one follow-up jump', () => {
  const { run, events } = simulate()
  run(1,'Space')
  run(36)
  run(60,'Space')
  assert.deepEqual(events,['jump','land','jump','land'])
})

test('Step over a curb but stop at a thin wall across frame rates', () => {
  const boxes = [
    new Box3(new Vector3(-2,0,13), new Vector3(2,.3,16)),
    new Box3(new Vector3(-2,0,12.99), new Vector3(2,2,13)),
  ]
  for (const fps of [20,60,144]) {
    const { run, player } = simulate(boxes,fps)
    run(fps,'KeyW','ShiftLeft')
    assert.equal(player.position.y,.3)
    assert.ok(Math.abs(player.position.z - 13.34) < 1e-5)
  }
})

test('Stay crouched beneath an overhang and stand after passing it', () => {
  const { run, player } = simulate([new Box3(new Vector3(-2,1.3,14),new Vector3(2,3,17))])
  run(45,'KeyW','ControlLeft')
  run(12,'KeyW')
  assert.ok(player.crouch > .8)
  run(90,'KeyW')
  assert.ok(player.position.z < 14 - .34)
  assert.equal(player.crouch,0)
})

test('Crouching makes low-speed steps, including diagonals', () => {
  const { player, run, events } = simulate()
  run(90,'KeyC','KeyA','KeyW')
  assert.ok(player.sneak && !player.slide)
  assert.ok(Math.abs(player.velocity.length()-2.2)<1e-6)
  assert.ok(!player.silent && events.includes('step'))
  events.length=0
  run(30,'KeyW')
  assert.ok(!player.sneak && events.includes('step'))
})

test('Holding crouch through a sprint slide transitions to sneak', () => {
  const { player, run, events } = simulate()
  run(30,'ShiftLeft','KeyW')
  run(12,'ShiftLeft','KeyW','KeyC')
  assert.ok(player.slide && !player.sneak)
  run(90,'ShiftLeft','KeyW','KeyC')
  assert.ok(player.sneak && !player.slide)
  assert.equal(player.velocity.z,-2.2)
  assert.deepEqual(events.slice(0,2),['step','slide'])
  assert.ok(events.slice(2).includes('step'))
})

test('G overrides sprint without crouching and releases back to normal steps', () => {
  for(const fps of [20,60,144]){
    const {player,run,events}=simulate([],fps)
    run(fps,'KeyW','ShiftLeft')
    events.length=0
    run(fps*2,'KeyG','ShiftLeft','KeyW','KeyD')
    assert.ok(player.silent && !player.sneak && !player.slide)
    assert.equal(player.crouch,0)
    assert.ok(Math.abs(player.velocity.length()-2.8)<1e-6)
    assert.deepEqual(events,[])
    run(fps,'KeyW')
    assert.equal(player.velocity.z,-5.3)
    assert.ok(!player.silent && events.includes('step'))
  }
})

test('G plus a deliberate crouch stays silent without triggering a slide', () => {
  const {player,run,events}=simulate()
  run(30,'KeyW','ShiftLeft')
  events.length=0
  run(60,'KeyW','KeyG','KeyC')
  assert.ok(player.sneak && player.silent && !player.slide)
  assert.deepEqual(events,[])
})

const block=(bottom,top,front=17.6,back=15)=>
  new Box3(new Vector3(-1,bottom,back),new Vector3(1,top,front))

test('Forward jump pulls up onto low cover with a clear path at every frame rate',()=>{
  for(const fps of [20,30,60,144]){
    for(const boxes of [[block(0,1.56)],[block(0,.74),block(.74,1.48)]]){
      const {player,run,events}=simulate(boxes,fps)
      const top=boxes.at(-1).max.y
      run(1,'KeyW','Space')
      let prev=0
      while(player.mantle){
        assert.ok(player.mantle>prev)
        prev=player.mantle
        assert.ok(!player.grounded)
        if(player.position.z<17.94)assert.ok(player.position.y>=top-1e-6)
        run(1)
      }
      assert.deepEqual(events,['mantle'])
      assert.equal(player.position.y,top)
      assert.ok(player.position.z<17.4 && player.grounded)
      assert.ok(player.land>0)
      run(fps)
      assert.equal(player.land,0)
    }
  }
})

test('No assisted climb without forward jump, or through roofs, thin walls and floating ledges',()=>{
  const ledge=block(0,1.56)
  for(const [boxes,keys] of [
    [[ledge],['KeyW']],[[ledge],['Space']],[[ledge],['KeyW','Space','KeyC']],
    [[block(0,2.4)],['KeyW','Space']],[[block(0,1.56,17.6,17.5)],['KeyW','Space']],
    [[block(.85,1.56)],['KeyW','Space']],
    [[ledge,block(2.2,2.4,19,17.7)],['KeyW','Space']],
    [[ledge,block(2.2,2.4,17.4,15)],['KeyW','Space']],
    [[ledge,block(0,3.8,17.63,17.61)],['KeyW','Space']]
  ]){
    const {events,run,player}=simulate(boxes)
    run(60,...keys)
    assert.ok(!events.includes('mantle'))
    assert.ok(player.position.z>=17.94-1e-6)
  }
})

test('Hard landing triggers one decaying impulse and ground reversal is responsive',()=>{
  for(const fps of [30,60,144]){
    const {player,run,events}=simulate([],fps)
    run(1,'Space')
    run(Math.ceil(.72*fps)-1)
    assert.ok(player.land>.5 && player.land<=1)
    run(fps,'KeyW')
    assert.equal(player.land,0)
    assert.equal(events.filter(x=>x==='land').length,1)
    run(Math.ceil(.09*fps),'KeyS')
    assert.ok(player.velocity.z>0)
  }
})
