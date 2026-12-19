import {gear} from './gear.js'
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { dancePose } from './emote.js'

const V = T.Vector3
const down = new V(0, -1, 0)
const fabric = new T.MeshStandardMaterial({vertexColors:true, roughness:.74})
const glass = new T.MeshStandardMaterial({color:0x172028, metalness:.45, roughness:.19})
const templates = new Map()

// Each rigid part is one draw call. Instances share their geometries.
function build(team,lowDetail) {
  const navy=0x252930, black=gear.rubber, blue=gear.fabric, grey=gear.padding
  const sand=gear.shell, main=team ? 0xf64b46 : 0x24d6ba
  const dark=team ? 0xad243b : 0x107b84, trim=gear.signal
  const root = new T.Group()
  const pieces = new Map()
  function joint(parent,name,x=0,y=0,z=0) {
    const node=new T.Group()
    node.name=name
    node.position.set(x,y,z)
    parent.add(node)
    pieces.set(node,[])
    return node
  }
  function part(node,color,geo,x,y,z,rx=0,ry=0,rz=0){
    if(geo.index) geo=geo.toNonIndexed()
    geo.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x,y,z)
    const rgb = new T.Color(color)
    const data=new T.BufferAttribute(new Float32Array(geo.attributes.position.count*3),3)
    for(let i=0;i<data.count;i++) data.setXYZ(i,rgb.r,rgb.g,rgb.b)
    geo.setAttribute('color',data)
    pieces.get(node).push(geo)
  }
  function pad(node,color,x,y,z,w,h,d,r=.015,...rotation) {
    part(node,color,r&&!lowDetail ? new RoundedBoxGeometry(w,h,d,1,r) : new T.BoxGeometry(w,h,d),x,y,z,...rotation)
  }
  function band(node,color,x,y,z,top,bottom,h,depth=1,...rotation) {
    part(node,color,new T.CylinderGeometry(top,bottom,h,lowDetail?7:12).scale(1,1,depth),x,y,z,...rotation)
  }
  const waist=joint(root,'waist')
  const chest=joint(waist,'chest',0,.394,0)
  const head=joint(chest,'head',0,.175,0)
  joint(chest,'socket',.106,.054,-.326)

  // Bib, utility belt and short jacket.
  pad(waist,navy,0,.001,0,.335,.188,.243,.073)
  band(waist,blue,0,.147,0,.158,.146,.258,.75)
  band(waist,black,0,.058,0,.195,.197,.075,.732)
  pad(waist,trim,0,.055,-.145,.093,.055,.024,.009)
  band(chest,main,0,-.038,0,.244,.157,.33,.648)
  band(chest,dark,0,-.168,0,.182,.171,.035,.681)
  pad(chest,main,0,.071,0,.46,.153,.279,.072)
  pad(chest,navy,0,-.013,-.13,.277,.228,.061,.03)
  pad(chest,blue,0,.025,-.163,.213,.115,.027,.013)
  pad(chest,main,0,.048,-.179,.115,.021,.009,.004)
  if(!lowDetail)for(let i=-1;i<=1;i++){
    pad(chest,black,i*.071,-.081,-.144,.066,.103,.057,.012)
    pad(chest,grey,i*.071,-.058,-.17,.064,.041,.018,.007)
  }
  band(chest,navy,0,.138,0,.145,.176,.088,.9)
  band(chest,trim,0,.175,0,.146,.15,.019,.89)

  // Compact spine pack with an inlaid double chevron.
  pad(chest,black,0,.002,.154,.274,.323,.119,.047)
  pad(chest,blue,0,.005,.203,.24,.271,.075,.03)
  pad(chest,navy,0,.01,.238,.197,.218,.019,.009)
  pad(chest,trim,0,-.113,.228,.105,.032,.027,.007)
  for(const s of [-1,1]) {
    pad(waist,blue,s*.179,.03,0,.066,.122,.113,.016)
    pad(waist,grey,s*.181,.063,0,.071,.047,.118,.009)
    pad(chest,navy,s*.144,.066,-.012,.067,.175,.277,.032,0,0,-s*.174)
    pad(chest,blue,s*.128,-.005,-.127,.059,.179,.038,.009,.138,0,-s*.105)
    pad(chest,trim,s*.129,.019,-.149,.056,.026,.008,.003,.138,0,-s*.105)
    for(let i=0;i<2;i++) pad(chest,i?main:sand,s*.036,.066-i*.059,.251,.096,.029,.009,.003,0,0,-s*.604)
    pad(chest,main,s*.119,-.048,.207,.022,.09,.036,.009)
  }

  // Split helmet shell, brow, respirator and ear guards.
  pad(head,black,0,.114,0,.293,.276,.29,.098)
  pad(head,sand,0,.163,.012,.316,.242,.326,.103)
  pad(head,navy,0,.245,.01,.112,.084,.257,.029)
  pad(head,main,0,.283,.01,.05,.011,.207,.005)
  pad(head,navy,0,.199,-.132,.314,.043,.157,.019)
  const visor=new T.Mesh(new RoundedBoxGeometry(.322,.132,.231,lowDetail?1:3,.064),glass)
  visor.position.set(0,.122,-.082)
  head.add(visor)
  pad(head,main,0,.197,-.101,.306,.028,.17,.014)
  pad(head,navy,0,.045,-.099,.233,.092,.153,.039)
  pad(head,blue,0,.044,-.175,.124,.086,.049,.021)
  if(!lowDetail)for(let i=-1;i<=1;i++)pad(head,black,0,.045+i*.018,-.199,.084,.009,.008,.003)
  pad(head,blue,0,.114,.154,.219,.087,.044,.02)
  pad(head,trim,0,.114,.178,.124,.021,.009,.004)
  for(const s of [-1,1]){
    pad(head,main,s*.071,.144,-.196,.092,.015,.011,.005,0,-s*.08,s*.115)
    band(head,navy,s*.154,.11,.015,.067,.067,.036,1,0,0,Math.PI/2)
    band(head,grey,s*.175,.11,.015,.043,.043,.012,1,0,0,Math.PI/2)
    pad(head,dark,s*.124,.203,.111,.025,.113,.059,.012,.57,0,s*.14)
    const arm=joint(chest,'arm'+s,s*.224,.054,0)
    const lower=joint(chest,'lower'+s)
    const palm=joint(chest,'palm'+s,.106-(s<0?.055:0),s>0?.054:.064,s>0?-.326:-.486)
    pad(arm,navy,0,-.134,0,.153,.393,.162,.076)
    pad(arm,main,0,-.054,0,.18,.224,.19,.076)
    band(arm,dark,0,-.141,0,.085,.081,.05,1.05)
    band(arm,sand,0,-.159,0,.084,.082,.021,1.05)
    pad(arm,blue,s*.08,-.061,0,.031,.121,.122,.015)
    pad(arm,main,s*.096,-.061,0,.011,.036,.089,.005)
    band(lower,blue,0,-.135,0,.081,.052,.316)
    band(lower,black,0,-.224,0,.07,.065,.071)
    band(lower,trim,0,-.203,0,.072,.072,.016)
    pad(palm,black,0,0,0,.106,.125,.12,.038)
    pad(palm,blue,s*.04,0,0,.037,.089,.092,.017)
    if(!lowDetail){
      for(let i=0;i<4;i++)pad(palm,sand,s*.052,.044-i*.029,-.034,.024,.026,.043,.01)
      pad(palm,grey,s*.058,0,.014,.014,.074,.046,.006)
      pad(palm,trim,s*.066,0,.019,.005,.033,.008,.002)
    }
    if(s>0){
      const gesture=joint(palm,'gesture')
      pad(gesture,black,-.023,.103,0,.047,.142,.054,.018)
      pad(gesture,black,-.085,.014,0,.106,.045,.054,.018)
      pad(gesture,main,-.023,.129,0,.049,.026,.056,.008)
      gesture.visible=false
    }

    const thigh=joint(waist,'thigh'+s,s*.101,0,0)
    const shin=joint(waist,'shin'+s)
    const shoe=joint(waist,'shoe'+s)
    band(thigh,navy,0,-.198,0,.114,.082,.438,1.095)
    band(thigh,black,0,-.22,0,.103,.101,.047,1.115)
    pad(thigh,blue,s*.088,-.192,.008,.062,.157,.139,.02)
    pad(thigh,trim,s*.119,-.158,.006,.008,.017,.091,.002)
    pad(shin,black,0,-.012,0,.154,.174,.165,.067)
    band(shin,navy,0,-.204,0,.087,.052,.406,1.09)
    pad(shin,grey,0,-.021,-.063,.132,.151,.093,.034)
    band(shin,main,0,-.251,0,.073,.067,.046,1.11)
    band(shin,sand,0,-.292,0,.069,.066,.016,1.11)
    pad(shoe,black,0,-.026,-.036,.15,.13,.256,.052)
    pad(shoe,grey,0,-.073,-.044,.155,.05,.284,.024)
    pad(shoe,dark,0,-.047,.062,.149,.046,.078,.018)
    pad(shoe,trim,0,.004,.078,.043,.072,.021,.006)
    pad(shoe,main,0,.003,-.094,.144,.024,.061,.009,.36)
  }
  for(const [bone,parts] of pieces) if(parts.length) bone.add(new T.Mesh(mergeGeometries(parts),fabric))
  root.traverse(node=>{if(node.isMesh) node.receiveShadow=node.castShadow=true})
  return root
}

