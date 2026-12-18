import {boxDimensions} from './game-cache.js'
import {packOptions} from './forma-map.js'
import {Box3,Vector3} from 'three'
import {loadWorld} from './public/worlds/hafen/forma-world.js'
import {createRange} from './range.js'
import {marketSight} from './props.js'

export async function createMap(scene){
  const world=await loadWorld(scene,'/worlds/hafen/',packOptions)
  try{
    const boxes=world.colliders.map(c=>new Box3().setFromCenterAndSize(new Vector3(...c.c),new Vector3(...boxDimensions(c,false))))
    const sun=world.lights.find(l=>l.userData.formaLight==='sun')
    if(!sun)throw Error('Missing Hafen sun')
    return {world,boxes,sun,visibility:marketSight(world,boxes),...createRange(world)}
  }catch(error){
    world.dispose()
    throw error
  }
}
