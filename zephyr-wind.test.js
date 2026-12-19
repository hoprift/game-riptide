import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {Scene,Vector3} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {loadWorld} from './public/worlds/zephyr/forma-world.js'
import {attachWind} from './zephyr-wind.js'

test('Zephyr wind preserves the pinned hems, clock pivots and flock headings',async t=>{
  t.mock.method(globalThis,'fetch',async path=>new Response(await readFile(path)))
  t.mock.method(GLTFLoader.prototype,'loadAsync',async function(path){
    const bytes=await readFile(path)
    return this.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'')
  })
  const scene=new Scene()
  const world=await loadWorld(scene,'public/worlds/zephyr/')
  t.after(()=>world.dispose())
  const previous=scene.background
  const get=id=>world.mesh(id).mesh
  const series=(name,count)=>Array.from({length:count},(_,i)=>get(name+'-'+i))
  const flags=series('banner',4),birds=series('swifts',3),hands=series('second',2)
  const originals=flags.map(m=>m.geometry)
  const centers=birds.map(m=>m.position.clone())
  const pivots=hands.map(m=>m.position.clone())
  const wind=attachWind(world)
  wind.update(.1)
  const start=hands.map(m=>m.quaternion.clone())
  const flutter=flags.map(m=>m.geometry.attributes.position.array.slice())
  const from=birds.map(m=>m.position.clone())
  wind.update(.11)
  birds.forEach((m,i)=>{
    const displacement=m.position.clone().sub(centers[i])
    const r=Math.hypot(displacement.x,displacement.z)
    assert.ok(r>=5.999&&r<=9.001)
    const forward=new Vector3(0,0,-1).applyQuaternion(m.quaternion)
    assert.ok(forward.dot(m.position.clone().sub(from[i]).normalize())>.99)
  })
  wind.update(.99)
  hands.forEach((m,i)=>assert.deepEqual(m.quaternion.toArray(),start[i].toArray()))
  wind.update(15)
  hands.forEach((m,i)=>{
    assert.deepEqual(m.position,pivots[i])
    m.geometry.computeBoundingSphere()
    assert.ok(m.geometry.boundingSphere.radius<1.6)
    const tip=new Vector3(0,1,0).applyQuaternion(m.quaternion)
    assert.ok(Math.abs(tip.x-(i===0?1:-1))<.001)
  })
  flags.forEach((m,i)=>{
    const p=m.geometry.attributes.position
    const base=originals[i].attributes.position
    let pinned=0,free=0
    assert.notDeepEqual(p.array,flutter[i])
    for(let j=0;j<p.count;j++){
      assert.ok(base.getX(j)>=-.001&&base.getX(j)<=3.201&&base.getY(j)<=.001&&base.getY(j)>=-1.051)
      if(Math.abs(base.getX(j))<.00001){
        assert.ok(new Vector3().fromBufferAttribute(p,j).distanceTo(new Vector3().fromBufferAttribute(base,j))<.00001)
        pinned++
      }
      if(base.getX(j)>2.5&&p.getY(j)<base.getY(j))free++
    }
    assert.ok(pinned&&free)
  })
  wind.update(.1)
  flags.forEach((m,i)=>assert.deepEqual(m.geometry.attributes.position.array,flutter[i]))
  wind.dispose()
  assert.equal(scene.background,previous)
  flags.forEach((m,i)=>assert.equal(m.geometry,originals[i]))
  birds.forEach((m,i)=>assert.deepEqual(m.position,centers[i]))
})
