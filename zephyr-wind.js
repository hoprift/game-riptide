import {Vector3,Color,DataTexture,EquirectangularReflectionMapping,LinearFilter,MathUtils} from 'three'

// forma-exception: zephyr-wind
export function attachWind(world){
  const wind=world.markers.find(m=>m.id==='wind')
  if(!wind)throw Error('Zephyr: missing wind marker')
  const speed=wind.data.speed
  function moving(id){
    const hit=world.mesh(id)
    if(!hit||hit.batch)throw Error('Zephyr: missing dynamic mesh '+id)
    const mesh=hit.mesh
    return {mesh,home:mesh.position.clone(),orientation:mesh.quaternion.clone()}
  }
  const ship=moving('airship')
  const balloons=Array.from({length:3},(_,i)=>moving('balloon-'+i))
  const rotors=Array.from({length:4},(_,i)=>moving('rotor-'+i))
  const life=wind.data.life===true
  const hands=Array.from({length:life?2:0},(_,i)=>moving('second-'+i))
  const flocks=Array.from({length:life?3:0},(_,i)=>moving('swifts-'+i))
  const banners=Array.from({length:life?4:0},(_,i)=>moving('banner-'+i))
  const cloth=banners.map(({mesh},i)=>waveBanner(mesh,i))
  const axis=new Vector3(0,0,1)
  const scene=world.root.parent
  const previous=scene.background
  const sky=goldenHour()
  scene.background=sky
  return {
    update(seconds){
      const t=seconds*speed
      for(const banner of cloth)banner.update(t*(world.root.userData.windStrength??1))
      hands.forEach(({mesh,orientation},i)=>{
        mesh.quaternion.copy(orientation)
        mesh.rotateOnWorldAxis(axis,(i===0?-1:1)*(Math.floor(seconds)%60)*Math.PI/30)
      })
      flocks.forEach(({mesh,home},i)=>{
        const radius=6+i*1.5
        const phase=t*(.46-.05*i)+i*2.1
        mesh.position.copy(home)
        mesh.position.x+=radius*Math.cos(phase)
        mesh.position.z-=radius*Math.sin(phase)
        mesh.position.y+=.55*Math.sin(2*phase)
        // The local beak points along -Z. Follow the tangent and lean inward.
        mesh.rotation.set(Math.atan(1.1*Math.cos(2*phase)/radius),phase,.14+.05*Math.sin(phase),'YXZ')
      })
      ship.mesh.position.copy(ship.home)
      ship.mesh.position.z+=6*Math.sin(.087*t)
      ship.mesh.position.y+=.49*Math.sin(.23*t)
      ship.mesh.quaternion.copy(ship.orientation)
      ship.mesh.rotateX(.013*Math.sin(.21*t))
      balloons.forEach(({mesh,home,orientation},i)=>{
        const phase=t*(.16+.027*i)+i*2.1
        mesh.position.copy(home)
        mesh.position.x+=1.34*Math.sin(phase*.61)
        mesh.position.y+=1.18*Math.cos(phase)
        mesh.quaternion.copy(orientation)
        mesh.rotateZ(.035*Math.sin(phase*1.25))
      })
      rotors.forEach(({mesh,orientation},i)=>{
        mesh.quaternion.copy(orientation)
        mesh.rotateZ(t*(1.09+i*.07)+.18*Math.sin(t*.72+i))
      })
    },
    dispose(){
      if(scene.background===sky)scene.background=previous
      sky.dispose()
      for(const banner of cloth)banner.dispose()
      for(const {mesh,home,orientation} of [ship,...balloons,...rotors,...hands,...flocks]){
        mesh.position.copy(home)
        mesh.quaternion.copy(orientation)
      }
    }
  }
}

// Deform a private copy so instanced source geometry and the pinned hem stay intact.
function waveBanner(mesh,index){
  const source=mesh.geometry
  const cloth=mesh.geometry=source.clone()
  const rest=source.attributes.position
  const p=cloth.attributes.position
  return {
    update(t){
      const gust=.8+.2*Math.sin(t*1.45+index)
      for(let j=0;j<p.count;j++){
        const x=rest.getX(j),y=rest.getY(j),z=rest.getZ(j)
        const u=MathUtils.clamp(x/3.2,0,1)
        const phase=5.1*t-3.15*x+y*.65+index*1.7
        const wave=.28*Math.sin(phase)+.055*Math.sin(phase*1.8-2.2*y)
        const sag=u*(.115+.07*(1-gust)+.05*Math.sin(phase-.8))
        p.setXYZ(j,x-.29*gust*gust*u*u*u,y-sag,z+gust*u*wave)
      }
      p.needsUpdate=true
      cloth.computeVertexNormals()
    },
    dispose(){
      mesh.geometry=source
      cloth.dispose()
    }
  }
}

// Bake the sky lighting once in linear colour space, using equirectangular directions.
function goldenHour(){
  const width=1024,height=width/2
  const pixels=new Uint8Array(width*height*4)
  const peach=new Color(0xffcca1),mist=new Color(0xa6cbe2),zenith=new Color(0x23518f)
  const halo=new Color(0xffb358),sun=new Color(0xfff9d6),shade=new Color(),pixel=new Color()
  const norm=Math.hypot(.7,.32,.6)
  const along=Float32Array.from({length:width},(_,x)=>{
    const a=2*Math.PI*((x+.5)/width-.5)
    return (-.7*Math.cos(a)-.6*Math.sin(a))/norm
  })
  for(let y=0;y<height;y++){
    const angle=Math.PI*((y+.5)/height-.5)
    const h=Math.sin(angle),r=Math.cos(angle)
    shade.copy(peach).lerp(mist,MathUtils.smoothstep(h,0,.32))
    shade.lerp(zenith,MathUtils.smoothstep(h,.18,.98)**.62)
    for(let x=0;x<width;x++){
      const delta=Math.max(0,1-(along[x]*r+.32*h/norm))
      const glow=1/(1+delta*47)
      pixel.copy(shade).lerp(halo,.8*glow)
      pixel.lerp(sun,.54*glow**6+.08*glow)
      pixel.lerp(sun,1-MathUtils.smoothstep(delta,.0012,.0016))
      const i=4*(y*width+x)
      pixels[i]=Math.round(255*pixel.r)
      pixels[i+1]=Math.round(255*pixel.g)
      pixels[i+2]=Math.round(255*pixel.b)
      pixels[i+3]=255
    }
  }
  const texture=new DataTexture(pixels,width,height)
  texture.mapping=EquirectangularReflectionMapping
  texture.magFilter=texture.minFilter=LinearFilter
  texture.needsUpdate=true
  return texture
}
