import {game as session} from './hoprift-session.js'
import {createVictory} from './victory.js'
import './victory.css'
import {createParty} from './party.js'
import {createElimination} from './elimination.js'
import {showDamage,showReplay} from './party-ui.js'
import {createHitEffects} from './hit-effects.js'
import {roomResponse,surfaceEffect,soundPath} from '@kern/runtime'
import {impactCloud} from './feedback.js'
import * as T from 'three'
import {createLobby} from './lobby.js'
import {createMap} from './map.js'
import {createHolograms,updateTargets,updateDiscs,hitDisc,hitTarget} from './training.js'
import {createMovement} from './movement.js'
import {createCameraFeel,createQuickPeek,lookDelta} from './camera-feel.js'
import {createAvatar} from './avatar.js'
import {createWeapon} from './arsenal.js'
import {createAudio,createDuelCues} from './audio.js'
import {createHUD} from './hud.js'
import {createScoreboard} from './scoreboard.js'

import {gameLoop,inputFocus,graphicsController,frameStats,graphicsContext,performanceOverlay,detailScale} from '@kern/runtime'
import {viewModels} from './view-models.js'
import {createGraphics} from './graphics.js'
import {createSettings,keyLabel} from './settings.js'
import {createEmoteWheel} from './emote-wheel.js'
import './emote-wheel.css'
import {createEquipment} from './equipment.js'
import {createBurst,catalog,damageAt,createRecoil,createLoadout,scatter,spreadAngle,nearMiss} from './gameplay.js'

