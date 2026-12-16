import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {readFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {createFrostwerk} from '../frostwerk.js'
import {createMovement} from '../movement.js'
import {createSight} from '../sight.js'
GLTFLoader.prototype.loadAsync=async function(path){
  const b=await readFile('public'+path)
  return this.parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'')
}
// The Forma pack loader fetches manifest.json, colliders.json, markers.json and lights.json.
globalThis.fetch=async path=>new Response(await readFile('public'+path))
const boxes=[],scene=new T.Scene()
const solid=(x,y,z,w,h,d)=>boxes.push(new T.Box3().setFromCenterAndSize(new T.Vector3(x,y,z),new T.Vector3(w,h,d)))
// Frostwerk comes from its Forma export (world sh-frostwerk). Placement contacts between props and structures are
// checked in Forma (the import keeps the original transforms, see FROSTWERK.md); this script checks the routes.
const animate=await createFrostwerk(scene,solid)
animate(4.5)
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

