import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { dancePose } from './emote.js'

const V = T.Vector3
const down = new V(0, -1, 0)
const fabric = new T.MeshStandardMaterial({vertexColors:true, roughness:.74})
const glass = new T.MeshStandardMaterial({color:0x102744, metalness:.45, roughness:.19})
const templates = new Map()

// Each rigid part is one draw call. Instances share their geometries.
function build(team,lowDetail) {
  const navy=0x172039, black=0x0c1225, blue=0x32405d, grey=0x526282
  const white=0xf5f2e7, main=team ? 0xf64b46 : 0x24d6ba
  const dark=team ? 0xad243b : 0x107b84, trim=team ? 0xffcf45 : 0xff6929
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
  pad(chest,black,0,.04,-.144,.017,.19,.012,.003)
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
    for(let i=0;i<2;i++) pad(chest,i?main:white,s*.036,.066-i*.059,.251,.096,.029,.009,.003,0,0,-s*.604)
    pad(chest,main,s*.119,-.048,.207,.022,.09,.036,.009)
  }

  // Racing helmet and wraparound shield.
  pad(head,black,0,.114,0,.293,.276,.29,.098)
  pad(head,white,0,.163,.012,.316,.242,.326,.103)
  pad(head,main,0,.245,.01,.094,.084,.257,.038)
  const visor=new T.Mesh(new RoundedBoxGeometry(.322,.132,.231,lowDetail?1:3,.064),glass)
  visor.position.set(0,.122,-.082)
  head.add(visor)
  pad(head,main,0,.197,-.101,.306,.028,.17,.014)
  pad(head,navy,0,.045,-.099,.233,.092,.153,.039)
  pad(head,grey,0,.054,-.173,.096,.015,.013,.005)
  pad(head,blue,0,.114,.154,.219,.087,.044,.02)
  pad(head,trim,0,.114,.178,.124,.021,.009,.004)
  for(const s of [-1,1]){
    pad(head,main,s*.071,.144,-.196,.092,.015,.011,.005,0,-s*.08,s*.115)
    band(head,navy,s*.154,.11,.015,.067,.067,.036,1,0,0,Math.PI/2)
    band(head,trim,s*.175,.11,.015,.043,.043,.012,1,0,0,Math.PI/2)
    pad(head,dark,s*.124,.203,.111,.025,.113,.059,.012,.57,0,s*.14)
    const arm=joint(chest,'arm'+s,s*.224,.054,0)
    const lower=joint(chest,'lower'+s)
    const palm=joint(chest,'palm'+s,.106-(s<0?.055:0),s>0?.054:.064,s>0?-.326:-.486)
    pad(arm,navy,0,-.134,0,.153,.393,.162,.076)
    pad(arm,main,0,-.054,0,.18,.224,.19,.076)
    band(arm,dark,0,-.141,0,.085,.081,.05,1.05)
    band(arm,white,0,-.159,0,.084,.082,.021,1.05)
    pad(arm,white,s*.085,-.061,0,.014,.047,.059,.007)
    band(lower,blue,0,-.135,0,.081,.052,.316)
    band(lower,black,0,-.224,0,.07,.065,.071)
    band(lower,trim,0,-.203,0,.072,.072,.016)
    pad(palm,black,0,0,0,.106,.125,.12,.038)
    pad(palm,blue,s*.04,0,0,.037,.089,.092,.017)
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
    pad(shin,blue,0,-.021,-.063,.132,.151,.093,.034)
    band(shin,main,0,-.251,0,.073,.067,.046,1.11)
    band(shin,white,0,-.292,0,.069,.066,.016,1.11)
    pad(shoe,black,0,-.026,-.036,.15,.13,.256,.052)
    pad(shoe,white,0,-.073,-.044,.155,.05,.284,.024)
    pad(shoe,dark,0,-.047,.062,.149,.046,.078,.018)
    pad(shoe,trim,0,.004,.078,.043,.072,.021,.006)
    pad(shoe,main,0,.003,-.094,.144,.024,.061,.009,.36)
  }
  for(const [bone,parts] of pieces) if(parts.length) bone.add(new T.Mesh(mergeGeometries(parts),fabric))
  root.traverse(node=>{if(node.isMesh) node.castShadow=true})
  return root
}

