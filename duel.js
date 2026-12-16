import * as T from 'three'
import {createMomiji} from './momiji.js'
import {createFrostwerk} from './frostwerk.js'
import {createAvatar} from './avatar.js'
import {createWeapon} from './arsenal.js'
import {createSight} from './sight.js'
import {catalog} from './gameplay.js'
import {createMotionBuffer,createPoseSender} from './remote-motion.js'

export async function createArena(sound,map='frostwerk'){
  const scene=new T.Scene(),boxes=[]
  // Returns the box so Forma maps can remove theirs again (map dispose, live reload).
  const solid=(x,y,z,w,h,d)=>{
    const box=new T.Box3().setFromCenterAndSize(new T.Vector3(x,y,z),new T.Vector3(w,h,d))
    boxes.push(box)
    return box
  }
  solid.remove=box=>{
    const i=boxes.indexOf(box)
    if(i>=0)boxes.splice(i,1)
  }
  let animateYard
  animateYard=await (map==='momiji'?createMomiji:createFrostwerk)(scene,solid)
  const visibility=createSight(boxes,new T.Group())
  const bot=createAvatar(1)
  scene.add(bot.root)
  const target={bot,height:1.81,wait:0}
  const motion=createMotionBuffer(),sender=createPoseSender()
  const models=new Map()
  let pose,weapon,lastStep,previousFire
  function spawn(side,index=1){
    motion.reset()
    sender.reset()
    target.wait=lastStep=previousFire=0
    target.height=1.81
    bot.root.visible=true
    bot.root.position.set(0,0,-17*side)
    bot.root.rotation.y=side===1?Math.PI:0
    pose={index,x:0,y:0,z:-17*side,yaw:bot.root.rotation.y,fire:0,speed:0}
  }
  function receive(data){
    if(!catalog[data.index]||!['x','y','z','yaw','pitch'].every(k=>Number.isFinite(data[k])))return
    if(!motion.push(data,performance.now()))return
    if(data.fire>previousFire+.2&&target.wait===0)sound.play(catalog[data.index].melee?'slash':'shot',data.index)
    previousFire=data.fire||0
  }
  function update(dt,time,local,party){
    animateYard(time)
    const now=performance.now()
    if(party.live)sender.update(local,now,party.publish)
    if(!bot.root.visible)return
    pose=motion.sample(now)||pose
    if(Number.isSafeInteger(pose.steps)&&pose.steps>lastStep){
      lastStep=pose.steps
      if(party.live&&!pose.silent&&pose.grounded&&!pose.slide){
        const dx=pose.x-local.x,dz=pose.z-local.z
        const distance=Math.hypot(dx,pose.y-local.y,dz)
        const pan=(dx*Math.cos(local.yaw)-dz*Math.sin(local.yaw))/Math.max(.5,Math.hypot(dx,dz))
        sound.remoteStep({distance,pan,speed:pose.speed,sneak:pose.sneak,surface:pose.surface})
      }
    }
    if(!models.has(pose.index)){
      const model=createWeapon(pose.index,false,0)
      bot.socket.add(model.root)
      models.set(pose.index,model)
    }
    if(weapon!==models.get(pose.index)){
      if(weapon)weapon.root.visible=false
      weapon=models.get(pose.index)
      weapon.root.visible=true
    }
    bot.root.position.set(pose.x,pose.y,pose.z)
    bot.root.rotation.y=pose.yaw
    target.height=T.MathUtils.damp(target.height,pose.sneak||pose.slide?1.19:1.81,16,dt)
    pose.dt=dt
    pose.time=time
    bot.update(pose)
    weapon.update(pose)
  }
  function removeOpponent(){
    target.wait=1
    bot.root.visible=false
  }
  // dispose: frees the map (Forma world, runtime effects, its collision boxes); the game keeps both arenas loaded.
  const dispose=()=>animateYard.dispose?.()
  return {map,scene,boxes,visibility,targets:[target],discs:[],spawn,receive,update,removeOpponent,dispose}
}
