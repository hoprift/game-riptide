import test from 'node:test'
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { createBurst, createLoadout, createRecoil, catalog, choices, spreadAngle, scatter, damageAt, knife } from './gameplay.js'

test('Burst climbs, drifts sideways, settles and restarts predictably',()=>{
  for(const fps of [30,60,144]){
    const r=createRecoil()
    const frames=Math.round(fps*.083)
    const shot=aim=>{
      r.push(1,aim)
      for(let f=0;f<frames;f++)r.update(1/fps)
      return r.y
    }
    const first=shot(0)
    for(let i=0;i<5;i++)shot(0)
    assert.ok(r.y>4*first && r.x>.008)
    for(let i=0;i<24;i++)shot(0)
    assert.ok(r.y<=.13 && Math.abs(r.x)<=.045)
    for(let i=0;i<fps*2;i++)r.update(1/fps)
    assert.ok(r.y<.00001 && Math.abs(r.x)<.00001)
    assert.ok(Math.abs(shot(0)-first)<.00001)
    r.reset()
    assert.ok(shot(1)<first)
  }
})

test('An empty trigger starts a single reload and never fires a phantom shot', () => {
  const events = []
  const loadout = createLoadout((...args) => events.push(args))
  for (const i of choices.flat()) {
    const secondary=catalog[i].slot===2
    loadout.equip(secondary?[1,i]:[i,0])
    loadout.switchTo(secondary?1:0)
    loadout.update(catalog[i].draw)
    assert.equal(loadout.refill(),false)
    for (let j=0; j<loadout.max; j++) assert.ok(loadout.shoot())
    loadout.update(30)
    assert.equal(loadout.ammo,0)
    assert.equal(loadout.reload,0)
    assert.equal(loadout.shoot(),false)
    assert.ok(loadout.reload>0)
    const count=events.length
    loadout.update(.65)
    assert.ok(loadout.reload>0 && loadout.reload<1)
    assert.equal(loadout.refill(),false)
    assert.equal(loadout.shoot(),false)
    assert.equal(events.length,count)
    assert.deepEqual(events.at(-1),['reload',i])
    loadout.update(catalog[i].reload-.65)
    assert.equal(loadout.ammo,loadout.max)
    assert.equal(loadout.reload,0)
    assert.ok(loadout.shoot())
    assert.equal(loadout.ammo,loadout.max-1)
  }
})

test('Switch cancels reload and preserves separate ammo counts', () => {
  const loadout = createLoadout()
  loadout.switchTo(1)
  loadout.update(1)
  loadout.shoot()
  loadout.refill()
  loadout.update(.9)
  loadout.switchTo(0)
  loadout.update(1)
  assert.deepEqual([0,1].map(loadout.ammoAt),[30,7])
  assert.equal(loadout.reload,0)
  loadout.shoot()
  loadout.update(2)
  assert.equal(loadout.ammo,29)
  loadout.switchTo(1)
  assert.equal(loadout.ammo,7)
})

test('Zoom narrows spread, jumping widens it even at full zoom', () => {
  for (const index of choices.flat()) {
    const hip = spreadAngle({index})
    assert.ok(spreadAngle({index,aim:1}) < hip)
    assert.ok(spreadAngle({index,aim:1,grounded:false}) > hip)
    assert.ok(spreadAngle({index,speed:8.6}) > hip)
    assert.ok(spreadAngle({index,speed:2.2,sneak:true}) < hip)
  }
})

test('Scatter preserves unit direction within cone even at vertical pitch', () => {
  for (const axis of [new Vector3(0,0,-1),new Vector3(0,1,0),new Vector3(1,-2,3).normalize()]) {
    for (const r of [0,.5,1]) {
      const direction = axis.clone()
      assert.equal(scatter(direction,.1,()=>r),direction)
      assert.ok(Math.abs(direction.length()-1)<1e-8)
      assert.ok(Math.abs(axis.dot(direction)-(1-r*(1-Math.cos(.1))))<1e-8)
    }
  }
})

