import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'

export async function createMomiji(scene,solid){
  const sun=new T.DirectionalLight(0xffdbac,2.4)
  sun.position.set(-23,32,-14)
  sun.castShadow=true
  Object.assign(sun.shadow.camera,{left:-31,right:31,top:31,bottom:-31,near:1,far:90})
  sun.shadow.mapSize.set(2048,2048)
  sun.shadow.normalBias=.018
  scene.add(sun,new T.HemisphereLight(0xffebfe,0xd4b2ee,2.05))
  scene.background=new T.Color(0xffb193)
  scene.fog=new T.FogExp2(0xffc7b3,.014)
  const loader=new GLTFLoader()
  const models={}
  await Promise.all(['tile','gate','wall','stone','step','shrine','hall','roof','spire','sky','peak','maple','lantern','garden','petal','paver','runner','light','barrel'].map(async name=>{
    const {scene:group}=await loader.loadAsync('/momiji/'+name+'.glb')
    group.traverse(o=>{if(o.isMesh){o.castShadow=name!=='tile';o.receiveShadow=true}})
    models[name]=group
  }))
  function put(name,x,y,z,w=1,h=1,d=1,angle=0){
    const object=models[name].clone()
    object.scale.set(w,h,d)
    object.position.set(x,y,z)
    object.rotation.y=angle
    scene.add(object)
    return object
  }
  let seed=2178
  const rand=()=> (seed=seed*16807%2147483647)/2147483647
  const sky=put('sky',0,-150,0,150,150,150)
  sky.traverse(o=>{
    if(!o.isMesh)return
    o.castShadow=o.receiveShadow=false
    o.material=new T.ShaderMaterial({
      side:T.BackSide,depthWrite:false,
      vertexShader:`varying vec3 dir;
      void main(){dir=position-vec3(0.,1.,0.);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`varying vec3 dir;
      void main(){
        vec3 n=normalize(dir);
        float h=max(n.y,0.);
        vec3 rgb=mix(vec3(1.,.79,.65),vec3(.95,.44,.4),smoothstep(.0,.35,h));
        rgb=mix(rgb,vec3(.19,.16,.4),smoothstep(.23,.82,h));
        float a=atan(n.z,n.x);
        float clouds=sin(h*122.+2.*sin(4.*a)+.6*sin(a*22.))*.3+.7*sin(51.*h+sin(7.*a));
        rgb+=.1*smoothstep(.72,.76,clouds)*vec3(1.,.83,.57);
        float l=distance(n,normalize(vec3(.44,.37,-1.)));
        rgb+=vec3(.32,.23,.09)*exp(-6.*l);
        rgb=mix(rgb,vec3(1.,.94,.72),1.-smoothstep(.113,.116,l));
        gl_FragColor=vec4(rgb,1.);
      }`
    })
  })
  for(let i=0;i<31;i++){
    const theta=i*2.4,r=52+rand()*22,w=16+rand()*18
    put('peak',Math.cos(theta)*r,-9,Math.sin(theta)*r,w,19+rand()*14,w,theta)
  }
  for(let i=0;i<37;i++){
    const theta=i*2.4,r=29+rand()*7,w=.9+rand()*1.1
    put('maple',Math.cos(theta)*r,-2,Math.sin(theta)*r,w,w,w,theta)
  }
  put('tile',0,-.116,0,17,1,22)
  put('tile',0,-1.7,0,48,1,48)
  for(let i=-15;i<=15;i+=2)for(let j=-20;j<=20;j+=2){
    if(Math.abs(i)===1)put('runner',i,-.095,j,1,1,1,i<0?Math.PI:0)
    else if(Math.abs(i)===11||Math.abs(j)===8||rand()<.22)put('paver',i,-.095,j)
    else put('tile',i,-.1,j,.975,1,.975)
  }
  for(const s of [-1,1]){
    for(let i=-3;i<=3;i++)put('wall',4.72*i,0,s*21,.95)
    for(let i=-4;i<=4;i++)put('wall',s*16,0,4.7*i,.94,1,1,Math.PI/2)
    solid(0,1.35,21*s,33,2.7,.74)
    solid(16*s,1.35,0,.74,2.7,42)
    put('gate',0,0,11*s)
    for(const a of [-1,1]){
      put('light',a*2.08,2.59,s*11)
      put('light',a*3.59,2.59,s*11)
    }
    for(const a of [-1,1])solid(a*2.88,2.8,11*s,.72,5.6,.72)
    solid(0,4.14,11*s,7.8,.33,.41)
    solid(0,5.65,11*s,10,.6,.81)
    for(const [x,z,width] of [[6,13,5],[-7,6,5],[-11,14,4],[5,3,4]]){
      put('wall',x*s,0,z*s,width/5)
      solid(x*s,1.345,z*s,width,2.69,.75)
    }
    for(const [x,z] of [[-3,13],[7,7],[12,10],[-5,1]]){
      put('stone',x*s,0,z*s)
      solid(x*s,.55,z*s,3.12,1.1,1)
    }
    const x=11*s
    for(const [a,b] of [[5,14.07],[-6.72,7.08],[-12.6,18.75],[13.2,6.6]]){
      for(const delta of [-.51,.51])put('barrel',(a+delta)*s,0,b*s)
      put('barrel',a*s,.96,b*s)
      solid(a*s,.48,b*s,1.94,.96,.93)
      solid(a*s,1.44,b*s,.95,.96,.93)
    }
    for(const [a,b] of [[-8,12],[12,16],[11,-8],[-4.8,18]]){
      put('garden',a*s,0,b*s,1,1,1,s===1?0:Math.PI)
      put('maple',a*s,.5,b*s,.94,1,.94,rand()*6)
      solid(a*s,.24,b*s,4,.48,3.1)
      solid(a*s,1.9,b*s,.56,3.2,.56)
      solid((a+1)*s,.96,(b+.49)*s,1.28,.94,1.3)
    }
    for(const [a,b] of [[3.9,11],[-3.9,11],[2.98,2.38],[-2.98,2.38],[12.97,3.37],[9.03,3.37],[-12.97,3.37],[-9.03,3.37]]){
      put('lantern',a*s,0,b*s)
      solid(a*s,.72,b*s,.3,1.44,.3)
      solid(a*s,1.72,b*s,.62,.94,.62)
    }
    put('hall',x,0,0)
    put('roof',x,4.83,0)
    put('spire',x,6.21,0,1,.6,1)
    solid(x,.6,0,5.16,1.2,5.16)
    solid(x,5.22,0,6.8,1.9,6.8)
    for(const a of [-1,1]){
      for(const b of [-1,1])put('light',x+a*2.84,3.43,b*2.84)
      for(const b of [-1,1])solid(x+a*2.1,2.8,b*2.1,.42,3.4,.42)
      solid(x+a*1.48,1.7,a*2.17,1,1,.2)
      solid(x+a*2.17,1.7,-a*1.48,.2,1,1)
      for(let i=1;i<=3;i++){
        const z=a*(4.5-i*.55)
        put('step',x,0,z,1,i)
        solid(x,i*.15,z,3.04,i*.3,.56)
      }
    }
  }
  function pagoda(x,z,size){
    let y=0
    for(const s of [1,.75,.56]){
      const w=size*s
      put('shrine',x,y,z,w,w,w)
      put('roof',x,y+3.93*w,z,w,w,w)
      y+=w*5.31
    }
    put('spire',x,y,z,size,size,size)
  }
  pagoda(0,0,1)
  solid(0,2,0,4.4,4,4.4)
  solid(0,4.3,0,7,.8,7)
  solid(0,8,0,3.3,8,3.3)
  for(let i=0;i<420;i++){
    const r=.55+rand()*.95
    put('petal',rand()*31-15.5,.015,rand()*40-20,r,r,r,rand()*6.28)
  }
  // Windblown leaves are separate from the static instancing pass.
  const mesh=models.petal.children[0]
  const wind=new T.InstancedMesh(mesh.geometry,mesh.material,88)
  wind.frustumCulled=false
  const transform=new T.Object3D()
  const leaves=Array.from({length:wind.count},()=>[rand()*28-14,rand()*40-20,rand()*8,.6+rand()])
  scene.add(wind)
  return t=>{
    for(let i=0;i<leaves.length;i++){
      const [x,z,start,speed]=leaves[i]
      const phase=t*speed+start
      transform.position.set(x+Math.sin(phase),8-phase%8,z+.38*Math.cos(2*phase))
      transform.rotation.set(phase*3,phase*1.6,phase*2)
      transform.updateMatrix()
      wind.setMatrixAt(i,transform.matrix)
    }
    wind.instanceMatrix.needsUpdate=true
  }
}
