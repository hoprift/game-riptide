import { Vector3, MathUtils } from 'three'

import balance from './balance.json' with {type:'json'}
export const catalog=balance
export const knife=catalog.findIndex(item=>item.melee)
export const choices=[1,2].map(slot=>catalog.flatMap((item,i)=>item.slot===slot?[i]:[]))
const capacity=catalog.map(item=>item.max)

export function damageAt(index,distance,head=false){
  const item=catalog[index]
  const t=MathUtils.clamp((distance-item.falloffStart)/(item.falloffEnd-item.falloffStart),0,1)
  return Math.round((head?item.head:item.body)*(1-t*(1-item.minFactor)))
}

// Angular offsets for the arcade camera. Keep the sequence independent of render FPS.
export function createRecoil(){
  const sweep=[.04,.12,.19,.28,.32,.18,-.08,-.29,-.42,-.45,-.28,-.12,.08,.28,.37,.31]
  let age=1,step=0,up=0,side=0
  return {
    x:0,y:0,
    push(index,aim){
      if(age>.28)step=0
      const force=catalog[index].kick*(1-.38*aim)
      const phase=step<sweep.length?step:6+(step-6)%10
      side=MathUtils.clamp(side+force*sweep[phase],-.045,.045)
      up=Math.min(.13,up+force*(step<5?1:.72))
      age=0
      step++
    },
    update(dt){
      age+=dt
      const recovery=Math.min(dt,Math.max(0,age-.13))
      const decay=Math.exp(-9*recovery)
      up*=decay
      side*=decay
      this.y=MathUtils.damp(this.y,up,32,dt)
      this.x=MathUtils.damp(this.x,side,32,dt)
    },
    reset(){this.x=this.y=up=side=step=0;age=1}
  }
}

export function createLoadout(event = () => {}) {
  const stock = [...capacity]
  let equipped=[1,0,knife], slot=0, reload=0, draw=1
  return {
    get index() { return equipped[slot] },
    get slot() { return slot },
    restart(){
      draw=1
      slot=0
      reload=0
      capacity.forEach((value,i)=>stock[i]=value)
    },
    modelAt(i) { return equipped[i] },
    equip(pair) {
      if(!Array.isArray(pair)||pair.length!==2||!choices.every((ids,i)=>ids.includes(pair[i])))return false
      if(slot<2&&equipped[slot]!==pair[slot])reload=draw=0
      equipped=[...pair,knife]
      return true
    },
    get ammo() { return stock[equipped[slot]] },
    ammoAt(i) { return stock[equipped[i]] },
    get max() { return capacity[equipped[slot]] },
    get draw() { return draw },
    get reload() { return reload },
    switchTo(i) {
      if (i === slot || !Number.isInteger(i) || i < 0 || i >= equipped.length) return false
      draw = 0
      slot = i
      reload = 0
      event('switch', equipped[slot])
      return true
    },
    refill() {
      if (draw<1 || reload || stock[equipped[slot]] === capacity[equipped[slot]]) return false
      reload = Number.EPSILON
      event('reload', equipped[slot])
      return true
    },
    update(dt) {
      const item=catalog[equipped[slot]]
      draw=Math.min(1,draw+dt/item.draw)
      if (!reload) return
      reload += dt / item.reload
      if (reload >= 1 - 1e-9) {
        stock[equipped[slot]] = capacity[equipped[slot]]
        reload = 0
      }
    },
    shoot() {
      if (reload||draw<1) return false
      if (catalog[equipped[slot]].melee) {
        event('slash',equipped[slot])
        return true
      }
      if (!stock[equipped[slot]]) {
        this.refill()
        return false
      }
      stock[equipped[slot]]--
      event('shot', equipped[slot])
      return true
    },
  }
}

export function spreadAngle({aim = 0, grounded = true, speed = 0, sneak = false, index = 0}) {
  if(catalog[index].melee)return 0
  const movement = Math.min(1, speed / 8.6)
  const base = MathUtils.lerp(catalog[index].hip, catalog[index].focused, MathUtils.clamp(aim, 0, 1))
  if (!grounded) return base + .064 + .018 * movement
  return sneak ? base * .72 : base + .026 * movement ** 2
}

// Uniform solid-angle sample around the incoming normalized camera direction.
const tangent = new Vector3(), bitangent = new Vector3()
export function scatter(direction, angle, random = Math.random) {
  const azimuth = random() * Math.PI * 2
  const z = 1 - random() * (1 - Math.cos(angle))
  const radius = Math.sqrt(1 - z*z)
  if (Math.abs(direction.y) > .99) tangent.set(1, 0, 0)
  else tangent.set(0, 1, 0)
  tangent.cross(direction).normalize()
  bitangent.crossVectors(direction, tangent)
  return direction.multiplyScalar(z)
    .addScaledVector(tangent, radius * Math.cos(azimuth))
    .addScaledVector(bitangent, radius * Math.sin(azimuth))
}

// One ray origin followed by up to ten impact points (shotgun).
export function nearMiss(paths,eye,rotation){
  if(!Array.isArray(paths)||paths.length<6||paths.length>33||paths.length%3||
    !paths.every(n=>Number.isFinite(n)&&Math.abs(n)<200))return
  const start=new Vector3().fromArray(paths)
  const chest=eye.clone().sub(start)
  chest.y-=.4
  const dir=new Vector3()
  let closest=1.65,pass
  for(let i=3;i<paths.length;i+=3){
    dir.fromArray(paths,i).sub(start)
    const length=dir.length()
    const along=chest.dot(dir.normalize())
    // A wall impact before the listener is not a pass.
    if(along<=0||along>=length)continue
    const offset=dir.multiplyScalar(along).sub(chest)
    const distance=offset.length()
    if(distance>=closest)continue
    closest=distance
    offset.applyQuaternion(rotation.clone().invert())
    pass={angle:Math.atan2(-offset.y,offset.x),strength:1-distance/1.65}
  }
  return pass
}
