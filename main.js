import {createParty} from './party.js'
import {createElimination} from './elimination.js'
import {showDamage} from './party-ui.js'
import {createHitEffects} from './hit-effects.js'
import * as T from 'three'
import {createLobby} from './lobby.js'
import {createMap} from './map.js'
import {createRange,stations} from './range.js'
import {createHolograms,updateTargets,updateDiscs} from './training.js'
import {createSight} from './sight.js'
import {createProps} from './props.js'
import {createMovement} from './movement.js'
import {createCameraFeel} from './camera-feel.js'
import {createAvatar} from './avatar.js'
import {createWeapon} from './arsenal.js'
import {createAudio,createDuelCues} from './audio.js'
import {createHUD} from './hud.js'
import {createScoreboard} from './scoreboard.js'

import {createSettings} from './settings.js'
import {createEquipment} from './equipment.js'
import {catalog,damageAt,createRecoil,createLoadout,scatter,spreadAngle,nearMiss} from './gameplay.js'

let scale=1, redraw=true
const V=T.Vector3, damp=T.MathUtils.damp
const renderer=new T.WebGLRenderer({antialias:true})
const canvas=renderer.domElement
document.body.append(canvas)
renderer.autoClear=false
renderer.shadowMap.enabled=true
renderer.shadowMap.type=T.PCFShadowMap
const scene=new T.Scene(), hands=new T.Scene()
const camera=new T.PerspectiveCamera(74,1,.025,300), view=new T.PerspectiveCamera(74,1,.025,4)
const bayonetView=new T.PerspectiveCamera(40,1,.025,4)
function resize(){
  redraw=true
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.6)*scale)
  renderer.setSize(innerWidth,innerHeight)
  for(const cam of [camera,view,bayonetView]){
    cam.aspect=innerWidth/innerHeight
    if(cam===bayonetView)cam.fov=T.MathUtils.radToDeg(2*Math.atan(Math.tan(T.MathUtils.degToRad(20))*Math.max(1,1.52/cam.aspect)))
    cam.updateProjectionMatrix()
  }
}
resize()
addEventListener('resize',resize)
const sun=new T.DirectionalLight(0xffefd7,2)
sun.position.set(-18,27,17)
sun.castShadow=true
Object.assign(sun.shadow.camera,{left:-28,right:28,top:28,bottom:-28,near:.1,far:80})
sun.shadow.mapSize.set(2048,2048)
sun.shadow.normalBias=.02
scene.add(sun,sun.target,new T.HemisphereLight(0xcbefff,0xfac7a0,1.72))
const fill=new T.DirectionalLight(0xfff4db,2.1)
fill.position.set(-2,4,1)
hands.add(fill,new T.HemisphereLight(0xeafaff,0xd7b5a3,1.8))
const boxes=[]
function solid(x,y,z,w,h,d){
  boxes.push(new T.Box3().setFromCenterAndSize(new V(x,y,z),new V(w,h,d)))
}
await createMap(scene,solid)
const discs=createRange(scene,solid)
const walls=boxes.slice()
const props=await createProps(scene,solid)
const visibility=createSight(walls,props)
let player=createMovement(boxes)
const avatar=createAvatar(), sound=createAudio(),hud=createHUD()
const duelCues=createDuelCues(sound.play)
const scoreboard=createScoreboard()
const hitEffects=createHitEffects()
hitEffects.attach(scene)
const elimination=createElimination()
const impacts=new Map()
let sequence=0
scene.add(avatar.root)
const models=catalog.map(()=>new Map())
function selectModels(variants){
  for(const entry of weapons||[])entry.fp.root.visible=entry.tp.root.visible=false
  return [0,1,2].map(slot=>{
    const i=loadout.modelAt(slot),variant=variants[i]
    const cache=models[i]
    if(!cache.has(variant)){
      const fp=createWeapon(i,true,variant),tp=createWeapon(i,false,variant)
      hands.add(fp.root)
      avatar.socket.add(tp.root)
      cache.set(variant,{fp,tp})
    }
    for(const {fp,tp} of cache.values())fp.root.visible=tp.root.visible=false
    return cache.get(variant)
  })
}
let weapons
const targets=createHolograms(scene,stations)
let discHits=0
const start=document.querySelector('#start'),button=document.querySelector('#resume')
const options=document.querySelector('#pause-settings')
const keys=new Set(), actions=new Map()
const loadout=createLoadout((name,index)=>{
  sound.play(name,index,catalog[index].reload)
})
let active=false,started=false,third=false,muted=false,requested=false
let danceStart=null
let inspectStart=null
function stopDance(){
  danceStart=null
  document.body.classList.remove('emoting')
}
function danceTime(){
  if(danceStart===null)return
  const elapsed=(performance.now()-danceStart)/1000
  if(elapsed<8)return elapsed
  stopDance()
}
let yaw=0,pitch=0,aim=0,kills=0,time=0,fire=0,cooldown=0
const cameraFeel=createCameraFeel()
let foot=0,steps=0
const recoil=createRecoil()
const sight=new V(0,0,-1)
let fps=0,frames=0,sampleStart=performance.now()
function configure(config){
  sound.volumes(config)
  redraw=true
  if(scale!==config.scale){scale=config.scale;resize()}
  renderer.shadowMap.enabled=config.shadows
  weapons=selectModels(config.variants)
  hud.configure(config,loadout)
  document.body.style.setProperty('--duel-scale',config.hudScale)
  actions.clear()
  for(const [action,code] of Object.entries(config.bindings))actions.set(code,action)

}
const settings=createSettings(configure,()=>{
  const trigger=started?options:document.querySelector('#options')
  trigger.focus()
})
const lobby=createLobby(renderer,resumeGame,()=>settings.open(),toggleLobbyDance)
function toggleLobbyDance(){
  if(danceStart===null){
    danceStart=performance.now()
    document.body.classList.add('emoting')
  }else stopDance()
  party.emote(danceStart!==null)
}
function unlockLobby(){
  if(!started){sound.unlock();sound.lobbyMusic(true)}
}
addEventListener('pointerdown',unlockLobby,{once:true})
addEventListener('keydown',unlockLobby,{once:true})
third=settings.value.third
muted=settings.value.muted
sound.mute(muted)
document.addEventListener('click',event=>{
  const control=event.target.closest('button:enabled')
  if(control&&(!control.hasAttribute('data-model')||!started))sound.play('ui')
},true)
const equipment=createEquipment(loadout,settings,config=>{
  sound.play('purchase')
  fire=cooldown=aim=0
  recoil.reset()
  configure(config)
},resumeGame)
configure(settings.value)
options.onclick=()=>settings.open()
const solo={scene,boxes,visibility,targets,discs}
let world=solo,arena,loading
const thirdPerson=()=>world===solo?third:party.state?.third===true
const arenas={}
const party=createParty({
  equipment,
  emote:lobby.guestDance,
  async prepare(){
    if(arena)return
    loading??=import('./duel.js').then(m=>Promise.all(['frostwerk','momiji'].map(map=>m.createArena(sound,map))))
    try{
      for(const level of await loading)arenas[level.map]=level
      arena=arenas.frostwerk
    }finally{loading=null}
  },
  round:spawnRound,
  exit:backToLobby,
  pose(data){
    if(!arena.receive(data)||!active||!party.live||!data.miss||catalog[data.index].melee)return
    const pass=nearMiss(data.miss,eye,camera.quaternion)
    if(pass)hud.flyby(pass)
  },
  hit(data,state){
    if(data.by===state.you){
      const enemy=arena.targets[0]
      const feet=enemy.bot.root.position
      const point=impacts.get(data.sequence)??feet.clone().add(new V(0,enemy.height*.7,0))
      impacts.delete(data.sequence)
      hitEffects.impact(point,data.killed,data.head,data.damage,feet,enemy.height)
      const streak=hud.hit(data.killed,data.head,'DUELL')
      sound.play(data.killed?'kill':'hit',{head:data.head,streak,duel:true})
      if(data.killed)arena.removeOpponent()
    }else{
      const enemy=arena.targets[0].bot.root.position
      const dx=enemy.x-player.position.x,dz=enemy.z-player.position.z
      sound.play('damage',{shielded:data.shieldDamage>0,broken:data.shieldBroken})
      showDamage(Math.atan2(dx*Math.cos(yaw)-dz*Math.sin(yaw),-dx*Math.sin(yaw)-dz*Math.cos(yaw)),data)
    }
  },
  phase(state){
    duelCues(state,false,performance.now())
    sound.round(state)
    if(state.phase!=='live'){keys.clear();requested=false;stopDance()}
    if(state.phase==='break'||state.phase==='finished'){
      if(settings.isOpen)settings.close()
      if(equipment.open)equipment.close()
      elimination.finish(state)
      if(state.phase==='finished')pauseGame()
      else if(!active)setPlaying(true)
    }
    redraw=true
  }
})
function moveTo(next){
  world=next
  hitEffects.attach(world.scene)
  world.scene.add(avatar.root,...chips.map(c=>c.m))
  document.body.classList.toggle('duel',world!==solo)
  document.querySelector('#pause-map').textContent=world===solo?'CALA SOL　 /　 SHOOTING RANGE':world.map.toUpperCase()+'　 /　 DUELL LÄUFT WEITER'
}
function spawnRound(state){
  equipment.closeParty()
  arena=arenas[state.map]??arenas.frostwerk
  const first=world===solo
  if(first&&!state.free){
    equipment.useFixed(state.loadout)
    configure(settings.value)
  }
  if(first||state.round===1){
    if(settings.isOpen)settings.close()
    if(world!==arena)moveTo(arena)
    lobby.hide()
    started=true
    setPlaying(true)
    resumeGame()
  }
  const side=(state.players[0].id===state.you?1:-1)*(state.round%2?1:-1)
  arena.spawn(side,state.free?1:state.loadout[0])
  resetPlayer(createMovement(arena.boxes,-21))
  player.position.z=17*side
  yaw=side===1?0:Math.PI
  redraw=true
}
document.querySelector('#leave').onclick=()=>{
  if(world!==solo)party.leave()
  else backToLobby()
}
function backToLobby(){
  scoreboard.show(false)
  if(equipment.restorePersonal())configure(settings.value)
  if(settings.isOpen)settings.close()
  if(equipment.open)equipment.close()
  active=false
  sound.environment({active:false})
  if(document.pointerLockElement===canvas)document.exitPointerLock()
  mouseHint.hidden=true
  if(world!==solo)moveTo(solo)
  document.body.classList.add('hide-hud')
  started=false
  sound.lobbyMusic(true)
  start.hidden=true
  resetPlayer(createMovement(boxes))
  lobby.show()
  redraw=true
}
function resetPlayer(next){
  inspectStart=null
  stopDance()
  elimination.reset()
  impacts.clear()
  hitEffects.reset()
  hud.resetFeedback()
  keys.clear()
  requested=false
  player=next
  loadout.restart()
  discHits=0
  for(const plate of discs)plate.wait=0
  yaw=pitch=aim=kills=time=fire=cooldown=foot=steps=0
  cameraFeel.reset()
  recoil.reset()
  for(const t of targets){t.hp=100;t.wait=0;t.bot.root.visible=true}
  for(const c of chips)c.m.visible=false
  for(const a of document.querySelector('#rt-hud').getAnimations({subtree:true}))a.cancel()
  camera.fov=74
}
const mouseHint=document.querySelector('#mouse-hint')
button.onclick=resumeGame
async function resumeGame(){
  sound.unlock()
  try{await canvas.requestPointerLock()}catch{
    if(!started){document.querySelector('#lock-error').hidden=false;return}
    // Escape may release pointer lock without granting a new user activation.
    // Resume immediately and let the next gesture recapture the mouse.
    if(document.hasFocus()&&!equipment.open&&!settings.isOpen)setPlaying(true)
  }
}
document.addEventListener('pointerlockchange',()=>setPlaying(document.pointerLockElement===canvas))
function setPlaying(playing){
  if(!playing)scoreboard.show(false)
  if(!playing)inspectStart=null
  if(playing)sound.lobbyMusic(false)
  if(party.state?.phase==='finished'){
    playing=false
    if(document.pointerLockElement===canvas)document.exitPointerLock()
  }
  const wasActive=active
  if(!playing||!started)stopDance()
  active=playing
  if(!active)sound.environment({active:false})
  if(active&&!started){
    started=true
    document.querySelector('#lock-error').hidden=true
    lobby.hide()
  }
  if(!started)return
  start.hidden=active||equipment.open||party.state?.phase==='finished'
  document.body.classList.toggle('hide-hud',!start.hidden)
  mouseHint.hidden=!active||document.pointerLockElement===canvas
  if(!wasActive||!active){
    keys.clear()
    requested=false
    sampleStart=performance.now()
    frames=0
  }
}
function pauseGame(){
  setPlaying(false)
  if(document.pointerLockElement===canvas)document.exitPointerLock()
}
addEventListener('blur',()=>{if(active)pauseGame()})
function input(code,down,e){
  const action=actions.get(code)
  if(action==='Tab'&&started&&active&&!settings.isOpen&&!equipment.open){
    e.preventDefault()
    if(!e.repeat)scoreboard.show(down)
    return
  }
  if(party.state?.phase==='finished'){
    if(code==='Escape'&&down&&!e.repeat&&!document.body.classList.contains('finishing')){
      e.preventDefault()
      document.querySelector('#duel-return').click()
    }
    return
  }
  if(party.state?.phase==='break')return
  if(code==='Escape'){
    if(!started||settings.isOpen||equipment.open||!down||e.repeat)return
    e.preventDefault()
    if(active)pauseGame()
    else if(!start.hidden)resumeGame()
    return
  }
  if(action==='KeyT'&&down&&!e.repeat&&!settings.isOpen&&!document.querySelector('dialog[open]')&&
      !e.target.closest?.('input,textarea,[contenteditable=true]')&&(!started||active)){
    if(!started)toggleLobbyDance()
    else if(danceStart!==null)stopDance()
    else if((world===solo||party.live)&&player.grounded&&!player.slide&&!player.mantle&&
      !loadout.reload&&!keys.size&&!requested){
      inspectStart=null
      danceStart=performance.now()
      document.body.classList.add('emoting')
    }
    return
  }
  if(equipment.open){
    if(down&&!e.repeat&&action==='KeyB'&&e.type==='keydown'){
      e.preventDefault()
      equipment.dismiss()
    }
    return
  }
  if(!active)return
  if(!mouseHint.hidden&&down&&!e.repeat&&action!=='KeyB'){
    resumeGame()
    if(e.type==='mousedown')return
  }
  if(!action)return
  e.preventDefault()
  if(!down){keys.delete(action);return}
  if(keys.has(action)||e.repeat)return
  if(action==='KeyV'&&world!==solo)return
  if(action==='KeyI'){
    if(!thirdPerson()&&danceStart===null&&loadout.draw===1&&!loadout.reload&&!player.mantle&&!requested&&!keys.has('Mouse0')&&!keys.has('Mouse2'))
      inspectStart=inspectStart===null?performance.now():null
    return
  }
  if(['Mouse0','Mouse2','KeyV','KeyR','Digit1','Digit2','Digit3','WheelUp','WheelDown'].includes(action))inspectStart=null
  if(action!=='KeyM')stopDance()
  if(action==='KeyB'){
    if(world!==solo&&!party.state?.free)return
    equipment.showLoadout()
    pauseGame()
    return
  }
  keys.add(action)
  if(action==='Mouse0')requested=true
  if(action==='KeyV')third=!third
  if(action==='KeyM')sound.mute(muted=!muted)
  if(action==='KeyV'||action==='KeyM')settings.savePreferences(third,muted)
  if(action==='KeyR'&&!player.mantle)loadout.refill()
  let slot=-1
  if(/^Digit[123]$/.test(action))slot=Number(action[5])-1
  if(action==='WheelUp'||action==='WheelDown')slot=(loadout.slot+(action==='WheelUp'?2:1))%3
  if(slot>=0&&loadout.switchTo(slot)){
    fire=0
    recoil.reset()
    cooldown=.14
  }
}
addEventListener('keydown',e=>input(e.code,true,e))
addEventListener('keyup',e=>input(e.code,false,e))
addEventListener('mousedown',e=>input('Mouse'+e.button,true,e))
addEventListener('mouseup',e=>input('Mouse'+e.button,false,e))
addEventListener('wheel',e=>{
  if(!e.deltaY)return
  const code=e.deltaY<0?'WheelUp':'WheelDown'
  input(code,true,e)
  input(code,false,e)
},{passive:false})
addEventListener('mousemove',e=>{
  if(!active||!mouseHint.hidden||party.state?.phase==='break')return
  const sensitivity=.002*settings.value.sensitivity*(1-.38*aim)
  yaw-=e.movementX*sensitivity
  pitch=T.MathUtils.clamp(pitch-e.movementY*sensitivity,-1.36,1.36)
})
addEventListener('contextmenu',e=>{if(active)e.preventDefault()})
addEventListener('auxclick',e=>{if(active||settings.isOpen||equipment.open)e.preventDefault()})

