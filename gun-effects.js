import * as T from 'three'

const reduced=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')
// Receiver half-width, flash amplitude and spent case length, in rig units.
const profiles=[[4.5,1.10,5],[5,1,7],[6.4,.95,7],[5,1.34,9],[7,1.15,9],null,
  [5.5,.72,4],[5,1.05,8],[4.5,.75,4],[4.5,.73,4],[5.5,.92,7],[6.6,1.15,5],[7,1.18,9]]

const casings=new Map()
const brass=new T.MeshStandardMaterial({vertexColors:true,metalness:.43,roughness:.32,side:T.DoubleSide})
function geometry(length,shell){
  const key=shell?'shell':length
  if(casings.has(key))return casings.get(key)
  const radius=shell?2.1:length<6?1.12:1.26
  const neck=length>5&&!shell ? .73 : 1
  const profile=[[0,0],[1.08,0],[1.08,.08],[.9,.09],[.9,.14],[1,.15],
    [1,.75],[neck,.84],[neck,1],[neck-.13,1],[neck-.13,.67],[0,.67]]
  const mesh=new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(radius*r,(y-.5)*length)),10)
  const colors=[],color=new T.Color()
  for(let i=0;i<mesh.attributes.position.count;i++){
    const ring=i%profile.length
    color.setHex(ring>=10?0x241709:ring===3||ring===4?0x79501a:
      shell&&ring>=5?0xc33821:ring===1||ring===8?0xffefb5:0xffbd4b)
    colors.push(color.r,color.g,color.b)
  }
  mesh.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  casings.set(key,mesh)
  return mesh
}

let halo
function glow(){
  if(!halo){
    const rgba=new Uint8Array(32*32*4)
    for(let i=0;i<1024;i++){
      const d=Math.hypot(i%32-15.5,Math.floor(i/32)-15.5)/16
      rgba.set([255,176,54,255*Math.max(0,1-d)**2],i*4)
    }
    halo=new T.DataTexture(rgba,32,32)
    halo.magFilter=T.LinearFilter
    halo.needsUpdate=true
  }
  const light=new T.Sprite(new T.SpriteMaterial({map:halo,blending:T.AdditiveBlending,depthWrite:false,transparent:true}))
  light.visible=false
  return light
}

function emitter(root,index,fp){
  const [width,power,length]=profiles[index]
  const flash=root.children.find(m=>m.isInstancedMesh&&m.count===9&&m.name!=='scatterFlash')
  const flare=glow()
  flare.name='muzzleGlow'
  root.add(flare)
  let previous=0,scale=1,angle=0
  if(index===12)return burstOnly
  const drum=index===11?root.getObjectByName('cylinder'):null
  const size=drum?6:9
  const batch=new T.InstancedMesh(geometry(length,index===4),brass,size)
  batch.name='spentCases'
  batch.frustumCulled=false
  batch.instanceMatrix.setUsage(T.DynamicDrawUsage)
  batch.visible=false
  batch.count=0
  root.add(batch)
  const slots=Array.from({length:size},()=>({age:1,p:new T.Vector3(),v:new T.Vector3()}))
  const inverse=new T.Matrix4(),tmp=new T.Object3D(),matrix=new T.Matrix4()
  let cursor=0,delay=Infinity,lastTime,lastReload=0
  function burstOnly({fire=0,aim=0}){
    const shot=fire>previous+.055
    previous=fire
    if(shot){
      angle=Math.random()*Math.PI*2
      scale=power*(.84+Math.random()*.32)
    }
    flare.visible=flash.visible&&!reduced?.matches
    if(flash.visible){
      flash.scale.multiplyScalar(reduced?.matches ? .45 : scale)
      flash.scale.z*=1+.27*Math.sin(angle)
      flash.rotation.z+=angle
      flare.position.copy(flash.position)
      flare.scale.setScalar(54*flash.scale.x)
      flare.material.opacity=.74*(1-aim*.5)*fire
    }
    return shot
  }

  function eject(i){
    const s=slots[cursor++%size]
    s.age=0
    const a=i*Math.PI/3
    if(drum){
      s.p.set(6,3.8*Math.cos(a),3.8*Math.sin(a)).applyMatrix4(drum.matrixWorld)
    }else{
      s.p.set(width+.6,10.8,index===10?11:-10).applyMatrix4(root.matrixWorld)
    }
    s.v.set(drum?-.2+Math.cos(a)*.5:1.25+Math.random()*.6,
      drum?-.25+Math.sin(a)*.5:1.45+Math.random()*.7,drum?1.1:.23+Math.random()*.38)
    const speed=s.v.length()
    s.v.transformDirection(root.matrixWorld).multiplyScalar(speed)
    s.spin=12+Math.random()*21
  }
  return state=>{
    const {dt=0,time,reload=0,draw=1}=state
    if(draw<.9||time<lastTime||time-lastTime>.3){
      delay=Infinity
      for(const s of slots)s.age=1
      previous=0
    }
    lastTime=time
    const shot=burstOnly(state)
    if(shot&&!drum)delay=index===3?.26:index===4?.24:0
    else if(draw<.9||reload)delay=Infinity
    else delay-=dt
    const emit=drum?reload>=.24&&lastReload<.24:delay<=0
    lastReload=reload
    if(emit)delay=Infinity
    if(!emit&&!batch.visible)return
    root.updateWorldMatrix(true,false)
    if(emit&&!reduced?.matches){
      if(drum)drum.updateWorldMatrix(false,false)
      for(let i=0;i<(drum?6:1);i++)eject(i)
    }
    inverse.copy(root.matrixWorld).invert()
    const life=fp?.49:.65
    let n=0
    for(const s of slots){
      if(s.age>=life)continue
      const t=s.age
      // Ballistic path stays independent of recoil, reload and avatar pose.
      tmp.position.copy(s.p).addScaledVector(s.v,t)
      tmp.position.y-=4.905*t*t
      tmp.rotation.set(1.57+t*s.spin,t*s.spin*.72,t*s.spin*.42)
      tmp.scale.setScalar((fp?.0063:.008)*(1-T.MathUtils.smoothstep(t,life-.1,life)))
      tmp.updateMatrix()
      batch.setMatrixAt(n++,matrix.multiplyMatrices(inverse,tmp.matrix))
      s.age+=dt
    }
    batch.count=n
    batch.visible=n>0
    if(n)batch.instanceMatrix.needsUpdate=true
  }
}

export function bindGunEffects(factory){
  return (index,fp,...args)=>{
    const gun=factory(index,fp,...args)
    if(!profiles[index])return gun
    const dual=index===8
    const emit=(dual?gun.root.children.slice(0,2):[gun.root]).map(root=>emitter(root,index,fp))
    const pose=gun.update
    gun.update=(state={},...rest)=>{
      pose(state,...rest)
      if(!dual)return emit[0](state)
      const right=state.rightShot??true
      emit[0](right?state:{...state,fire:0})
      emit[1](right?{...state,fire:0}:state)
    }
    return gun
  }
}
