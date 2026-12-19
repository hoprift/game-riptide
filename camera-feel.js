export {createCameraFeel} from './forma-media/camera-motion.js'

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
