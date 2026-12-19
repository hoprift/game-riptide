import test from 'node:test'
import assert from 'node:assert/strict'
import {Box3, Vector3} from 'three'
import {createMovement} from './movement.js'
import {createPrediction} from './party-prediction.js'
import {knife} from './gameplay.js'

const sprint = new Set(['KeyW','ShiftLeft'])
for(const fps of [20,60,144]){
  test('switching weapons adjusts sprint but preserves walking pace at '+fps+' fps',()=>{
    const p=createMovement([])
    for(const [knife,keys,speed] of [[false,sprint,7.5],[true,sprint,8.2],[false,sprint,7.5],[true,new Set(['KeyW']),5.3]]){
      p.knife=knife
      for(let i=0;i<fps;i++)p.update(1/fps,keys,0)
      assert.equal(p.velocity.z,-speed)
    }
  })
  test('knife sprint and slide jump at '+fps+' fps',()=>{
    const p=createMovement([])
    p.knife=true
    for(let i=0;i<fps;i++)p.update(1/fps,sprint,0)
    assert.equal(p.velocity.z,-8.2)
    const slide=new Set([...sprint,'KeyC'])
    for(let i=0;i<Math.round(.1*fps);i++)p.update(1/fps,slide,0)
    assert.ok(p.slide)
    const before=-p.velocity.z
    slide.add('Space')
    p.update(1/fps,slide,0)
    assert.ok(!p.slide&&!p.grounded&&-p.velocity.z>before)
    const launch=-p.velocity.z
    assert.ok(launch<=11.6+1e-8)
    for(let i=0;i<Math.round(.12*fps);i++)p.update(1/fps,new Set(['KeyD']),0)
    assert.ok(p.velocity.x>4&&p.velocity.z<0)
    assert.ok(Math.hypot(p.velocity.x,p.velocity.z)<=launch+1e-6)
  })
  test('sprint vault clears low cover with preserved exit speed at '+fps+' fps',()=>{
    const p=createMovement([new Box3(new Vector3(-1,0,16.9),new Vector3(1,.92,17.6))])
    p.velocity.z=-7.5
    const keys=new Set([...sprint,'Space'])
    const events=[]
    for(let i=0;i<Math.ceil(.26*fps);i++)p.update(1/fps,keys,0,e=>events.push(e))
    assert.deepEqual(events,['mantle'])
    assert.ok(p.grounded&&!p.mantle&&p.position.y===.92&&p.velocity.z<= -7.5)
    for(let i=0;i<fps;i++)p.update(1/fps,sprint,0)
    assert.ok(p.grounded&&p.position.y===0&&p.position.z<16)
  })
}

test('reconciliation remembers the weapon of a submitted movement batch',()=>{
  const pred=createPrediction(), p=createMovement([])
  p.velocity.z=-7.5
  const motion=[...p.snapshot()]
  p.knife=true
  pred.predict(p,.05,sprint,0)
  pred.send({index:knife},()=>true)
  const expected=p.snapshot()
  p.knife=false
  pred.reconcile({seq:0,motion})
  assert.deepEqual(p.snapshot(),expected)
})