// Pool the small luminous chips for impacts and hologram dissolves.
const chips=[],geo=new T.BoxGeometry(.06,.06,.06)
for(let i=0;i<64;i++){
  const m=new T.Mesh(geo,new T.MeshBasicMaterial())
  scene.add(m)
  m.visible=false
  chips.push({m,v:new V(),life:0})
}
let cursor=0
function burst(point,count,color){
  for(let i=0;i<count;i++){
    const c=chips[cursor++%chips.length]
    c.life=.25+Math.random()*.32
    c.m.visible=true
    c.m.material.color.set(i%3?color:0xfffbca)
    c.m.position.copy(point)
    c.v.set(Math.random()-.5,Math.random()-.25,Math.random()-.5).multiplyScalar(count>12?6:3)
  }
}
const ray=new T.Ray()
function aimRay(){
  ray.origin.copy(camera.position)
  ray.direction.copy(sight).normalize().applyQuaternion(camera.quaternion)
  return ray
}
function shoot(angle){
  const {index}=loadout
  if(!loadout.shoot())return
  const item=catalog[index]
  cooldown+=item.interval
  fire=1
  if(!item.melee){
    recoil.push(index,aim)
    hud.shot()
  }
  const paths=world!==solo&&!item.melee?[]:null
  for(let n=0;n<(item.pulses||1);n++)pulse(index,angle,paths)
  // One packet per trigger. A single pellet hit takes precedence over flybys.
  if(paths?.length===3*(item.pulses||1)){
    return [...ray.origin.toArray(),...paths].map(v=>Math.round(v*1000)/1000)
  }
}
function pulse(index,angle,paths){
  aimRay()
  if(angle)scatter(ray.direction,angle)
  const {impact,victim,disc,head:headHit,blocked}=world.visibility.trace(ray,world!==solo||avatar.root.visible?eye:null,world.targets,world.discs)
  const distance=victim?player.position.distanceTo(victim.bot.root.position):eye.distanceTo(impact)
  if(!damageAt(index,distance,true))return
  if(disc){
    disc.wait=1.3
    disc.root.visible=false
    discHits++
    hud.discHit(eye.distanceTo(impact),impact.distanceTo(disc.root.position)<disc.radius*.19)
    sound.play('hit',index)
    burst(impact,28,0xffc951)
    return
  }
  if(!victim){
    if(!blocked)paths?.push(impact.x,impact.y,impact.z)
    burst(impact,5,0xffbb60)
    return
  }
  const head=!catalog[index].melee&&headHit
  const amount=damageAt(index,distance,head)
  if(!amount)return
  if(world!==solo){
    // Keep positions for in-flight confirmations, even during overlapping hits.
    impacts.set(++sequence,impact.clone())
    if(impacts.size>64)impacts.delete(impacts.keys().next().value)
    party.publish({type:'hit',index,head,sequence})
    return
  }
  const damage=Math.min(victim.hp,amount)
  victim.hp-=damage
  const killed=victim.hp<=0
  if(killed){
    kills++
    victim.wait=2.4
    victim.bot.root.visible=false
  }
  const streak=hud.hit(killed,head)
  sound.play(killed?'kill':'hit',{head,streak})
  hitEffects.impact(impact,killed,head,damage,victim.bot.root.position)
}
const eye=new V(),offset=new V()
function inLab({x,y,z}){
  return Math.abs(Math.abs(x)-11)<2.5&&Math.abs(z-Math.sign(x)*2)<4&&y<4.6
}
function surfaceAt(p){
  if(world===solo||world.map==='momiji')return 'stone'
  return inLab(p)||p.y>.1?'metal':'snow'
}
function animate(dt){
  const emoteTime=danceTime()
  time+=dt
  const live=world===solo||party.live
  const indoor=world===solo?player.position.z<-28:world.map==='frostwerk'&&inLab(player.position)
  sound.environment({zone:world===solo?'coast':world.map==='momiji'?'mountain':'arctic',active,indoor,yaw})
  duelCues(party.state, active && !document.hidden, performance.now())
  if(live&&(active||equipment.open))player.update(dt,keys,yaw,event=>{
    if(event!=='step')return sound.play(event,{surface:surfaceAt(player.position),strength:player.land})
    if(player.silent)return
    steps++
    sound.play('step',{speed:Math.hypot(player.velocity.x,player.velocity.z),sneak:player.sneak,surface:surfaceAt(player.position)})
  },aim)
  const {velocity:v,position:p,grounded,slide,crouch,sneak,silent,mantle,land}=player
  sun.target.position.z=Math.min(0,Math.round(p.z/4)*4+4)
  sun.position.z=17+sun.target.position.z
  loadout.update(dt)
  const {index,reload,draw}=loadout
  const speed=Math.hypot(v.x,v.z)
  foot=grounded&&!mantle?damp(foot,p.y,25,dt):p.y
  const zooming=keys.has('Mouse2')&&!player.sprinting&&!slide&&!reload&&!mantle&&draw===1&&!catalog[index].melee
  aim=damp(aim,zooming?1:0,16,dt)
  recoil.update(dt)
  // Three quarters move the camera. The rest offsets the reticle and its ray together.
  sight.set(Math.tan(recoil.x*.25),Math.tan(recoil.y*.25),-1)
  fire=Math.max(0,fire-dt/(catalog[index].animation??.15))
  const automatic=keys.has('Mouse0')&&catalog[index].automatic
  cooldown=automatic&&!reload&&cooldown>0 ? cooldown-dt : Math.max(0,cooldown-dt)
  const scoped=index===3&&aim>.64&&zooming&&active&&live
  const feel=cameraFeel.update(dt,{player,yaw,aim,third:thirdPerson(),intensity:settings.value.cameraMotion,
    enabled:active&&live&&!scoped&&!elimination.down&&emoteTime==null})
  eye.set(p.x,foot+1.61-.62*crouch+feel.height,p.z)
  camera.rotation.set(pitch+recoil.y*.75,yaw-recoil.x*.75,feel.roll,'YXZ')
  camera.position.copy(eye)
  const zoom=index===3?45:20
  camera.fov=damp(camera.fov,74-zoom*aim+feel.fov,12,dt)
  let outside=(thirdPerson()||(world===solo&&emoteTime!=null))&&!elimination.down&&!scoped
  if(elimination.down)elimination.apply(camera,p.y)
  if(outside){
    offset.set(.65,.35-.20*aim,2.55-(index===3?.65:1.06)*aim).applyQuaternion(camera.quaternion)
    const length=offset.length()
    ray.set(eye,offset.normalize())
    const dist=Math.max(0,world.visibility.obstacle(ray,length+.16)-.16)
    outside=dist>.85
    if(outside)camera.position.addScaledVector(ray.direction,dist)
  }
  avatar.root.position.copy(p)
  avatar.root.rotation.y=yaw
  camera.updateProjectionMatrix()
  avatar.root.visible=outside
  if(world===solo){
    updateTargets(targets,dt,time,p,burst)
    updateDiscs(discs,dt,time,p)
  }
  const blocked=outside&&world.visibility.trace(aimRay(),eye,world.targets,world.discs).blocked
  const angle=spreadAngle({index,aim,speed,grounded,sneak})
  const empty=loadout.ammo===0&&!catalog[index].melee
  let miss
  if(live&&active&&!mantle&&draw===1&&!reload&&(requested||automatic)&&(cooldown<=0||empty))miss=shoot(angle)
  requested=false
  const motion={emoteTime,draw,speed,fire,aim,reload,slide,sneak,grounded,vertical:v.y,silent,mantle,land,pitch:pitch+recoil.y,
    strafe:v.x*Math.cos(yaw)-v.z*Math.sin(yaw),forward:-v.z*Math.cos(yaw)-v.x*Math.sin(yaw)}
  const pose={...motion,dt,time}
  if(outside)avatar.update(pose)
  if(world!==solo)arena.update(dt,time,{...motion,miss,steps,surface:surfaceAt(p),index,yaw,x:p.x,y:p.y,z:p.z},party)
  weapons.forEach(({fp,tp},i)=>{
    tp.root.visible=fp.root.visible=loadout.slot===i
    if(i!==loadout.slot)return
    if(outside)tp.update(pose)
    else{
      if(inspectStart!==null&&(mantle||reload||!live||elimination.down||(!catalog[index].melee&&performance.now()-inspectStart>=2800)))inspectStart=null
      fp.update(pose,inspectStart===null?0:(performance.now()-inspectStart)/1000)
    }
  })
  camera.updateMatrixWorld()
  hitEffects.update(dt,camera)
  for(const c of chips){
    if(!c.m.visible)continue
    c.life-=dt
    c.m.visible=c.life>0
    c.v.y-=8*dt
    c.m.position.addScaledVector(c.v,dt)
    c.m.rotation.x+=dt*7
    c.m.rotation.y+=dt*4
    c.m.scale.setScalar(Math.max(0,c.life*3))
  }
  const focal=innerHeight/(2*Math.tan(camera.fov*Math.PI/360))
  scoreboard.update(world===solo?null:party.state,kills)
  const radius=Math.tan(angle)*focal
  hud.update({loadout,kills,fps,scoped,blocked,discHits,zone:p.z<-28?(p.x>6&&p.z<-33?'GALERIE':'MARKTHALLE'):'ALTSTADT',dx:sight.x*focal,dy:-sight.y*focal,
    spread:Math.min(42,Math.max(0,radius-6)*.65)})
  renderer.clear()
  renderer.render(world.scene,camera)
  if(!outside&&!elimination.down&&!scoped&&emoteTime==null){
    renderer.clearDepth()
    renderer.render(hands,catalog[index].melee?bayonetView:view)
  }
}
let last=performance.now()
renderer.setAnimationLoop(now=>{
  if(active){
    frames++
    if(now-sampleStart>=500){
      fps=Math.round(frames*1000/(now-sampleStart))
      sampleStart=now
      frames=0
    }
  }
  const dt=Math.min(.05,Math.max(0,(now-last)/1000))
  if(!started){
    if(!settings.isOpen||redraw)lobby.render(dt,danceTime())
    redraw=false
  }else if(active||equipment.open||redraw||world!==solo){
    animate(active||equipment.open||world!==solo?dt:0)
    redraw=false
  }
  last=now
})

