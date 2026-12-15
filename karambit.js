import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

const smooth=T.MathUtils.smoothstep, tau=Math.PI*2
const night=0x141d2e, grip=0x283549, cuff=0x414f61, sea=0x138c98, foam=0x70ffe4

// Each rigid group is one vertex-coloured draw call. Local origin is the ring.
function sculpt(make){
  const parts=[]
  function add(shape,color,x=0,y=0,z=0,angle=0){
    const geo=shape.index?shape.toNonIndexed():shape
    geo.rotateZ(angle).translate(x,y,z)
    const rgb=new T.Color(color)
    const values=new Float32Array(geo.attributes.position.count*3)
    for(let i=0;i<values.length;i+=3)rgb.toArray(values,i)
    geo.setAttribute('color',new T.BufferAttribute(values,3))
    parts.push(geo)
  }
  function pad(color,x,y,z,w,h,d,r,rot=0){
    add(new RoundedBoxGeometry(w,h,d,2,r),color,x,y,z,rot)
  }
  function face(color,points,depth,z=0){
    const path=new T.Shape(points.map(([x,y])=>new T.Vector2(x,y)))
    add(new T.ExtrudeGeometry(path,{depth,bevelSegments:1,bevelThickness:.65,bevelSize:.65,steps:1}),color,0,0,z-depth/2)
  }
  make(add,pad,face)
  return new T.Mesh(mergeGeometries(parts),new T.MeshStandardMaterial({vertexColors:true,metalness:.18,roughness:.43}))
}
let art
function createArt(){
  const blade=sculpt((add,pad,face)=>{
    face(night,[[-13,-11],[-28,-36],[-55,-60],[-82,-72],[-95,-72],[-101,-100],[-83,-96],[-47,-84],[-17,-57],[6,-17]],19)
    face(grip,[[-15,-21],[-34,-49],[-71,-73],[-81,-89],[-49,-79],[-22,-55],[-3,-20]],21)
    face(sea,[[-85,-75],[-104,-68],[-135,-62],[-162,-44],[-180,-21],[-196,14],[-196,-22],[-186,-51],[-163,-79],[-134,-95],[-109,-101],[-87,-97]],9)
    face(foam,[[-93,-73],[-134,-62],[-162,-44],[-180,-21],[-195,12],[-185,-31],[-170,-55],[-142,-74],[-117,-80]],10)
    face(0x244360,[[-99,-91],[-150,-82],[-180,-58],[-162,-79],[-134,-95],[-109,-101]],10)
    face(night,[[-82,-56],[-97,-65],[-111,-104],[-87,-102],[-74,-82]],23)
    pad(foam,-93,-83,0,5,27,25,1,.34)
    add(new T.TorusGeometry(18,6,8,28),night)
    for(const z of [-5,5])add(new T.TorusGeometry(18,1.9,6,28),foam,0,0,z)
  })
  const palm=sculpt((add,pad)=>{
    pad(grip,-36,-15,-20,86,59,48,19)
    pad(night,-34,-36,-19,69,39,50,17)
    pad(0x303e51,-37,-16,-41,61,34,8,4,.07)
    // The ring follows this stationary gloved finger throughout the spin.
    pad(night,0,0,-4,20,20,53,9)
    pad(grip,-3,-5,18,19,24,18,8,-.25)
    pad(cuff,-3,-3,26,12,10,4,2,-.25)
  })
  const fingers=sculpt((add,pad)=>{
    for(let i=0;i<3;i++){
      const x=-68+i*21,y=[3,6,3][i],z=[0,3,2][i]
      pad(grip,x,y,z,20,34,44,9)
      pad(night,x,y+3,z+19,19,26,17,7)
      pad(0x465266,x,y+6,z+27,13,9,3,1.4)
      pad(grip,x,y-12,z+14,18,17,17,7)
    }
    pad(0x354256,-44,-24,14,47,22,25,10,.31)
    pad(night,-65,-18,17,25,20,22,9,.31)
  })
  const left=sculpt((add,pad)=>{
    pad(grip,0,-9,0,83,50,78,18)
    pad(night,-2,11,0,68,13,52,6)
    pad(0x354256,-2,17,1,59,5,39,2)
    for(let i=0;i<4;i++){
      const x=-31+i*20,z=[-43,-51,-55,-50][i]
      const tilt=(i-1.6)*.085
      add(new RoundedBoxGeometry(19,24,46,2,9).rotateX(-.2).rotateY(-tilt),grip,x,1,z)
      add(new RoundedBoxGeometry(18,30,22,2,8).rotateX(.39),night,x+tilt*24,-12,z-22)
      pad(cuff,x,13,z+11,14,6,18,3)
    }
    add(new RoundedBoxGeometry(25,27,51,2,11).rotateY(-.64),grip,44,-12,-11)
    add(new RoundedBoxGeometry(21,23,31,2,10).rotateY(.12),night,57,-14,-37)
    pad(night,0,-9,32,72,49,32,14)
  })
  const sleeve=sculpt((add)=>{
    // Rounded wrist section joining the glove to a narrower, tapered sleeve.
    add(new T.SphereGeometry(1,20,12).scale(30,34,30),night,0,8)
    add(new T.CylinderGeometry(56,30,258,20),grip,0,151)
    add(new T.CylinderGeometry(38,30,15,20),night,0,24)
    add(new T.CylinderGeometry(39,38,28,20),night,0,45)
    add(new T.CylinderGeometry(39,39,6,20),cuff,0,44)
    add(new T.CylinderGeometry(39.4,39.4,3.8,20),sea,0,49)
    add(new T.CylinderGeometry(36,39,6,20),night,0,62)
  })
  return {blade,palm,fingers,left,sleeve}
}

