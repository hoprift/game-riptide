import {bindGunEffects} from './gun-effects.js'
import {bindBolt} from './weapon-bolt.js'
import {applyInspection} from './inspect.js'
import {applyReloadPose} from './reload-pose.js'
import {bindWeapons} from './forma-media/weapon-motion.js'
import {gear} from './gear.js'
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { palettes,paintUV,finishSkin } from './variants.js'

const ink=0x20232a, rubber=0x343941, steel=0x525a63

function sculpt(id,fps,variant) {
  const batches={shell:[],charge:[],glove:[],sleeve:[],action:[]}
  let layer='shell'
  const custom=variant===2, color=palettes[id][custom?2:variant?1:0]
  const short=id===0||id===8||id===9||id===11
  const side=[4.5,5,6.4,5,7,null,5.5,5,4.5,4.5,5.5,6.6,7][id]
  const tip=[-34,-77,-63,-97,-54,null,-46,-88,-30,-25,-52,-36,-54][id]
  function part(g,c,x,y,z,ax=0,ay=0,az=0) {
    if(g.index)g=g.toNonIndexed()
    g.rotateX(ax).rotateY(ay).rotateZ(az).translate(x,y,z)
    if(custom){
      const painted=c===color
      paintUV(g,painted)
      if(painted)c=0xffffff
      else if(c===steel)c=palettes[id][4]
      else if(layer==='charge'&&c===rubber)c=palettes[id][2]
    }
    const rgb=new T.Color(c)
    const colors=new Float32Array(g.attributes.position.count*3)
    for(let i=0;i<colors.length;i+=3)rgb.toArray(colors,i)
    g.setAttribute('color',new T.BufferAttribute(colors,3))
    batches[layer].push(g)
  }
  function block(c,x,y,z,w,h,d,r=.45,ax=0,ay=0,az=0) {
    part(new RoundedBoxGeometry(w,h,d,1,r),c,x,y,z,ax,ay,az)
  }
  // Bevelled silhouette pieces drawn in the side plane.
  function profile(c,width,points,r=.42) {
    const path=new T.Shape(points.map(([z,y])=>new T.Vector2(z,y)))
    const g=new T.ExtrudeGeometry(path,{depth:width-2*r,bevelSegments:1,
      bevelSize:r,bevelThickness:r,steps:1})
    g.translate(0,0,r-width/2)
    part(g,c,0,0,0,0,-Math.PI/2)
  }
  // The three articulated models supply their own receivers and reload parts.
  if(id<10){
    profile(ink,7,[[-6,6],[-2,-10],[7,-10],[4,2],[8,6]])
    block(rubber,0,-3,1,7.6,11,8,1.15,-.23)
    if(id===6){
      block(ink,0,8,-40,6,6,12,.65)
      profile(rubber,10,[[-36,11],[-33,-7],[-18,-7],[-13,3],[7,3],[12,7],[12,11]])
      profile(color,11,[[-36,12],[-33,-4],[-20,-4],[-15,5],[7,5],[11,9],[9,13],[-34,13]])
      block(ink,0,14,-13,7,2.8,42,.65)
      block(ink,0,9,10,11,10,5,1)
      block(ink,0,16,-30,3,4,3)
      for(const x of [-2.7,2.7])block(ink,x,16,3,2,4,5,.6)
      profile(rubber,7,[[11,11],[32,11],[32,-2],[27,-2],[21,6],[11,6]])
      block(ink,0,4,32,9,16,5,1.15)
      layer='charge'
      profile(ink,8,[[-31,2],[-29,-18],[-21,-18],[-22,2]])
      block(rubber,0,-18,-25,8.5,2.6,9,.65)
    }else if(id===7){
      block(ink,0,9,-67,5,5,36,1.25)
      block(rubber,0,9,-83,7,7,10,1)
      block(ink,0,11,-48,7,10,4)
      profile(color,10,[[-50,10],[-48,5],[-27,1],[5,1],[13,5],[23,-3],[32,-3],[32,9],[19,10],[10,8]])
      block(ink,0,3,32,11,15,5,1.1)
      block(rubber,0,11,-33,8,4,32)
      block(ink,0,11,-6,11,6,34,1.35)
      block(steel,0,15,-8,6,4,14)
      for(const [z,r,d,c] of [[-9,3.8,27,ink],[-21,5,9,ink],[3,4.6,8,ink],[7,3.7,1,steel],[7.5,3,.6,0x26343e]]){
        part(new T.CylinderGeometry(r,r,d,12),c,0,19,z,Math.PI/2)
      }
      layer='charge'
      profile(ink,9,[[-25,5],[-23,-10],[-12,-10],[-13,6]])
      block(rubber,0,-10,-17.5,9.5,2.5,12)
    }else if(id===8||id===9){
      profile(rubber,8,[[tip,8],[tip+2,4],[-14,4],[-10,1],[4,1],[8,6],[8,8]])
      layer='action'
      profile(color,9,[[tip,7],[tip,12],[tip+2,13],[6,13],[8,11],[8,7]])
      layer='shell'
      block(ink,0,10,tip+4.9,6,4,12)
      layer='action'
      block(ink,0,9,6,9.5,4,5)
      layer='shell'
      block(ink,0,2,-16,7,6,8,1)
      block(steel,0,-1,-16,7.8,2,9)
      layer='charge'
      block(ink,0,-5,2,6,10,6,.5,-.23)
      block(id===8?rubber:ink,0,-10,2,8,3,10)
    }else if(short){
      profile(rubber,8,[[-31,8],[-29,4],[-14,4],[-10,1],[4,1],[9,7]])
      layer='action'
      profile(color,9,[[-34,8],[-31,14],[5,14],[9,11],[9,8]])
      layer='shell'
      block(ink,0,10,-28.7,7.3,5,12,.9)
      layer='action'
      block(steel,0,14,-9,5,2,23,.72)
      block(ink,0,10,7.8,9.55,5.3,6,.68)
      block(rubber,0,10,10.8,6,3,1,.42)
      layer='charge'
      block(ink,0,2,-19,7,6,10,1)
      block(steel,0,-1,-19,7.8,2,10.7,.64)
    }else{
      profile(rubber,side*2,[[-26,4],[-19,1],[6,2],[14,6],[12,12],[-24,12]])
      block(ink,0,11,-4,side*2+.6,6,37,1.4)
      block(steel,0,9,13,side*1.76,8,4,1.35)
      block(rubber,0,10,15,side*1.19,5,2,.75)
      if(id===1){
        block(ink,0,9,-59,5.2,5.2,36,1.25)
        profile(color,11,[[-52,8],[-48,4],[-24,3],[-24,13],[-48,12]])
        block(rubber,0,9,-51,11.8,9,5,1.25)
        profile(color,8,[[10,9],[30,11],[31,-1],[24,-1],[17,4],[12,4]])
        block(ink,0,5,31,9,14,4,1)
        profile(steel,7,[[-26,12],[-18,15],[7,15],[12,12]])
        layer='charge'
        profile(ink,8,[[-23,4],[-24,-5],[-29,-13],[-20,-16],[-15,-8],[-13,4]])
        block(rubber,0,-14,-24.5,8.5,2.8,11,.6,.35)
      }else if(id===2){
        block(ink,0,9,-52,7,7,22,1.2)
        profile(color,13.8,[[-50,6],[-43,3],[-25,3],[-19,6],[11,7],[11,12],[6,14],[-48,14]])
        block(rubber,0,14.4,-12,7,2,49,.55)
        block(ink,0,9,-48,14.4,11,6,1)
        profile(color,10,[[11,5],[21,1],[26,1],[26,10],[13,10]])
        block(rubber,0,6,27,11,12,5,1.15)
        for(const s of [-1,1])block(ink,s*4.6,18,-7,1.9,8,5,.65,0,0,s*.14)
        block(ink,0,22,-7,10,2,5,.72)
        layer='charge'
        block(rubber,0,-2,-17,9,13,12,1.4,.15)
        block(ink,0,-8,-18,9.4,3.2,13,.75,.15)
      }else if(id===3){
        block(ink,0,9,-68,4.6,5.4,58,1)
        block(rubber,0,9,-89,7,8,16,1.2)
        profile(color,11,[[-57,10],[-47,5],[-19,3],[6,5],[10,10],[-18,12],[-56,12]])
        profile(color,9,[[10,8],[22,10],[30,10],[30,-1],[27,-1],[20,5],[11,5]])
        block(ink,0,5,31,9.7,14,4,.93)
        block(steel,0,16,-11,6,6,14,.8)
        for(const [z,r,d,c] of [[-12,3.8,32,rubber],[-26,6.4,11,ink],[3,5.6,8,ink],[7,4.3,1,steel],[7.5,3.6,.6,0x26343e]]){
          part(new T.CylinderGeometry(r,r,d,12),c,0,21,z,Math.PI/2)
        }
        layer='charge'
        block(ink,0,0,-16,8,10,11,1.2,-.12)
      }else{
        profile(steel,12,[[-54,6],[-54,13],[-22,13],[-16,9],[-18,5]])
        block(ink,0,9,-52,13,11,5,1.45)
        layer='action'
        profile(color,16,[[-45,6],[-43,1],[-28,1],[-24,4],[-24,9],[-45,9]])
        block(ink,0,5,-44,16.7,9,5,.9)
        layer='shell'
        profile(color,11,[[10,9],[19,8],[28,4],[26,-4],[20,-3],[11,4]])
        block(ink,0,0,27,12,12,5,1.15,.28)
        block(rubber,0,14,-21,6,2.3,42,.75)
        layer='charge'
        for(const [c,r,d] of [[ink,6.6,12],[rubber,5,13]]){
          part(new T.CylinderGeometry(r,r,d,10),c,0,1,-16,0,0,Math.PI/2)
        }
      }
    }
    layer=short?'action':'shell'
    if(id!==3 && id!==2 && id!==6 && id!==7){
      for(const s of [-1,1])block(ink,s*(side-1.6),14.7,short?4:8,2,4,5,.6)
    }
  }
  if(fps) {
    function sleeve(a,b) {
      const start = new T.Vector3(...a), delta = new T.Vector3(...b).sub(start)
      const dir = delta.clone().normalize()
      const q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),dir)
      function segment(c,d,h,r1,r2) {
        const p = start.clone().addScaledVector(dir,d+h*.5)
        part(new T.CylinderGeometry(r2,r1,h,10).applyQuaternion(q),c,p.x,p.y,p.z)
      }
      segment(rubber,0,delta.length(),6,10)
      segment(ink,3,6,7,8)
      segment(gear.shell,7,2,8.2,8.5)
      segment(gear.signal,8.6,.45,8.55,8.55)
      for(let i=0;i<3;i++)segment(steel,17+4*i,2.7,8+i*.3,8.3+i*.3)
    }
    layer='sleeve'
    sleeve([0,0,0],[22,-16,41])
    layer='shell'
    block(rubber,2,-2,3,12,13,13,3)
    block(ink,1,-2,9,10,9,3,1.3)
    for(const side of [-1,1]){
      block(steel,1+side*2,-1,10,3.8,5,2,.9,0,0,-side*.1)
      block(ink,1+side*2,-1,11,.6,3,.3,.14,0,0,-.36)
    }
    block(gear.signal,1,-3,11,2,.5,.4,.18)
    for(let i=0;i<4;i++)block(gear.shell,-2.6+i*2.7,2.2,9,2.5,2.6,2.2,.86)
    layer='glove'
    const z=short?-7:id===10?-26:-35
    sleeve([-6,-5,z],[-45,-22,37])
    block(ink,-4,-1,z,11,10,15,2.7)
    for(let i=0;i<4;i++) block(i===3?ink:rubber,2,-1,z-5+i*3.1,11,7,3.5,1.5,0,0,.2)
    block(rubber,-side-1,3,z,4,6,15,1.9,-.31)
    for(let i=0;i<2;i++)block(gear.shell,-side-1.25,5-i*.84,z-3+i*2.65,4,2,2.45,.82,-.31)
    block(gear.signal,-side-3,3,z+2,.65,.7,3,.29,-.31)
    block(rubber,-side-1.5,4,z+3,4,3,2,.7,-.31)
  }
  const model = new T.Group()
  for(const [name,batch] of Object.entries(batches)){
    if(!batch.length)continue
    const mat = new T.MeshStandardMaterial({vertexColors:true,metalness:.18,roughness:.48})
    const mesh = new T.Mesh(mergeGeometries(batch),mat)
    mesh.name=name
    mesh.castShadow=!fps
    mesh.receiveShadow=!fps
    model.add(mesh)
  }
  return {model,tip}
}

const buildWeapon=bindWeapons(sculpt)
export const createWeapon=bindGunEffects((index,firstPerson,variant)=>{
  const weapon=buildWeapon(index,firstPerson,variant)
  if(variant===2)finishSkin(weapon.root,index)
  if(index===5)return weapon
  const poseWeapon=weapon.update
  const updateBolt=bindBolt(weapon.root,index,firstPerson)
  weapon.update=(pose={},inspect=0)=>{
    poseWeapon(pose,inspect)
    updateBolt(pose)
    if(firstPerson){
      if(inspect>0)applyInspection(weapon.root,index,inspect)
      applyReloadPose(weapon.root,pose,index)
    }
  }
  return weapon
})
