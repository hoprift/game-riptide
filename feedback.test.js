import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {Box3,Group,Vector3,Ray,Raycaster,Matrix4} from 'three'
import {createArena} from './duel.js'
import {createSight} from './sight.js'
import {impactCloud,acousticPath} from './feedback.js'

test('one instanced draw pool respects capacity, resolution, distance and reset',()=>{
  const pool=impactCloud(),origin=new Vector3()
  pool.emit(origin,100,0x123456,0)
  pool.update(.001,1,origin)
  assert.equal(pool.mesh.count,64)
  pool.update(.001,.6,origin)
  assert.equal(pool.mesh.count,25)
  pool.reset()
  pool.emit(origin,4,0xffffff,55)
  pool.update(.001,1,origin)
  assert.equal(pool.mesh.count,0)
  pool.emit(origin,4,0xffffff,1)
  pool.update(2,1,origin)
  assert.equal(pool.mesh.visible,false)
})

test('wall between ears attenuates and filters a sound, a distant wall does not',()=>{
  const box=new Box3(new Vector3(-1,0,2),new Vector3(1,3,3))
  const path=acousticPath(createSight([box],new Group()))
  const listener=new Vector3()
  const clear=path(new Vector3(0,0,-5),listener)
  const blocked=path(new Vector3(0,0,5),listener)
  assert.ok(!clear.blocked&&blocked.blocked)
  assert.ok(blocked.gain<clear.gain&&blocked.cutoff<clear.cutoff)
  assert.ok(!path(new Vector3(0,0,1),listener).blocked)
})

for(const [map,pattern,material] of [['momiji',/barrel/i,'wood'],['frostwerk',/cargo/i,'metal']]){
  test(map+' classifies the existing prop at its actual triangle intersection',async t=>{
    t.mock.method(GLTFLoader.prototype,'loadAsync',async function(path){
      return this.parseAsync(Uint8Array.from(await readFile('public'+path)).buffer,'')
    })
    t.mock.method(globalThis,'fetch',async path=>new Response(await readFile('public'+path)))
    const arena=await createArena({},map)
    try{
      arena.scene.updateMatrixWorld(true)
      let prop
      arena.scene.traverse(n=>{if(n.isMesh&&pattern.test(n.name))prop=n})
      assert.ok(prop)
      const transform=new Matrix4()
      if(prop.isInstancedMesh)prop.getMatrixAt(0,transform)
      transform.premultiply(prop.matrixWorld)
      prop.geometry.computeBoundingBox()
      const center=prop.geometry.boundingBox.getCenter(new Vector3()).applyMatrix4(transform)
      const ray=new Ray(center.clone().add(new Vector3(0,0,6)),new Vector3(0,0,-1))
      const [hit]=new Raycaster(ray.origin,ray.direction).intersectObject(prop,false)
      assert.ok(hit)
      assert.equal(arena.materialAt(ray,hit.point),material)
    }finally{arena.dispose()}
  })
}
