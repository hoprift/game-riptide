import {loadWorld} from './public/worlds/nordkai/forma-world.js'
import {loadFormaMap} from './forma-map.js'

export async function createNordkai(scene,solid){
  const arena=await loadFormaMap(scene,solid,{map:'nordkai',pack:'/worlds/nordkai/',loadWorld})
  const north=arena.world.colliders.find(c=>c.src==='gate-b')
  arena.minZ=north.c[2]+north.s[2]/2
  return arena
}
