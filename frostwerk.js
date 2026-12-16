import * as T from 'three'
import {loadWorld} from './public/worlds/frostwerk/forma-world.js'
import {loadFormaMap} from './forma-map.js'

// Frostwerk is authored in Forma (world sh-frostwerk, see FROSTWERK.md and forma.config.json) and loaded from its
// export. This module only connects the export to the game: colliders for movement and sight plus three declared
// runtime exceptions whose geometry and data come from the export: the aurora shader on the sky dome, the stars and
// the moving lift.
const PACK='/worlds/frostwerk/'

export function createFrostwerk(scene,solid){
  return loadFormaMap(scene,solid,{map:'frostwerk',pack:PACK,loadWorld,attach:world=>{
    auroraSky(world)
    const stars=starField(world,scene)
    const lift=liftMotion(world)
    return {update:lift,dispose:stars}
  }})
}
// forma-exception: frostwerk-aurora-sky
function auroraSky(world){
  const sky=world.prop('sky')
  if(!sky)throw new Error('Frostwerk: sky prop missing in the export')
  sky.mesh.castShadow=sky.mesh.receiveShadow=false
  // Aurora curtains stay fixed against the mountains, independent of the player's eye.
  sky.mesh.renderOrder=-5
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
      float a=atan(n.z,n.x);
      vec3 rgb=mix(vec3(.84,.6,.71),vec3(.135,.28,.52),smoothstep(.0,.32,h));
      rgb=mix(rgb,vec3(.025,.038,.15),smoothstep(.18,.79,h));
      for(int i=0;i<2;i++){
        float u=a+float(i)*.45;
        float y=h-.36-.08*sin(4.*u)-.043*cos(9.*u)-.025*sin(14.*u)-.1*float(i);
        float glow=smoothstep(-.032,.012,y)*exp(-9.*max(y,0.));
        float fibre=.67+.09*sin(130.*a)+.15*sin(52.*a+.8*sin(180.*a));
        rgb+=mix(vec3(.05,.81,.53),vec3(.17,.33,.7),smoothstep(0.,.19,y))*glow*fibre;
      }
      gl_FragColor=vec4(rgb,1.);
    }`
  })
}
// forma-exception: frostwerk-stars
function starField(world,scene){
  const marker=world.markers.find(m=>m.id==='stars')
  if(!marker)throw new Error('Frostwerk: emitter marker "stars" missing in the export')
  const d=marker.data
  let seed=d.seed
  const random=()=>(seed=seed*16807%2147483647)/2147483647
  const positions=[]
  for(let i=0;i<d.count;i++){
    const a=2*Math.PI*random(),h=random(),r=d.radius*Math.sqrt(1-h*h)
    positions.push(Math.sin(a)*r,h*d.radius,Math.cos(a)*r)
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  const points=new T.Points(geometry,new T.PointsMaterial({color:d.color,size:d.size,fog:d.fog}))
  scene.add(points)
  return ()=>{scene.remove(points);geometry.dispose();points.material.dispose()}
}
// forma-exception: frostwerk-lift
function liftMotion(world){
  const track=world.markers.find(m=>m.id==='lift-track')
  if(!track)throw new Error('Frostwerk: waypoint marker "lift-track" missing in the export')
  const d=track.data
  const lift=world.prop(d.prop)
  if(!lift)throw new Error('Frostwerk: lift prop '+d.prop+' missing in the export')
  const axis={x:12,y:13,z:14}[d.axis]
  const matrix=lift.matrix.clone()
  // The lift is the only instance of its asset; it moves along the track, so culling uses no stale bounds.
  lift.mesh.frustumCulled=false
  return time=>{
    matrix.elements[axis]=track.position[axis-12]+d.amplitude*Math.sin(time*d.speed+d.phase)
    if(lift.mesh.isInstancedMesh){
      lift.mesh.setMatrixAt(lift.index,matrix)
      lift.mesh.instanceMatrix.needsUpdate=true
    }else lift.mesh.matrix.copy(matrix),lift.mesh.matrixAutoUpdate=false
  }
}
