import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {createFrostwerk} from './frostwerk.js'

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
  const solid=(x,y,z,w,h,d)=>{const b=new T.Box3().setFromCenterAndSize(new T.Vector3(x,y,z),new T.Vector3(w,h,d));boxes.push(b);return b}
  solid.remove=b=>{const i=boxes.indexOf(b);if(i>=0)boxes.splice(i,1)}
  const animate=await createFrostwerk(scene,solid)
  return {scene,boxes,animate}
}

test('Frostwerk loads from the Forma export through createFrostwerk(scene, solid)',async()=>{
  const {scene,boxes,animate}=await load()
  assert.equal(animate.world.manifest.world.id,'sh-frostwerk')
  assert.equal(boxes.length,104)
  assert.equal(scene.background.getHexString(),'578bbb')
  assert.equal(scene.fog.color.getHexString(),'91c2f6')
  assert.equal(scene.fog.density,.012)
  const spawns=animate.world.markers.filter(m=>m.kind==='spawn').map(m=>m.position[2]).sort((a,b)=>a-b)
  assert.deepEqual(spawns,[-17,17])
  // Aurora shader on the sky dome, drawn first.
  const sky=animate.world.prop('sky')
  assert.ok(sky.mesh.material.isShaderMaterial)
  assert.equal(sky.mesh.renderOrder,-5)
  // 1250 stars from seed 381 on a 155 m dome, as before the migration.
  const stars=scene.children.find(o=>o.isPoints)
  assert.equal(stars.geometry.attributes.position.count,1250)
  const p=stars.geometry.attributes.position
  let seed=381
  const random=()=>(seed=seed*16807%2147483647)/2147483647
  const a=2*Math.PI*random(),h=random(),r=155*Math.sqrt(1-h*h)
  assert.ok(Math.abs(p.getX(0)-Math.sin(a)*r)<1e-4&&Math.abs(p.getY(0)-h*155)<1e-4)
  // The lift follows x = 19 sin(0.135 t - 0.32) at y 7.78.
  const lift=animate.world.prop('lift')
  for(const t of [0,4.5,20]){
    animate(t)
    const m=new T.Matrix4();lift.mesh.getMatrixAt(lift.index,m)
    const v=new T.Vector3().setFromMatrixPosition(m)
    assert.ok(Math.abs(v.x-19*Math.sin(t*.135-.32))<1e-5,'lift x at '+t)
    assert.ok(Math.abs(v.y-7.78)<1e-5)
  }
})
test('Frostwerk dispose removes map, stars and colliders; loading again gives the same map',async()=>{
  const first=await load()
  first.animate.dispose()
  assert.equal(first.scene.children.length,0)
  assert.equal(first.boxes.length,0)
  assert.equal(first.scene.fog,null)
  const second=await load()
  assert.equal(second.boxes.length,104)
  second.animate.dispose()
})
