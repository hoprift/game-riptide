import {createTraversal} from '@kern/runtime'
import {Vector3} from 'three'
import {boundsBuffer} from './kern-bounds.js'
import {shooter_motion} from './kern.js'

export function createMovement(boxes,minZ=-68,fixed,opponent){
  return createTraversal({
    shooter_motion,minZ,opponent,
    position:new Vector3(0,0,18),velocity:new Vector3(),
    bounds:header=>boundsBuffer(boxes,header,fixed)
  })
}