// One cycle from touchdown through toe-off, heel recovery, knee lift and return.
// Phase, fore/aft distance, height above rest, shoe pitch and their phase tangents.
const walkKeys=[
  [0,    .39,.022,.21, -1.6,-.38,-3],
  [.08,  .262,0,0,     -1.6,0,0],
  [.44, -.314,0,0,     -1.6,0,0],
  [.55, -.46,.063,-.41, -.65,1,-4],
  [.63, -.48,.13,-.78,  0,.3,0],
  [.77, -.04,.115,-.34, 4,-.54,4],
  [.94,  .448,.046,.24, 0,-.3,0],
  [1,    .39,.022,.21, -1.6,-.38,-3]
]
const jogKeys=[
  [0,    .354,0,.06,   -2.94,0,-1.5],
  [.07,  .148,0,0,     -2.94,0,0],
  [.25, -.381,0,0,     -2.94,0,0],
  [.32, -.535,.136,-.83,-1.3,2.4,-8],
  [.4,  -.58,.31,-1.19,0,1.68, -3],
  [.53, -.41,.418,-1.14, 3,0,2],
  [.72,  .116,.235,-.32, 2.4,-.68,5],
  [.9,   .515,.113,.18, 0,-1.45,0],
  [1,    .354,0,.06,   -2.94,0,-1.5]
]
const sprintKeys=[
  [0,    .31,0,0,         -3.76,0,0],
  [.19, -.404,0,0,        -3.76,0,0],
  [.25, -.59,.116,-.87,   -2,2.1,-9],
  [.33, -.665,.30,-1.24,  0,2.45,-2],
  [.5,  -.435,.50,-1.23,   2.8,0,1.3],
  [.68,  .018,.407,-.75,   2.35,-.68,5],
  [.81,  .36,.29,-.13,     2.6,-1.6,3],
  [.9,   .515,.166,.14,    0,-2.3,0],
  [1,    .31,0,0,         -3.76,0,0]
]
function footPath(footKeys,t,out){
  let i=1
  while(footKeys[i][0]<t)i++
  const a=footKeys[i-1],b=footKeys[i],h=b[0]-a[0],u=(t-a[0])/h
  const mix=u*u*(3-2*u),m0=h*u*(1-u)**2,m1=h*u*u*(u-1)
  for(let j=1;j<=3;j++)out[j]=a[j]+(b[j]-a[j])*mix+a[j+3]*m0+b[j+3]*m1
}

