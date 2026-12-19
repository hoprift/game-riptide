export * from './forma-media/emote.js'
import {MathUtils,Vector3} from 'three'

export const EMOTES=Object.freeze(['Tanz','Winken','Salut','Boxen','Jubel'])
const down=new Vector3(0,-1,0)
const ramp=MathUtils.smoothstep
const {sin,cos,PI}=Math

// Pose the existing two-segment arms and legs, keeping elbows outside the
// vest and feet planted while the centre of mass shifts between the heels.
export function bindEmotes(actor){
  const bone=name=>actor.root.getObjectByName(name)
  const waist=bone('waist'),chest=bone('chest'),head=bone('head')
  const fingers=bone('fingers')
  const sides=[-1,1].map(s=>({
    s,arm:bone('arm'+s),lower:bone('lower'+s),palm:bone('palm'+s),
    thigh:bone('thigh'+s),shin:bone('shin'+s),shoe:bone('shoe'+s)
  }))
  const dir=new Vector3(),pole=new Vector3()
  function solve(a,b,end,length,x,y,z){
    dir.subVectors(end,a.position)
    const span=dir.length()
    dir.normalize()
    pole.set(x,y,z)
    pole.addScaledVector(dir,-pole.dot(dir)).normalize()
    b.position.lerpVectors(a.position,end,.5)
      .addScaledVector(pole,Math.sqrt(Math.max(0,length*length-.25*span*span)))
    a.quaternion.setFromUnitVectors(down,dir.subVectors(b.position,a.position).normalize())
    b.quaternion.setFromUnitVectors(down,dir.subVectors(end,b.position).normalize())
  }
  const base=actor.update
  actor.update=(state={})=>{
    const {emoteId:id,emoteTime:t}=state
    fingers.visible=false
    if(!Number.isInteger(id)||id<1||id>=EMOTES.length||!(t>=0&&t<8)){
      base(state)
      return
    }
    base({...state,emoteTime:undefined})
    const w=ramp(Math.min(t,8-t),0,.29)
    const mix=(a,b)=>MathUtils.lerp(a,b,w)
    const wave=id===1,salute=id===2,box=id===3
    const beat=2*PI*t
    const sway=sin(beat*.65)
    const jab=beat*1.14
    const cheer=(1-cos(beat*1.34))*.5
    const saluteUp=ramp(t%4,.21,.53)-ramp(t%4,2.85,3.3)
    const twist=box?.39*sin(jab):wave?-.12+.08*sway:salute?-.08*saluteUp:.13*sway
    const bend=box?.064+.037*cos(2*jab):salute?0:wave?.008:.078*(1-cheer)
    const rest=waist.position.y
    waist.position.y=mix(rest,.937-bend)
    waist.position.x=mix(waist.position.x,box?-.044*sin(jab):salute?0:.036*sway)
    chest.rotation.set(mix(chest.rotation.x,box?-.21:salute?.06:.04+.08*cheer),
      mix(chest.rotation.y,twist),mix(chest.rotation.z,salute?0:-.075*sway))
    head.rotation.set(mix(head.rotation.x,box?.025:salute?-.15*sin(PI*saluteUp):wave?-.08:.13*cheer),
      mix(head.rotation.y,-twist*.84),mix(head.rotation.z,wave?.16+.04*sway:0))
    actor.socket.visible=w<.05&&(state.draw??1)>=.21
    fingers.visible=w>.67&&(wave||salute&&saluteUp>.54)
    for(const {s,arm,lower,palm,thigh,shin,shoe} of sides){
      shoe.position.set(mix(shoe.position.x,s*(box?.20:salute?.126:.166)-waist.position.x),
        mix(shoe.position.y+rest,.098)-waist.position.y,mix(shoe.position.z,box?s*.137:0))
      solve(thigh,shin,shoe.position,.43,s*.3,0,-1)
      let x=.31,y=-.47,z=-.14,roll=0,tilt=0,elbow=.65
      if(wave&&s>0){
        const swing=sin(beat*1.72)
        x=.459+.145*swing
        y=.479-.043*swing*swing+.023*sway
        z=-.182+.037*cos(beat*1.72)
        roll=-.55*swing
        elbow=1.6
      }else if(salute&&s>0){
        x=.31-.093*saluteUp
        y=-.47+.828*saluteUp
        z=-.14-.056*saluteUp-.22*sin(PI*saluteUp)
        roll=1.41*saluteUp
        elbow=2.2
      }else if(box){
        const strike=ramp(-s*sin(jab),.14,.99)
        x=.153-.037*strike
        y=.197-.055*strike+.038*cos(2*jab)
        z=-.275-.294*strike
        roll=s*1.3*strike
        tilt=.31
      }else if(id===4){
        const lift=ramp(cheer,.07,.87)
        x=.38+.063*lift
        y=.125+.447*lift
        z=-.29+.17*lift
        roll=-s*.41
        elbow=1.32
      }
      palm.position.set(mix(palm.position.x,s*x),mix(palm.position.y,y),mix(palm.position.z,z))
      palm.rotation.set(mix(palm.rotation.x,tilt),mix(palm.rotation.y,0),mix(palm.rotation.z,roll))
      solve(arm,lower,palm.position,.298,s*elbow,-1,.27)
    }
  }
  return actor
}