test('Only one primary and one secondary can be equipped, swapping preserves counts',()=>{
  const kit=createLoadout()
  for(const pair of [[0,1],[1,2],[4,0],[1],[2,4,0],[1,5],null]) assert.equal(kit.equip(pair),false)
  assert.equal(kit.switchTo(3),false)
  assert.equal(kit.index,1)
  kit.shoot()
  for(const a of choices[0])for(const b of choices[1]){
    assert.ok(kit.equip([a,b]))
    assert.deepEqual([0,1].map(kit.modelAt),[a,b])
  }
  kit.equip([1,0])
  assert.equal(kit.ammo,29)
  kit.switchTo(1)
  kit.equip([3,4])
  kit.restart()
  assert.equal(kit.slot,0)
  assert.deepEqual([0,1].map(kit.modelAt),[3,4])
  assert.deepEqual([0,1].map(kit.ammoAt),[5,6])
  kit.equip([1,0])
  assert.equal(kit.ammo,30)
})

test('Falloff, close range, permanent third slot and draw timing',()=>{
  for(const [i,item] of catalog.entries()){
    assert.equal(damageAt(i,item.falloffStart),item.body)
    assert.equal(damageAt(i,0,true),item.head)
    assert.equal(damageAt(i,item.falloffEnd+1),Math.round(item.body*item.minFactor))
  }
  assert.equal(damageAt(4,12,true),0)
  assert.equal(damageAt(knife,2),0)
  const kit=createLoadout()
  kit.switchTo(2)
  assert.ok(kit.equip([3,4]))
  assert.equal(kit.index,knife)
  assert.equal(kit.shoot(),false)
  kit.update(catalog[knife].draw)
  assert.ok(kit.shoot()&&kit.shoot())
  assert.equal(kit.refill(),false)
  kit.restart()
  assert.equal(kit.modelAt(2),knife)
})

test('server magazine corrections are bounded and apply only to the held weapon',()=>{
  const kit=createLoadout(),index=kit.index
  const ammo=kit.max-1,remaining=catalog[index].reload*.8/2
  assert.ok(kit.syncStock({index,ammo,remaining}))
  assert.equal(kit.ammo,ammo)
  assert.equal(kit.reload,.5)
  for(const partial of [{index:knife},{ammo:kit.max+1},{ammo:-1},{remaining:Infinity},{remaining:-1}]){
    assert.equal(kit.syncStock({index,ammo,remaining,...partial}),false)
  }
  assert.equal(kit.ammo,ammo)
  assert.ok(kit.syncStock({index,ammo:kit.max,remaining:0}))
  assert.equal(kit.reload,0)
  assert.equal(kit.ammo,kit.max)
})

test('FAMAS queues two follow-ups and stops on empty or cancel',()=>{
  const volley=createBurst(),item=catalog[10]
  const kit=createLoadout()
  assert.ok(kit.equip([10,11]))
  kit.update(1)
  for(let i=0;i<27;i++){
    assert.equal(volley.pending,i%3!==0)
    assert.ok(kit.shoot())
    assert.equal(volley.fired(item,kit.ammo),i%3===2?.32:.064)
  }
  assert.equal(kit.ammo,0)
  assert.equal(volley.pending,false)
  volley.fired(item,2)
  volley.cancel()
  assert.equal(volley.pending,false)
  volley.fired(item,0)
  assert.equal(volley.pending,false)
})

test('partial magazines skip closing travel and empty ones use full reload time',()=>{
  for(const index of choices.flat()){
    const kit=createLoadout()
    const primary=catalog[index].slot===1
    kit.equip(primary?[index,0]:[1,index])
    kit.switchTo(primary?0:1)
    kit.update(2)
    for(const empty of [false,true]){
      const rounds=empty?kit.max:1
      for(let i=0;i<rounds;i++)assert.ok(kit.shoot())
      assert.ok(kit.refill())
      const seconds=catalog[index].reload*(empty?1:.8)
      assert.equal(kit.reloadSeconds,seconds)
      assert.equal(kit.reloadEmpty,empty)
      kit.update(seconds-.01)
      assert.equal(kit.shoot(),false)
      assert.ok(kit.syncStock({index,ammo:kit.ammo,remaining:seconds/2}))
      assert.equal(kit.reload,.5)
      kit.update(seconds/2)
      assert.equal(kit.reload,0)
      assert.equal(kit.ammo,kit.max)
      assert.equal(kit.reloadEmpty,false)
    }
  }
})
