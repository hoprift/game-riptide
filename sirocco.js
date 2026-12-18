import {loadWorld} from './public/worlds/sirocco/forma-world.js'
import {loadFormaMap} from './forma-map.js'

export async function createSirocco(scene,solid){
  const arena=await loadFormaMap(scene,solid,{map:'sirocco',pack:'/worlds/sirocco/',loadWorld})
  const north=arena.world.colliders.find(c=>c.src==='gate-b')
  arena.minZ=north.c[2]+north.s[2]/2
  return arena
}