export function createAvatar(team=0,lowDetail=false) {
  const walkPath=[],runPath=[],fastPath=[]
  const key=team+':'+lowDetail
  if(!templates.has(key)) templates.set(key,build(team,lowDetail))
  const root=templates.get(key).clone()
  const bone=name=>root.getObjectByName(name)
  const waist=bone('waist'), chest=bone('chest'), head=bone('head'), socket=bone('socket')
  const gesture=bone('gesture')
  // Capture only the body before any equipment is attached to the socket.
  const hitMeshes=[]
  root.traverse(node=>{if(node.isMesh)hitMeshes.push(node)})
  const sides=[-1,1].map(s=>({
    s, arm:bone('arm'+s), lower:bone('lower'+s), palm:bone('palm'+s),
    thigh:bone('thigh'+s), shin:bone('shin'+s), shoe:bone('shoe'+s)
  }))
  const direction=new V(), bend=new V(), tucked=new V()
  // Solve the joint in the plane specified by the elbow/knee hint.
  function solve(a,b,end,length,x,y,z){
    direction.subVectors(end,a.position)
    const span=direction.length()
    direction.normalize()
    bend.set(x,y,z)
    bend.addScaledVector(direction,-bend.dot(direction)).normalize()
    const offset=Math.sqrt(Math.max(.0009,length*length-span*span*.25))
    b.position.lerpVectors(a.position,end,.5).addScaledVector(bend,offset)
    a.quaternion.setFromUnitVectors(down,direction.subVectors(b.position,a.position).normalize())
    b.quaternion.setFromUnitVectors(down,direction.subVectors(end,b.position).normalize())
    a.scale.y=b.scale.y=Math.sqrt(span*span*.25+offset*offset)/length
  }
  let phase=0, clock=0, skid=0, low=0, air=0, run=0, jog=0, sprint=0
  let lateral=0,longitudinal=0,quiet=0,compression=0
  let ready=0,driveLag=0
  let groundedLast=true, descent=0, impact=0, landingAge=1, lead=1
  const smooth=T.MathUtils.smoothstep
  function update({dt=0,speed=0,grounded=true,slide=false,sneak=false,pitch=0,fire=0,
    strafe=0,forward=speed,vertical=0,reload=0,draw=1,aim=0,land=0,silent=false,mantle=0,index,emoteTime}={}){
    clock+=dt
    if(!grounded && groundedLast) lead=Math.sin(phase)<0?-1:1
    if(grounded && !groundedLast){
      impact=smooth(-descent,1,8)
      landingAge=0
    }
    groundedLast=grounded
    descent=vertical
    landingAge+=dt
    const damp=(value,target,rate=16)=>T.MathUtils.damp(value,target,rate,dt)
    compression=damp(compression,land,land>compression?28:12)
    const settle=Math.max(compression,impact*Math.sin(Math.PI*Math.min(1,landingAge/.24))**2)
    // Lift, plant the leading leg, then drive the hips forward over the ledge.
    const climb=smooth(mantle,0,.24)*(1-smooth(mantle,.64,1))
    const pull=smooth(mantle,.12,.58)
    const plant=smooth(mantle,0,.18)*(1-smooth(mantle,.51,.86))
    quiet=damp(quiet,+silent)
    skid=damp(skid,+!!slide,22)
    low=damp(low,+(!!sneak&&!slide),22)
    air=damp(air,+(!grounded&&!mantle),grounded?36:20)
    const strideWeight=(1-air)*(1-skid)*(1-climb)
    run=damp(run,Math.min(1,speed/1.6))
    jog=damp(jog,smooth(speed,2.85,4.9)*(1-low)*(1-quiet))
    sprint=damp(sprint,smooth(speed,5.4,8.4)*(1-low)*(1-quiet)*(1-aim)*strideWeight,aim>0?24:16)
    const stride=run*strideWeight
    const cadence=5+Math.min(speed,9)*1.12+1.85*(1-jog)
    const cycleDistance=2*Math.PI*Math.min(speed,9)/cadence
    phase+=dt*cadence*stride
    phase%=2*Math.PI
    const wave=Math.sin(phase), bounce=Math.cos(phase*2)
    // Filter the direction before it reaches the feet. A reversal passes through
    // a short neutral stance instead of swapping the feet in a single frame.
    const norm=Math.max(1.6,Math.hypot(strafe,forward))
    lateral=damp(lateral,strafe/norm,19)
    longitudinal=damp(longitudinal,forward/norm,19)
    const dx=lateral,dz=-longitudinal
    const bank=(strafe/norm-lateral)*stride
    const drive=stride*sprint
    const dip=smooth(reload,0,.24)*(1-smooth(reload,.7,1))
    // Keep the shoulders raised between impulses. The wrists settle first.
    ready=damp(ready,Math.min(1,fire*4),fire>0?21:8)
    const relaxed=(1-aim)*(1-dip)*(1-ready)
    driveLag=damp(driveLag,drive*Math.max(0,longitudinal),21)
    const pump=(driveLag+.38*(jog-sprint)*stride*Math.max(0,longitudinal))*relaxed*(1-air)*(1-skid)*(1-climb)
    const rest=(1-run)*(1-skid)*(1-air)*(1-climb)*relaxed
    const breath=Math.sin(clock*2.35)*rest
    const shift=Math.sin(clock*1.14)*rest
    const support=-Math.cos(phase-.16)*stride*(1-.65*low)*(1-.35*quiet)
    const armBeat=Math.sin(phase-.24)
    const reachBack=smooth(draw,0,.24)*(1-smooth(draw,.32,.82))*(1-climb)
    const twist=-.11*armBeat*pump-.05*wave*stride*relaxed+.16*aim+.1*climb-.08*bank-.29*reachBack
    const lean=(.08*stride+.21*drive*(1-.65*aim))*longitudinal+.25*low+.14*air+.19*settle-.16*skid+.39*climb+.065*quiet
    waist.position.x=.019*shift+support*(.026-.017*jog)
    waist.position.y=.944-.47*skid-.53*low-.16*settle-.26*climb*pull+
      stride*(1-low)*(-.073-.017*jog+.026*bounce*(1-jog)*(1-.7*quiet)-(.036*jog+.013*sprint)*bounce)+
      .018*stride*low*bounce+.003*breath
    chest.position.set(dx*.05*stride+.035*bank,.394-.045*lean+.006*breath,-.28*lean+.035*skid+.026*fire)
    const roll=-.12*stride*dx-.09*bank+.045*wave*stride*(1-.85*aim)+.027*support+.024*shift
    chest.rotation.set(pitch*.8*(1-climb)-lean+fire*.043+.014*breath,twist+.028*shift,roll)
    head.rotation.set(pitch*.17+lean*.73-.17*dip-.08*aim-.012*breath,-twist*.84-.024*shift,-.16*aim-.58*roll)
    // The handheld model follows the right wrist while the other arm can swing freely.
    const lowerWeight=relaxed*(1-skid)*(1-air)*(1-.55*low)
    // Keep the forward reach, but shorten the backswing as the torso twists at sprint speed.
    const wristSwing=-.08+(.245-.15*sprint)*(1+armBeat)
    socket.position.set(.106+.085*lowerWeight+.075*pump-.028*dip+.022*aim,
      .054-.247*lowerWeight+.078*aim+.052*dip-.045*air+.085*armBeat*pump+.009*breath-.013*settle,
      -.326+.084*lowerWeight+wristSwing*pump+.035*dip)
    socket.rotation.set(-.58*lowerWeight+.39*pump+.26*dip+aim*lean,
      .61*lowerWeight-.66*pump+.51*dip-twist*aim,-.47*dip-.19*lowerWeight+.058*armBeat*pump)
    socket.position.lerp(tucked.set(.32,-.28,-.11),climb)
    socket.rotation.x-=.33*climb
    socket.rotation.y-=.53*climb
    // Reach behind the shoulder, clear the head, then catch with the free hand.
    const release=smooth(draw,0,.16)*(1-smooth(draw,.57,.94))*(1-climb)
    if(draw<1){
      const grab=smooth(draw,0,.26)*(1-smooth(draw,.53,.94))*(1-climb)
      const arc=smooth(draw,.22,.71)
      const high=Math.sin(Math.PI*arc)
      socket.position.lerp(tucked.set(.296+.11*high,.18+.18*high-.12*arc,.218-.62*arc),grab)
      socket.position.x+=.145*Math.sin(Math.PI*Math.min(1,draw/.26))**2*(1-climb)
      socket.rotation.x+=(2.72-2.65*arc-socket.rotation.x)*grab
      socket.rotation.y+=(-.22-socket.rotation.y)*grab
      socket.rotation.z+=(.24-.49*arc-socket.rotation.z)*grab
    }
    for(const {s,arm,lower,palm,thigh,shin,shoe} of sides) {
      // Match the stance velocity to ground speed even as cadence changes.
      const cycle=phase/(2*Math.PI)+(s>0?.5:0)
      footPath(walkKeys,(cycle+.25)%1,walkPath)
      footPath(jogKeys,(cycle+.14)%1,runPath)
      footPath(sprintKeys,(cycle+.11)%1,fastPath)
      const walk=stride*(1-jog),trot=stride*(jog-sprint)
      const travel=cycleDistance*(walk*walkPath[1]/1.6+trot*runPath[1]/2.94+drive*fastPath[1]/3.76)
      const lift=(walk*walkPath[2]+trot*runPath[2]+drive*fastPath[2])*(1-.38*low)*(1-.28*quiet)
      const toe=(walk*walkPath[3]+trot*runPath[3]+drive*fastPath[3])*(1-.48*low)*(1-.36*quiet)
      // Narrow the track on forward runs without losing the full side step when strafing.
      const track=jog*stride*Math.abs(longitudinal)
      const sideStep=travel*dx*(1-.65*track)
      // Let the hips lead the advancing knee while the shoulders counter-rotate.
      thigh.position.z=-s*.036*wave*stride*longitudinal
      thigh.position.y=-s*.014*support
      shoe.position.set(s*(.154+.037*low-.063*track)+sideStep*(sideStep*s<0?.16:.68)-waist.position.x,.098-waist.position.y+lift,
        s*(.052*(1-stride)+.09*low)+travel*dz)
      const leadFoot=s===lead
      const tuck=smooth(vertical,-8,-1)
      const rise=smooth(vertical,0,8)
      shoe.position.lerp(tucked.set(s*.16,-.76+(leadFoot?.4:.25)*tuck-.085*rise,
        leadFoot?-.18-.14*tuck:.1+.22*tuck+.1*rise),air)
      shoe.position.lerp(tucked.set(s*.18,(s>0?.121:.098)-waist.position.y,s>0?-.695:-.204),skid)
      shoe.position.lerp(tucked.set(s*.19,leadFoot?-.35-.18*pull:-.76,leadFoot?-.18-.27*pull:.32),climb)
      shoe.rotation.set(toe*longitudinal-(leadFoot?.22:.78)*air+.36*skid*Number(s>0)-(leadFoot?.1:.71)*climb,-s*(.115-.1*track),0,'XYZ')
      solve(thigh,shin,shoe.position,.43,s*(.17-.15*track+skid*.52+low*.37),.14,-1)
      if(s>0||index===8){
        palm.position.copy(socket.position)
        if(s<0)palm.position.add(tucked.set(-.25,0,0).applyEuler(socket.rotation))
        palm.rotation.copy(socket.rotation)
      } else {
        // Keep the free hand clear of the bayonet during the swing.
        if(index===5)palm.position.set(-.215,.024,-.319)
        else palm.position.set(-.055,.01,-.16).applyEuler(socket.rotation).add(socket.position)
        palm.position.lerp(tucked.set(-.241,-.102+.211*armBeat,-.156-.315*armBeat),pump)
        palm.position.lerp(tucked.set(-.37,-.13,-.28),air*(1-aim))
        const reach=smooth(reload,.04,.32)*(1-smooth(reload,.67,.95))
        const sweep=smooth(reload,.32,.49)*(1-smooth(reload,.49,.67))
        palm.position.lerp(tucked.set(-.095-.1*sweep,.055-.26*sweep,-.398+.1*sweep),reach)
        palm.position.lerp(tucked.set(-.275,-.07-.38*pull,-.51+.24*pull),plant)
        palm.position.lerp(tucked.set(-.31,-.16+.2*draw,-.32),release)
        const hold=(1-pump)*(1-plant)*(1-air)*(1-reach)*(1-release)
        palm.rotation.set(-.8*plant+.32*armBeat*pump+.48*reach+.45*socket.rotation.x*hold,
          .42*socket.rotation.y*hold-.32*sweep,.54*socket.rotation.z*hold-.26*pump-.37*reach)
      }
      const shoulder=s>0?aim:0
      const elbow=s>0?reachBack*smooth(draw,.18,.36):0
      const swing=index===8?0:Math.min(1,pump*(s>0?1.8:1))*(1-release)
      solve(arm,lower,palm.position,.298,s*(.54-.45*swing)+.74*shoulder+.85*elbow,-1+.52*shoulder+.83*elbow,.44+.52*swing)
    }
    const dance=emoteTime>0&&emoteTime<8?dancePose(emoteTime,waist,chest,head,sides,solve):0
    socket.visible=dance<.05&&draw>=.21
    gesture.visible=dance>.6
  }
  update({})
  return {root,socket,update,hitMeshes}
}
