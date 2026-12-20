import * as T from 'three'
import {createMap} from '../map.js'
import {arenas} from '../arena-registry.js'
import {createGraphics} from '../graphics.js'
const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
document.body.append(renderer.domElement)
renderer.setSize(960,540)
renderer.autoClear=false
renderer.info.autoReset=false
renderer.shadowMap.type=T.PCFShadowMap
const gl=renderer.getContext()
const gpu=gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)
const graphics=createGraphics(renderer,new T.Scene())
graphics.configure({graphics:'high',shadows:true})
let dispose
window.study=async name=>{
 dispose?.()
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(68,16/9,.06,310)
 const solo=name==='hafen'
 const a=solo?await createMap(scene):await arenas.get(name)(scene,()=>new T.Box3())
 dispose=a.dispose
 const world={scene,scenery:a.world.root,discs:a.discs||[]}
 const spawn=a.world.markers.find(m=>m.kind==='spawn'&&m.yaw===0)?.position||[0,0,6]
 camera.position.set(spawn[0],spawn[1]+1.65,spawn[2])
 camera.lookAt(0,1.9,-21)
 if(location.search.includes('wide')){
   const long=['sirocco','nordkai','zephyr'].includes(name)
   camera.position.set(long?10:7,solo?4:long?10:5,solo?3:long?-5:10)
   camera.lookAt(0,1,solo?-12:long?-23:-4)
 }
 camera.updateMatrixWorld()
 if(!solo)a(1)
 a.renderWorld(camera,1)
 const meshes=[]
 world.scenery.traverse(o=>{if(o.isMesh)meshes.push([o.name,o.parent.name,o.material.name,o.material.color?.getHexString(),o.userData?.formaAsset])})
 const surfaces=[]
 world.scenery.traverse(o=>{if(o.isMesh&&/palm|maple|garden|riptide_sea|batchinstancedimp_73/i.test(o.name))surfaces.push([o.name,o.material.name,o.material.type])})
 if(location.search.includes('tiers')){
  for(const graphicsLevel of ['low','medium','ultra','high']){
   graphics.configure({graphics:graphicsLevel,shadows:true})
   graphics.draw(world,camera,1/60,false,0,0)
   if(gl.getError()!==0)throw Error('WebGL '+graphicsLevel)
  }
 }
 const times=[]
 for(let i=0;i<32;i++){
 await new Promise(requestAnimationFrame)
 renderer.info.reset()
 const start=performance.now()
 graphics.draw(world,camera,1/60,false,0,0)
 gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4))
 if(i>=8)times.push(performance.now()-start)
 }
 times.sort((a,b)=>a-b)
 return {gpu,surfaces,spawn,ms:times[12],times,...renderer.info.render,meshes}
}
