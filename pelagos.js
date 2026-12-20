import {Color,DataTexture,EquirectangularReflectionMapping,LinearFilter} from 'three'
import {loadWorld} from './public/worlds/pelagos/forma-world.js'
import {loadFormaMap} from './forma-map.js'

export function createPelagos(scene,solid){
  return loadFormaMap(scene,solid,{map:'pelagos',pack:'/worlds/pelagos/',loadWorld,attach:animateTide})
}

// forma-exception: pelagos-tide
export function animateTide(world){
  const tide=world.markers.find(m=>m.id==='tide')
  if(!tide)return {} // Older pinned packs have no independently movable animals.
  const speed=tide.data.speed
  function dynamic(id){
    const hit=world.mesh(id)
    if(!hit||hit.batch)throw Error('Pelagos: missing dynamic mesh '+id)
    return hit.mesh
  }
  const banks=tide.data.banks??[.14,.50,.59]
  const rays=['zenith','east','west'].map((name,i)=>manta(dynamic('manta-'+name),banks[i],i))
  const schools=Array.from({length:12},(_,i)=>{
    const mesh=dynamic('school-'+i)
    const home=mesh.position.clone()
    return t=>{
      const phase=t*(.39+.024*(i%5))+i*2.4
      mesh.position.copy(home)
      mesh.translateX(2.4*Math.sin(phase))
      mesh.position.y+=.35*Math.sin(phase*1.52)
    }
  })
  const clock={value:0},strength={value:1}
  world.root.userData.tideStrength=strength
  // The GLB may deduplicate the station's material with the animals'.
  // Restrict the light projection to the opaque level geometry.
  const projected=new Map()
  world.root.traverse(o=>{
    if(!o.isMesh||o.userData.level==null||!o.material.isMeshStandardMaterial||o.material.transparent)return
    if(!projected.has(o.material)){
      const material=o.material.clone()
      caustics(material,clock,strength)
      projected.set(o.material,material)
    }
    o.material=projected.get(o.material)
  })
  const scene=world.root.parent
  const background=scene.background
  const gradient=waterLight(background)
  scene.background=gradient
  return {
    update(time){
      const t=clock.value=time*speed
      for(const move of rays)move(t)
      for(const move of schools)move(t)
    },
    dispose(){
      if(scene.background===gradient)scene.background=background
      gradient.dispose()
      world.root.traverse(o=>{
        if(!o.isMesh)return
        for(const [source,material] of projected)if(o.material===material)o.material=source
      })
      for(const material of projected.values())material.dispose()
    }
  }
}

// Undo the bank baked into the model. The chest stays rigid while a wave
// travels towards the tips and lags along the trailing edge of each fin.
function manta(mesh,bank,index){
  const home=mesh.position.clone()
  const p=mesh.geometry.attributes.position
  const c=Math.cos(bank),s=Math.sin(bank)
  const wing=[]
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
    const span=x*c+y*s
    const radius=Math.abs(span)-1.4
    if(radius<=0||z>2)continue
    const lag=.2*radius+.4*z
    const amplitude=.31*radius/4.95
    wing.push({i,x,y,span:Math.sign(span)*radius,cos:amplitude*Math.cos(lag),sin:amplitude*Math.sin(lag)})
  }
  return time=>{
    const phase=time*(1.13+.12*index)+index*2.09
    const sin=Math.sin(phase),cos=Math.cos(phase)
    mesh.position.copy(home)
    mesh.position.y+=.28*Math.sin(phase-.85)
    mesh.translateZ(.68*Math.cos(.53*phase))
    for(const v of wing){
      const angle=sin*v.cos-cos*v.sin
      // Arc displacement to third order, |angle| < 0.32 rad.
      const rise=Math.abs(v.span)*angle*(1-angle*angle/6)
      const reach=-.5*v.span*angle*angle
      p.setXY(v.i,v.x+c*reach-s*rise,v.y+s*reach+c*rise)
    }
    p.needsUpdate=true
    mesh.geometry.computeVertexNormals()
  }
}

// World-space refraction shared across all levels, before tone mapping and fog.
function caustics(material,clock,strength){
  material.onBeforeCompile=shader=>{
    shader.uniforms.tideTime=clock
    shader.uniforms.tideStrength=strength
    shader.vertexShader='varying vec3 tidePoint;\n'+shader.vertexShader.replace(
      '#include <project_vertex>',
      '#include <project_vertex>\n tidePoint = (modelMatrix * vec4(transformed,1.)).xyz;')
    shader.fragmentShader='varying vec3 tidePoint;\nuniform float tideTime,tideStrength;\n'+shader.fragmentShader.replace(
      '#include <opaque_fragment>',`
      vec2 uvTide = (tidePoint.xz + vec2(.37,.26)*tidePoint.y)*.65;
      float tt = tideTime*.32;
      uvTide += .23*sin(uvTide.yx*2.7 + vec2(tt,-tt)) + .11*cos(uvTide.xy*3.1-tt);
      vec2 baseCell = floor(uvTide), cell = fract(uvTide);
      float nearTide = 9., nextTide = 9.;
      for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
        vec2 g = vec2(float(x),float(y));
        vec2 seed = mat2(27.4,58.3,17.1,13.7)*(baseCell+g);
        vec2 d = g + .5 + .31*sin(seed+tt) - cell;
        float ds = dot(d,d);
        nextTide = min(nextTide,max(nearTide,ds));
        nearTide = min(nearTide,ds);
      }
      float edgeTide = nextTide-nearTide;
      float fadeTide = 1.-smoothstep(8.,30.,length(vViewPosition));
      float glowTide = 1.-smoothstep(0.,.102,edgeTide);
      outgoingLight += vec3(.38,.93,1.)*(outgoingLight+.075)*(.28*tideStrength*glowTide*fadeTide);
      #include <opaque_fragment>`)
  }
  material.needsUpdate=true
}

// A background texture, so the view through the skylight has no parallax.
function waterLight(horizon){
  const width=256,height=128
  const rgba=new Uint8Array(width*height*4)
  const light=new Color(),surface=new Color(0x9ffff6),deep=new Color(0x062b4d)
  for(let y=0;y<height;y++){
    const altitude=Math.sin(Math.PI*((y+.5)/height-.5))
    light.copy(horizon).lerp(altitude>0?surface:deep,Math.abs(altitude)**1.5)
    for(let x=0;x<width;x++){
      const i=4*(y*width+x)
      rgba[i]=Math.round(255*light.r)
      rgba[i+1]=Math.round(255*light.g)
      rgba[i+2]=Math.round(255*light.b)
      rgba[i+3]=255
    }
  }
  const sky=new DataTexture(rgba,width,height)
  sky.mapping=EquirectangularReflectionMapping
  sky.magFilter=sky.minFilter=LinearFilter
  sky.needsUpdate=true
  return sky
}
