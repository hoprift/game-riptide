import * as T from 'three'
import {famas,magnum,double} from '../../weapon-models.js'
function card(name,type,build,i){
  const el=document.createElement('section')
  el.innerHTML='<header>RIPTIDE / 0'+(i+1)+'<h2>'+name+'</h2></header><small>'+type+'</small>'
  const audio=document.createElement('audio')
  audio.controls=true
  audio.preload='none'
  audio.src='sounds/'+['FAMAS','Magnum','Double-Barrel'][i]+'.wav'
  audio.setAttribute('aria-label',name)
  audio.onplay=()=>{for(const other of document.querySelectorAll('audio'))if(other!==audio)other.pause()}
  el.append(audio)
  document.body.append(el)
  const renderer=new T.WebGLRenderer({alpha:true,antialias:true})
  const canvas=renderer.domElement
  el.append(canvas)
  renderer.setPixelRatio(Math.min(2,devicePixelRatio))
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,250)
  camera.position.z=110
  const turn=new T.Group(),root=new T.Group()
  scene.add(turn)
  turn.add(root)
  const animate=build(root)
  const box=new T.Box3().setFromObject(root),size=box.getSize(new T.Vector3())
  root.position.copy(box.getCenter(new T.Vector3())).negate()
  scene.add(new T.HemisphereLight(0xeafaff,0xd7b5a3,1.8))
  for(const [x,y,z,p] of [[-2,4,1,2.1]]){
    const light=new T.DirectionalLight(0xfff4db,p)
    light.position.set(x,y,z)
    scene.add(light)
  }
  function draw(){renderer.render(scene,camera)}
  function reset(){turn.rotation.set(.23,i===2?.52:-.33,-.055,'YXZ');draw()}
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
  const shots=[[.5,.564,.628,1.24,1.304,1.368],[.46,1.2],[.51,.83]][i]
  let frame
  function tick(){
    const t=audio.currentTime
    animate(t)
    if(i===0)turn.position.y=10*(T.MathUtils.smoothstep(t,1.94,2.38)-T.MathUtils.smoothstep(t,2.43,2.76))
    let kick=0
    for(const shot of shots)if(t>=shot)kick+=Math.exp(-(t-shot)*20)
    turn.position.x=kick*[1.8,2,4][i]
    turn.rotation.z=-.055-kick*[.035,.18,.13][i]
    draw()
    if(!audio.paused)frame=requestAnimationFrame(tick)
  }
  audio.addEventListener('play',()=>{cancelAnimationFrame(frame);tick()})
  audio.addEventListener('seeked',()=>{cancelAnimationFrame(frame);tick()})
}
card('FAMAS','3er-Salve · 27 Schuss',famas,0)
card('MAGNUM','Revolver · 6 Schuss',magnum,1)
card('DOUBLE BARREL','Doppelflinte · 2 Schuss',double,2)
