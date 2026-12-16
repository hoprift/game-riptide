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
  const ink=finish('Ink',0x101928,.14,.65)
  const grip=finish('Graphite',0x28364a,.17,.59)
  const navy=finish('Deep sea',0x1d3046,.48,.32)
  const rim=finish('Titanium',0x738da5,.54,.31)
  const steel=finish('Satin',0xadc8da,.48,.31)
  const glint=finish('Ice',0xedfaff,.4,.21)
  const shade=finish('Blue steel',0x6889a6,.5,.29)
  const sea=finish('Lagoon',0x02b8bd,.31,.26,0x003637)
  const foam=finish('Seafoam',0x66ffec,.22,.21,0x116c5c)
  const orange=finish('Signal',0xff722d,.16,.32,0x551100)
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
  // Long polished planes, narrowing to a single point.
  const rows=[
    [1,.216,.162,-.093,-.222,-.248,.064],
    [2.41,.216,.162,-.093,-.222,-.248,.064],
    [2.76,.154,.095,-.076,-.182,-.207,.051],
    [3.04,.109,.063,-.027,-.116,-.138,.033]
  ]
  const point=[3.45,.035,0]
  for(const s of [-1,1]){
    let last
    for(const [x,a,b,c,d,e,t] of rows){
      const current=[[x,a,0],[x,b,t*s],[x,c,t*s],[x,d,t*.23*s],[x,e,0]]
      if(last)for(const [i,m] of [glint,steel,shade,glint].entries())
        face(m,[last[i],last[i+1],current[i+1],current[i]])
      last=current
    }
    for(const [i,m] of [glint,steel,shade,glint].entries())face(m,[last[i],last[i+1],point])
    function decal(mat,points,z=.065){
      const shape=new T.Shape(points.map(([x,y])=>new T.Vector2(x,y)))
      add(mat,new T.ShapeGeometry(shape),0,0,s*z)
    }
    decal(navy,[[1,.163],[2.41,.163],[2.39,.133],[1.84,.045],[1.65,.075],[1.38,-.094],[1,-.094]])
    decal(sea,[[1,-.084],[1.27,-.084],[1.64,.114],[1.86,.089],[2.4,.155],[1.84,.055],[1.66,.08],[1.38,-.084]],.067)
    decal(foam,[[1.27,-.084],[1.64,.114],[1.47,.05]],.069)
    decal(foam,[[1.86,.089],[2.4,.155],[1.99,.084]],.069)
    for(let i=0;i<3;i++){
      const x=1.145+i*.062
      decal(i===0?orange:steel,[[x,.039],[x+.035,.039],[x+.078,.113],[x+.043,.113]],.068)
    }
  }
  pad(ink,-.02,0,0,1.8,.421,.315,.095)
  for(let i=0;i<9;i++){
    const x=(i-4)*.154-.02
    pad(grip,x,0,0,.139,.449,.345,.051)
    for(const s of [-1,1]){
      for(const j of [-1,1])pad(navy,x,.064*j,s*.173,.037,.14,.011,.005,-j*.31)
    }
  }
  pad(ink,-.928,0,0,.144,.51,.357,.046)
  pad(rim,-.966,0,0,.073,.48,.36,.032)
  pad(navy,.818,0,0,.196,.48,.35,.041)
  for(const x of [-.79,.746]){
    pad(sea,x,0,0,.089,.455,.352,.026)
    pad(foam,x+.018,0,0,.018,.459,.356,.008)
  }
  pad(navy,.967,-.022,0,.159,.762,.358,.051)
  pad(rim,1.026,-.032,0,.062,.702,.331,.028)
  add(navy,new T.TorusGeometry(.164,.052,10,40),.968,.425)
  for(const s of [-1,1]){
    add(rim,new T.TorusGeometry(.164,.012,8,40),.968,.425,s*.051)
    add(ink,new T.CylinderGeometry(.098,.098,.021,8).rotateX(Math.PI/2),.947,0,s*.181)
    add(sea,new T.TorusGeometry(.065,.011,6,24),.947,0,s*.195)
    pad(foam,.947,0,s*.196,.054,.054,.011,.005,Math.PI/4)
    pad(orange,.947,-.307,s*.177,.077,.028,.012,.006)
    pad(ink,-.025,0,s*.176,.652,.158,.024,.012)
    pad(sea,-.025,0,s*.189,.538,.016,.005,.002)
    pad(navy,-.025,0,s*.199,.185,.185,.027,.013,Math.PI/4)
    for(let i=-1;i<=1;i++)pad(foam,-.025+i*.041,0,s*.216,.023,i===0?.139:.081,.01,.004,-.44)
  }
  for(const [mat,parts] of groups){
    const mesh=new T.Mesh(mergeGeometries(parts),mat)
    mesh.name=mat.name
    root.add(mesh)
    for(const g of parts)g.dispose()
  }
  return root
}
