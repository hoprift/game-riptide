import {Box3,Vector3} from 'three'
import {loadWorld} from './public/worlds/hafen/forma-world.js'
import {createRange} from './range.js'
import {marketSight} from './props.js'

export async function createMap(scene){
  const world=await loadWorld(scene,'/worlds/hafen/')
  const boxes=world.colliders.map(c=>{
    if(c.shape!=='box'||c.trigger||c.q||c.tilt||c.yaw)throw Error('Unsupported Hafen collider '+c.id)
    return new Box3().setFromCenterAndSize(new Vector3(...c.c),new Vector3(...c.s))
  })
  const sun=world.lights.find(l=>l.userData.formaLight==='sun')
  if(!sun)throw Error('Missing Hafen sun')
  return {world,boxes,sun,visibility:marketSight(world,boxes),...createRange(world)}
}
