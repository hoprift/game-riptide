import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

// The two halves are rotated copies. All dimensions in the arena use metres.
export async function createDuelMap(scene,solid){
  const snow=0xe6f7ff,white=0xf7fbff
  const pi=Math.PI
  let seed=381
  const random=()=> (seed=seed*16807%2147483647)/2147483647
  scene.background=new T.Color(0x578bbb)
  scene.fog=new T.FogExp2(0x91c2f6,.012)
  const sun=new T.DirectionalLight(0xffe6cb,2.4)
  sun.position.set(-23,33,-12)
  sun.castShadow=true
  Object.assign(sun.shadow.camera,{left:-31,right:31,top:31,bottom:-31,near:1,far:90})
  sun.shadow.mapSize.set(2048,2048)
  sun.shadow.normalBias=.018
  const fill=new T.DirectionalLight(0xffe6f4,1.2)
  fill.position.set(12,5,21)
  scene.add(sun,fill,new T.HemisphereLight(0xc8dfff,0xb5c3fb,2.2))
  const batch=[]
  function part(geom,color,x,y,z,rx=0,ry=0,rz=0){
    const g=geom.index?geom.toNonIndexed():geom
    const rgb=new T.Color(color)
    const colors=new Float32Array(g.attributes.position.count*3)
    for(let i=0;i<colors.length;i+=3)rgb.toArray(colors,i)
    g.deleteAttribute('uv')
    g.setAttribute('color',new T.BufferAttribute(colors,3))
    batch.push(g.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x,y,z))
  }
  const box=(c,x,y,z,w,h,d,...rot)=>part(new T.BoxGeometry(w,h,d),c,x,y,z,...rot)
  // Aurora curtains stay fixed against the mountains, independent of the player's eye.
  const sky=new T.Mesh(new T.SphereGeometry(195,48,32),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,
    vertexShader:`varying vec3 dir;
      void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 dir;
      void main(){
        vec3 n=normalize(dir);
        float h=max(n.y,0.);
        float a=atan(n.z,n.x);
        vec3 rgb=mix(vec3(.84,.6,.71),vec3(.135,.28,.52),smoothstep(.0,.32,h));
        rgb=mix(rgb,vec3(.025,.038,.15),smoothstep(.18,.79,h));
        for(int i=0;i<2;i++){
          float u=a+float(i)*.45;
          float y=h-.36-.08*sin(4.*u)-.043*cos(9.*u)-.025*sin(14.*u)-.1*float(i);
          float glow=smoothstep(-.032,.012,y)*exp(-9.*max(y,0.));
          float fibre=.67+.09*sin(130.*a)+.15*sin(52.*a+.8*sin(180.*a));
          rgb+=mix(vec3(.05,.81,.53),vec3(.17,.33,.7),smoothstep(0.,.19,y))*glow*fibre;
        }
        gl_FragColor=vec4(rgb,1.);
      }`
  }))
  sky.renderOrder=-5
  scene.add(sky)
  const stars=[]
  for(let i=0;i<1250;i++){
    const a=2*pi*random(),h=random(),r=155*Math.sqrt(1-h*h)
    stars.push(Math.sin(a)*r,h*155,Math.cos(a)*r)
  }
  const points=new T.BufferGeometry()
  points.setAttribute('position',new T.Float32BufferAttribute(stars,3))
  scene.add(new T.Points(points,new T.PointsMaterial({color:white,size:.32,fog:false})))
  for(let i=0;i<48;i++){
    const a=i/48*2*pi,r=50+random()*34
    const x=r*Math.cos(a),z=r*Math.sin(a),h=8+random()*15,w=10+random()*15
    const g=new T.ConeGeometry(1,1,7,3).toNonIndexed()
    const pos=g.attributes.position
    for(let j=0;j<pos.count;j++){
      const u=pos.getX(j),v=pos.getY(j),q=pos.getZ(j)
      pos.setXYZ(j,(u+.22*v)*w,(.5+v)*h+2.6*Math.sin(7*q+5*u+a),q*w)
    }
    g.computeVertexNormals()
    const colors=[]
    for(let j=0;j<pos.count;j+=3){
      const rock=pos.getY(j)<h*.54||g.attributes.normal.getY(j)<.49
      const color=new T.Color(rock?0x41587b:snow)
      for(let k=0;k<3;k++)colors.push(color.r,color.g,color.b)
    }
    g.deleteAttribute('uv')
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    batch.push(g.translate(x,-3,z))
  }
  const loader=new GLTFLoader()
  const assets={}
  await Promise.all(['cargo','yellow','red','station','lab','hall','tower','mast','dish','wall'].map(async name=>{
    const {scene:model}=await loader.loadAsync('/frostwerk/'+name+'.glb')
    model.traverse(o=>{if(o.isMesh)o.castShadow=o.receiveShadow=true})
    assets[name]=model
  }))
  function place(id,x,y,z,sx=1,sy=1,sz=1){
    const object=assets[id].clone()
    object.position.set(x,y,z)
    object.scale.set(sx,sy,sz)
    scene.add(object)
    return object
  }
  box(0xc3def7,0,-1.7,0,180,1,180)
  box(snow,0,-.52,0,33,1.04,43)
  for(const s of [-1,1]){
    place('tower',-8*s,-1,-30*s)
    for(const a of [-1,1])place('mast',20*s,-1,13*a)
    for(let i=0;i<8;i++)place('wall',16*s,0,(i-3.5)*5.25,1.06).rotation.y=pi/2
    for(let i=0;i<6;i++)place('wall',(i-2.5)*5.333,0,21*s,1.07)
    solid(0,1.35,21*s,32,2.7,.5)
    solid(16*s,1.35,0,.5,2.7,42)
    // The exported mesh is centred on its asymmetric roof and window trim.
    place('hall',s*11.0135,0,s*2).rotation.y=s===1?0:pi
    const segment=(x,y,z,w,h,d)=>solid(s*(11+x),y,s*(2+z),w,h,d)
    segment(0,.025,0,4.68,.05,7.99)
    segment(0,4.85,0,5.26,.45,8.26)
    segment(2.4,2.32,0,.2,4.64,7.8)
    segment(2.26,1.71,0,.09,2.56,6.85)
    segment(2.13,1.55,1.7,.22,1.19,.85)
    for(const end of [-1,1]){
      for(const side of [-1,1])segment(side*1.845,1.5,end*3.9,1.31,3,.24)
      segment(0,3.8,end*3.9,5,1.63,.24)
    }
    // Side entrance and the open window opposite the central relay.
    segment(-2.4,2.32,-3.45,.21,4.64,1.1)
    segment(-2.4,.55,-1.75,.22,1.1,2.3)
    segment(-2.4,3.49,-1.75,.22,2.31,2.3)
    segment(-2.4,2.32,-.295,.22,4.64,.61)
    segment(-2.4,2.32,3.095,.22,4.64,1.81)
    segment(-2.4,3.82,1.1,.2,1.64,2.2)
    const light=new T.PointLight(0xffefd0,15,5.6)
    light.position.set(s*11,3.83,s*2)
    scene.add(light)
    for(const [id,x,z,w,h,d] of [
      ['lab',-9,14,6,4,5],
      ['cargo',4,10,4,2.7,3],['cargo',-5,5,2.5,2.4,2.5],
      ['red',-13,6,3,2.6,3],['yellow',4,2,3,1.1,2]
    ]){
      if(id==='lab')place(id,x*s,0,z*s,w/5,h/5,d/8)
      else place(id,x*s,0,z*s,w/4,h/2.7,d/3)
      solid(x*s,h/2,z*s,w,h,d)
    }
    // Parallel crawler tracks and painted edge stripes help read movement on snow.
    for(const side of [-1,1]){
      box(0xc5ddf3,s*7.23+side*.74,.004,0,.45,.008,38)
      for(let i=0;i<95;i++)box(0xb4cee9,s*7.23+side*.74,.009,i*.4-19,.42,.004,.12,0,.23*side)
    }
    for(let j=0;j<12;j++){
      box(0xc9dff5,s*1.25,.004,s*(5+j*1.23),.13,.008,.85)
      box(0xc9dff5,-s*1.25,.004,s*(5+j*1.23),.13,.008,.85)
    }
    for(let j=0;j<3;j++)for(const b of [-1,1])
      box(0xb6d1ee,b*.4,.005,s*(12+j*.62),.96,.01,.19,0,-s*b*.41)
  }
  place('station',0,0,0)
  place('dish',0,5.6,0,.76,.76,.76).rotation.set(.39,0,-.8)
  solid(0,2,0,4.6,4,4.6)
  solid(0,5.8,0,2.7,3.6,2.7)
  const deck=new T.Mesh(mergeGeometries(batch),new T.MeshStandardMaterial({vertexColors:true,roughness:.82}))
  deck.castShadow=deck.receiveShadow=true
  scene.add(deck)
}
