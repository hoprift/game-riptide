import {createAvatar} from '../avatar.js'
import {createBayonet as equipped} from '../bayonet.js'
import * as T from 'three'
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js'
import {createBayonet} from '../bayonet-model.js'
import {createInspection} from '../bayonet-animation.js'

const $=s=>document.querySelector(s)
const canvas=$('canvas'), slider=$('input')
const renderer=new T.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true})
renderer.setSize(1600,900,false)
renderer.toneMapping=T.ACESFilmicToneMapping
renderer.toneMappingExposure=1.12
const scene=new T.Scene(), camera=new T.PerspectiveCamera(40,16/9,.1,60)
camera.position.z=8
const room=new RoomEnvironment()
const pmrem=new T.PMREMGenerator(renderer)
scene.environment=pmrem.fromScene(room,.04).texture
scene.environmentIntensity=.68
room.dispose()
pmrem.dispose()
const bg=document.createElement('canvas')
bg.width=1600
bg.height=900
const ctx=bg.getContext('2d')
const gradient=ctx.createRadialGradient(755,400,40,800,470,940)
gradient.addColorStop(0,'#385468')
gradient.addColorStop(.64,'#1a2c40')
gradient.addColorStop(1,'#0b1626')
ctx.fillStyle=gradient
ctx.fillRect(0,0,1600,900)
scene.background=new T.CanvasTexture(bg)
scene.background.colorSpace=T.SRGBColorSpace
function light(color,power,x,y,z){
  const l=new T.DirectionalLight(color,power)
  l.position.set(x,y,z)
  scene.add(l)
}
light(0xfff4df,2.1,-3,6,5)
light(0x84fdf3,3,1,3,-4)
light(0xa6cfff,1,2,-3,3)
const pivot=new T.Group(), model=createBayonet()
const center=new T.Box3().setFromObject(model).getCenter(new T.Vector3())
model.position.sub(center)
pivot.add(model)
pivot.scale.setScalar(1.74)
const inspection=createInspection(createBayonet())
scene.add(pivot,inspection.root)
const squad=new T.Group()
scene.add(squad)
const angles=[2.65,-2.61,.64]
for(const [i,yaw] of angles.entries()){
  const player=createAvatar(i===1?1:0)
  player.socket.add(equipped(false).root)
  player.update({index:5})
  player.root.rotation.y=yaw
  player.root.position.set((i-1)*3.05,-2.49,0)
  player.root.scale.setScalar(2.73)
  squad.add(player.root)
}
let players=false
let inspect=false,playing=false,time=0,last=0,drag=null
function reset(){
  squad.children.forEach((node,i)=>node.rotation.y=angles[i])
  pivot.rotation.set(-.18,-.21,.28,'ZYX')
  time=0
  draw()
}
function draw(){
  inspection.root.visible=inspect
  squad.visible=players
  pivot.visible=!inspect&&!players
  if(inspect)inspection.update(time)
  slider.value=time
  renderer.render(scene,camera)
}
function play(on){
  playing=on
  last=performance.now()
  $('#play').textContent=on?'Pause':'Abspielen'
}
function mode(on,team=false){
  players=team
  $('#players').setAttribute('aria-pressed',String(team))
  inspect=on
  $('#still').setAttribute('aria-pressed',String(!on&&!team))
  $('#inspect').setAttribute('aria-pressed',String(on))
  $('#hint').hidden=on
  $('#play').hidden=slider.hidden=!on
  canvas.style.cursor=on?'default':'grab'
  play(on)
  reset()
}
$('#players').onclick=()=>mode(false,true)
$('#still').onclick=()=>mode(false)
$('#inspect').onclick=()=>mode(true)
$('#reset').onclick=reset
$('#play').onclick=()=>play(!playing)
slider.oninput=()=>{play(false);time=Number(slider.value);draw()}
canvas.onpointerdown=e=>{
  if(inspect)return
  canvas.setPointerCapture(e.pointerId)
  drag=[e.clientX,e.clientY]
}
canvas.onlostpointercapture=()=>{drag=null}
canvas.onpointermove=e=>{
  if(!drag||inspect)return
  if(players){
    for(const node of squad.children)node.rotation.y+=(e.clientX-drag[0])*.009
    drag=[e.clientX,e.clientY]
    draw()
    return
  }
  pivot.rotateOnWorldAxis(new T.Vector3(0,1,0),(e.clientX-drag[0])*.009)
  pivot.rotateOnWorldAxis(new T.Vector3(1,0,0),(e.clientY-drag[1])*.009)
  drag=[e.clientX,e.clientY]
  draw()
}
function frame(now){
  if(playing){
    time=(time+Math.max(0,now-last)/1000)%6
    last=now
    draw()
  }
  requestAnimationFrame(frame)
}
reset()
requestAnimationFrame(frame)
