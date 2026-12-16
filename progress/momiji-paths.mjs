import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {readFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {createMomiji} from '../momiji.js'
import {createMovement} from '../movement.js'
GLTFLoader.prototype.loadAsync=async function(path){
  const b=await readFile('public'+path)
  return this.parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'')
}
// The Forma pack loader fetches manifest.json, colliders.json, markers.json and lights.json.
globalThis.fetch=async path=>new Response(await readFile('public'+path))
const boxes=[],scene=new T.Scene()
const solid=(x,y,z,w,h,d)=>boxes.push(new T.Box3().setFromCenterAndSize(new T.Vector3(x,y,z),new T.Vector3(w,h,d)))
const animate=await createMomiji(scene,solid)
animate(9)
for(const s of [-1,1])for(const a of [-1,1])for(const fps of [30,60,144]){
 const p=createMovement(boxes,-21)
 p.position.set(11*s,0,5.2*a)
 const keys=new Set(['KeyW'])
 for(let i=0;i<fps;i++)p.update(1/fps,keys,a>0?0:Math.PI)
 assert.equal(p.position.y,1.2)
 assert.ok(Math.abs(p.position.z)<1)
 for(let i=0;i<fps;i++)p.update(1/fps,keys,a>0?0:Math.PI)
 assert.equal(p.position.y,0)
 assert.ok(p.position.z*a< -4.8)
}
const free=(x,z)=>!boxes.some(b=>b.min.y<1.8&&b.max.y>.36&&x>b.min.x-.34&&x<b.max.x+.34&&z>b.min.z-.34&&z<b.max.z+.34)
const queue=[[0,17]],visited=new Set(['0,17'])
for(const [x,z] of queue)for(const [dx,dz] of [[.5,0],[-.5,0],[0,.5],[0,-.5]]){
 const a=x+dx,b=z+dz,k=a+','+b
 if(Math.abs(a)>15.5||Math.abs(b)>20.5||visited.has(k)||!free(a,b))continue
 visited.add(k)
 queue.push([a,b])
}
for(const k of ['0,-17','-7,0','7,0','-14.5,0','14.5,0'])assert.ok(visited.has(k),k)
console.log('All 4 staircases traversed at 30, 60 and 144 fps. Starts connected via both flanks.',scene.children.length,'scene objects.',boxes.length,'collision volumes.')
