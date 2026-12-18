import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {palettes} from '../../variants.js'

const ink=0x20232a,rubber=0x343941,steel=0x525a63
function parts(root){
  const g=new T.Group()
  root.add(g)
  const add=(geo,c,x,y,z,a=0)=>{
    const m=new T.Mesh(geo,new T.MeshStandardMaterial({color:c,metalness:.18,roughness:.48}))
    m.position.set(x,y,z)
    m.rotation.z=a
    g.add(m)
  }
  function block(c,x,y,w,h,d,r=.65,a=0,z=0){
    add(new RoundedBoxGeometry(w,h,d,1,r),c,x,y,z,a)
  }
  function profile(c,d,points){
    const path=new T.Shape(points.map(([x,y])=>new T.Vector2(x,y)))
    const geo=new T.ExtrudeGeometry(path,{depth:d-.84,bevelSegments:1,bevelSize:.42,bevelThickness:.42,steps:1})
    add(geo,c,0,0,.42-d/2)
  }
  function sights(x,y){
    for(const z of [-2.7,2.7])block(ink,x,y,5,4,2,.6,0,z)
  }
  profile(ink,7,[[-6,6],[-2,-10],[7,-10],[4,2],[8,6]])
  block(rubber,1,-3,8,11,7.6,1.15,.23)
  return {g,block,profile,sights}
}
function vector(root){
  const {block,profile,sights}=parts(root)
  block(ink,-40,8,12,6,6,1)
  profile(ink,8,[[-31,2],[-29,-18],[-21,-18],[-22,2]])
  block(rubber,-25,-18,9,2.6,8.5)
  profile(rubber,10,[[-36,11],[-33,-7],[-18,-7],[-13,3],[7,3],[12,7],[12,11]])
  profile(palettes[1][1],11,[[-36,12],[-33,-4],[-20,-4],[-15,5],[7,5],[11,9],[9,13],[-34,13]])
  block(ink,-13,14,42,2.8,7)
  block(ink,10,9,5,10,11,1)
  sights(3,16)
  block(ink,-30,16,3,4,3)
  profile(rubber,7,[[11,11],[32,11],[32,-2],[27,-2],[21,6],[11,6]])
  block(ink,32,4,5,16,9,1.15)
}
function mk14(root){
  const {block,profile}=parts(root)
  block(ink,-67,9,36,5,5,1.25)
  block(rubber,-83,9,10,7,7,1)
  block(ink,-48,11,4,10,7)
  profile(ink,9,[[-25,5],[-23,-10],[-12,-10],[-13,6]])
  block(rubber,-17.5,-10,12,2.5,9.5)
  profile(palettes[0][1],10,[[-50,10],[-48,5],[-27,1],[5,1],[13,5],[23,-3],[32,-3],[32,9],[19,10],[10,8]])
  block(ink,32,3,5,15,11,1.1)
  block(rubber,-33,11,32,4,8)
  block(ink,-6,11,34,6,11,1.35)
  block(steel,-8,15,14,4,6)
  for(const [x,r,d,c] of [[-9,3.8,27,ink],[-21,5,9,ink],[3,4.6,8,ink],[7,3.7,1,steel],[7.5,3,.6,0x26343e]]){
    const geo=new T.CylinderGeometry(r,r,d,12).rotateZ(Math.PI/2)
    const m=new T.Mesh(geo,new T.MeshStandardMaterial({color:c,metalness:.18,roughness:.48}))
    m.position.set(x,19,0)
    root.add(m)
  }
}
function pistol(root,pair){
  const {g,block,profile,sights}=parts(root)
  const front=pair?-30:-25
  profile(rubber,8,[[front,8],[front+2,4],[-14,4],[-10,1],[4,1],[8,6],[8,8]])
  profile(pair?palettes[2][0]:steel,9,[[front,7],[front,12],[front+2,13],[6,13],[8,11],[8,7]])
  block(ink,front,10,2,4,6)
  block(ink,6,9,5,4,9.5)
  block(ink,-16,2,8,6,7,1)
  block(steel,-16,-1,9,2,7.8)
  sights(4,14)
  if(pair)block(rubber,2,-10,10,3,8)
  return g
}
function dual(root){
  pistol(root,true).position.set(-21,4,-4)
  pistol(root,true).position.set(21,-4,4)
}
export {vector,mk14,dual,pistol}
