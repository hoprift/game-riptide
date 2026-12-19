import {DataTexture,Float32BufferAttribute,LinearFilter,LinearMipmapLinearFilter,SRGBColorSpace} from 'three'

export const skinNames=['Sunset','Riptide','Polar','Orchid','Ember','Lagoon','Volt','Mirage','Coral','Viper','Circuit','Monarch','Rustline']

// Two legacy finishes followed by the new enamel, shadow and pinstripe.
export const palettes=[
  [0x909aa2,0xb29a73,0xff625a,0x542450,0xffd373],
  [0x8b6954,0x647382,0x19d6cb,0x094168,0xeaffeb],
  [0xb19d7f,0xb4bdc1,0xe6f6ff,0x286b98,0x42ccef],
  [0x687869,0x656176,0xab73ef,0x362559,0xff99db],
  [0x945f4a,0x858a62,0xff761c,0x761f27,0xffdc76],
  [0xb19d7f,0xb19d7f,0x23ceb9,0x0b4262,0xd7fff7],
  [0x647382,0x858a62,0xdbfa36,0x26432f,0xffffff],
  [0xb29a73,0x687869,0xf5c580,0x9a4936,0xffeee0],
  [0xb19d7f,0x909aa2,0xff6680,0x782550,0xffebc7],
  [0x525a63,0x656176,0x56d486,0x145251,0xecfe7c],
  [0x687869,0xb19d7f,0x457aff,0x141f57,0x68ffe7],
  [0x945f4a,0x343941,0xeab954,0x571b40,0xffefa4],
  [0x945f4a,0x647382,0xe75431,0x432327,0xffc897]
]

const maps=new Map()
// Each pattern runs along the receiver. The upper margin is white so
// uncoated parts in the same vertex-colour batch retain their finish.
function enamel(id){
  if(maps.has(id))return maps.get(id)
  const size=256,data=new Uint8Array(size*size*4)
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const u=x/size,v=y/192
    const stripe=u+.13*v,chevron=u+.21*Math.abs(v-.5)
    let band
    switch(id){
      case 0:band=(v+.29*u)*2;break
      case 5:band=3.4*u-.29*v+.13*Math.sin(u*9);break
      case 1:band=2*v+.29*Math.sin(u*11+v)-u;break
      case 2:band=Math.floor(u*12)*.17+Math.floor(v*5)*.37;break
      case 3:band=5*chevron;break
      case 4:band=3*(u+.48*v);break
      case 6:band=4*(u+.22*v-(v>.46?.1:0));break
      case 7:band=2.5*v+.4*Math.sin(u*9+v*3);break
      case 8:band=3*Math.hypot(u-.4,(v-.5)*.55);break
      case 9:band=4*(u-.22*Math.abs(v-.5));break
      case 10:band=v*2+Math.min(.5,Math.max(0,(u-.32)*4));break
      case 11:band=.12+1.85*Math.abs(u-.47)+2.22*Math.abs(v-.52);break
      default:band=2*stripe
    }
    const p=band-Math.floor(band)
    const color=y>=192?0xffffff:palettes[id][p<.28?3:p<.35||p>.965?4:2]
    const n=(y*size+x)*4
    data[n]=color>>16;data[n+1]=color>>8;data[n+2]=color;data[n+3]=255
  }
  const map=new DataTexture(data,size,size)
  map.colorSpace=SRGBColorSpace
  map.generateMipmaps=true
  map.anisotropy=4
  map.minFilter=LinearMipmapLinearFilter
  map.magFilter=LinearFilter
  map.needsUpdate=true
  maps.set(id,map)
  return map
}

export function paintUV(geometry,painted,axis='z'){
  const pos=geometry.attributes.position
  const uv=new Float32Array(pos.count*2)
  geometry.computeBoundingBox()
  const {min,max}=geometry.boundingBox
  for(let i=0;i<pos.count;i++){
    const x=axis==='z'?pos.getZ(i):pos.getX(i)
    uv[i*2]=(x-min[axis])/Math.max(.001,max[axis]-min[axis])
    uv[i*2+1]=painted ? .015+.71*(pos.getY(i)-min.y)/Math.max(.001,max.y-min.y):.9
  }
  geometry.setAttribute('uv',new Float32BufferAttribute(uv,2))
}

export function finishSkin(root,id){
  const [,legacy,base,shade,trim]=palettes[id]
  if(id===11){
    // Leave the cylinder, hammer, sights and graphite grip in their original finishes.
    const barrel=root.getObjectByName('barrelShroud')
    paintUV(barrel.geometry,true,'x')
    barrel.material.color.setHex(0xffffff)
    barrel.material.map=enamel(id)
    // Separate the side plate from the grip tang at the same depth.
    const frame=root.getObjectByName('magnumFrame')
    frame.scale.z=1.025
    frame.position.z-=.09
    return
  }
  if(id===5){
    const blade=root.getObjectByName('Riptide / Breakwater')
    const grip=blade.getObjectByName('Ceramic')
    grip.material=grip.material.clone()
    grip.material.color.setHex(0x424a55)
    const signal=blade.getObjectByName('Signal')
    signal.material=signal.material.clone()
    signal.material.color.setHex(base)
    signal.material.emissive.setHex(0)
    // Only the spine takes enamel. Keep the bevel, pommel and ring bare.
    const spine=blade.getObjectByName('Gunmetal')
    const g=spine.geometry=spine.geometry.clone()
    const pos=g.attributes.position
    const uv=new Float32Array(pos.count*2),colors=new Float32Array(pos.count*3)
    for(let i=0;i<pos.count;i++){
      if(i<spine.userData.spineCount){
        uv[2*i]=(pos.getX(i)-1)/2.48
        uv[2*i+1]=.015+.71*(pos.getY(i)+.229)/.453
        colors.fill(1,3*i,3*i+3)
      }else{
        uv[2*i+1]=.9
        spine.material.color.toArray(colors,3*i)
      }
    }
    g.setAttribute('uv',new Float32BufferAttribute(uv,2))
    g.setAttribute('color',new Float32BufferAttribute(colors,3))
    spine.material=spine.material.clone()
    spine.material.metalness=.22
    spine.material.vertexColors=true
    spine.material.color.setHex(0xffffff)
    spine.material.map=enamel(id)
    return
  }
  root.traverse(mesh=>{
    if(!mesh.isMesh||!mesh.material.isMeshStandardMaterial)return
    if(mesh.material.vertexColors){
      if(['shell','action','charge'].includes(mesh.name))mesh.material.map=enamel(id)
      return
    }
    if(id<10)return
    const mat=mesh.material
    const paint=mat.color.getHex()
    if(paint===legacy){
      paintUV(mesh.geometry,true,'x')
      mat.color.setHex(0xffffff)
      mat.map=enamel(id)
    }else if(paint===0x525a63)mat.color.setHex(trim)
    else if(paint===0x343941)mat.color.setHex(shade)
  })
}
