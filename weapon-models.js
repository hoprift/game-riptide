import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {palettes} from './variants.js'
const ink=0x20232a,rubber=0x343941,steel=0x525a63
const smooth=T.MathUtils.smoothstep
function group(parent,x=0,y=0,z=0){
  const g=new T.Group()
  parent.add(g)
  g.position.set(x,y,z)
  return g
}
function parts(g){
  function mesh(geo,c,x,y,z){
    const m=new T.Mesh(geo,new T.MeshStandardMaterial({color:c,roughness:.48,metalness:.18}))
    g.add(m)
    m.position.set(x,y,z)
    return m
  }
  function block(c,x,y,w,h,d,r=.65,z=0){
    return mesh(new RoundedBoxGeometry(w,h,d,1,r),c,x,y,z)
  }
  function profile(c,d,points){
    const path=new T.Shape(points.map(([x,y])=>new T.Vector2(x,y)))
    const geo=new T.ExtrudeGeometry(path,{depth:d-.84,bevelSegments:1,bevelSize:.42,bevelThickness:.42,steps:1})
    return mesh(geo,c,0,0,.42-d/2)
  }
  function tube(c,x,y,r,w,z=0){
    return mesh(new T.CylinderGeometry(r,r,w,12).rotateZ(Math.PI/2),c,x,y,z)
  }
  return {block,profile,tube}
}
function famas(root,olive=palettes[10][0]){
  const {block,profile}=parts(root)
  block(ink,-40,8,24,5,5,1)
  block(rubber,-49,8,7,6,6,.8)
  profile(ink,7,[[-7,6],[-3,-11],[6,-11],[4,2],[9,6]])
  block(rubber,1,-3,7,12,7.6,1).rotation.z=.22
  profile(ink,5,[[-15,5],[-13,-3],[-4,-3],[-4,-1],[-11,-1],[-12,5]])
  profile(olive,11,[[-33,12],[-33,5],[-29,2],[8,2],[13,0],[29,0],[30,12]])
  block(ink,-31,8,5,11,12,1.3)
  block(ink,30,6,5,17,12,1.2)
  block(rubber,20,13,16,3,10)
  profile(ink,7,[[-28,12],[-25,21],[14,21],[17,12],[12,12],[11,18],[-22,18],[-23,12]])
  block(rubber,-7,15,4,5,4)
  block(ink,-23,22,3,3,3)
  for(const z of [-2,2])block(ink,12,22,4,3,1.6,.4,z)
  const mag=group(root,17,1)
  mag.name='magazine'
  const m=parts(mag)
  m.profile(ink,8,[[-5,1],[-4,-12],[6,-12],[5,1]])
  m.block(rubber,1,-12,11,2,9)
  return t=>{
    const f=smooth(t,1.94,2.38)-smooth(t,2.43,2.76)
    mag.position.y=1-19*f
    mag.rotation.z=f*.25
  }
}
function magnum(root,wood=palettes[11][0]){
  const {block,profile,tube}=parts(root)
  profile(ink,8,[[-4,7],[1,-10],[10,-10],[6,2],[7,10]])
  profile(wood,8.6,[[-2,2],[2,-9],[9,-9],[5,2]])
  profile(steel,7,[[-36,12],[-36,7],[-32,5],[-14,5],[-14,12]])
  block(ink,-25,12.5,23,1.5,4)
  block(ink,-34,14,3,3,2)
  tube(ink,-36,9.5,1.65,.3)
  profile(rubber,8,[[-17,13],[-17,4],[-14,2],[4,2],[7,8],[4,13]])
  block(ink,-4,13.4,16,2,6)
  block(ink,2,15,4,2,6)
  block(steel,7,11,3,6,3).rotation.z=-.58
  profile(ink,4,[[-12,3],[-10,-3],[-1,-3],[-1,-1],[-8,-1],[-9,3]])
  const drum=group(root,-10,8)
  drum.name='cylinder'
  const d=parts(drum)
  d.tube(steel,0,0,6.6,11)
  d.tube(ink,5.3,0,6.7,1.2)
  for(let i=0;i<6;i++){
    const a=i*Math.PI/3
    d.tube(rubber,-.6,5.55*Math.cos(a),1.08,7,5.55*Math.sin(a))
    d.tube(0xb29a73,6,3.8*Math.cos(a),1.3,.4,3.8*Math.sin(a))
  }
  return (t,rotation)=>{
    const f=smooth(t,1.89,2.1)-smooth(t,3.18,3.36)
    drum.position.z=12*f
    drum.position.y=8-5*f
    drum.rotation.x=(rotation??(smooth(t,.4,.46)+smooth(t,1.14,1.2))*Math.PI/3)+Math.PI*2*smooth(t,2.96,3.22)
  }
}
function double(root,wood=palettes[12][0]){
  const {profile,block}=parts(root)
  profile(wood,10,[[0,10],[13,8],[23,11],[35,10],[35,-4],[26,-4],[14,3],[8,3],[5,0],[0,2]])
  block(ink,35,3,5,16,11,1.2)
  profile(ink,4,[[-9,5],[-6,-2],[2,-2],[4,4],[1,4],[0,0],[-5,0],[-6,5]])
  profile(steel,13,[[-17,5],[-14,1],[-2,1],[6,5],[6,11],[-10,11],[-10,5]])
  block(ink,1,11,8,2.4,5)
  const hinge=group(root,-13,4)
  hinge.name='barrels'
  const b=parts(hinge)
  b.profile(wood,14,[[-34,2],[-31,-2],[-6,-2],[-2,2]])
  b.block(ink,-19,8,43,1.5,3)
  b.block(steel,-38,9,2,2,2)
  const shells=[]
  for(const z of [-3.6,3.6]){
    b.tube(ink,-19,4.7,3.6,44,z)
    b.tube(0x0b0e13,-41.1,4.7,2.65,.3,z)
    b.tube(rubber,3.1,4.7,2.7,.3,z)
    const shell=group(hinge,0,4.7,z)
    const s=parts(shell)
    s.tube(0x964633,-1,0,2.4,7)
    s.tube(0xb29a73,2.6,0,2.55,1.2)
    shell.name='shell'+shells.length
    shells.push(shell)
  }
  return t=>{
    hinge.rotation.z=.58*(smooth(t,1.64,1.94)-smooth(t,2.94,3.18))
    shells.forEach((s,i)=>{
      const u=t-1.95-i*.078
      const insert=smooth(t,2.22+i*.27,2.36+i*.27)
      s.visible=t>1.8&&t<3.12&&(u<.22||insert>0)
      s.position.x=insert?12*(1-insert):Math.max(0,u)*72
      s.position.y=4.7+(insert?0:Math.max(0,u)**2*-110)
      s.rotation.z=insert?0:Math.max(0,u)*6
    })
  }
}
export {famas,magnum,double}
