import {Vector3, MathUtils} from 'three'

// Grip in camera space (cm), pitch, yaw and roll (degrees). The existing
// motion rig releases the support glove and resumes its grip at either end.
const clips=[
  // Deagle — tip the heavy muzzle up and roll the slide into the light.
  [[.52,6,-11,-38,30,68,-21],[.91,7,-10,-35,24,74,-14],[1.48,1,-9,-34,32,28,49],[2.12,3,-11,-36,13,60,8]],
  // AK — shoulder the stock away, follow the curved magazine, lift back.
  [[.68,15,-8,-57,8,66,-12],[1.22,10,-4,-54,-9,74,-45],[1.66,8,-5,-54,-6,72,-37],[2.19,7,-13,-56,18,44,21]],
  // SCAR — sight hood, then sweep along the top rail.
  [[.55,7,-15,-49,5,28,16],[.88,2,-15,-44,3,13,9],[1.52,13,-12,-52,8,65,57],[2.17,10,-10,-54,18,69,17]],
  // Sniper — align the optic, then pan down the long barrel.
  [[.64,4,-15,-51,3,12,-9],[1.07,0,-15,-45,1,6,-5],[1.91,17,-14,-65,11,56,-31],[2.32,14,-13,-63,16,51,-19]],
  // Pump — peek underneath the drum and rock forward.
  [[.63,9,-7,-53,-13,63,-28],[1.18,7,-4,-48,-18,56,-56],[1.72,12,-14,-53,18,64,15],[2.19,9,-11,-49,8,47,24]],
  null,
  // Vector — short double wrist snap.
  [[.48,9,-10,-42,21,59,19],[.77,7,-9,-46,6,69,-37],[1.04,7,-10,-45,11,64,-25],[1.38,6,-7,-46,1,68,-46],[2.04,6,-13,-47,13,46,24]],
  // MK14 — roll off the scope, settle on the side profile.
  [[.58,8,-17,-51,15,34,41],[1.06,5,-12,-49,5,45,56],[1.59,14,-12,-61,7,67,-10],[2.22,16,-11,-56,6,64,-19]],
  // Dual pistols — alternate wrists, then present both barrels together.
  [[.48,15,-8,-35,29,25,-25],[1.05,17,-10,-34,13,31,-12],[1.5,20,-16,-46,3,11,24],[2.1,16,-11,-41,18,21,-4]],
  // Glock — compact side-to-side check across the centre line.
  [[.48,5,-8,-32,7,61,-23],[.82,6,-9,-31,10,67,-16],[1.48,-6,-10,-35,13,-47,24],[1.99,-4,-10,-34,9,-52,12],[2.33,1,-10,-38,16,8,-7]],
  // FAMAS — bring the rear housing and carry handle into view.
  [[.62,3,-14,-56,4,70,23],[1.27,-4,-11,-49,-4,79,41],[1.82,6,-12,-54,9,65,-13],[2.18,12,-13,-54,15,57,-19]],
  // Magnum — present the cylinder, cock the wrist, ease down.
  [[.59,6,-9,-36,5,77,-14],[1.03,5,-8,-32,1,80,7],[1.55,3,-13,-38,47,37,-31],[1.82,4,-12,-39,38,43,-23],[2.28,7,-10,-40,15,57,9]],
  // Double barrel — broadside, then look down the twin ribs.
  [[.72,14,-10,-54,3,74,-14],[1.23,12,-11,-52,6,67,-10],[1.84,1,-13,-44,-10,8,3],[2.23,1,-11,-48,-6,6,-4]]
]
const offhand=[[.48,20,-16,-46,3,11,24],[1.05,18,-15,-43,6,16,12],[1.5,15,-8,-35,29,25,-25],[1.83,17,-10,-34,13,31,-12],[2.1,16,-11,-41,18,21,-4]]
const axis=new Vector3(22,-16,41).normalize()
const target=new Vector3(),previous=new Vector3()
const {smoothstep,lerp,DEG2RAD}=MathUtils
function pose(root,clip,t,side){
  let k=1
  while(k<clip.length-1&&clip[k][0]<t)k++
  const a=clip[k-1],b=clip[k],u=smoothstep(t,a[0],b[0])
  const weight=smoothstep(t,.16,clip[0][0])*(1-smoothstep(t,clip.at(-1)[0],2.65))
  const value=(n,rest,scale)=>lerp(rest,scale*lerp(a[n],b[n],u),weight)
  const p=root.position,r=root.rotation
  p.set(value(1,p.x,side*.01),value(2,p.y,.01),value(3,p.z,.01))
  r.set(value(4,r.x,DEG2RAD),value(5,r.y,side*DEG2RAD),value(6,r.z,side*DEG2RAD))
  // Keep the cuff anchored at the wrist and the elbow below the viewport.
  const sleeve=root.getObjectByName('sleeve')
  previous.copy(axis).applyQuaternion(sleeve.quaternion)
  target.set(.39*side,-.76,.52).applyQuaternion(root.quaternion.clone().invert())
  target.x*=side
  sleeve.quaternion.setFromUnitVectors(axis,previous.lerp(target.normalize(),weight).normalize())
}

export function applyInspection(root,index,t){
  if(!clips[index]||!(t>.16&&t<2.65))return
  if(index===8){
    pose(root.children[0],clips[index],t,1)
    pose(root.children[1],offhand,t,-1)
  }else pose(root,clips[index],t,1)
}
