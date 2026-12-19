import test from 'node:test'
import assert from 'node:assert/strict'
import {Box3,BoxGeometry,InstancedMesh,Matrix4,MeshBasicMaterial,Ray,Scene,Vector3} from 'three'
import {createHitEffects} from './hit-effects.js'

test('impact identifies a transformed prop, aligns to its face and expires',()=>{
  const root=new Scene(),scene=new Scene(),fx=createHitEffects()
  const mesh=new InstancedMesh(new BoxGeometry(),new MeshBasicMaterial(),1)
  mesh.name='Sole Fruit Crate'
  mesh.setMatrixAt(0,new Matrix4().makeRotationY(.5))
  mesh.position.x=2
  root.add(mesh)
  root.updateMatrixWorld()
  fx.attach(scene)
  const ray=new Ray(new Vector3(2,0,3),new Vector3(0,0,-1))
  const point=new Vector3(2,0,.5)
  assert.equal(fx.surface(root,ray,point),'wood')
  assert.equal(point.z,.5)
  fx.update(.01)
  const marks=scene.getObjectByName('Bullet marks'),bits=scene.getObjectByName('Surface fragments')
  assert.equal(marks.count,1)
  const matrix=new Matrix4()
  marks.getMatrixAt(0,matrix)
  assert.ok(new Vector3(0,0,1).transformDirection(matrix).distanceTo(new Vector3(Math.sin(.5),0,Math.cos(.5)))<1e-5)
  assert.equal(bits.count,12)
  fx.shieldBreak(point)
  fx.update(.01)
  assert.equal(bits.count,42)
  fx.update(1)
  assert.equal(bits.visible,false)
  assert.equal(marks.visible,true)
  fx.update(7)
  assert.equal(marks.visible,false)
})

test('fixed effect budget and clean scene transitions',()=>{
  const fx=createHitEffects(),scene=new Scene()
  const boxes=[new Box3(new Vector3(-1,-1,-1),new Vector3(1,1,1))]
  const ray=new Ray(new Vector3(0,0,2),new Vector3(0,0,-1))
  fx.attach(scene)
  for(let i=0;i<80;i++)fx.surface(null,ray,new Vector3(0,0,1),undefined,boxes)
  fx.update(.01)
  assert.equal(scene.getObjectByName('Bullet marks').count,48)
  assert.equal(scene.getObjectByName('Surface fragments').count,192)
  const next=new Scene()
  fx.attach(next)
  fx.update(.01)
  assert.equal(scene.children.length,0)
  assert.equal(next.getObjectByName('Bullet marks').count,0)
  assert.equal(next.getObjectByName('Surface fragments').count,0)
})
