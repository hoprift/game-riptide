import {acousticPath,impactMaterial} from './feedback.js'
import * as T from 'three'
import {arenas} from './arena-registry.js'
import {createAvatar} from './avatar.js'
import {createWeapon} from './arsenal.js'
import {createSight} from './sight.js'
import {catalog} from './gameplay.js'
import {relativeSound} from './audio.js'
import {createReplay} from './replay.js'
import {createMotionBuffer,createPoseSender} from './remote-motion.js'

export async function createArena(sound,map='frostwerk',sourceHands){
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
  const create=arenas.get(map)
  if(!create)throw Error("Unknown arena "+map)
  const animateYard=await create(scene,solid)
  const visibility=createSight(boxes,new T.Group())
  const acoustics=acousticPath(visibility), classify=impactMaterial()
  const materialAt=(ray,point)=>classify(animateYard.world,ray,point)
  const sender=createPoseSender(),pool=[],remotes=new Map()
  const replay=createReplay()
  const hands=new T.Scene(),firstPerson=new Map()
  const lighting=sourceHands?.children.filter(node=>node.isLight).map(light=>light.clone())
  if(lighting?.length)hands.add(...lighting)
  let victim,held,viewerPose,lastShot,finalHit,confirmed
  function createRemote(){
    const bot=createAvatar(1)
    scene.add(bot.root)
    const target={bot,height:1.81,wait:0}
    // Prediction uses the latest server pose, ahead of the smoothed avatar.
    const opponent={active:false}
    const motion=createMotionBuffer()
    const marker=new T.Sprite(new T.SpriteMaterial({color:0x50ffcf,rotation:Math.PI/4}))
    marker.scale.setScalar(.2)
    marker.visible=false
    bot.root.add(marker)
    const models=new Map()
    let latest,pose,weapon,lastStep,previousFire,listener
    function spawn(p,me,index){
      const [x,y,z]=p.start
      target.id=p.id
      target.ally=p.team===me.team
      marker.visible=target.ally
      motion.reset()
      latest=listener=null
      target.wait=lastStep=previousFire=0
      target.height=1.81
      bot.root.visible=true
      bot.root.position.set(x,y,z)
      Object.assign(opponent,{active:true,x,y,z,crouch:0})
      bot.root.rotation.y=z<0?Math.PI:0
      pose={index,x,y,z,yaw:bot.root.rotation.y,fire:0,speed:0,pitch:0,draw:1,grounded:true,
        strafe:0,forward:0,vertical:0,land:0,mantle:0,aim:0,reload:0,crouch:0}
    }
    function receive(data){
      if(!catalog[data.index]||!['x','y','z','yaw','pitch'].every(k=>Number.isFinite(data[k])))return
      if(!motion.push(data,performance.now()))return
      latest=data
      const {x,y,z,crouch=0}=data
      Object.assign(opponent,{x,y,z,crouch})
      if((data.fire===1||data.fire>previousFire+.2)&&target.wait===0&&listener&&replay.watching?.mode!=='killcam'){
        if(catalog[data.index].melee)sound.play('slash',data.index)
        else sound.play('remoteShot',{weapon:data.index,...relativeSound(data,listener),...acoustics(data,listener)})
      }
      previousFire=data.fire||0
      return target.wait===0&&!!listener
    }
    function sample(local,party){
      listener=local
      const now=performance.now()
      if(target.wait)return
      pose=motion.sample(now)||pose
      listener=local??pose
      if(Number.isSafeInteger(pose.steps)&&pose.steps>lastStep){
        lastStep=pose.steps
        if((party.live||replay.watching?.mode==='spectator')&&!pose.silent&&pose.grounded&&!pose.slide){
          sound.remoteStep({...relativeSound(pose,listener),...acoustics(pose,listener),speed:pose.speed,sneak:pose.sneak,surface:pose.surface})
        }
      }
      return pose
    }
    function render(pose,dt,time,hide=false){
      bot.root.visible=!!pose&&!hide
      if(!bot.root.visible)return
      const variant=pose.variant??0
      const key=pose.index*3+variant
      if(!models.has(key)){
        const model=createWeapon(pose.index,false,variant)
        models.set(key,model)
      }
      if(weapon!==models.get(key)){
        weapon?.root.removeFromParent()
        weapon=models.get(key)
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
    return {mute(){listener=null},get latest(){return latest},spawn,receive,sample,render,removeOpponent,target,opponent}
  }
  const targets=[],opponents=[]
  function spawn(state,index){
    replay.reset()
    victim?.removeOpponent()
    viewerPose=lastShot=finalHit=null
    confirmed=false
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
  function killed(data,state){
    const now=performance.now(),finalPose=remotes.get(data.by)?.latest
    if(state.you===data.target)finalHit=data
    if(state.you===data.target&&finalPose)replay.record(data.by,{...finalPose,fire:1},now)
    replay.killed(data,state,now)
  }
  function update(dt,time,local,party,camera){
    animateYard(time)
    const now=performance.now(),state=party.state
    if(party.live){
      sender.update(local,now,party.publish)
      if(state)replay.record(state.you,local,now)
    }
    const view=state&&replay.update(state,now)
    let pov=view?.pose
    // If the last teammate is offline, wait without revealing live enemies
    // from a free camera or a listener left at the death location.
    const waiting=!view&&state?.phase==='live'&&state.players.find(p=>p.id===state.you)?.hp===0
    const followed=view?.mode==='spectator'?remotes.get(view.id):null
    if(followed)pov=followed.sample(null,party)
    for(const [id,remote] of remotes){
      const pose=waiting?undefined:remote===followed?pov:remote.sample(pov??local,party)
      if(state&&party.live&&pose)replay.record(id,pose,now)
      if(waiting)remote.mute()
      remote.render(view?.poses?view.poses.get(id):pose,dt,time,view?.id===id)
    }
    if(view?.poses){
      victim??=createRemote()
      victim.render(view.poses.get(state.you),dt,time)
    }else victim?.removeOpponent()
    viewerPose=pov
    if(!pov||!camera)return
    const {index,x,y,z,pitch,yaw,crouch=0,aim=0}=pov
    camera.position.set(x,y+1.61-.62*crouch,z)
    camera.rotation.set(pitch,yaw,0,'YXZ')
    camera.fov=74-(index===3?45:index===7?40:index===8?10:20)*aim
    camera.updateProjectionMatrix()
    const variant=pov.variant??0
    const key=index*3+variant
    if(!firstPerson.has(key))firstPerson.set(key,createWeapon(index,true,variant))
    const model=firstPerson.get(key)
    if(held!==model){
      held?.root.removeFromParent()
      held=model
      held.root.visible=true
      hands.add(held.root)
    }
    held.update({...pov,dt,time})
    if(view.poses&&pov.fire>.4&&(!lastShot||pov.fire>lastShot+.1))sound.play(catalog[index].melee?'slash':'shot',index)
    if(view.progress===1&&!confirmed){
      confirmed=true
      sound.play('kill',{head:finalHit.head,streak:1,duel:true})
    }
    lastShot=pov.fire
  }
  function drawViewer(renderer,view,bayonetView){
    if(!viewerPose)return
    renderer.clearDepth()
    renderer.render(hands,catalog[viewerPose.index].melee?bayonetView:view)
  }
  // dispose: frees the map (Forma world, runtime effects, its collision boxes); the game keeps both arenas loaded.
  const dispose=()=>animateYard.dispose?.()
  return {killed,drawViewer,nextViewer:replay.nextViewer,get watching(){return replay.watching},renderWorld:animateYard.renderWorld,get scenery(){return animateYard.world.root},map,minZ:animateYard.minZ??-21,scene,boxes,opponents,find,visibility,materialAt,targets,discs:[],spawn,receive,update,removeOpponent,dispose}
}
