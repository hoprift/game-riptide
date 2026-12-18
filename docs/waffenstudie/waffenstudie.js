import * as T from 'three'
import {vector,mk14,dual,pistol} from './models.js'
function card(name,type,build,i){
  const el=document.createElement('section')
  el.innerHTML='<header>RIPTIDE / 0'+(i+1)+'<h2>'+name+'</h2></header><small>'+type+'</small>'
  const audio=document.createElement('audio')
  audio.controls=true
  audio.preload='none'
  audio.src='sounds/'+['Vector','MK14','Dual-Pistols','Glock-19'][i]+'.wav'
  audio.setAttribute('aria-label',name)
  audio.onplay=()=>{for(const other of document.querySelectorAll('audio'))if(other!==audio)other.pause()}
  el.append(audio)
  document.body.append(el)
  const renderer=new T.WebGLRenderer({alpha:true,antialias:true})
  const canvas=renderer.domElement
  el.append(canvas)
  renderer.setPixelRatio(Math.min(2,devicePixelRatio))
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,100)
  camera.position.z=65
  const turn=new T.Group(),root=new T.Group()
  scene.add(turn)
  turn.add(root)
  build(root)
  const box=new T.Box3().setFromObject(root),size=box.getSize(new T.Vector3())
  root.position.copy(box.getCenter(new T.Vector3())).negate()
  scene.add(new T.HemisphereLight(0xeafaff,0xd7b5a3,1.8))
  for(const [x,y,z,p] of [[-2,4,1,2.1]]){
    const light=new T.DirectionalLight(0xfff4db,p)
    light.position.set(x,y,z)
    scene.add(light)
  }
  function draw(){renderer.render(scene,camera)}
  function reset(){turn.rotation.set(.22,-.32,-.05,'YXZ');draw()}
  reset()
  new ResizeObserver(()=>{
    const w=canvas.clientWidth,h=canvas.clientHeight
    renderer.setSize(w,h,false)
    const half=Math.max(size.y*.72,size.x*.59*h/w)
    camera.top=half
    camera.bottom=-half
    camera.right=half*w/h
    camera.left=-camera.right
    camera.updateProjectionMatrix()
    draw()
  }).observe(canvas)
  canvas.onpointerdown=e=>canvas.setPointerCapture(e.pointerId)
  canvas.onpointermove=e=>{
    if(!canvas.hasPointerCapture(e.pointerId))return
    turn.rotation.y+=e.movementX*.012
    turn.rotation.x=T.MathUtils.clamp(turn.rotation.x+e.movementY*.01,-1.45,1.45)
    draw()
  }
  canvas.ondblclick=reset
}
card('VECTOR','MASCHINENPISTOLE',vector,0)
card('MK14','DMR',mk14,1)
card('DUAL PISTOLS','AKIMBO',dual,2)
card('GLOCK 19','PISTOLE',r=>pistol(r,false),3)
