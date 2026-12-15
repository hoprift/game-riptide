import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {readFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {createDuelMap} from '../duel-map.js'
import {createMovement} from '../movement.js'
import {createSight} from '../sight.js'
GLTFLoader.prototype.loadAsync=async function(path){
  const b=await readFile('public'+path)
  return this.parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'')
}
const boxes=[],scene=new T.Scene()
const solid=(x,y,z,w,h,d)=>boxes.push(new T.Box3().setFromCenterAndSize(new T.Vector3(x,y,z),new T.Vector3(w,h,d)))
await createDuelMap(scene,solid)
const structures=scene.children.filter(o=>o.isGroup)
const count=scene.children.length
const {addFrostDetails}=await import('../frost-details.js')
const animate=await addFrostDetails(scene,solid)
animate(4.5)
const props=scene.children.slice(count)
for(const obj of props){
  const bounds=new T.Box3().setFromObject(obj,true)
  const name=obj.children[0].name
  if(name.endsWith('lift')){
    bounds.min.x-=24
    bounds.max.x+=24
  }
  for(const other of structures){
    const overlap=bounds.clone().intersect(new T.Box3().setFromObject(other,true)).getSize(new T.Vector3())
    if(Math.min(...overlap.toArray())<.005)continue
    const verts=obj.children[0].geometry.attributes.position
    if(name.endsWith('cable')){
      const structure=new T.Box3().setFromObject(other,true)
      let count=0
      for(let i=0;i<verts.count;i++)if(structure.containsPoint(new T.Vector3().fromBufferAttribute(verts,i).applyMatrix4(obj.children[0].matrixWorld)))count++
      if(count===0)continue
    }
    const model=other.children[0]
    const positions=model.geometry.attributes.position
    let contacts=0
    const tri=new T.Triangle()
    for(let i=0;i<positions.count;i+=3){
      const world=k=>new T.Vector3().fromBufferAttribute(positions,i+k).applyMatrix4(model.matrixWorld)
      if(bounds.intersectsTriangle(tri.set(world(0),world(1),world(2))))contacts++
    }
    if(contacts)console.log(name,obj.position.toArray(),model.name,contacts, new T.Box3().setFromObject(other,true),bounds)
  }
}
const sight=createSight(boxes,new T.Group())
for(const s of [-1,1]){
  const walk=(x,z,key,frames)=>{
    const player=createMovement(boxes)
    player.position.set(x*s,0,z*s)
    for(let i=0;i<frames;i++)player.update(1/60,new Set([key]),s===1?0:Math.PI)
    return player.position.multiplyScalar(s)
  }
  assert.ok(walk(11,7,'KeyW',116).z<-2.6)
  assert.ok(walk(11,-3,'KeyS',116).z>6.6)
  assert.ok(walk(7.5,3,'KeyD',44).x>10.9)
  assert.ok(walk(11,3,'KeyA',44).x<7.7)
  assert.ok(walk(11,.25,'KeyA',44).x>8.5)
  const ray=y=>new T.Ray(new T.Vector3(11*s,y,.25*s),new T.Vector3(-s,0,0))
  assert.ok(sight.obstacle(ray(1.6),7)>6)
  assert.ok(sight.obstacle(ray(.88),7)<3)
  assert.ok(sight.obstacle(new T.Ray(new T.Vector3(0,1.6,s*17),new T.Vector3(0,0,-s)),34)<17)
}
console.log('Lab routes, side entrances, windows and spawn separation OK')

