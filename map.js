import {boxDimensions} from './game-cache.js'
import {formaRuntime} from './forma-map.js'
import {Box3,Vector3} from 'three'
import {loadWorld} from './public/worlds/hafen/forma-world.js'
import {createRange} from './range.js'
import {marketSight} from './props.js'

export async function createMap(scene){
  const handle=await formaRuntime.mount(loadWorld,scene,'/worlds/hafen/',{bind(world){
    const boxes=world.colliders.map(c=>new Box3().setFromCenterAndSize(new Vector3(...c.c),new Vector3(...boxDimensions(c,false))))
    const sun=world.lights.find(l=>l.userData.formaLight==='sun')
    if(!sun)throw Error('Missing Hafen sun')
    return {boxes,sun,visibility:marketSight(world,boxes),...createRange(world)}
  }})
  return {world:handle.world,...handle.binding,renderWorld:handle.update,dispose:handle.dispose}
}