export function createKarambit(firstPerson){
  art??=createArt()
  const root=new T.Group(),blade=art.blade.clone()
  if(!firstPerson){
    root.add(blade)
    root.scale.setScalar(.00135)
    blade.castShadow=true
    root.position.set(.03,.07,-.03)
    function update({fire=0,draw=1}={}){
      const swing=Math.sin((1-fire)*Math.PI)
      root.rotation.set(.45*swing,-1.05+.9*swing,0)
      blade.rotation.z=-tau*smooth(draw,.08,.78)
    }
    update()
    return {root,update}
  }
  const palm=art.palm.clone(),fingers=art.fingers.clone(),left=art.left.clone()
  const sleeve=art.sleeve.clone(),other=art.sleeve.clone()
  const hand=new T.Group(),pivot=new T.Group()
  root.scale.setScalar(.001)
  root.add(hand,left,sleeve,other)
  hand.add(palm,fingers,pivot)
  pivot.add(blade)
  blade.rotation.z=-.785
  blade.position.x=0
  const up=new T.Vector3(0,1,0),end=new T.Vector3()
  function arm(mesh,glove,x,y,z,ex,ey,ez){
    mesh.position.set(x,y,z).applyQuaternion(glove.quaternion).add(glove.position)
    end.set(ex,ey,ez).sub(mesh.position)
    mesh.scale.y=end.length()/280
    mesh.quaternion.setFromUnitVectors(up,end.normalize())
  }
  let phase=0,show=0
  function update({dt=0,time=0,speed=0,fire=0,draw=1}={},inspectSeconds=0){
    const t=1-fire
    const action=smooth(t,0,.32)*(1-smooth(t,.54,1))
    const pull=smooth(t,0,.14)*(1-smooth(t,.14,.33))
    const reach=smooth(t,.1,.38)*(1-smooth(t,.58,1))
    const raise=1-smooth(draw,0,.38)
    const display=smooth(draw,.14,.48)*(1-smooth(draw,.64,.99))
    if(inspectSeconds>0){
      show=smooth(inspectSeconds,0,.74)
      phase=(Math.max(0,inspectSeconds-.94)/.87)%1
    }else if(draw<1||fire){
      show=phase=0
    }else{
      phase=phase>0?Math.min(1,phase+dt*4.6):0
      show=Math.max(0,show-dt*3)
    }
    const inspect=smooth(show,0,1)
    const spin=smooth(phase,.08,.80)
    const fan=Math.sin(Math.PI*spin)
    const loose=Math.max(smooth(draw,.09,.28)*(1-smooth(draw,.64,.83)),fan)
    const flip=display
    const breath=Math.sin(time*2.15),bob=Math.sin(time*10)*Math.min(1,speed/7)
    // Keep the glove, rotating prop and wrist on separate tracks.
    hand.position.set(198-24*display-24*inspect+92*pull-123*action+7*bob,
      -145-263*raise+70*display+43*inspect+88*action+61*pull+6*fan+6*bob+3*breath,
      -318-17*display-13*inspect-12*fan-117*reach)
    hand.rotation.set(-.19+.23*flip+.28*action+.16*inspect,-.54+.68*flip+.53*pull-.19*action+.73*inspect,
       -.09+1.53*display+.17*inspect+.12*fan+.18*pull+.40*action,'YXZ')
    pivot.position.set(0,0,9*loose)
    pivot.rotation.set(0,Math.PI*flip,tau*(smooth(draw,.06,.64)-spin),'YXZ')
    fingers.position.set(-3*loose,14*loose,-34*loose)
    fingers.rotation.x=-.8*loose
    arm(sleeve,hand,-33,-39,-19,286,-390,-136)
    left.position.set(-180-47*inspect-52*action,-180+5*bob+3*breath-204*(1-smooth(draw,.66,1))-201*inspect-144*action,-357)
    left.rotation.set(.32,-.58,-.38)
    arm(other,left,-2,-9,34,-394,-298,-143)
  }
  update()
  return {root,update}
}
