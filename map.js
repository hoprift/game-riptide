import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// Cala Sol. The walkable court is level, surrounded by a steep limestone coast.
export async function createMap(scene, box) {
  let seed = 1463
  const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647
  const pi = Math.PI
  const chalk = 0xfff0cc, stone = 0xdeba8e, sand = 0xf3d6a5, teal = 0x167882,
    blue = 0x265077, dark = 0x1e3541, gold = 0xffad39, red = 0xd55939, wood = 0x854431
  const sides = [-1,1]
  let batch = []
  function add(g,c,x,y,z,rx=0,ry=0,rz=0) {
    if(g.index) g = g.toNonIndexed()
    const colors = new Float32Array(g.attributes.position.count * 3)
    const col = new T.Color(c)
    for(let i=0;i<colors.length;i+=3) col.toArray(colors,i)
    g.setAttribute('color', new T.BufferAttribute(colors,3))
    g.deleteAttribute('uv')
    g.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x,y,z)
    batch.push(g)
  }
  function flush(cast=true) {
    const mesh = new T.Mesh(mergeGeometries(batch),new T.MeshStandardMaterial({vertexColors:true,roughness:.94}))
    mesh.castShadow = cast
    mesh.receiveShadow = cast
    scene.add(mesh)
    batch = []
  }
  function block(c,x,y,z,w,h,d,...rot){
    add(new T.BoxGeometry(w,h,d),c,x,y,z,...rot)
  }
  function solid(c,...dims){block(c,...dims); box(...dims)}
  function drum(c,x,y,z,r,h,n=16,base=r,...rot) {
    add(new T.CylinderGeometry(r,base,h,n),c,x,y,z,...rot)
  }
  function rock(c,x,y,z,w,h,d) {
    add(new T.DodecahedronGeometry(1).scale(w,h,d),c,x,y,z,0,rand()*pi)
  }

  // Hand-cut pavers, with a second glazed border and compass rose in the court.
  const canvas = document.createElement('canvas')
  canvas.width=canvas.height=1024
  const ctx=canvas.getContext('2d')
  ctx.fillStyle='#be9e7d'
  ctx.fillRect(0,0,1024,1024)
  for(let j=0;j<12;j++) for(let i=-1;i<8;i++){
    const x=i*128+(j%2)*64,y=j*1024/12
    ctx.beginPath()
    ctx.roundRect(x+1,y+1,126,83,2+rand()*5)
    ctx.fillStyle='hsl('+(33+rand()*7)+' 48% '+(76+rand()*10)+'%)'
    ctx.fill()
    ctx.fillStyle='#fff9ee88'
    ctx.fillRect(x+6,y+1,116,2)
  }
  for(let i=0;i<75000;i++){
    ctx.fillStyle=i%2?'#ffffff1a':'#693b2010'
    ctx.fillRect(rand()*1024,rand()*1024,1+rand()*4,rand()*3)
  }
  const tex=new T.CanvasTexture(canvas)
  tex.colorSpace=T.SRGBColorSpace
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  tex.repeat.set(4,5.25)
  tex.anisotropy=8
  const ground=new T.Mesh(new T.PlaneGeometry(32,42),new T.MeshStandardMaterial({map:tex}))
  ground.rotation.x=-pi/2
  ground.receiveShadow=true
  scene.add(ground)
  for(const s of sides){
    for(const [delta,w,c] of [[0,.09,teal],[.17,.03,wood],[-.17,.03,wood]]){
      block(c,(5.1+delta)*s,.001,0,w,.002,42)
      block(c,0,.003,(12.5+delta)*s,32,.002,w)
    }
    for(let i=-20;i<=20;i++) block(blue,5.1*s,.004,i,.19,.002,.19,0,pi/4)
    for(let i=-15;i<=15;i++) block(blue,i,.006,12.5*s,.19,.002,.19,0,pi/4)
  }
  for(const [i,r] of [2.35,2.25,2.05,2].entries()) drum([teal,chalk,blue,sand][i],0,.003+i*.002,0,r,.005,64)
  for(let i=0;i<8;i++) {
    const a=pi*i/4,len=i%2?1.25:1.9
    for(const s of sides) {
      const geo=new T.BufferGeometry()
      const v=[0,0,0, .35*s,0,.35, 0,0,len]
      if(s>0) v.splice(3,6,0,0,len,.35*s,0,.35)
      geo.setAttribute('position',new T.Float32BufferAttribute(v,3))
      geo.computeVertexNormals()
      add(geo,s>0?teal:blue,0,.013,0,0,a)
    }
  }
  drum(gold,0,.014,0,.22,.006)

  // Keystone gate. Voussoirs follow the curve, with the masonry infill behind.
  for(const s of sides){
    solid(chalk,s*3.2,2.75,0,1.6,5.5,2)
    for(const [y,h,w,c] of [[.25,.5,.18,stone],[.56,.12,.25,sand],[2.12,.18,.22,sand],[2.27,.12,.31,chalk]]){
      block(c,s*3.2,y,0,1.6+w,h,2+w)
    }
    for(const f of sides){
      block(teal,s*3.2,1.36,f*1.01,.82,1.27,.05)
      block(gold,s*3.2,1.36,f*1.05,.44,.44,.04,0,0,pi/4)
      block(blue,s*3.2,1.36,f*1.08,.29,.29,.04,0,0,pi/4)
    }
  }
  const shape=new T.Shape()
  shape.moveTo(-2.4,5.5)
  shape.lineTo(-2.4,2.3)
  shape.absarc(0,2.3,2.4,pi,0,true)
  shape.lineTo(2.4,5.5)
  add(new T.ExtrudeGeometry(shape,{depth:2,bevelEnabled:false,curveSegments:20}),chalk,0,0,-1)
  box(0,5.1,0,4.8,.8,2)
  for(let i=0;i<25;i++){
    const a=(i+.5)*pi/25
    block(i===12?gold:i%2?sand:stone,2.57*Math.cos(a),2.3+2.57*Math.sin(a),0,i===12?.63:.36,.315,2.18,0,0,a)
  }
  block(blue,0,5.24,0,8.1,.12,2.1)
  block(sand,0,5.53,0,8.3,.24,2.3)
  block(red,0,5.68,0,8.4,.09,2.4)
  for(const s of sides){
    block(chalk,3.2*s,5.98,0,1.25,.56,1.5)
    drum(red,3.2*s,6.45,0,.12,.5,4,1,0,pi/4)
    drum(gold,3.2*s,6.78,0,.11,.21)
  }
  flush()

  function windowAt(x,y,z,a,c,door=false){
    const h=door?2.54:1.34
    function trim(col,u,v,b,w,t,d){
      block(col,x+u*Math.cos(a)+b*Math.sin(a),y+v,z-u*Math.sin(a)+b*Math.cos(a),w,t,d,0,a)
    }
    trim(sand,0,0,.04,1.5,h+.3,.15)
    trim(dark,0,0,.12,1.22,h,.04)
    for(const s of sides) {
      trim(c,s*.3,0,.16,.56,h-.04,.055)
      for(let j=0;j<(door?9:5);j++) trim(c,s*.3,.5*h-.14-j*.245,.2,.49,.17,.07)
      trim(gold,s*.09,-.08,.26,.055,.17,.05)
    }
    trim(chalk,0,h*.5+.15,.14,1.68,.14,.29)
    trim(stone,0,-h*.5-.04,.14,1.59,.13,.32)
  }
  for(const s of sides) for(const f of sides){
    const x=9*s,z=8*f,c=s===f?teal:blue
    const plaster=s===f?0xffdda0:0xfff3d9
    solid(plaster,x,2.25,z,6,4.5,6)
    block(c,x,.37,z,6.04,.74,6.04)
    block(stone,x,.09,z,6.14,.18,6.14)
    block(sand,x,.78,z,6.1,.1,6.1)
    block(stone,x,4.04,z,6.2,.18,6.2)
    block(chalk,x,4.21,z,6.42,.2,6.42)
    block(red,x,4.35,z,6.45,.09,6.45)
    block(red,x,4.49,z,6.12,.065,6.12)
    for(let i=-11;i<=11;i++){
      drum(i%2?0xca5034:0xd95634,x+.26*i,4.51,z,.13,6.13,8,.13,pi/2)
    }
    block(chalk,x+1.64*s,4.95,z+1.4*f,.7,1.1,.7)
    block(wood,x+1.64*s,5.51,z+1.4*f,.86,.12,.86)
    drum(red,x+1.64*s,5.7,z+1.4*f,.25,.35,10)
    for(const j of sides) {
      windowAt(x,1.29,z+j*3,j>0?0:pi,c,true)
      for(const k of sides) windowAt(x+2*k,2.03,z+j*3,j>0?0:pi,c)
      for(const k of [-1,0,1]) windowAt(x+3*j,k?2.08:1.29,z+1.9*k,j*pi/2,c,!k)
      for(let i=-4;i<=4;i++) {
        const col=i%2?chalk:s===f?red:teal
        block(col,x+i*.32,3.21,z+j*3.56,.321,.08,1.25,j*.26)
        block(col,x+i*.32,2.96,z+j*4.15,.321,.22,.08)
      }
      for(const k of sides){
        block(wood,x+k*1.31,3.02,z+j*3.52,.085,.085,1.23,j*.29)
        block(chalk,x+k*2.88,2.35,z+j*2.88,.34,3.1,.34)
        for(let i=0;i<5;i++) block(sand,x+k*2.88,1.11+i*.62,z+j*2.88,.39,.24,.39)
      }
    }
  }
  // Strings of fiesta pennants crossing each approach.
  for(const s of sides){
    for(let i=0;i<24;i++){
      const x=-5.75+i*.5,y=3.6+x*x*.035
      block(dark,x,y,8*s,.52,.025,.025,0,0,Math.atan(.07*x))
      drum([teal,red,chalk,gold,blue][i%5],x,y-.24,8*s,.235,.48,4,.002,0,0,.08*x)
    }
    for(const k of sides) block(wood,k*6,4.68,8*s,.09,.76,.09)
    solid(sand,16*s,.5,0,.45,1,42)
    if(s>0)solid(sand,0,.5,21,32,1,.45)
    block(chalk,16*s,1.06,0,.57,.13,42)
    if(s>0)block(chalk,0,1.06,21,32,.13,.57)
    for(let j=-3;j<=3;j++){
      block(chalk,16*s,.66,j*6,.68,1.32,.68)
      block(stone,16*s,1.36,j*6,.74,.12,.74)
    }
  }
  flush()
  // A shaded little square joins the old town and the market's two entrances.
  const court=ground.clone()
  court.geometry=new T.PlaneGeometry(32,7)
  const courtTex=tex.clone()
  courtTex.repeat.set(4,.875)
  court.material=ground.material.clone()
  court.material.map=courtTex
  court.position.z=-24.5
  scene.add(court)
  block(stone,0,-3.3,-24.5,32,6.56,7)
  for(const s of sides){
    solid(sand,16*s,.5,-24.5,.45,1,7)
    block(chalk,16*s,1.06,-24.5,.57,.13,7)
    for(const z of [-22,-26]){
      block(chalk,16*s,.66,z,.68,1.32,.68)
      block(stone,16*s,1.36,z,.74,.12,.74)
    }
    block(teal,0,.002,-23.9+2.35*s,32,.004,.065)
    block(wood,0,.002,-23.9+2.47*s,32,.004,.03)
  }
  // Old glazed fountain, visible between the garden pots from the main arch.
  const fz=-23.9
  drum(teal,0,.008,fz,2.38,.012,48)
  drum(sand,0,.019,fz,2.28,.012,48)
  for(let i=0;i<32;i++){
    const a=pi*i/16
    block(i%2?chalk:blue,2.07*Math.sin(a),.03,fz+2.07*Math.cos(a),.27,.015,.27,0,a+pi/4)
  }
  drum(stone,0,.115,fz,1.73,.19,12)
  drum(teal,0,.35,fz,1.52,.32,12,1.64)
  drum(chalk,0,.54,fz,1.64,.13,12)
  drum(0x24b8c2,0,.61,fz,1.43,.04,12)
  drum(sand,0,.97,fz,.22,.71,12,.37)
  drum(chalk,0,1.36,fz,.75,.22,16,.22)
  drum(teal,0,1.5,fz,.77,.07,16)
  drum(0x71e5ea,0,1.55,fz,.71,.055,16)
  drum(stone,0,1.74,fz,.12,.36,12,.24)
  rock(gold,0,2.01,fz,.17,.22,.17)
  for(let i=0;i<8;i++){
    const a=i*pi/4
    for(let j=0;j<7;j++){
      const t=j/6,d=.67+.36*t
      drum(0x94edef,d*Math.sin(a),1.536-.85*t*t,fz+d*Math.cos(a),.021,.055+.25*t,5)
    }
  }
  // Approximate the round outline for the player, with a narrow center column.
  for(let i=0;i<3;i++){
    const w=3.12-i*.68
    box(0,.3,fz,w,.6,1.52+i*.8)
  }
  box(0,.95,fz,.48,1.9,.48)
  box(0,1.44,fz,1.36,.22,1.36)
  // Port houses and lookout above the breakwater
  {
    const s=1
    for(let i=-2;i<=2;i++) {
      const x=i*6,z=s*25,h=(i===s?11:4+rand()*3)
      block([chalk,0xffb86e,0xff956b,sand,0xfff4e3][i+2],x,h/2-1,z,5.87,h+2,5.9)
      block(chalk,x,h,z,6.2,.36,6.2)
      block(teal,x,.54,z,5.97,1.08,6)
      const upper=i===s
      if(upper){
        for(const k of sides)for(const j of sides)block(chalk,x+1.94*k,h+1.62,z+1.94*j,.72,3.24,.72)
        drum(gold,x,h+1.91,z,.44,1.2,12,.87)
        block(wood,x,h+3.3,z,5.1,.42,5.1)
        drum(teal,x,h+4.9,z,.1,3,4,3.77,0,pi/4)
        drum(gold,x,h+6.6,z,.17,1.12)
        block(red,x+.94,h+6.91,z,1.86,.8,.08)
      } else {
        drum(red,x,h+1,z,.1,1.85,4,4.6,0,pi/4)
        block(chalk,x+1.61,h+1.35,z,.68,2.4,.74)
        block(wood,x+1.61,h+2.55,z,.83,.2,.91)
      }
      for(let y=h-1.6;y>1.3;y-=3) {
        for(const k of sides)windowAt(x+k*1.41,y,z-2.95*s,s===1?pi:0,i%2?teal:blue)
      }
    }
  }
  flush()
  block(stone,0,-5,0,32,9.96,56)
  for(const s of sides)for(let i=-20;i<=20;i+=2){
    rock(i%4?sand:stone,16*s,-4.75,i,2+rand()*3,4+rand()*.65,3)
  }
  block(0x20bbc5,0,-5.85,0,460,.2,460)
  for(let i=0;i<800;i++) block(i%3?0x77dfdc:0xf4ffec,rand()*152-76,-5.74,rand()*152-76,rand()*3,.015,rand()*.34,0,.24)
  for(let i=0;i<14;i++){
    const a=pi*(i+.1)/7,r=51+rand()*33,x=Math.sin(a)*r,z=Math.cos(a)*r
    if(z<0&&Math.abs(x)<34)continue
    for(let j=0;j<5;j++){
      const u=x+rand()*17-8,v=z+rand()*17-8,h=6+rand()*14
      rock(0x987a77,u,-7,v,10,h,10)
      rock(0x7ca151,u,h*.76-6,v,7,h*.24,7)
      for(let k=0;k<4;k++){
        const px=u+rand()*6-3,pz=v+rand()*6-3
        if(k%2){
          block(chalk,px,h-9,pz,2.8,8,2.8)
          drum(red,px,h-4.45,pz,0,1.1,4,2.32,0,pi/4)
        } else rock(0x235851,px,h-6,pz,.9,5,.9)
      }
    }
  }
  for(const s of sides) for(const f of sides){
    const x=s*(25+rand()*10),z=f*(7+rand()*13)
    block(wood,x,-5.5,z,1.5,.85,5)
    block(chalk,x,-5.14,z,1.56,.3,5.1)
    block(wood,x,-1.62,z,.09,7.3,.09)
    const sail=new T.BufferGeometry()
    sail.setAttribute('position',new T.Float32BufferAttribute([
      0,1.83,0, 0,-4.7,0, 0,-4.7,2.23,
      0,1.83,0, 0,-4.7,2.23, 0,-4.7,0,
      0,.91,-.15, 0,-4.3,-1.97, 0,-4.3,-.15,
      0,.91,-.15, 0,-4.3,-.15, 0,-4.3,-1.97
    ],3))
    sail.computeVertexNormals()
    add(sail,s===f?chalk:gold,x,0,z)
  }
  flush(false)
  scene.background=new T.Color(0x99deff)
  scene.fog=new T.FogExp2(0xffefd7,.009)
  const skyGeo=new T.SphereGeometry(195,40,44)
  const skyCols=[]
  for(let i=0;i<skyGeo.attributes.position.count;i++){
    const t=Math.max(0,skyGeo.attributes.position.getY(i)/195)
    skyCols.push(...new T.Color(0xfff8dd).lerp(new T.Color(0x4abaf9),Math.min(1,t*4)**.63)
      .lerp(new T.Color(0x165bbc),Math.min(1,t**1.3)).toArray())
  }
  skyGeo.setAttribute('color',new T.Float32BufferAttribute(skyCols,3))
  scene.add(new T.Mesh(skyGeo,new T.MeshBasicMaterial({side:T.BackSide,vertexColors:true,fog:false,depthWrite:false})))
  for(let i=0;i<18;i++){
    const a=i*.349,r=87+rand()*30,h=17+rand()*35
    for(let j=0;j<8;j++){
      const t=a+rand()*.3
      rock(0xfffefa,Math.sin(t)*r,h,Math.cos(t)*r,9,2+rand()*5,9)
    }
  }
  flush(false)
}