// One cycle from touchdown through toe-off, heel recovery, knee lift and return.
// Phase, fore/aft distance, height above rest, shoe pitch and their phase tangents.
const footKeys=[
  [0,    .31,0,0,         -3.76,0,0],
  [.19, -.404,0,0,        -3.76,0,0],
  [.25, -.59,.116,-.69,   -2,2.1,-8],
  [.33, -.665,.30,-1.13,  0,2.45,-2],
  [.5,  -.34,.565,-1.3,    2.8,0,1.3],
  [.68,  .037,.435,-.68,   2,-.68,5],
  [.81,  .39,.33,-.03,     2.6,-1.6,3],
  [.9,   .515,.166,.14,    0,-2.3,0],
  [1,    .31,0,0,         -3.76,0,0]
]
function footPath(t,out){
  let i=1
  while(footKeys[i][0]<t)i++
  const a=footKeys[i-1],b=footKeys[i],h=b[0]-a[0],u=(t-a[0])/h
  const mix=u*u*(3-2*u),m0=h*u*(1-u)**2,m1=h*u*u*(u-1)
  for(let j=1;j<=3;j++)out[j]=a[j]+(b[j]-a[j])*mix+a[j+3]*m0+b[j+3]*m1
}

export function createAvatar(team=0,lowDetail=false) {
  const path=[]
  const key=team+':'+lowDetail
  if(!templates.has(key)) templates.set(key,build(team,lowDetail))
  const root=templates.get(key).clone()
  const bone=name=>root.getObjectByName(name)
  const waist=bone('waist'), chest=bone('chest'), head=bone('head'), socket=bone('socket')
  const gesture=bone('gesture')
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
  let phase=0, clock=0, skid=0, low=0, air=0, run=0, sprint=0
  let lateral=0,longitudinal=0,quiet=0,compression=0
  let groundedLast=true, descent=0, impact=0, landingAge=1, lead=1
  const smooth=T.MathUtils.smoothstep
  function update({dt=0,speed=0,grounded=true,slide=false,sneak=false,pitch=0,fire=0,
    strafe=0,forward=speed,vertical=0,reload=0,aim=0,land=0,silent=false,mantle=0,emoteTime}={}){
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
    run=damp(run,Math.min(1,speed/2.5))
    sprint=damp(sprint,smooth(speed,5.4,8.4)*(1-low)*(1-quiet))
    const stride=run*strideWeight
    phase+=dt*(5+Math.min(speed,9)*1.12)*stride
    phase%=2*Math.PI
    const wave=Math.sin(phase), bounce=Math.cos(phase*2)
    // Filter the direction before it reaches the feet. A reversal passes through
    // a short neutral stance instead of swapping the feet in a single frame.
    const norm=Math.max(2.5,Math.hypot(strafe,forward))
    lateral=damp(lateral,strafe/norm,19)
    longitudinal=damp(longitudinal,forward/norm,19)
    const dx=lateral,dz=-longitudinal
    const bank=(strafe/norm-lateral)*stride
    const drive=stride*sprint
    const dip=smooth(reload,0,.24)*(1-smooth(reload,.7,1))
    const relaxed=(1-aim)*(1-dip)*(1-fire)
    const pump=drive*relaxed*Math.max(0,longitudinal)
    const armBeat=Math.sin(phase-.24)
    const twist=-.22*armBeat*pump-.05*wave*stride*relaxed+.16*aim+.1*climb-.08*bank
    const lean=(.08*stride+.21*drive*(1-.65*aim))*longitudinal+.25*low+.14*air+.19*settle-.16*skid+.39*climb+.065*quiet
    waist.position.x=0
    waist.position.y=.944-.47*skid-.53*low-.16*settle-.26*climb*pull+
      stride*(1-low)*(-.09+.035*bounce*(1-sprint)*(1-.7*quiet)-.049*sprint*bounce)+
      .018*stride*low*bounce+.005*Math.sin(clock*3)
    chest.position.set(dx*.05*stride+.035*bank,.394-.045*lean,-.28*lean+.035*skid+.026*fire)
    chest.rotation.set(pitch*.8*(1-climb)-lean+fire*.043,twist,-.12*stride*dx-.09*bank+.045*wave*stride*(1-.85*aim))
    head.rotation.set(pitch*.17+lean*.73-.17*dip-.08*aim,-twist*.84,-.16*aim)
    // The handheld model follows the right wrist while the other arm can swing freely.
    const lowerWeight=relaxed*(1-skid)*(1-air)*(1-.55*low)
    socket.position.set(.106+.085*lowerWeight+.144*pump-.028*dip+.022*aim,
      .054-.247*lowerWeight+.078*aim+.052*dip-.045*air+.085*armBeat*pump,
      -.326+.084*lowerWeight+(.165+.245*armBeat)*pump+.035*dip)
    socket.rotation.set(-.58*lowerWeight+.39*pump+.26*dip+aim*lean,
      .61*lowerWeight-.66*pump+.51*dip-twist*aim,-.47*dip-.19*lowerWeight)
    socket.position.lerp(tucked.set(.32,-.28,-.11),climb)
    socket.rotation.x-=.33*climb
    socket.rotation.y-=.53*climb
    for(const {s,arm,lower,palm,thigh,shin,shoe} of sides) {
      // Match the stance velocity to ground speed even as cadence changes.
      const swing=Math.max(0,s*Math.cos(phase))
      footPath((phase/(2*Math.PI)+(s>0?.61:.11))%1,path)
      const stepScale=2*Math.PI*speed/(3.76*(5+Math.min(speed,9)*1.12))
      const travel=stride*T.MathUtils.lerp(s*wave*(.35-.12*low-.095*quiet),path[1]*stepScale,sprint)
      const lift=stride*T.MathUtils.lerp(swing*(.17-.09*low)*(1-.57*quiet),path[2],sprint)
      const sideStep=travel*dx
      shoe.position.set(s*(.154+.037*low-.056*drive)+sideStep*(sideStep*s<0?.16:.68),.098-waist.position.y+lift,
        s*(.052*(1-stride)+.09*low)+travel*dz)
      const leadFoot=s===lead
      const tuck=smooth(vertical,-8,-1)
      const rise=smooth(vertical,0,8)
      shoe.position.lerp(tucked.set(s*.16,-.76+(leadFoot?.4:.25)*tuck-.085*rise,
        leadFoot?-.18-.14*tuck:.1+.22*tuck+.1*rise),air)
      shoe.position.lerp(tucked.set(s*.18,(s>0?.121:.098)-waist.position.y,s>0?-.695:-.204),skid)
      shoe.position.lerp(tucked.set(s*.19,leadFoot?-.35-.18*pull:-.76,leadFoot?-.18-.27*pull:.32),climb)
      shoe.rotation.set(-lift*1.65*(1-sprint)+path[3]*drive-(leadFoot?.22:.78)*air+.36*skid*Number(s>0)-(leadFoot?.1:.71)*climb,-s*(.115-.09*drive),0,'XYZ')
      solve(thigh,shin,shoe.position,.43,s*(.17+skid*.52+low*.37),.14,-1)
      if(s>0){
        palm.position.copy(socket.position)
        palm.rotation.copy(socket.rotation)
      } else {
        palm.position.set(-.055,.01,-.16).applyEuler(socket.rotation).add(socket.position)
        palm.position.lerp(tucked.set(-.285,-.13+.203*armBeat,-.18-.302*armBeat),pump)
        palm.position.lerp(tucked.set(-.37,-.13,-.28),air*(1-aim))
        const reach=smooth(reload,.04,.32)*(1-smooth(reload,.67,.95))
        const sweep=smooth(reload,.32,.49)*(1-smooth(reload,.49,.67))
        palm.position.lerp(tucked.set(-.095-.1*sweep,.055-.26*sweep,-.398+.1*sweep),reach)
        palm.position.lerp(tucked.set(-.275,-.07-.38*pull,-.51+.24*pull),plant)
        palm.rotation.set(-.8*plant,0,0)
      }
      const shoulder=s>0?aim:0
      solve(arm,lower,palm.position,.298,s*.54+.74*shoulder,-1+.52*shoulder,.44)
    }
    const dance=emoteTime>0&&emoteTime<8?dancePose(emoteTime,waist,chest,head,sides,solve):0
    socket.visible=dance<.05
    gesture.visible=dance>.6
  }
  update({})
  return {root,socket,update}
}
