import {bindEmotes} from './emote.js'
import {gear} from './gear.js'
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import {bindAvatar} from './forma-media/avatar-motion.js'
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
      const fingers=joint(palm,'fingers')
      for(let i=0;i<4;i++)pad(fingers,black,(i-1.5)*.026,.091,0,.025,.098-.009*Math.abs(1-i),.052,.01)
      fingers.visible=false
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

export function createAvatar(team=0,lowDetail=false) {
  const key=team+':'+lowDetail
  if(!templates.has(key)) templates.set(key,build(team,lowDetail))
  const root=templates.get(key).clone()
  return bindEmotes(bindAvatar(root))
}
