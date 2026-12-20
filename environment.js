import * as T from 'three'
import {environmentProfile,gradeGLSL,shadeLandscape,shadeFoliage} from '@kern/environment'

const rigs=new WeakMap()
export function applyEnvironment(root,level,post){
  const profile=environmentProfile(root?.userData.environmentStyle,level)
  if(!root)return {profile}
  if(!rigs.has(root))rigs.set(root,createRig(root))
  return rigs.get(root)(profile,post)
}

function createRig(root){
  const breeze=new T.Vector2(),foliage={value:0},land={value:new T.Vector4(-1000,0,.7,0)}
  const tone={value:new T.Vector3()},direct={value:false}
  const deep={value:new T.Color()},shoal={value:new T.Color()},waves={value:new T.Vector3()}
  const lamps=[],materials=new Set()
  root.traverse(o=>{
    if(o.isHemisphereLight||o.isDirectionalLight)lamps.push([o,o.intensity,o.color.clone()])
    if(!o.isMesh||!o.material.isMeshStandardMaterial)return
    // Hafen batches its flower clusters separately from static supports.
    if(o.isInstancedMesh&&o.material.name==='imp_7')o.material=o.material.clone()
    const mat=o.material
    if(materials.has(mat))return
    materials.add(mat)
    const kind=mat.name.startsWith('riptide_sea')?'water':
      (/Sirocco_palm|Momiji_maple|Momiji_garden/.test(o.name)||(o.isInstancedMesh&&mat.name==='imp_7'))?'leaves':
      /^(blockout|imp_2|imp_2_tex|imp_4_tex)$/.test(mat.name)||/^Momiji_(tile|paver|stone)/.test(o.name)?'stone':'plain'
    const compile=mat.onBeforeCompile,key=mat.customProgramCacheKey()
    mat.customProgramCacheKey=()=>key+'-riptide-'+kind
    mat.onBeforeCompile=function(shader,gl){
      compile.call(this,shader,gl)
      if(kind==='leaves')shadeFoliage(shader,breeze,foliage)
      if(kind==='stone'){
        shadeLandscape(shader,land)
        // Break up broad floors without drawing details over vertical signage.
        shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
          vec2 floorUV=kernSurface.xz;
          float wear=sin(dot(floorUV,vec2(4.4,2.1))+.7*sin(6.7*floorUV.y))
                    *cos(dot(floorUV,vec2(-3.7,5.6)));
          diffuseColor.rgb*=1.+.046*wear*(1.-kCliff);
          #include <roughnessmap_fragment>`)
      }
      if(kind==='water')sea(shader,{deep,shoal,waves})
      Object.assign(shader.uniforms,{rtTone:tone,rtDirect:direct})
      shader.fragmentShader='uniform vec3 rtTone; uniform bool rtDirect;\n'+gradeGLSL+shader.fragmentShader.replace(
        '#include <colorspace_fragment>',
        'if(rtDirect)gl_FragColor.rgb=kernGrade(gl_FragColor.rgb,rtTone.x,rtTone.y,rtTone.z);\n#include <colorspace_fragment>')
    }
    mat.needsUpdate=true
  })
  return (p,post)=>{
    for(const [light,power,color] of lamps){
      const sun=light.isDirectionalLight
      light.intensity=power*(sun?p.sunIntensity:p.fillIntensity)
      light.color.copy(color).lerp(new T.Color(sun?p.sunColor:p.shadowColor),.48)
    }
    direct.value=!post
    tone.value.set(p.exposure,p.saturation,p.contrast)
    land.value.w=p.ao
    breeze.y=.012*p.wind
    foliage.value=.68
    deep.value.set(p.deepColor)
    shoal.value.set(p.shallowColor)
    waves.value.y=p.waveStrength
    waves.value.z=p.reflection
    root.userData.windStrength=p.wind
    if(root.userData.tideStrength)root.userData.tideStrength.value=p.caustics*p.waveStrength
    return {profile:p,update(dt){
      breeze.x+=dt*1.35
      waves.value.x+=dt
    }}
  }
}

// Only the dedicated Forma water material receives ripples. The dock and
// the boats retain their own normals, silhouettes and collision surfaces.
function sea(shader,uniforms){
  Object.assign(shader.uniforms,uniforms)
  shader.vertexShader='varying vec3 rtSea;\n'+shader.vertexShader.replace('#include <project_vertex>',
    '#include <project_vertex>\nrtSea=(modelMatrix*vec4(transformed,1.)).xyz;')
  shader.fragmentShader='varying vec3 rtSea;uniform vec3 deep,shoal,waves;\n'+shader.fragmentShader.replace(
    '#include <opaque_fragment>',`
    vec2 uvSea=rtSea.xz;
    float t=waves.x;
    float roll=sin(dot(uvSea,vec2(.31,.58))+t*.72);
    vec2 drift=uvSea+.34*vec2(sin(uvSea.y*1.3+t*.57),cos(uvSea.x*.84-t*.72));
    float crest=sin(dot(drift,vec2(.84,-3.1))+t*1.2+1.6*roll);
    float chop=cos(dot(drift,vec2(-1.72,4.2))-t+sin(uvSea.x+t*.3));
    float ripple=.62*crest+.38*chop;
    float horizon=1.-smoothstep(8.,85.,length(vViewPosition));
    vec3 tide=mix(deep,shoal,clamp(.19+horizon*.45+waves.y*(.09*roll+.07*ripple*horizon),0.,1.));
    outgoingLight=mix(outgoingLight,tide,.78)+waves.z*horizon*smoothstep(.81,1.,ripple)*waves.y*.66;
    #include <opaque_fragment>`)
}
