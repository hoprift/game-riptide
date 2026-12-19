import {createCameraFeel as createMotion} from './forma-media/camera-motion.js'

// Move the actual collider via regular strafe inputs. No separate eye offset
// or privileged movement is sent to the server.
export function createQuickPeek(){

  let side=0,previous=0,originX,originZ,angle,age,returning
  function reset(){side=previous=0}
  function update(dt,keys,player,yaw,enabled=true){
    if(!enabled){reset();return keys}
    const pressed=keys.has('KeyE')-keys.has('KeyQ')
    const start=pressed&&pressed!==previous
    previous=pressed
    if(!side&&!start)return keys
    const {position:p,velocity:v}=player
    if(!player.grounded||player.slide||player.mantle||keys.has('KeyA')||keys.has('KeyD')||
       keys.has('KeyW')||keys.has('KeyS')||keys.has('Space')||(keys.has('KeyQ')&&keys.has('KeyE'))){
      side=0
      return keys
    }
    if(start){
      side=pressed
      originX=p.x
      originZ=p.z
      angle=yaw
      age=0
      returning=false
    }
    if(!pressed&&!returning){returning=true;age=0}
    age+=dt
    const dx=Math.cos(angle)*side,dz=-Math.sin(angle)*side
    const travel=(p.x-originX)*dx+(p.z-originZ)*dz
    const speed=(v.x*dx+v.z*dz)*(returning?-1:1)
    const remaining=returning?travel:.94-travel
    // Brake before the target, abort on a blocked return or significant turn.
    if(Math.cos(yaw-angle)<.94||Math.abs(travel)>1.45||(returning&&age>.48)){
      side=0
      return keys
    }
    if(remaining<=.025+Math.max(0,speed)*(Math.max(0,speed)/168+dt*.45)||(!returning&&age>.4)){
      if(returning)side=0
      return keys
    }
    const output=new Set(keys)
    output.add((returning?-side:side)>0?'KeyD':'KeyA')
    return output
  }
  return {update,reset}
}

// Wrists trail the body compression, then recover with one damped rebound.
// Apply at the view scene, independent of weapon clips and the aiming ray.
export function createCameraFeel(){
  const motion=createMotion()
  let last=0,age=1,force=0,sag=0
  function reset(){
    last=force=sag=0
    age=1
    return motion.reset()
  }
  function update(dt,options){
    const {player,enabled=true,intensity=1,aim=0,third=false}=options
    if(!enabled||intensity<=0||aim>=1||dt>.2)return reset()
    const result=motion.update(dt,options)
    if(player.grounded&&player.land>last){
      force=Math.min(1,player.land)
      age=0
    }
    last=player.land
    age+=dt
    const weight=Math.min(1,intensity)*(1-aim)**2*force
    const t=Math.min(1,age/(.28+.12*force))
    sag=third?0:weight*Math.sin(2*Math.PI*t)*(1-t)**2
    result.fov-=weight*1.35*Math.sin(Math.PI*t)**2
    return result
  }
  function applyHands(hands){
    hands.position.y=-.023*sag
    hands.rotation.x=-.048*sag
    hands.rotation.z=.013*sag
  }
  return {update,reset,applyHands}
}

// Pointer lock can report a cursor warp as one large relative movement.
// Check individual samples so a whole frame of fast motion still gets through.
export function lookDelta(event){
  const samples=event.getCoalescedEvents?.()
  let x=0,y=0
  for(const {movementX:dx,movementY:dy} of samples?.length?samples:[event]){
    if(Math.hypot(dx,dy)<=512){
      x+=dx
      y+=dy
    }
  }
  return {x,y}
}
