import {applyEnvironment} from './environment.js'
import {gradeGLSL} from '@kern/environment'
import * as T from 'three'
import {graphicsProfile,shadowClock} from '@kern/runtime'
import {discBatch} from './disc-batch.js'
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js'

// Only the view model and reflective surfaces use this off-screen lighting probe.
function studio(renderer){
  const pmrem=new T.PMREMGenerator(renderer)
  const room=new RoomEnvironment()
  const probe=pmrem.fromScene(room,.05,.1,100,{size:128})
  room.dispose()
  pmrem.dispose()
  return probe
}

export function createGraphics(renderer,hands){
  const flash=new T.PointLight(0xffbb64,0,5)
  const target=new T.WebGLRenderTarget(1,1,{samples:2,depthTexture:new T.DepthTexture(1,1)})
  const size=new T.Vector2()
  const lens=new T.OrthographicCamera(-1,1,1,-1,0,1)
  const uniforms={depthFrame:{value:target.depthTexture},clip:{value:new T.Vector2()},ao:{value:0},tone:{value:new T.Vector3()},frame:{value:target.texture},strength:{value:0},damage:{value:0}}
  const pass=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    depthTest:false,depthWrite:false,uniforms,
    vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:gradeGLSL+`uniform vec3 tone;varying vec2 v;uniform sampler2D frame;uniform float strength,damage,ao;
      uniform sampler2D depthFrame;
      uniform vec2 clip;
      float distanceAt(vec2 uv){
        float z=texture2D(depthFrame,uv).r;
        return clip.x*clip.y/(clip.y-z*(clip.y-clip.x));
      }
      void main(){
        vec3 color=texture2D(frame,v).rgb;
        vec2 d=2.5/vec2(textureSize(frame,0));
        vec3 bright=texture2D(frame,v+d).rgb+texture2D(frame,v-d).rgb+
          texture2D(frame,v+vec2(-d.x,d.y)).rgb+texture2D(frame,v+vec2(d.x,-d.y)).rgb;
        float z=distanceAt(v),shade=0.;
        // Short-range depth differences only. Ignore distant silhouettes.
        for(int i=0;i<8;i++){
          float a=float(i)*.785398;
          float dz=z-distanceAt(v+vec2(cos(a),sin(a))*d*clamp(12./z,1.,3.));
          shade+=smoothstep(.035,.18,dz)*(1.-smoothstep(.2,.8,dz));
        }
        color*=1.-ao*shade*.125;
        float edge=smoothstep(.22,.7,length(v-.5));
        color+=max(bright*.25-.6,vec3(0.))*strength;
        color+=edge*damage*vec3(.17,.016,.005);
        gl_FragColor=vec4(kernGrade(color,tone.x,tone.y,tone.z),1.);
        #include <colorspace_fragment>
      }`
  }))
  const refresh=shadowClock()
  const lights=[]
  const fogDensity=new WeakMap()
  const frustum=new T.Frustum(),matrix=new T.Matrix4(),sphere=new T.Sphere()
  const hidden=[],props=[],batches=new WeakMap()
  let gallery
  let level,rig,quality,probe,root,active,damage=0
  function configure(config){
    level=config.graphics
    quality=graphicsProfile(level)
    renderer.shadowMap.enabled=config.shadows&&!!quality.shadow
    active=null
    if(!quality.bloom&&target.width>1)target.setSize(1,1)
    if(!quality.reflection&&probe){
      probe.dispose()
      probe=null
    }
    if(quality.reflection&&!probe)probe=studio(renderer)
    hands.environment=quality.reflection?probe.texture:null
    hands.environmentIntensity=quality.reflection*1.2
    return quality.scale
  }
  function bind(world){
    const scene=world.scene
    active=scene
    root=world.scenery
    rig=applyEnvironment(root,level,!!quality.bloom)
    const p=rig.profile
    uniforms.tone.value.set(p.exposure,p.saturation,p.contrast)
    if(!batches.has(world))batches.set(world,renderer.extensions?.has('WEBGL_multi_draw')?discBatch(world):null)
    gallery=batches.get(world)
    props.length=0
    root?.traverse(o=>{
      if(!o.isMesh||o.isSkinnedMesh||o.isInstancedMesh||!o.frustumCulled)return
      if(!o.geometry.boundingSphere)o.geometry.computeBoundingSphere()
      props.push(o)
    })
    // Medium keeps the probe and the muzzle light local to the view model.
    const fullLighting=quality===graphicsProfile('high')||quality===graphicsProfile('ultra')
    scene.environment=fullLighting?probe.texture:null
    scene.environmentIntensity=quality.reflection*.24
    flash.removeFromParent()
    if(fullLighting)scene.add(flash)
    else if(quality.flash)hands.add(flash)
    lights.length=0
    scene.traverse(light=>{
      if(!light.isDirectionalLight||!light.castShadow)return
      const shadow=light.shadow
      const resolution=Math.min(p.shadowSize,renderer.capabilities.maxTextureSize)
      if(resolution&&shadow.mapSize.x!==resolution){
        shadow.dispose()
        shadow.map=null
        shadow.mapSize.setScalar(resolution)
      }
      shadow.normalBias=.018
      shadow.autoUpdate=false
      shadow.needsUpdate=true
      lights.push({shadow,light,last:light.position.clone()})
    })
    if(scene.fog?.isFogExp2&&!fogDensity.has(scene.fog))fogDensity.set(scene.fog,scene.fog.density)
  }
  function draw(world,camera,dt,inside,fire,aim){
    const scene=world.scene
    if(active!==scene||root!==world.scenery)bind(world)
    rig.update?.(dt)
    const update=refresh(dt,true)
    for(const {shadow,light,last} of lights){
      if(update||!last.equals(light.position))shadow.needsUpdate=true
      last.copy(light.position)
    }
    const fog=scene.fog
    if(fog?.isFogExp2){
      const density=fogDensity.get(fog)*rig.profile.haze*(inside?.74:1)
      fog.density=T.MathUtils.damp(fog.density,density,5,dt)
    }
    damage=Math.max(0,damage-dt*4)
    flash.position.set(.16,-.13,-.72)
    if(flash.parent===scene)flash.position.applyMatrix4(camera.matrixWorld)
    flash.intensity=quality.flash*4*Math.pow(fire,4)*(1-.55*aim)
    // Keep nearby off-camera shadow casters. Restore before gameplay queries.
    frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    // Refresh animated prop bounds before testing the camera frustum.
    // One world traversal covers culling, animated gallery discs and rendering.
    const auto=scene.matrixWorldAutoUpdate
    if(auto)scene.updateMatrixWorld()
    else root?.updateWorldMatrix(true,true)
    for(const o of props){
      if(!o.visible)continue
      sphere.copy(o.geometry.boundingSphere).applyMatrix4(o.matrixWorld)
      sphere.radius+=8*quality.detail
      if(!frustum.intersectsSphere(sphere)){o.visible=false;hidden.push(o)}
    }
    if(quality.bloom){
      renderer.getDrawingBufferSize(size)
      target.setSize(size.x,size.y)
      renderer.setRenderTarget(target)
    }
    try{
      scene.matrixWorldAutoUpdate=false
      gallery?.begin()
      world.targets?.batch?.begin(renderer.shadowMap.enabled?null:frustum,auto)
      renderer.clear()
      renderer.render(scene,camera)
    }finally{
      scene.matrixWorldAutoUpdate=auto
      world.targets?.batch?.end()
      gallery?.end()
      for(const o of hidden)o.visible=true
      hidden.length=0
      if(quality.bloom)renderer.setRenderTarget(null)
    }
    if(quality.bloom){
      uniforms.strength.value=rig.profile.bloom*(inside?.72:1)
      uniforms.damage.value=damage
      uniforms.clip.value.set(camera.near,camera.far)
      uniforms.ao.value=rig.profile.ao
      renderer.clear()
      renderer.render(pass,lens)
    }
  }
  function prepare(world,camera,view){
    bind(world)
    // Three traverses invisible children too, including the gallery and effect batches.
    const jobs=[renderer.compileAsync(world.scene,camera),renderer.compileAsync(hands,view)]
    if(quality.bloom)jobs.push(renderer.compileAsync(pass,lens))
    Promise.all(jobs).catch(error=>console.warn('Graphics warmup',error))
  }
  return {configure,draw,prepare,hit(){damage=1}}
}
