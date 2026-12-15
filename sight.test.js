import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {Box3,Group,InstancedMesh,Matrix4,Ray,Vector3 as V} from 'three'
import {createSight} from './sight.js'

const target=(x,z)=>({wait:0,bot:{root:{position:new V(x,0,z)}}})
test('Cart openings pass rays in both orientations, but roof, posts and counter block', async()=>{
  const data=await readFile(new URL('./props/ProduceCart.glb',import.meta.url))
  const {scene}=await new GLTFLoader().parseAsync(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength),'')
  const src=scene.children[0]
  const carts=new InstancedMesh(src.geometry,src.material,2)
  const root=new Group()
  root.add(carts)
  carts.setMatrixAt(0,new Matrix4().makeScale(.76,.76,.76).setPosition(5.38,0,13.3))
  carts.setMatrixAt(1,new Matrix4().makeScale(-.76,.76,-.76).setPosition(-5.38,0,-13.3))
  const sight=createSight([],root)
  for(const s of [-1,1]){
    const ray=(x,y)=>new Ray(new V((5.38+x)*s,y,17*s),new V(0,0,-s))
    const bot=target(5.38*s,10*s)
    assert.equal(sight.trace(ray(0,1.6),null,[bot]).victim,bot)
    assert.equal(sight.trace(ray(0,1.6),new V(5.1*s,1.5,15*s),[bot]).victim,bot)
    assert.equal(sight.trace(ray(0,.8),null,[bot]).victim,null)
    for(const [x,y] of [[0,2.25],[-1.3,1.6],[.9,1.6],[0,.8]])
      assert.ok(sight.obstacle(ray(x,y),7)<7)
  }
})

test('Offset camera can see around cover but the avatar is blocked until clear',()=>{
  const wall=new Box3(new V(-2,0,-1),new V(0,2,0))
  const {trace}=createSight([wall],new Group())
  const bot=target(.25,-8)
  const ray=new Ray(new V(.25,1.6,3),new V(0,0,-1))
  const hidden=trace(ray,new V(-.4,1.6,.45),[bot])
  assert.equal(hidden.blocked,true)
  assert.equal(hidden.victim,null)
  assert.ok(Math.abs(hidden.impact.z)<1e-8)
  const clear=trace(ray,new V(.1,1.6,.45),[bot])
  assert.equal(clear.blocked,false)
  assert.equal(clear.victim,bot)
  assert.equal(trace(ray,null,[bot]).blocked,false)
  assert.equal(trace(ray,new V(-.4,1.6,.45),[]).blocked,true)
  const face=new Ray(new V(-1,1.6,3),new V(0,0,-1))
  assert.equal(trace(face,new V(-1.5,1.6,1),[]).blocked,false)
})
