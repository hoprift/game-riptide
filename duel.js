import * as T from 'three'
import {createDuelMap} from './duel-map.js'
import {createMomiji} from './momiji.js'
import {addFrostDetails} from './frost-details.js'
import {createAvatar} from './avatar.js'
import {createWeapon} from './arsenal.js'
import {createSight} from './sight.js'
import {catalog} from './gameplay.js'
import {createMotionBuffer,createPoseSender} from './remote-motion.js'

// Batch repeated single-mesh Forma exports before adding the animated avatars.
// Unique assets (notably the moving lift) retain their original transforms.
export function batchScenery(scene){
  const groups=new Map()
  scene.updateMatrixWorld(true)
  for(const root of scene.children){
    if(!root.isGroup||root.children.length!==1)continue
    const mesh=root.children[0]
    if(!mesh.isMesh||mesh.isSkinnedMesh||mesh.children.length||mesh.material.transparent)continue
    if(!groups.has(mesh.geometry))groups.set(mesh.geometry,[])
    groups.get(mesh.geometry).push(mesh)
  }
  for(const [geometry,meshes] of groups){
    const first=meshes[0]
    if(meshes.length<2||meshes.some(m=>m.material!==first.material))continue
    const batch=new T.InstancedMesh(geometry,first.material,meshes.length)
    batch.castShadow=first.castShadow
    batch.receiveShadow=first.receiveShadow
    meshes.forEach((mesh,i)=>{
      batch.setMatrixAt(i,mesh.matrixWorld)
      scene.remove(mesh.parent)
    })
    batch.computeBoundingSphere()
    scene.add(batch)
  }
}

export async function createArena(sound,map='frostwerk'){
  const scene=new T.Scene(),boxes=[]
  const solid=(x,y,z,w,h,d)=>boxes.push(new T.Box3().setFromCenterAndSize(
    new T.Vector3(x,y,z),new T.Vector3(w,h,d)))
  let animateYard
  if(map==='momiji')animateYard=await createMomiji(scene,solid)
  else{
    await createDuelMap(scene,solid)
    animateYard=await addFrostDetails(scene,solid)
  }
  batchScenery(scene)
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
  return {map,scene,boxes,visibility,targets:[target],discs:[],spawn,receive,update,removeOpponent}
}
