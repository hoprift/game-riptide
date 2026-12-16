import * as T from 'three'
import {loadWorld} from './public/worlds/momiji/forma-world.js'
import {loadFormaMap} from './forma-map.js'

// Momiji is authored in Forma (world sh-momiji, see MOMIJI.md and forma.config.json) and loaded from its export.
// This module only connects the export to the game: colliders for movement and sight, the sky shader and the
// falling-leaves effect, both declared runtime exceptions whose data comes from the export.
const PACK='/worlds/momiji/'

export function createMomiji(scene,solid){
  return loadFormaMap(scene,solid,{map:'momiji',pack:PACK,loadWorld,attach:world=>{
    skyShader(world)
    return fallingLeaves(world,scene)
  }})
}
// forma-exception: momiji-sky-shader
function skyShader(world){
  const sky=world.prop('sky-d5jun2')
  if(!sky)throw new Error('Momiji: sky prop missing in the export')
  sky.mesh.castShadow=sky.mesh.receiveShadow=false
  sky.mesh.material=new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,
    vertexShader:`varying vec3 dir;
    void main(){
      dir=position-vec3(0.,1.,0.);
      vec4 p=vec4(position,1.);
      #ifdef USE_INSTANCING
      p=instanceMatrix*p;
      #endif
      gl_Position=projectionMatrix*modelViewMatrix*p;
    }`,
    fragmentShader:`varying vec3 dir;
    void main(){
      vec3 n=normalize(dir);
      float h=max(n.y,0.);
      vec3 rgb=mix(vec3(1.,.79,.65),vec3(.95,.44,.4),smoothstep(.0,.35,h));
      rgb=mix(rgb,vec3(.19,.16,.4),smoothstep(.23,.82,h));
      float a=atan(n.z,n.x);
      float clouds=sin(h*122.+2.*sin(4.*a)+.6*sin(a*22.))*.3+.7*sin(51.*h+sin(7.*a));
      rgb+=.1*smoothstep(.72,.76,clouds)*vec3(1.,.83,.57);
      float l=distance(n,normalize(vec3(.44,.37,-1.)));
      rgb+=vec3(.32,.23,.09)*exp(-6.*l);
      rgb=mix(rgb,vec3(1.,.94,.72),1.-smoothstep(.113,.116,l));
      gl_FragColor=vec4(rgb,1.);
    }`
  })
}
// forma-exception: momiji-falling-leaves
function fallingLeaves(world,scene){
  const emitter=world.markers.find(m=>m.id==='leaves')
  if(!emitter)throw new Error('Momiji: emitter marker "leaves" missing in the export')
  const d=emitter.data,[cx,cy,cz]=emitter.position,[sx,sy,sz]=emitter.size
  let petal
  world.root.traverse(o=>{if(o.isMesh&&o.userData.asset===d.asset+'@'+d.revision)petal=o})
  if(!petal)throw new Error('Momiji: leaf asset '+d.asset+'@'+d.revision+' missing in the export')
  let seed=d.seed
  const rand=()=>(seed=seed*16807%2147483647)/2147483647
  const wind=new T.InstancedMesh(petal.geometry,petal.material,d.count)
  wind.frustumCulled=false
  const leaves=Array.from({length:d.count},()=>[cx+rand()*sx-sx/2,cz+rand()*sz-sz/2,rand()*d.cycle,d.speedMin+rand()*(d.speedMax-d.speedMin)])
  scene.add(wind)
  const transform=new T.Object3D()
  const animate=t=>{
    for(let i=0;i<leaves.length;i++){
      const [x,z,start,speed]=leaves[i]
      const phase=t*speed+start
      transform.position.set(x+d.sway*Math.sin(phase),cy+sy-phase%d.cycle,z+d.swayZ*Math.cos(2*phase))
      transform.rotation.set(phase*d.spinX,phase*d.spinY,phase*d.spinZ)
      transform.updateMatrix()
      wind.setMatrixAt(i,transform.matrix)
    }
    wind.instanceMatrix.needsUpdate=true
  }
  // Geometry and material belong to the pack and are freed by world.dispose().
  return {update:animate,dispose:()=>{scene.remove(wind);wind.dispose()}}
}
