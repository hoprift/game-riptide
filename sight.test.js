import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {Box3,Group,InstancedMesh,Matrix4,Ray,Vector3 as V} from 'three'
import {createSight} from './sight.js'

import {createAvatar} from './avatar.js'

function target(x,z){
  const bot=createAvatar(1)
  bot.root.position.set(x,0,z)
  bot.update({dt:1})
  return {wait:0,bot}
}
test('Duel hits follow the posed silhouette and exclude empty space and equipment',()=>{
  const {trace}=createSight([],new Group())
  const enemy=target(0,0)
  const hit=(x,y)=>trace(new Ray(new V(x,y,5),new V(0,0,-1)),null,[enemy])
  assert.equal(hit(0,1.65).head,true)
  assert.equal(hit(.23,1.65).victim,null)
  assert.equal(hit(0,.4).victim,null)
  assert.equal(hit(.1,.4).victim,enemy)
  assert.equal(hit(0,1.2).head,false)
  assert.equal(hit(0,1.2).victim,enemy)
  const attachment=enemy.bot.hitMeshes[0].clone()
  attachment.scale.setScalar(5)
  enemy.bot.socket.add(attachment)
  assert.equal(hit(.23,1.65).victim,null)
  for(const pose of [{sneak:true},{slide:true}]){
    enemy.bot.update({dt:1,...pose})
    assert.equal(hit(0,1.65).victim,null)
    assert.equal(hit(0,1.2).head,true)
  }
})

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

test('A distant gap follows the crosshair even when the offset eye line clips its edge',()=>{
  const left=new Box3(new V(-3,0,-5),new V(0,3,-4))
  const right=new Box3(new V(.5,0,-5),new V(3,3,-4))
  const {trace}=createSight([left,right],new Group())
  const bot=target(.15,-16)
  const eye=new V(-.5,1.6,0)
  const ray=new Ray(new V(.15,1.75,1.49),new V(0,0,-1))
  const hit=trace(ray,eye,[bot])
  assert.equal(hit.blocked,false)
  assert.equal(hit.victim,bot)
  assert.equal(trace(ray,eye,[]).blocked,false)
  ray.origin.x=-.01
  const edge=trace(ray,eye,[bot])
  assert.equal(edge.victim,null)
  assert.equal(edge.impact.z,-4)
  assert.equal(edge.blocked,false)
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

test('Kern preserves nearest disc, cover precedence and live collider changes across batch sizes',()=>{
  const walls=[]
  const sight=createSight(walls,new Group())
  const ray=new Ray(new V(0,1.65,5),new V(0,0,-1))
  const bot=target(0,-4)
  const plates=Array.from({length:48},(_,i)=>{
    const root=new Group()
    root.position.set(0,1.65,i/16)
    return {root,radius:.4}
  })
  const hit=()=>sight.trace(ray,null,[bot],plates)
  assert.equal(hit().disc,plates.at(-1))
  assert.equal(hit().head,false)
  const wall=new Box3(new V(-1,0,3),new V(1,2,4))
  walls.push(wall)
  assert.equal(hit().disc,null)
  assert.equal(hit().impact.z,4)
  wall.translate(new V(2,0,0))
  assert.equal(hit().disc,plates.at(-1))
  plates.length=0
  assert.equal(hit().victim,bot)
  assert.equal(hit().head,true)
})
