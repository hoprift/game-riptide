import {loadWorld} from './public/worlds/zephyr/forma-world.js'
import {loadFormaMap} from './forma-map.js'
import {attachWind} from './zephyr-wind.js'

export async function createZephyr(scene,solid){
  const arena=await loadFormaMap(scene,solid,{map:'zephyr',pack:'/worlds/zephyr/',loadWorld,attach:attachWind})
  const north=arena.world.colliders.find(c=>c.src==='gate-b')
  arena.minZ=north.c[2]+north.s[2]/2
  return arena
}
