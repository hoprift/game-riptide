import {boundsBuffer} from './kern-bounds.js'
import { Vector3 } from 'three'
import { shooter_motion } from './kern.js'

const events = [null, 'jump', 'land', 'mantle', 'slide', 'step']

// The first 34 slots are also the server snapshot. Input and events are ephemeral.
export function createMovement(boxes, minZ = -68, fixed, opponent) {
  const position = new Vector3(0, 0, 18)
  const velocity = new Vector3()
  const player = {position, velocity, grounded:true, sprinting:false, slide:false, sneak:false,
    silent:false, crouch:0, mantle:0, land:0, update, step, restore, snapshot}
  const packet = new Float64Array(64)
  packet[43] = minZ
  const others=opponent ? [opponent].flat() : []
  const bounds = boundsBuffer(boxes, others.length*6, fixed)
  function colliders() {
    const data = bounds()
    let offset=others.length*6
    for(let i=others.length-1;i>=0;i--){
      const {active,x,y,z,crouch}=others[i]
      if(!active)continue
      offset-=6
      data.set([x-.28,y,z-.28,x+.28,y+1.8-.62*crouch,z+.28],offset)
    }
    return offset ? data.subarray(offset) : data
  }

  function store() {
    position.toArray(packet)
    velocity.toArray(packet, 3)
    packet[6] = +player.grounded
    packet[7] = +player.sprinting
    packet[8] = +player.slide
    packet[9] = +player.sneak
    packet[10] = +player.silent
    packet[11] = player.crouch
    packet[12] = player.mantle
    packet[13] = player.land
  }

  function read() {
    position.fromArray(packet)
    velocity.fromArray(packet, 3)
    player.grounded = !!packet[6]
    player.sprinting = !!packet[7]
    player.slide = !!packet[8]
    player.sneak = !!packet[9]
    player.silent = !!packet[10]
    player.crouch = packet[11]
    player.mantle = packet[12]
    player.land = packet[13]
  }

  function snapshot() {
    store()
    return packet.slice(0, 34)
  }

  function restore(motion) {
    if (!motion || motion.length < 34) return false
    for (let i=0; i<34; i++) if (!Number.isFinite(motion[i])) return false
    for (let i=0; i<34; i++) packet[i] = motion[i]
    read()
    return true
  }

  function step(input, event) {
    if (input.length !== 9) throw Error('UngÃ¼ltige Eingabe fÃ¼r Kern')
    store()
    packet.set(input, 34)
    if (!shooter_motion(packet, colliders())) throw Error('Kern konnte die Bewegung nicht berechnen')
    read()
    if (event) for (let i=44; i<64 && packet[i]; i++) event(events[packet[i]])
  }

  function update(dt, keys, yaw, event, aim = 0) {
    const input = [dt, yaw, aim, keys.has('KeyD')-keys.has('KeyA'), keys.has('KeyS')-keys.has('KeyW'),
      +keys.has('Space'), +(keys.has('ControlLeft') || keys.has('ControlRight') || keys.has('KeyC')),
      +keys.has('KeyG'), +(keys.has('ShiftLeft') || keys.has('ShiftRight'))]
    step(input, event)
    return input
  }

  return player
}
