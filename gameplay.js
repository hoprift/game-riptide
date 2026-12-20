import {createShooterTools} from '@kern/runtime'
import {shooter_weapon} from './kern.js'
import balance from './balance.json' with {type:'json'}

export const catalog=balance
const tools=createShooterTools(shooter_weapon,catalog)
export const {knife,choices,damageAt,createLoadout,createRecoil,createBurst,spreadAngle,nearMiss}=tools
export function scatter(direction,angle,random=Math.random){
  return tools.scatter(direction,angle,random)
}
