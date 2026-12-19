import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

// Decorative view model. The origin is at the centre of the hand.
export function createBayonet(){
  const root=new T.Group()
  root.name='Riptide / Breakwater'
  const groups=new Map()
  function finish(name,color,metalness=.25,roughness=.38,emissive=0){
    const material=new T.MeshStandardMaterial({name,color,metalness,roughness,emissive,side:T.DoubleSide})
    groups.set(material,[])
    return material
  }
  const ink=finish('Rubber',0x181b20,.08,.72)
  const grip=finish('Graphite',0x343941,.14,.56)
  const sand=finish('Ceramic',0xb19d7f,.22,.46)
  const rim=finish('Gunmetal',0x525a63,.42,.36)
  const steel=finish('Brushed steel',0x909aa2,.49,.35)
  const glint=finish('Edge',0xe3e7e8,.47,.23)
  const orange=finish('Signal',0xff7025,.16,.36,0x461000)
  function add(mat,geometry,x=0,y=0,z=0,angle=0){
    const g=geometry.index?geometry.toNonIndexed():geometry
    g.deleteAttribute('uv')
    groups.get(mat).push(g.rotateZ(angle).translate(x,y,z))
  }
  function pad(mat,x,y,z,w,h,d,r=.02,a=0){
    add(mat,new RoundedBoxGeometry(w,h,d,2,r),x,y,z,a)
  }
  function face(mat,points){
    const g=new T.BufferGeometry().setFromPoints(points.map(p=>new T.Vector3(...p)))
    g.setIndex(points.length===3?[0,1,2]:[0,1,2,0,2,3])
    g.computeVertexNormals()
    add(mat,g)
  }
  function plate(mat,outline,depth,z=0,holes=[]){
    const points=path=>path.map(([x,y])=>new T.Vector2(x,y))
    const shape=new T.Shape(points(outline))
    shape.holes=holes.map(path=>new T.Path(points(path)))
    add(mat,new T.ExtrudeGeometry(shape,{depth,bevelEnabled:false}),0,0,z-depth/2)
  }
  // Pierced spine and separate bevels meeting at a clipped point.
  plate(rim,[[1,-.078],[2.67,-.078],[3.07,.091],[2.63,.213],[1.57,.213],
    [1.49,.175],[1.25,.175],[1.19,.224],[1,.224]],.112,0,
    [[[1.61,.045],[1.71,.132],[2.66,.132],[2.54,.045]]])
  const tip=[3.48,.013,0]
  for(const s of [-1,1]){
    const a=[1,-.078,.056*s],b=[2.67,-.078,.056*s],c=[3.07,.091,.056*s]
    const d=[1,-.229,.009*s],e=[2.76,-.229,.009*s]
    const f=[1,-.253,0],h=[2.77,-.253,0]
    face(steel,[a,b,e,d])
    face(glint,[d,e,h,f])
    face(steel,[b,c,tip])
    face(rim,[b,tip,e])
    face(glint,[e,tip,h])
    plate(ink,[[1.1,-.05],[2.58,-.05],[2.68,.016],[1.53,.016],[1.41,.128],[1.1,.128]],.006,s*.057)
    pad(orange,1.98,-.017,s*.062,1,.026,.005,.002)
    for(let i=0;i<3;i++)pad(i?steel:orange,1.18+i*.086,.038,s*.063,.044,.111,.008,.003,.48)
  }
  face(steel,[[3.07,.091,.056],[3.07,.091,-.056],tip])
  // Preserve the spine range in the gunmetal batch before adding the fittings.
  const spineCount=groups.get(rim).reduce((sum,g)=>sum+g.attributes.position.count,0)
  pad(ink,-.02,0,0,1.8,.423,.314,.08)
  pad(rim,-.916,0,0,.172,.51,.359,.04)
  pad(ink,-.968,0,0,.098,.391,.379,.028)
  pad(grip,.81,0,0,.206,.49,.35,.035)
  for(const x of [-.794,.72])pad(orange,x,0,0,.044,.45,.344,.014)
  for(let i=0;i<11;i++)pad(grip,-.69+.13*i,0,0,.095,.447,.331,.033)
  plate(ink,[[.85,-.393],[.982,-.393],[1.062,-.278],[1.062,.31],[.877,.31],[.877,-.192],[.809,-.29]],.351)
  add(grip,new T.TorusGeometry(.164,.052,8,32),.968,.425)
  for(const s of [-1,1]){
    plate(sand,[[-.766,-.094],[-.65,-.184],[.578,-.184],[.685,-.084],[.685,.159],[-.667,.159],[-.766,.063]],.046,.164*s)
    for(let i=0;i<8;i++)pad(grip,-.455+.117*i,-.012,s*.188,.049,.218,.019,.009,-.38)
    add(rim,new T.TorusGeometry(.164,.013,6,32),.968,.425,s*.051)
    pad(sand,.961,.003,s*.176,.163,.526,.034,.016)
    pad(orange,.936,-.31,s*.178,.119,.039,.016,.005)
    for(const x of [-.638,.568,.961]){
      add(ink,new T.CylinderGeometry(.062,.062,.025,12).rotateX(Math.PI/2),x,0,s*.193)
      add(steel,new T.CylinderGeometry(.039,.039,.012,6).rotateX(Math.PI/2),x,0,s*.208)
      pad(ink,x,0,s*.215,.054,.013,.004,.002,.61)
    }
  }
  for(const [mat,parts] of groups){
    const mesh=new T.Mesh(mergeGeometries(parts),mat)
    mesh.name=mat.name
    if(mat===rim)mesh.userData.spineCount=spineCount
    root.add(mesh)
    for(const g of parts)g.dispose()
  }
  return root
}
