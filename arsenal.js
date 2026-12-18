import {gear} from './gear.js'
import {reloadOffsets} from './weapon-sounds.js'
import {famas,magnum,double} from './weapon-models.js'
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { palettes } from './variants.js'
import {createBayonet} from './bayonet.js'
import {catalog,knife} from './gameplay.js'

const ink=0x20232a, rubber=0x343941, steel=0x525a63
const cache = new Map()

function sculpt(id,fps,variant) {
  const batches={shell:[],charge:[],glove:[],sleeve:[],action:[]}
  let layer='shell'
  const color=palettes[id][variant?1:0]
  const short=id===0||id===8||id===9||id===11
  const side=[4.5,5,6.4,5,7,null,5.5,5,4.5,4.5,5.5,6.6,7][id]
  const tip=[-34,-77,-63,-97,-54,null,-46,-88,-30,-25,-52,-36,-54][id]
  function part(g,c,x,y,z,ax=0,ay=0,az=0) {
    if(g.index)g=g.toNonIndexed()
    g.rotateX(ax).rotateY(ay).rotateZ(az).translate(x,y,z)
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
      if(fps)layer='action'
      profile(color,9,[[tip,7],[tip,12],[tip+2,13],[6,13],[8,11],[8,7]])
      block(ink,0,10,tip,6,4,2)
      block(ink,0,9,6,9.5,4,5)
      layer='shell'
      block(ink,0,2,-16,7,6,8,1)
      block(steel,0,-1,-16,7.8,2,9)
      layer='charge'
      block(ink,0,-5,2,6,10,6,.5,-.23)
      block(id===8?rubber:ink,0,-10,2,8,3,10)
    }else if(short){
      profile(rubber,8,[[-31,8],[-29,4],[-14,4],[-10,1],[4,1],[9,7]])
      if(fps)layer='action'
      profile(color,9,[[-34,8],[-31,14],[5,14],[9,11],[9,8]])
      block(ink,0,10,-32.8,7.3,5,3.8,.9)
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
        if(fps)layer='action'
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
    layer=short&&fps?'action':'shell'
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

function sparkBurst() {
  const batch=new T.InstancedMesh(new T.OctahedronGeometry(),new T.MeshBasicMaterial(),9)
  const spark=new T.Object3D(),color=new T.Color()
  for(let i=0;i<9;i++){
    const length=i===0?21:i%2?15:10
    const width=i===0?7:i%2?2:3
    spark.position.set(0,0,0)
    spark.scale.set(width,width,length)
    spark.rotation.set(i===0?0:1.04,0,i*Math.PI/4,'ZXY')
    spark.translateZ(-length*.7)
    spark.updateMatrix()
    batch.setMatrixAt(i,spark.matrix)
    batch.setColorAt(i,color.setHex(i%2?0xff9d19:0xfffbc3))
  }
  return batch
}

// A single instanced fan of short-lived embers. This is purely a view effect.
function scatterFlash(root,tip,count) {
  const streaks=new T.InstancedMesh(new T.OctahedronGeometry(),
    new T.MeshBasicMaterial({transparent:true,depthWrite:false}),count)
  streaks.name='scatterFlash'
  streaks.frustumCulled=false
  root.add(streaks)
  const streak=new T.Object3D()
  const rays=Array.from({length:streaks.count},(_,i)=>{
    const theta=i*2.4
    const radius=.08+.15*Math.sqrt(i/Math.max(1,count-1))
    streaks.setColorAt(i,new T.Color(i%3?0xffbe55:0xfff7ce))
    return new T.Vector3(Math.cos(theta)*radius,Math.sin(theta)*radius,-1).normalize()
  })
  const forward=new T.Vector3(0,0,-1)
  return (elapsed,kick)=>{
    streaks.visible=elapsed<.84
    if(!streaks.visible)return
    streaks.material.opacity=1-T.MathUtils.smoothstep(elapsed,.25,.84)
    streaks.position.set(0,9,tip)
    streaks.rotation.x=-.14*kick
    rays.forEach((dir,i)=>{
      streak.position.copy(dir).multiplyScalar(23+elapsed*(230+17*(i%5)))
      streak.quaternion.setFromUnitVectors(forward,dir)
      streak.scale.set(2.4,2.4,11+3*(i%4))
      streak.updateMatrix()
      streaks.setMatrixAt(i,streak.matrix)
    })
    streaks.instanceMatrix.needsUpdate=true
  }
}

const reduceFX=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')
// Shared radial alpha texture. Each weapon reuses one short-lived muzzle wisp.
let haze
function muzzleSmoke(){
  if(!haze){
    const rgba=new Uint8Array(32*32*4)
    for(let i=0;i<1024;i++){
      const radius=Math.hypot(i%32-15.5,Math.floor(i/32)-15.5)/16
      rgba.set([210,216,224,Math.round(255*Math.max(0,1-radius)**2)],4*i)
    }
    haze=new T.DataTexture(rgba,32,32)
    haze.magFilter=T.LinearFilter
    haze.needsUpdate=true
  }
  const sprite=new T.Sprite(new T.SpriteMaterial({map:haze,depthWrite:false,transparent:true}))
  sprite.visible=false
  return sprite
}

export function createWeapon(index, firstPerson, variant=0) {
  if(index===knife)return createBayonet(firstPerson)
  if(index===8)return createDual(firstPerson,variant)
  return createSingle(index,firstPerson,variant)
}

function createDual(firstPerson,variant){
  const root=new T.Group()
  const right=createSingle(8,firstPerson,variant)
  const left=createSingle(8,firstPerson,variant)
  root.add(right.root,left.root)
  left.root.scale.x*=-1
  if(!firstPerson)left.root.position.x=-.25
  const hands=[right,left]
  function update(state={},inspect=0){
    const rightShot=state.rightShot??true
    const pose={...state}
    // Keep the barrels apart while focusing and cycle only the firing slide.
    if(firstPerson)pose.aim=(state.aim||0)*.32
    for(const hand of hands){
      pose.fire=(hand===right)===rightShot?state.fire:0
      hand.update(pose,inspect)
      if(firstPerson){
        hand.root.position.x+=.048
        if(hand===left){
          hand.root.position.x*=-1
          hand.root.rotation.y*=-1
          hand.root.rotation.z*=-1
        }
      }
    }
  }
  update()
  return {root,update}
}

function createSingle(index,firstPerson,variant){
  const short=index===0||index===8||index===9||index===11
  const key = index + ':' + firstPerson + ':' + variant
  if(!cache.has(key)) cache.set(key,sculpt(index,firstPerson,variant))
  const {model,tip} = cache.get(key)
  const root = model.clone()
  const build=[famas,magnum,double][index-10]
  let animate
  if(build){
    const body=new T.Group()
    body.rotation.y=-Math.PI/2
    animate=build(body,palettes[index][variant?1:0])
    body.traverse(child=>{
      if(child.isMesh)child.castShadow=child.receiveShadow=!firstPerson
    })
    root.add(body)
  }
  const action=root.getObjectByName('action')
  const pump=firstPerson&&index===4
  const scatter=pump?scatterFlash(root,tip,catalog[index].pulses):null
  let shotAt=-Infinity
  const flash = sparkBurst()
  const wisp=muzzleSmoke()
  root.add(flash,wisp)
  flash.position.set(0,9,tip)
  root.scale.setScalar(firstPerson?.0063:.008)
  let phase=0, lean=0, sprint=0, low=0, float=0
  let drift=0, carry=0, quiet=0, compression=0, stride=0
  let ready=0, handSpeed=0, follow=0, swayLag=0, brakeLag=0
  const handAnchor=new T.Vector3(-4,-1,short?-7:index===10?-26:-35)
  const contact=new T.Vector3(), pivot=new T.Vector3(), inverse=new T.Quaternion()
  const glove=root.getObjectByName('glove')
  const sleeve=root.getObjectByName('sleeve')
  const forearm=new T.Vector3(22,-16,41).normalize()
  const elbow=new T.Vector3(.39,-.76,.52).normalize()
  const charge=root.getObjectByName('charge')
  const echo=charge?.clone()
  if(echo){
    echo.material=charge.material.clone()
    echo.material.transparent=true
    echo.material.depthWrite=false
    root.add(echo)
  }
  const [start,catchAt,chargeAt,end,dx,dy,ax,az]=[
    [.22,.43,.60,.75,17,17,.46,0],[.24,.49,.64,.78,22,26,-.36,.4],
    [.26,.50,.68,.82,32,12,0,-.78],[.22,.5,.72,.86,23,19,.6,.35],
    [.19,.4,.64,.79,30,16,-.25,-1.45],null,
    [.19,.41,.58,.74,19,28,-.16,.24],[.23,.48,.68,.81,26,22,-.31,.27],
    [.19,.42,.63,.79,6,26,-.18,.1],[.18,.4,.57,.72,12,23,-.2,.23],
    [.1,.35,.57,.87,10,19,0,0],[.1,.37,.64,.85,12,11,0,0],[.12,.4,.64,.83,9,15,0,0]
  ][index]
  const smooth=T.MathUtils.smoothstep
  const [weight,twist]=[[1.04,.018],[.78,-.026],[.9,.022],[1.24,-.016],[1.16,.031],null,[.6,-.019],[1.12,.021],[.77,-.03],[.68,.016],[.78,-.017],[1.16,.031],[1.4,-.038]][index]
  function update({dt=0,time=0,speed=0,fire=0,rightShot=true,aim=0,reload=0,slide=false,sneak=false,grounded=true,vertical=0,
    strafe=0,forward=0,silent=false,land=0,mantle=0,draw=1},inspect=0) {
    // A short impulse, delayed wrist rotation and a small return past rest.
    // Evaluate from animation progress so switching models cannot retain velocity.
    const elapsed=1-fire
    const settle=smooth(elapsed,.32,.66)*(1-smooth(elapsed,.66,1))
    const kick=(fire*fire-.15*settle)*weight
    const roll=smooth(elapsed,0,.2)*(1-smooth(elapsed,.2,.77))
    const dip=smooth(reload,0,.24)*(1-smooth(reload,.7,1))
    const pulse=smooth(reload,catchAt,chargeAt)*(1-smooth(reload,chargeAt,end))
    const returnPath=1-smooth(reload,catchAt-.045,chargeAt)
    if(animate){
      const offset=reloadOffsets[index-10]
      const angle=Math.PI/3*smooth(elapsed,0,.42)
      animate(offset+reload*catalog[index].reload,angle)
    }else{
      const release=smooth(reload,start,catchAt+.09)
      // Two separate animated energy cells. The old one tumbles into a fading echo.
      echo.visible=release>0&&release<1
      echo.rotation.set(-release*.68,release*.55,release*1.6)
      echo.position.set(-release*18,-release*39,release*8)
      echo.material.opacity=1-release**3
      const incoming=reload>start
      charge.visible=!incoming||reload>=catchAt-.045
      const arc=incoming?returnPath:0
      charge.position.set(-arc*dx,-arc*dy,arc*7)
      charge.rotation.set(arc*ax,0,arc*az)
    }
    // The short flash leaves room to see the next shot while aiming.
    flash.visible=fire>.62
    if(index===12)flash.position.x=rightShot?-3.6:3.6
    const smoke=smooth(elapsed,.12,.43)*(1-smooth(elapsed,.43,1))
    wisp.visible=!reduceFX?.matches&&smoke>.01&&!reload&&draw>.9
    if(wisp.visible){
      wisp.material.opacity=smoke*(firstPerson?.21:.28)*(1-.75*aim)
      wisp.position.set(flash.position.x+2*Math.sin(time*8),10+elapsed*18,tip-elapsed*16)
      wisp.scale.setScalar(12+elapsed*33)
    }
    if(flash.visible) {
      const size=firstPerson?(pump||index===12?1.55:short?1.28:index===3?1.35:1):1
      flash.scale.setScalar((fire-.62)*2.65*size*(1-.28*aim))
      flash.rotation.z=time*69
    }
    if(!firstPerson) {
      root.rotation.x=.19*kick+.1*pulse
      return
    }
    // Let the follow-through outlast the short network fire pulse.
    if(fire===1)shotAt=time
    if(draw<1||reload||mantle||time<shotAt)shotAt=-Infinity
    const age=time-shotAt
    const pull=pump?smooth(age,.14,.29)*(1-smooth(age,.33,.46)):0
    const lock=pump?smooth(age,.42,.46)*(1-smooth(age,.46,.56)):0
    if(pump){
      action.position.z=9*pull
      scatter(elapsed,kick)
    }else if(short&&action){
      action.position.z=5*(1-smooth(elapsed,.15,.68))
    }
    const damp=T.MathUtils.damp
    const climb=smooth(mantle,0,.22)*(1-smooth(mantle,.68,1))
    stride=damp(stride,grounded&&!slide?Math.min(speed/2.5,1):0,18,dt)
    phase=(phase+dt*(5+Math.min(speed,9)*1.12)*stride)%(Math.PI*2)
    quiet=damp(quiet,+silent,17,dt)
    lean=damp(lean,+slide,14,dt)
    low=damp(low,+(sneak&&!slide),sneak?16:12,dt)
    float=damp(float,grounded?0:T.MathUtils.clamp(vertical/9,-1,1),12,dt)
    const runWeight=grounded&&!slide&&!sneak&&!silent?smooth(speed,5.4,8.4):0
    sprint=damp(sprint,runWeight*(1-aim),aim>0?24:14,dt)
    compression=damp(compression,land,land>compression?28:12,dt)
    // Let the hands trail changes of direction, then settle without moving the reticle.
    const lateral=strafe/8.6, longitudinal=forward/8.6
    drift=damp(drift,lateral,10/weight,dt)
    carry=damp(carry,longitudinal,10/weight,dt)
    swayLag=damp(swayLag,.45*drift-lateral,28,dt)
    brakeLag=damp(brakeLag,carry-longitudinal,28,dt)
    const sway=swayLag*(1-aim)*(1-dip)
    const brake=brakeLag*(1-aim)*(1-dip)
    const reach=smooth(reload,.04,.32)*(1-smooth(reload,.67,.95))
    const sweep=smooth(reload,start,catchAt)*returnPath
    glove.position.set(-8*reach-dx*sweep,-9*reach-dy*sweep+3*pulse,(short?-10:18)*reach+5*sweep)
    glove.position.z+=9*pull
    if(index===10)glove.position.z+=26*reach
    if(index===12)glove.position.y-=12*reach
    glove.rotation.set(0,0,.12*reach-.27*sweep)
    glove.visible=index!==8
    sleeve.position.set(3,-6,5)
    sleeve.quaternion.identity()
    handSpeed=damp(handSpeed,Math.min(speed*.12,1),15,dt)
    const walk=stride*handSpeed*(1-.9*aim)*(1-lean)*(1-.64*low)*(1-dip)*(1-.72*quiet)
    const step=Math.sin(phase)
    const relax=1-aim
    ready=damp(ready,Math.min(1,fire*4),fire>0?21:8,dt)
    const drive=sprint*relax*(1-dip)*(1-ready)
    const rest=(1-stride)*relax*(1-dip)*(1-climb)*(1-lean)*(1-ready)
    const breath=Math.sin(time*2.35)*rest
    // Let the wrists absorb the step slightly after the shoulders move.
    const beat=walk*Math.cos(phase*2-.45)
    follow=damp(follow,beat*.048-compression*.15-float*.085,17,dt)
    const height=index===10?.152:index===3?.19:index===7?.16:index===6?.119:index===4?.13:index===2?.114:.111
    root.position.set(
      .178*relax+.016*step*walk-.058*dip+.022*lean+.028*step*drive+.026*sway+.045*climb+.003*Math.sin(time*1.14)*rest,
      -height-(.219-height)*relax+.011*Math.cos(2*phase)*walk+.003*breath+.044*dip+.014*kick
        +drive*(.014*Math.cos(2*phase)-.026)-.026*float+.011*pulse-.049*compression*(1-.82*aim)-.15*climb,
      -.374+.049*kick*(1-.28*aim)-.020*aim-.018*walk-.03*dip+.02*drive*step-.037*brake+.034*climb
    )
    root.rotation.set(
      .065*relax+.014*walk*step+kick*(short?.194:.088)+.16*dip+.1*pulse-.11*drive-.07*float-.09*compression*relax-.28*climb+.04*brake,
      .128*relax+.025*step*walk+.41*dip+.58*drive+.032*sway-.17*climb,
      -.055*relax-.036*walk*step-.54*dip-.33*lean+.035*kick-.32*drive-.09*low*relax+.075*sway-.19*climb
    )
    // Smooth draw arc with a small catch before the hand returns to rest.
    if(pump||short||index===3||index===7){
      const tail=smooth(age,0,.058)*(1-smooth(age,.058,short?.22:.29))
      const lift=(pump?.106:short?.075:.068)*(kick+tail)*(1-.48*aim)
      root.rotation.x+=lift-.065*pull+.026*lock
      root.rotation.z+=(pump?-.13*pull:.035*tail)*relax
      root.position.z+=.028*(kick+tail)+.022*pull-.012*lock
    }
    const raising=1-smooth(draw,0,.84)
    const catchWeight=smooth(draw,.5,.82)*(1-smooth(draw,.82,1))
    root.position.x+=.028*Math.sin(Math.PI*draw)**2
    root.position.y+=.009*catchWeight*weight
    root.rotation.z+=twist*(roll-.28*settle)*(1-.7*aim)
    root.rotation.x+=.015*catchWeight+.005*breath+.42*follow*relax
    root.rotation.z+=.015*Math.sin(phase-.45)*walk+.007*Math.sin(time*2.35-.74)*rest
    root.position.y-=.32*raising
    root.rotation.z-=.52*raising
    // Roll about the supporting palm. The cuff trails the motion without
    // sliding the fingers along the held model or changing reload placement.
    const flex=(1-reach)*(1-dip)*(1-climb)*(1-raising)
    pivot.copy(handAnchor).applyQuaternion(glove.quaternion)
    glove.rotation.x=flex*(follow+.018*breath+.065*step*drive)
    glove.rotation.y=flex*(.085*sway-.044*step*walk)
    glove.position.add(pivot).sub(contact.copy(handAnchor).applyQuaternion(glove.quaternion))
    if(inspect>0){
      // Local view only. Lift to profile, turn the top into the light, settle back.
      const release=smooth(inspect,0,.24)*(1-smooth(inspect,2.56,2.8))
      const lift=smooth(inspect,.15,.57)*(1-smooth(inspect,2.17,2.65))
      const turn=smooth(inspect,.73,1.56)*(1-smooth(inspect,1.84,2.45))
      const arc=Math.sin(inspect*Math.PI/2.8)
      const mix=T.MathUtils.lerp
      root.position.x=mix(root.position.x,(short?.047:.079)-.038*turn,lift)
      root.position.y=mix(root.position.y,-.093+.024*arc-.027*turn,lift)
      root.position.z=mix(root.position.z,(short?-.36:-.52)+.052*turn,lift)
      root.rotation.x=mix(root.rotation.x,.18+.12*turn,lift)
      root.rotation.y=mix(root.rotation.y,1.18-.53*turn+.055*arc,lift)
      root.rotation.z=mix(root.rotation.z,-.26+.89*turn,lift)
      // Lower the support hand in camera space before rotating the held model.
      inverse.copy(root.quaternion).invert()
      glove.visible=index!==8&&release<1
      glove.position.add(contact.set(-36,-110,18).applyQuaternion(inverse).multiplyScalar(release))
      // Pivot at the wrist so the right forearm continues off the lower edge.
      contact.copy(elbow).applyQuaternion(inverse)
      pivot.copy(forearm).lerp(contact,lift).normalize()
      sleeve.quaternion.setFromUnitVectors(forearm,pivot)
    }
    // The free hand stays planted as the body rises. Blend around the palm,
    // not the grip origin, so short and long models follow the same path.
    const plant=smooth(mantle,0,.2)*(1-smooth(mantle,.57,.97))
    if(plant>0){
      const pull=smooth(mantle,.2,.85)
      inverse.copy(root.quaternion).invert()
      contact.set(-.21,-.105-.19*pull,-.55+.21*pull)
        .sub(root.position).applyQuaternion(inverse).divideScalar(root.scale.x)
      pivot.copy(handAnchor).applyQuaternion(glove.quaternion).add(glove.position).lerp(contact,plant)
      glove.quaternion.slerp(inverse,plant)
      glove.position.copy(pivot).sub(contact.copy(handAnchor).applyQuaternion(glove.quaternion))
    }
  }
  update({})
  return {root,update}
}


