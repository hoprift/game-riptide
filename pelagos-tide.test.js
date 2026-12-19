import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {Scene} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {createPelagos} from './pelagos.js'

test('Pelagos animates exported fins, schools and water light deterministically',async t=>{
  t.mock.method(globalThis,'fetch',async path=>new Response(await readFile('public'+path)))
  t.mock.method(GLTFLoader.prototype,'loadAsync',async function(path){
    const bytes=await readFile('public'+path)
    return this.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'')
  })
  const scene=new Scene()
  const animate=await createPelagos(scene,()=>{})
  const {world}=animate
  const fins=['zenith','east','west'].map(name=>world.mesh('manta-'+name).mesh.geometry.attributes.position)
  const schools=Array.from({length:12},(_,i)=>world.mesh('school-'+i).mesh)
  const home=schools.map(m=>m.position.clone())
  const snapshot=()=>fins.map(p=>p.array.slice())
  const rest=snapshot()
  assert.ok(scene.background.isDataTexture)
  animate(1)
  const moving=snapshot()
  animate(3)
  fins.forEach((p,i)=>{
    assert.ok(p.array.every(Number.isFinite))
    assert.ok(p.array.some((v,j)=>Math.abs(v-rest[i][j])>.1))
    assert.ok(p.array.some((v,j)=>Math.abs(v-moving[i][j])>.1))
    for(let j=2;j<p.array.length;j+=3)assert.equal(p.array[j],rest[i][j])
  })
  schools.forEach((mesh,i)=>{
    const local=mesh.position.clone().sub(home[i]).applyQuaternion(mesh.quaternion.clone().invert())
    assert.ok(Math.abs(local.x)<=2.401&&Math.abs(local.y)<=.351&&Math.abs(local.z)<.001)
    assert.ok(local.length()>.001)
  })
  animate(1)
  assert.deepEqual(snapshot(),moving)
  animate.dispose()
  assert.equal(scene.background,null)
  assert.equal(scene.children.length,0)
})
