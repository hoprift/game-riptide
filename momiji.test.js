import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {createMomiji} from './momiji.js'

// Node: serve the committed Forma export from public/ (the browser fetches it from the dev server or dist).
GLTFLoader.prototype.loadAsync=async function(path){
  const b=await readFile('public'+path)
  return this.parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'')
}
const realFetch=globalThis.fetch
test.before(()=>{globalThis.fetch=async path=>new Response(await readFile('public'+path))})
test.after(()=>{globalThis.fetch=realFetch})

async function load(){
  const scene=new T.Scene(),boxes=[]
  const solid=(x,y,z,w,h,d)=>boxes.push(new T.Box3().setFromCenterAndSize(new T.Vector3(x,y,z),new T.Vector3(w,h,d)))
  const animate=await createMomiji(scene,solid)
  return {scene,boxes,animate}
}

test('Momiji loads from the Forma export through createMomiji(scene, solid)',async()=>{
  const {scene,boxes,animate}=await load()
  assert.equal(typeof animate,'function')
  assert.equal(animate.world.manifest.world.id,'sh-momiji')
  assert.equal(boxes.length,animate.world.colliders.length)
  assert.equal(boxes.length,135)
  assert.equal(scene.background.getHexString(),'ffb193')
  assert.equal(scene.fog.density,.014)
  // Duel spawns (duel.js: z = ∓17) match the authored spawn markers.
  const spawns=animate.world.markers.filter(m=>m.kind==='spawn').map(m=>m.position[2]).sort((a,b)=>a-b)
  assert.deepEqual(spawns,[-17,17])
  // The sky keeps its runtime shader, the leaves move.
  assert.ok(animate.world.prop('sky-d5jun2').mesh.material.isShaderMaterial)
  const wind=scene.children.find(o=>o.isInstancedMesh&&o.count===88)
  animate(1)
  const a=new T.Matrix4();wind.getMatrixAt(0,a)
  animate(2)
  const b=new T.Matrix4();wind.getMatrixAt(0,b)
  assert.ok(!a.equals(b))
})
test('Momiji dispose removes the map and restores the scene for a map change',async()=>{
  const first=await load()
  const before=first.scene.children.length
  first.animate.dispose()
  assert.equal(first.scene.children.length,0,'nothing left of '+before+' objects')
  assert.equal(first.scene.background,null)
  assert.equal(first.scene.fog,null)
  // Loading again (switching back) works and gives the same colliders.
  const second=await load()
  assert.equal(second.boxes.length,first.boxes.length)
  second.animate.dispose()
})
