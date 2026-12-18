import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createGraphics} from './graphics.js'

test('offscreen culling is render-only and restores visibility even after a render failure',()=>{
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(60,1,.1,100)
  const scenery=new T.Group()
  scene.add(scenery)
  const prop=new T.Mesh(new T.BoxGeometry())
  prop.position.z=30
  scenery.add(prop)
  const renderer={
    shadowMap:{},clear(){},
    render(){
      assert.equal(prop.visible,false)
      throw Error('interrupted draw')
    }
  }
  const graphics=createGraphics(renderer,new T.Scene())
  assert.equal(graphics.configure({graphics:'low',shadows:true}),.75)
  assert.equal(renderer.shadowMap.enabled,false)
  assert.throws(()=>graphics.draw({scene,scenery},camera,1/60,false,0,0),/interrupted draw/)
  assert.equal(scene.matrixWorldAutoUpdate,true)
  assert.equal(prop.visible,true)
  prop.position.z=-10
  renderer.render=()=>assert.equal(prop.visible,true)
  graphics.draw({scene,scenery},camera,1/60,false,0,0)
})

test('disc batch preserves transforms and restores original visibility',async()=>{
  const {discBatch}=await import('./disc-batch.js')
  const scene=new T.Scene(),material=new T.MeshBasicMaterial()
  const discs=[1,2,3].map(x=>{
    const root=new T.Group()
    root.position.x=x
    root.add(new T.Mesh(new T.BoxGeometry(),material))
    scene.add(root)
    return {root}
  })
  discs[1].root.visible=false
  scene.updateMatrixWorld()
  const batch=discBatch({scene,discs})
  batch.begin()
  const mesh=scene.children.at(-1),matrix=new T.Matrix4()
  mesh.getMatrixAt(2,matrix)
  assert.equal(matrix.elements[12],3)
  assert.equal(mesh.getVisibleAt(1),false)
  assert.equal(discs[0].root.children[0].visible,false)
  batch.end()
  assert.ok(!mesh.visible&&discs[0].root.children[0].visible&&!discs[1].root.visible)
})

test('particle uploads track the latest live prefix, including shrink and empty frames',async()=>{
  const {uploadInstances}=await import('./feedback.js')
  const mesh=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial(),80)
  mesh.setColorAt(0,new T.Color())
  uploadInstances(mesh,50)
  uploadInstances(mesh,4)
  assert.deepEqual(mesh.instanceMatrix.updateRanges,[{start:0,count:64}])
  assert.deepEqual(mesh.instanceColor.updateRanges,[{start:0,count:12}])
  const version=mesh.instanceMatrix.version
  uploadInstances(mesh,0)
  assert.equal(mesh.instanceMatrix.version,version)
})