const budget=graphicsController(1.6),due=budget.due
const motion={},pose={},hudFrame={}
let renderTime=0
const targetRate=cfg=>Math.min(Number(cfg.targetFps),Number(cfg.cap)||Infinity)
let projectedFov
let scale=1, ceiling=1, redraw=true
const V=T.Vector3, damp=T.MathUtils.damp
const renderer=new T.WebGLRenderer({antialias:true})
const canvas=renderer.domElement
const metrics=performanceOverlay(renderer,new URLSearchParams(location.search).has('kernStats'))
const context=graphicsContext(canvas,()=>budget.reset(),()=>{renderer.resetState();resize()})
document.body.append(canvas)
renderer.autoClear=false
renderer.shadowMap.enabled=true
renderer.shadowMap.type=T.PCFShadowMap
const scene=new T.Scene(), hands=new T.Scene()
const camera=new T.PerspectiveCamera(74,1,.025,300), view=new T.PerspectiveCamera(74,1,.025,4)
const bayonetView=new T.PerspectiveCamera(40,1,.025,4)
function resize(){
  redraw=true
  renderer.setPixelRatio(budget.ratio(scale))
  renderer.setSize(innerWidth,innerHeight)
  for(const cam of [camera,view,bayonetView]){
    cam.aspect=innerWidth/innerHeight
    if(cam===bayonetView)cam.fov=T.MathUtils.radToDeg(2*Math.atan(Math.tan(T.MathUtils.degToRad(20))*Math.max(1,1.52/cam.aspect)))
    cam.updateProjectionMatrix()
  }
}
resize()
addEventListener('resize',resize)
const fill=new T.DirectionalLight(0xfff4db,2.1)
fill.position.set(-2,4,1)
hands.add(fill,new T.HemisphereLight(0xeafaff,0xd7b5a3,1.8))
const graphics=createGraphics(renderer,hands)
const {sun,boxes,discs,stations,visibility,world:rangeWorld,renderWorld}=await createMap(scene)
const sunOffset=sun.position.z-sun.target.position.z
let player=createMovement(boxes)
const avatar=createAvatar(), sound=createAudio(),hud=createHUD()
const victory=createVictory(hands)
const duelCues=createDuelCues(sound.play)
const scoreboard=createScoreboard()
let nextImpact=0
const chips=impactCloud()
scene.add(chips.mesh)
const reduceFX=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')
const hitEffects=createHitEffects()
hitEffects.attach(scene)
const elimination=createElimination()
const impacts=new Map()
let sequence=0
scene.add(avatar.root)
const mounted=viewModels(hands,avatar.socket)
function prepareGraphics(){
  mounted.prepare(weapons,avatar.root,world.scene,()=>graphics.prepare(world,camera,view))
}
const models=catalog.map(()=>new Map())
function selectModels(variants){
  mounted.select(null)
  return [0,1,2].map(slot=>{
    const i=loadout.modelAt(slot),variant=variants[i]
    const cache=models[i]
    if(!cache.has(variant)){
      const fp=createWeapon(i,true,variant),tp=createWeapon(i,false,variant)
      cache.set(variant,{fp,tp})
    }
    return cache.get(variant)
  })
}
let weapons
const targets=createHolograms(scene,stations)
let discHits=0
const start=document.querySelector('#start'),button=document.querySelector('#resume')
const options=document.querySelector('#pause-settings')
const keys=new Set()
const volley=createBurst()
const loadout=createLoadout((name,index)=>{
  if(name!=='shot')volley.cancel()
  if(name==='reload'&&world!==solo)party.publish({type:'refill',index})
  sound.play(name,index,loadout.reloadSeconds,loadout.ammo)
})
let active=false,started=false,third=false,muted=false,requested=false
const wheel=createEmoteWheel()
let danceStart=null,emoteId=0,wheelStart=0
let inspectStart=null
function stopDance(cancelWheel=true){
  if(cancelWheel)wheel.cancel()
  danceStart=null
  document.body.classList.remove('emoting')
}
function danceTime(){
  if(danceStart===null)return
  const elapsed=(performance.now()-danceStart)/1000
  if(elapsed<8)return elapsed
  stopDance(false)
}
let yaw=0,pitch=0,aim=0,kills=0,time=0,fire=0,cooldown=0
const cameraFeel=createCameraFeel(),peek=createQuickPeek()
let foot=0,steps=0
const recoil=createRecoil()
const sight=new V(0,0,-1)
const stats=frameStats()
let previousProfile
function configure(config){
  sound.volumes(config)
  redraw=true
  ceiling=graphics.configure(config)*config.scale
  const pixelScale=ceiling*budget.sample(performance.now(),targetRate(config))
  if(scale!==pixelScale){scale=pixelScale;resize()}
  volley.cancel()
  weapons=selectModels(config.variants)
  // Initial world setup warms once after the scene has been created.
  const profile=config.graphics+':'+config.shadows+':'+config.variants.join(',')+':'+[0,1,2].map(slot=>loadout.modelAt(slot)).join(',')
  if(previousProfile&&profile!==previousProfile)prepareGraphics()
  previousProfile=profile
  hud.configure(config,loadout)
  document.body.style.setProperty('--duel-scale',config.hudScale)

}
const settings=createSettings(configure,()=>{
  const trigger=started?options:document.querySelector('#options')
  trigger.focus()
})
const lobby=createLobby(renderer,resumeGame,()=>settings.open(),()=>{
  if(canEmote())wheel.open(null)
})
const wheelPanel=document.querySelector('#emote-wheel')
wheelPanel.addEventListener('click',event=>{
  if(!wheel.picking)return
  const item=event.target.closest('.ew-item')
  const center=event.target.closest('.ew-center')
  wheel.cancel()
  if(item)chooseEmote(Number(item.dataset.emote))
  else if(center&&danceStart!==null)toggleDance()
})
const emoteButton=document.querySelector('#emote')
let buttonTimer
emoteButton.addEventListener('pointerdown',event=>{
  if(event.button!==0||!canEmote()||wheel.active)return
  // Hold and drag remains available alongside click-to-pick.
  const pointer=event.pointerId
  emoteButton.setPointerCapture(pointer)
  buttonTimer=setTimeout(()=>{
    if(emoteButton.hasPointerCapture(pointer)&&canEmote())wheel.open('Maus')
  },190)
})
emoteButton.addEventListener('lostpointercapture',()=>clearTimeout(buttonTimer))
emoteButton.addEventListener('pointercancel',()=>wheel.cancel())
emoteButton.addEventListener('pointerup',event=>{
  if(!wheel.active||!emoteButton.hasPointerCapture(event.pointerId))return
  const id=wheel.release()
  if(id!==null)chooseEmote(id)
  const suppress=e=>e.stopImmediatePropagation()
  emoteButton.addEventListener('click',suppress,{capture:true,once:true})
  setTimeout(()=>emoteButton.removeEventListener('click',suppress,true),0)
})
function canEmote(){
  return !settings.isOpen&&!equipment.open&&!document.querySelector('dialog[open]')&&
    (!started||(active&&(world===solo||party.live)&&player.grounded&&!player.slide&&
      !player.mantle&&!loadout.reload&&!keys.size&&!requested))
}
function chooseEmote(id){
  if(!canEmote())return
  inspectStart=null
  emoteId=id
  danceStart=performance.now()
  document.body.classList.add('emoting')
  if(!started)party.emote(true,id)
}
function toggleDance(){
  if(danceStart===null)chooseEmote(0)
  else{
    stopDance()
    if(!started)party.emote(false,emoteId)
  }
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
let recaptureOnEscapeUp=false
const equipment=createEquipment(loadout,settings,config=>{
  sound.play('purchase')
  volley.cancel()
  fire=cooldown=aim=0
  recoil.reset()
  configure(config)
},escape=>{
  if(!escape)return resumeGame()
  // Recapturing on Escape keydown can immediately release the new lock.
  recaptureOnEscapeUp=true
  setPlaying(true)
})
configure(settings.value)
options.onclick=()=>settings.open()
const solo={renderWorld,scenery:rangeWorld.root,scene,boxes,visibility,targets,discs}
let world=solo,arena,loading
const thirdPerson=()=>world===solo?third:party.state?.third===true
const arenas={}
prepareGraphics()
const party=createParty({
  stock:data=>loadout.syncStock(data),
  equipment,
  emote:lobby.guestDance,
  async prepare(){
    if(arena)return
    loading??=import('./duel.js').then(m=>Promise.all(['frostwerk','momiji','sirocco','nordkai','pelagos','zephyr'].map(map=>m.createArena(sound,map,hands))))
    try{
      for(const level of await loading)arenas[level.map]=level
      arena=arenas.frostwerk
    }finally{loading=null}
  },
  round:spawnRound,
  syncPlayers(players){
    for(const p of players)if(!p.hp)arena.removeOpponent(p.id)
  },
  exit:backToLobby,
  pose(data){
    if(!arena.receive(data)||!active||!party.live||!data.miss||catalog[data.index].melee)return
    remoteImpact(data)
    const pass=nearMiss(data.miss,eye,camera.quaternion)
    if(pass)hud.flyby(pass)
  },
  hit(data,state){
    if(data.killed){
      arena.killed(data,state)
      if(data.target===state.you){
        keys.clear()
        requested=false
        stopDance()
        peek.reset()
        if(equipment.open)equipment.close()
      }
    }
    if(data.by===state.you){
      const enemy=arena.find(data.target)
      const feet=enemy.bot.root.position
      const point=impacts.get(data.sequence)??feet.clone().add(new V(0,enemy.height*.7,0))
      impacts.delete(data.sequence)
      hitEffects.impact(point,data.killed,data.head,data.damage,feet,enemy.height)
      if(data.shieldBroken){
        hitEffects.shieldBreak(point)
        sound.play('shieldBreak')
      }
      const streak=hud.hit(data.killed,data.head,state.mode.toUpperCase(),data.cues)
      sound.play(data.killed?'kill':'hit',{head:data.head,streak,duel:true})
      if(data.killed){
        if(!reduceFX?.matches)burst(point,18,data.head?0xffbe53:0x5cf4ff)
      }
    }else if(data.target===state.you){
      const enemy=arena.find(data.by).bot.root.position
      const dx=enemy.x-player.position.x,dz=enemy.z-player.position.z
      sound.play('damage',{shielded:data.shieldDamage>0,broken:data.shieldBroken})
      graphics.hit()
      showDamage(Math.atan2(dx*Math.cos(yaw)-dz*Math.sin(yaw),-dx*Math.sin(yaw)-dz*Math.cos(yaw)),data)
    }
    if(data.killed)arena.removeOpponent(data.target)
  },
  phase(state){
    duelCues(state,false,performance.now())
    sound.round(state)
    if(state.phase!=='live'){keys.clear();requested=false;stopDance();peek.reset()}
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
  chips.reset()
  world.scene.add(avatar.root,chips.mesh)
  prepareGraphics()
  document.body.classList.toggle('duel',world!==solo)
  document.querySelector('#pause-map').textContent=world===solo?'CALA SOL　 /　 SHOOTING RANGE':world.map.toUpperCase()+'　 /　 MATCH LÄUFT WEITER'
}
function spawnRound(state){
  if(state.round>1)session.screen('restart')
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
  const me=state.players.find(p=>p.id===state.you)
  arena.spawn(state,state.free?1:state.loadout[0])
  resetPlayer(createMovement(arena.boxes,arena.minZ,undefined,arena.opponents))
  player.position.fromArray(me.start)
  yaw=me.start[2]>0?0:Math.PI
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
  session.screen('menu')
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
  victory.reset()
  impacts.clear()
  hitEffects.reset()
  hud.resetFeedback()
  keys.clear()
  requested=false
  player=next
  volley.cancel()
  loadout.restart()
  discHits=0
  for(const plate of discs)plate.wait=0
  yaw=pitch=aim=kills=time=fire=cooldown=foot=steps=nextImpact=0
  cameraFeel.reset()
  peek.reset()
  showReplay(null)
  recoil.reset()
  for(const t of targets){t.hp=100;t.wait=0;t.bot.root.visible=true}
  chips.reset()
  for(const a of document.querySelector('#rt-hud').getAnimations({subtree:true}))a.cancel()
  projectedFov=undefined
  camera.fov=74
}
const mouseHint=document.querySelector('#mouse-hint')
session.screen('menu')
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
  if(!playing)recaptureOnEscapeUp=false
  if(!playing)scoreboard.show(false)
  if(!playing){inspectStart=null;peek.reset()}
  if(playing)sound.lobbyMusic(false)
  if(party.state?.phase==='finished'){
    playing=false
    if(document.pointerLockElement===canvas)document.exitPointerLock()
  }
  const wasActive=active
  if(!playing||!started)stopDance()
  active=playing
  session.screen(active?'start':started&&party.state?.phase!=='finished'?'pause':'menu')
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
    stats.reset()
  }
}
function pauseGame(){
  setPlaying(false)
  if(document.pointerLockElement===canvas)document.exitPointerLock()
}
inputFocus(window,()=>{clearTimeout(buttonTimer);wheel.cancel();if(active)pauseGame()})
function input(code,down,e){
  if(code==='Escape'&&!down&&recaptureOnEscapeUp){
    recaptureOnEscapeUp=false
    if(active&&!document.pointerLockElement)resumeGame()
    return
  }
  if(code==='Escape'&&equipment.open){
    e.preventDefault()
    if(down&&!e.repeat)equipment.dismiss(true)
    return
  }
  const action=settings.action(code)
  if(wheel.active){
    if(wheel.picking&&e.type.startsWith('mouse'))return
    if(action==='KeyT'&&!wheel.picking){
      e.preventDefault()
      if(!down){
        const id=wheel.release()
        if(id!==null)chooseEmote(id)
        else if(performance.now()-wheelStart<190)toggleDance()
      }
      return
    }
    if(down){
      wheel.cancel()
      if(code==='Escape'){e.preventDefault();return}
    }
  }
  if(action==='Tab'&&started&&active&&!settings.isOpen&&!equipment.open&&!(world!==solo&&arena.watching&&code==='Space')){
    e.preventDefault()
    if(!e.repeat)scoreboard.show(down)
    return
  }
  if(world!==solo&&arena.watching&&!settings.isOpen&&!equipment.open&&start.hidden){
    if(code==='Space'||action==='Space'){
      e.preventDefault()
      if(down&&!e.repeat)arena.nextViewer()
      return
    }
    if(code!=='Escape'&&action!=='KeyM')return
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
  if(action==='KeyT'&&down&&!e.repeat&&canEmote()&&
    !e.target.closest?.('input,textarea,[contenteditable=true]')){
    e.preventDefault()
    wheelStart=performance.now()
    wheel.open(keyLabel(code))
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
addEventListener('pointermove',e=>{
  if(wheel.active){wheel.move(e);return}
  if(!active||(world!==solo&&arena.watching)||document.pointerLockElement!==canvas||e.pointerType!=='mouse'||party.state?.phase==='break')return
  const {x,y}=lookDelta(e)
  const sensitivity=.002*settings.value.sensitivity*(1-.38*aim)
  yaw-=x*sensitivity
  pitch=T.MathUtils.clamp(pitch-y*sensitivity,-1.36,1.36)
})
addEventListener('contextmenu',e=>{if(active)e.preventDefault()})
addEventListener('auxclick',e=>{if(active||settings.isOpen||equipment.open)e.preventDefault()})

function burst(point,count,color,finish){
  chips.emit(point,count,color,camera.position.distanceTo(point),finish)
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
  cooldown+=volley.fired(item,loadout.ammo)
  fire=1
  if(!item.melee){
    recoil.push(index,aim)
    hud.shot()
  }
  const paths=world!==solo&&!item.melee?[]:null
  // Online the server expands a single trigger into every pellet.
  const count=world===solo?(item.pulses||1):1
  for(let n=0;n<count;n++)pulse(index,world===solo?angle:0,paths)
  // One packet per trigger. A single pellet hit takes precedence over flybys.
  if(paths?.length===3*count){
    return [...ray.origin.toArray(),...paths].map(v=>Math.round(v*1000)/1000)
  }
}
function surfaceImpact(pathRay,point,distance){
  const snow=point.y<.08&&surfaceAt(point)==='snow'
  const finish=hitEffects.surface(world.scenery,pathRay,point,snow?'snow':undefined,world.boxes)
  if(time<nextImpact)return
  const path=soundPath(distance,(point.x-eye.x)*Math.cos(yaw)-(point.z-eye.z)*Math.sin(yaw),0,48)
  sound.play('impact',{surface:finish,pitch:surfaceEffect(finish).pitch,...path})
  nextImpact=time+.055
}
// Remote miss coordinates are cosmetic hints. Only draw a mark if our own
// scenery query agrees with the endpoint, never on a player or in open air.
const remoteRay=new T.Ray(),remotePoint=new V()
function remoteImpact({miss,x,y,z}){
  if(!Array.isArray(miss)||miss.length!==6||!miss.every(Number.isFinite))return
  remoteRay.origin.fromArray(miss)
  if(Math.hypot(miss[0]-x,miss[1]-y,miss[2]-z)>5)return
  remotePoint.fromArray(miss,3)
  const distance=eye.distanceTo(remotePoint)
  if(distance>=48)return
  remoteRay.direction.subVectors(remotePoint,remoteRay.origin)
  const length=remoteRay.direction.length()
  if(length<.01||length>=125)return
  remoteRay.direction.normalize()
  const contact=world.visibility.obstacle(remoteRay,length+.3)
  if(Math.abs(contact-length)>.12)return
  remoteRay.at(contact,remotePoint)
  surfaceImpact(remoteRay,remotePoint,distance)
}
function pulse(index,angle,paths){
  aimRay()
  if(angle)scatter(ray.direction,angle)
  if(world!==solo)party.publish({type:'shot',index,sequence:++sequence,direction:ray.direction.toArray()})
  const {impact,victim,disc,head:headHit,blocked}=world.visibility.trace(ray,world!==solo||avatar.root.visible?eye:null,world.targets,world.discs)
  const distance=victim?player.position.distanceTo(victim.bot.root.position):eye.distanceTo(impact)
  if(!damageAt(index,distance,true))return
  if(disc){
    const result=hitDisc(disc,impact.distanceTo(disc.root.position),discHits)
    if(!result)return
    discHits=result.score
    hud.discHit(eye.distanceTo(impact),result.center)
    sound.play('hit',index)
    burst(impact,28,0xffc951)
    return
  }
  if(!victim){
    if(!blocked)paths?.push(impact.x,impact.y,impact.z)
    if(distance<48)surfaceImpact(ray,impact,distance)
    return
  }
  const head=!catalog[index].melee&&headHit
  const amount=damageAt(index,distance,head)
  if(!amount)return
  if(world!==solo){
    // Keep positions for in-flight confirmations, even during overlapping hits.
    impacts.set(sequence,impact.clone())
    if(impacts.size>64)impacts.delete(impacts.keys().next().value)
    return
  }
  const result=hitTarget(victim,amount,kills)
  if(!result)return
  const {damage,killed}=result
  kills=result.score
  const streak=hud.hit(killed,head)
  sound.play(killed?'kill':'hit',{head,streak})
  if(killed&&!reduceFX?.matches)burst(impact,18,head?0xffbe53:0x5cf4ff)
  hitEffects.impact(impact,killed,head,damage,victim.bot.root.position)
}
const eye=new V(),offset=new V()
function inLab({x,y,z}){
  return Math.abs(Math.abs(x)-11)<2.5&&Math.abs(z-Math.sign(x)*2)<4&&y<4.6
}
function surfaceAt(p){
  if(world.map==='pelagos')return 'metal'
  if(world===solo||world.map!=='frostwerk')return 'stone'
  return inLab(p)||p.y>.1?'metal':'snow'
}
function animate(dt,drawFrame){
  renderTime=Math.min(.1,renderTime+dt)
  const emoteTime=danceTime()
  time+=dt
  const live=world===solo||party.live
  const indoor=world===solo?player.position.z<-28:world.map==='pelagos'||world.map==='frostwerk'&&inLab(player.position)
  sound.environment({zone:world===solo||world.map==='sirocco'||world.map==='nordkai'?'coast':world.map==='momiji'||world.map==='zephyr'?'mountain':'arctic',active,indoor,yaw,response:roomResponse(indoor)})
  duelCues(party.state, active && !document.hidden, performance.now())
  player.knife=!!catalog[loadout.index].melee
  if(live&&(active||equipment.open))party.predict(player,dt,peek.update(dt,keys,player,yaw,active),yaw,event=>{
    if(event!=='step')return sound.play(event,{surface:surfaceAt(player.position),strength:player.land})
    if(player.silent)return
    steps++
    sound.play('step',{speed:Math.hypot(player.velocity.x,player.velocity.z),sneak:player.sneak,surface:surfaceAt(player.position)})
  },aim)
  const {velocity:v,position:p,grounded,slide,crouch,sneak,silent,mantle,land}=player
  sun.target.position.z=Math.min(0,Math.round(p.z/4)*4+4)
  sun.position.z=sunOffset+sun.target.position.z
  loadout.update(dt)
  const {index,reload,draw}=loadout
  const speed=Math.hypot(v.x,v.z)
  // Ease stair edges, but never drag the camera across a respawn or mantle.
  const rise=p.y-foot
  foot=grounded&&!mantle&&Math.abs(rise)<=.55
    ?damp(foot,p.y,rise>0?20:17,dt):p.y
  const zooming=keys.has('Mouse2')&&!player.sprinting&&!slide&&!reload&&!mantle&&draw===1&&!catalog[index].melee
  aim=damp(aim,zooming?1:0,16,dt)
  recoil.update(dt)
  // Three quarters move the camera. The rest offsets the reticle and its ray together.
  sight.set(Math.tan(recoil.x*.25),Math.tan(recoil.y*.25),-1)
  fire=Math.max(0,fire-dt/(catalog[index].animation??.15))
  const automatic=keys.has('Mouse0')&&catalog[index].automatic
  if(!live||!active||mantle||draw!==1||reload||!catalog[index].burst)volley.cancel()
  cooldown=(automatic||volley.pending)&&!reload&&cooldown>0 ? cooldown-dt : Math.max(0,cooldown-dt)
  const scope=index===3||index===7
  const scoped=scope&&aim>.64&&zooming&&active&&live
  const feel=cameraFeel.update(dt,{player,yaw,aim,third:thirdPerson(),intensity:settings.value.cameraMotion,
    enabled:active&&live&&!scoped&&!elimination.down&&emoteTime==null})
  eye.set(p.x,foot+1.61-.62*crouch+feel.height,p.z)
  camera.rotation.set(pitch+recoil.y*.75,yaw-recoil.x*.75,feel.roll,'YXZ')
  camera.position.copy(eye)
  if(world!==solo)party.smooth(camera.position,dt)
  const zoom=index===3?45:index===7?40:index===8?10:20
  camera.fov=damp(camera.fov,74-zoom*aim+feel.fov,12,dt)
  let outside=(thirdPerson()||(world===solo&&emoteTime!=null))&&!elimination.down&&!scoped
  if(elimination.down)elimination.apply(camera,p.y)
  if(outside){
    offset.set(.65,.35-.20*aim,2.55-(scope?.65:1.06)*aim).applyQuaternion(camera.quaternion)
    const length=offset.length()
    ray.set(eye,offset.normalize())
    const dist=Math.max(0,world.visibility.obstacle(ray,length+.16)-.16)
    outside=dist>.85
    if(outside)camera.position.addScaledVector(ray.direction,dist)
  }
  avatar.root.position.copy(p)
  avatar.root.rotation.y=yaw
  if(projectedFov!==camera.fov){camera.updateProjectionMatrix();projectedFov=camera.fov}
  // Three updates invisible subtrees as well. Keep the local rig out of
  // first-person draws; the opponent and network poses remain independent.
  if(outside&&!avatar.root.parent)world.scene.add(avatar.root)
  else if(!outside&&avatar.root.parent)avatar.root.removeFromParent()
  avatar.root.visible=outside
  if(world===solo){
    updateTargets(targets,dt,time,p,burst,scale<ceiling*.85,detailScale(scale/ceiling))
    updateDiscs(discs,dt,time,p)
  }
  const blocked=outside&&world.visibility.trace(aimRay(),eye,world.targets,world.discs).blocked
  const angle=spreadAngle({index,aim,speed,grounded,sneak})
  const empty=loadout.ammo===0&&!catalog[index].melee
  let miss
  if(live&&active&&!mantle&&draw===1&&!reload&&(requested||automatic||volley.pending)&&(cooldown<=0||empty))miss=shoot(angle)
  requested=false
  motion.index=index
  motion.emoteId=emoteId;motion.variant=settings.value.variants[index]??0
  motion.emoteTime=emoteTime;motion.draw=draw;motion.speed=speed;motion.fire=fire
  motion.ammo=loadout.ammo;motion.reloadEmpty=loadout.reloadEmpty
  motion.aim=aim;motion.reload=reload;motion.slide=slide;motion.sneak=sneak
  motion.grounded=grounded;motion.vertical=v.y;motion.silent=silent;motion.mantle=mantle
  motion.land=land;motion.pitch=pitch+recoil.y
  const sin=Math.sin(yaw),cos=Math.cos(yaw)
  motion.strafe=v.x*cos-v.z*sin
  motion.forward=-v.z*cos-v.x*sin
  Object.assign(pose,motion)
  pose.rightShot=loadout.ammo%2===1
  pose.dt=dt;pose.time=time
  if(outside)avatar.update(pose)
  if(world!==solo)arena.update(dt,time,{...motion,crouch,miss,steps,surface:surfaceAt(p),index,yaw,x:p.x,y:p.y,z:p.z},party,camera)
  const watching=world!==solo&&arena.watching
  if(world!==solo)showReplay(watching)
  if(watching){
    avatar.root.visible=false
    camera.updateProjectionMatrix()
    projectedFov=camera.fov
  }
  mounted.select(weapons[loadout.slot],outside)
  {
    const {fp,tp}=weapons[loadout.slot]
    if(outside)tp.update(pose)
    else{
      if(inspectStart!==null&&(mantle||reload||!live||elimination.down||(!catalog[index].melee&&performance.now()-inspectStart>=2800)))inspectStart=null
      fp.update(pose,inspectStart===null?0:(performance.now()-inspectStart)/1000)
      cameraFeel.applyHands(hands)
    }
  }
  camera.updateMatrixWorld()
  hitEffects.update(dt,camera)
  chips.update(dt,scale,camera.position)
  if(!drawFrame)return
  world.renderWorld?.(camera,time)
  const focal=innerHeight/(2*Math.tan(camera.fov*Math.PI/360))
  scoreboard.update(world===solo?null:party.state,kills)
  const radius=Math.tan(angle)*focal
  hudFrame.loadout=loadout;hudFrame.kills=kills;hudFrame.fps=stats.fps
  hudFrame.scoped=scoped;hudFrame.blocked=blocked;hudFrame.discHits=discHits
  hudFrame.zone=p.z<-28?(p.x>6&&p.z<-33?'GALERIE':'MARKTHALLE'):'ALTSTADT'
  hudFrame.dx=sight.x*focal;hudFrame.dy=-sight.y*focal
  hudFrame.spread=Math.min(42,Math.max(0,radius-6)*.65)
  hud.update(hudFrame)
  const elapsed=renderTime
  renderTime=0
  graphics.draw(world,camera,elapsed,indoor,reduceFX?.matches?0:catalog[index].melee?0:fire,aim)
  if(world!==solo&&victory.draw(renderer,party.state,watching,dt))return
  if(watching)arena.drawViewer(renderer,view,bayonetView)
  else if(!outside&&!elimination.down&&!scoped&&emoteTime==null){
    renderer.clearDepth()
    renderer.render(hands,catalog[index].melee?bayonetView:view)
  }
}
renderer.setAnimationLoop(gameLoop((now,dt)=>{
  if(!context.available)return
  const drawFrame=due(now,active?Number(settings.value.cap):0,redraw)
  if(active&&drawFrame){
    const value=ceiling*budget.sample(now,targetRate(settings.value))
    if(Math.abs(scale-value)>.001){scale=value;resize()}
    stats.sample(now)
  }
  if(!started){
    if(!settings.isOpen||redraw)lobby.render(dt,danceTime(),emoteId)
    redraw=false
  }else if(active||equipment.open||redraw||world!==solo){
    if(!active)budget.reset()
    animate(active||equipment.open||world!==solo?dt:0,drawFrame)
    redraw=false
  }
  if(drawFrame)metrics?.sample(now)
},{maxDelta:.05,initial:performance.now()}).tick)

