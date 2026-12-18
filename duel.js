import {acousticPath,impactMaterial} from './feedback.js'
import * as T from 'three'
import {createMomiji} from './momiji.js'
import {createFrostwerk} from './frostwerk.js'
import {createAvatar} from './avatar.js'
import {createWeapon} from './arsenal.js'
import {createSight} from './sight.js'
import {catalog} from './gameplay.js'
import {relativeSound} from './audio.js'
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
  const acoustics=acousticPath(visibility), classify=impactMaterial()
  const materialAt=(ray,point)=>classify(animateYard.world,ray,point)
  const bot=createAvatar(1)
  scene.add(bot.root)
  const target={bot,height:1.81,wait:0}
  // Prediction uses the latest server pose, ahead of the smoothed avatar.
  const opponent={active:false}
  const motion=createMotionBuffer(),sender=createPoseSender()
  const models=new Map()
  let pose,weapon,lastStep,previousFire,listener
  function spawn(side,index=1){
    motion.reset()
    listener=null
    sender.reset()
    target.wait=lastStep=previousFire=0
    target.height=1.81
    bot.root.visible=true
    bot.root.position.set(0,0,-17*side)
    Object.assign(opponent,{active:true,x:0,y:0,z:-17*side,crouch:0})
    bot.root.rotation.y=side===1?Math.PI:0
    pose={index,x:0,y:0,z:-17*side,yaw:bot.root.rotation.y,fire:0,speed:0}
  }
  function receive(data){
    if(!catalog[data.index]||!['x','y','z','yaw','pitch'].every(k=>Number.isFinite(data[k])))return
    if(!motion.push(data,performance.now()))return
    const {x,y,z,crouch=0}=data
    Object.assign(opponent,{x,y,z,crouch})
    if((data.fire===1||data.fire>previousFire+.2)&&target.wait===0&&listener){
      if(catalog[data.index].melee)sound.play('slash',data.index)
      else sound.play('remoteShot',{weapon:data.index,...relativeSound(data,listener),...acoustics(data,listener)})
    }
    previousFire=data.fire||0
    return target.wait===0&&!!listener
  }
  function update(dt,time,local,party){
    listener=local
    animateYard(time)
    const now=performance.now()
    if(party.live)sender.update(local,now,party.publish)
    if(!bot.root.visible)return
    pose=motion.sample(now)||pose
    if(Number.isSafeInteger(pose.steps)&&pose.steps>lastStep){
      lastStep=pose.steps
      if(party.live&&!pose.silent&&pose.grounded&&!pose.slide){
        sound.remoteStep({...relativeSound(pose,local),...acoustics(pose,local),speed:pose.speed,sneak:pose.sneak,surface:pose.surface})
      }
    }
    if(!models.has(pose.index)){
      const model=createWeapon(pose.index,false,0)
      models.set(pose.index,model)
    }
    if(weapon!==models.get(pose.index)){
      weapon?.root.removeFromParent()
      weapon=models.get(pose.index)
      bot.socket.add(weapon.root)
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
    opponent.active=false
    target.wait=1
    bot.root.visible=false
  }
  // dispose: frees the map (Forma world, runtime effects, its collision boxes); the game keeps both arenas loaded.
  const dispose=()=>animateYard.dispose?.()
  return {get scenery(){return animateYard.world.root},map,scene,boxes,opponent,visibility,materialAt,targets:[target],discs:[],spawn,receive,update,removeOpponent,dispose}
}
