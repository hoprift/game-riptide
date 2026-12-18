import {acousticPath,impactMaterial} from './feedback.js'
import * as T from 'three'
import {createNordkai} from './nordkai.js'
import {createSirocco} from './sirocco.js'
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
  const create={momiji:createMomiji,frostwerk:createFrostwerk,sirocco:createSirocco,nordkai:createNordkai}[map]
  const animateYard=await create(scene,solid)
  const visibility=createSight(boxes,new T.Group())
  const acoustics=acousticPath(visibility), classify=impactMaterial()
  const materialAt=(ray,point)=>classify(animateYard.world,ray,point)
  const sender=createPoseSender(),pool=[],remotes=new Map()
  function createRemote(){
    const bot=createAvatar(1)
    scene.add(bot.root)
    const target={bot,height:1.81,wait:0}
    // Prediction uses the latest server pose, ahead of the smoothed avatar.
    const opponent={active:false}
    const motion=createMotionBuffer()
    const marker=new T.Sprite(new T.SpriteMaterial({color:0x50ffcf,rotation:Math.PI/4}))
    marker.scale.setScalar(.2)
    bot.root.add(marker)
    const models=new Map()
    let pose,weapon,lastStep,previousFire,listener
    function spawn(p,me,index){
      const [x,y,z]=p.start
      target.id=p.id
      target.ally=p.team===me.team
      marker.visible=target.ally
      motion.reset()
      listener=null
      target.wait=lastStep=previousFire=0
      target.height=1.81
      bot.root.visible=true
      bot.root.position.set(x,y,z)
      Object.assign(opponent,{active:true,x,y,z,crouch:0})
      bot.root.rotation.y=z<0?Math.PI:0
      pose={index,x,y,z,yaw:bot.root.rotation.y,fire:0,speed:0}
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
      const now=performance.now()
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
      marker.position.y=target.height+.32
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
    return {spawn,receive,update,removeOpponent,target,opponent}
  }
  const targets=[],opponents=[]
  function spawn(state,index){
    sender.reset()
    for(const remote of remotes.values())remote.removeOpponent()
    remotes.clear()
    targets.length=opponents.length=0
    const me=state.players.find(p=>p.id===state.you)
    for(const p of state.players){
      if(p===me)continue
      const remote=pool[remotes.size]??=createRemote()
      remote.spawn(p,me,index)
      remotes.set(p.id,remote)
      opponents.push(remote.opponent)
      if(!remote.target.ally)targets.push(remote.target)
    }
  }
  const find=id=>remotes.get(id)?.target
  const receive=data=>remotes.get(data.id)?.receive(data)
  const removeOpponent=id=>remotes.get(id)?.removeOpponent()
  function update(dt,time,local,party){
    animateYard(time)
    if(party.live)sender.update(local,performance.now(),party.publish)
    for(const remote of remotes.values())remote.update(dt,time,local,party)
  }
  // dispose: frees the map (Forma world, runtime effects, its collision boxes); the game keeps both arenas loaded.
  const dispose=()=>animateYard.dispose?.()
  return {get scenery(){return animateYard.world.root},map,minZ:animateYard.minZ??-21,scene,boxes,opponents,find,visibility,materialAt,targets,discs:[],spawn,receive,update,removeOpponent,dispose}
}
