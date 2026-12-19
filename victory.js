import {MathUtils,PerspectiveCamera,Scene,Vector3,Vector4} from 'three'
import {createAvatar} from './avatar.js'

const down=new Vector3(0,-1,0)
const ramp=MathUtils.smoothstep

// A chest tap, a sharp upward punch, then a shoulder-height victory pose.
// All coordinates are local to the avatar's chest, in metres.
export function bindVictory(actor,side=1){
  const bone=name=>actor.root.getObjectByName(name)
  const chest=bone('chest'),head=bone('head')
  const limbs=[side,-side].map(s=>({
    s,arm:bone('arm'+s),lower:bone('lower'+s),palm:bone('palm'+s)
  }))
  const axis=new Vector3(),hint=new Vector3(),dir=new Vector3()
  function poseArm({s,arm,lower,palm},x,y,z,raised){
    const end=palm.position
    end.set(s*x,y,z)
    axis.subVectors(end,arm.position)
    const span=axis.length()
    axis.normalize()
    hint.set(s*.8,-1,.52)
    hint.addScaledVector(axis,-hint.dot(axis)).normalize()
    lower.position.lerpVectors(arm.position,end,.5)
      .addScaledVector(hint,Math.sqrt(Math.max(0,.298**2-span**2/4)))
    arm.scale.y=lower.scale.y=1
    arm.quaternion.setFromUnitVectors(down,dir.subVectors(lower.position,arm.position).normalize())
    lower.quaternion.setFromUnitVectors(down,dir.subVectors(end,lower.position).normalize())
    palm.rotation.set(.16-raised*.45,s*(.42+.5*raised),s*(.12-.27*raised))
  }
  const contact=new Vector3()
  return (time,dt,bump=0)=>{
    actor.update({dt})
    const wind=ramp(time,0,.37)
    const tap=wind-ramp(time,.45,.74)
    const punch=ramp(time,.55,.88)
    const peak=punch-ramp(time,1.08,1.55)
    const recoil=ramp(time,.36,.44)-ramp(time,.44,.62)
    const breath=Math.sin(time*2.7)*.012
    chest.rotation.set(.13*punch-.16*tap+breath,side*(.35*(1-wind)-.22*tap+.14*peak),side*(-.09*peak+.04*tap))
    head.rotation.set(-.19*tap+.07*peak-.08*punch,-chest.rotation.y*.8,side*.08*tap)
    let x=.30-.26*tap-.03*punch,y=-.44+.54*tap+.67*punch+.35*peak+breath,z=-.24-.08*tap+.04*recoil-.05*punch+.15*peak
    if(bump){
      // Anchor both gloves in world space at contact, despite the staggered punches.
      chest.worldToLocal(contact.set(side*.062,1.88,.18))
      x=MathUtils.lerp(x,side*contact.x,bump)
      y=MathUtils.lerp(y,contact.y,bump)
      z=MathUtils.lerp(z,contact.z,bump)
    }
    poseArm(limbs[0],x,y,z,punch)
    poseArm(limbs[1],.32,-.46+.19*punch,-.15+.09*punch,0)
  }
}

export function winners(state){
  if(state?.phase!=='finished')return []
  const winner=state.players.find(p=>p.id===state.winner)
  if(!winner)return []
  const mate=state.mode==='2v2'&&state.players.find(p=>p!==winner&&p.team===winner.team)
  return mate?[winner,mate]:[winner]
}

export function createVictory(hands){
  const scene=new Scene(),camera=new PerspectiveCamera(32,1,.05,12)
  const oldViewport=new Vector4(),pool=new Map()
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  const lighting=hands.children.filter(n=>n.isDirectionalLight||n.isHemisphereLight).map(n=>n.clone())
  if(lighting.length)scene.add(...lighting)
  let cast=[],time=0
  function reset(){
    for(const {root} of cast)root.removeFromParent()
    cast=[]
    time=0
    document.body.classList.remove('victory')
  }
  function draw(renderer,state,watching,dt){
    if(state?.phase!=='finished'||watching||document.body.classList.contains('finishing')){
      if(cast.length)reset()
      return false
    }
    if(!cast.length){
      cast=winners(state).map((player,i)=>{
        const enemy=state.won?0:1,key=enemy*2+i
        if(!pool.has(key)){
          const actor=createAvatar(enemy)
          pool.set(key,{root:actor.root,pose:bindVictory(actor,i?-1:1)})
        }
        const item=pool.get(key)
        scene.add(item.root)
        return item
      })
      if(!cast.length)return false
      document.body.classList.add('victory')
    }
    time+=dt
    const t=reduced.matches?2:time
    const duo=cast.length===2
    const intro=1-ramp(t,0,1.3)
    cast.forEach(({root,pose},i)=>{
      const side=i?-1:1
      root.position.x=duo?side*.39:0
      root.rotation.y=Math.PI+side*((duo?-.21:.17)+intro*.6)
      pose(Math.max(0,t-i*.09),reduced.matches?0:dt,duo?ramp(t,.72,.96)-ramp(t,1.09,1.52):0)
    })
    renderer.getViewport(oldViewport)
    const {z:w,w:h}=oldViewport
    const vertical=innerWidth<880
    const width=vertical?w:w*.48,height=vertical?h*.38:h
    camera.aspect=width/height
    const distance=Math.max(duo?3.97:3.94,(duo?3.5:2.1)/camera.aspect)+intro*.65
    camera.position.set(-intro*.58,.91+intro*.55,distance)
    camera.lookAt(0,1.05+intro*.04,0)
    camera.updateProjectionMatrix()
    renderer.setViewport(0,h-height,width,height)
    try{
      renderer.clearDepth()
      renderer.render(scene,camera)
    }finally{renderer.setViewport(oldViewport)}
    return true
  }
  return {draw,reset}
}
