import {createCameraFeel as createMotion} from './forma-media/camera-motion.js'

export {createQuickPeek} from '@kern/runtime'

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

export {lookDelta} from './vendor/hoprift-sdk/game.js'
