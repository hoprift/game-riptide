import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

// Irregular pockets in the three aisles of Cala Sol's covered market.
export const stations=[
  [-12.7,-35.1],[-4.8,-36.7],[3.6,-35.4],[-8.3,-39.8],
  [-13.9,-41],[-2.2,-42.9],[4.2,-44.3],[-7,-45.1],
  [-11.6,-48.3],[1.8,-49.7],[-4.4,-50.5],[-14,-54.4],
  [-7.8,-54.2],[4.8,-56.8],[.2,-58.1],[-10.7,-60.2],
  [-5.8,-61.7],[-13.8,-65.2],[3.7,-64.4],[-1.4,-66.1]
]
export function createRange(scene,box){
  const cream=0xffefcf,blue=0x1b546c,teal=0x1f8d93,red=0xd35b39,gold=0xffbc41,
    dark=0x183246,wood=0x945032,pi=Math.PI,stone=0xe3bc86,plaster=0xffdda0
  let seed=607
  const rand=()=> (seed=seed*16807%2147483647)/2147483647
  const batch=[]
  function part(g,c,x,y,z,rx=0,ry=0,rz=0){
    if(g.index)g=g.toNonIndexed()
    const colors=new Float32Array(g.attributes.position.count*3)
    const col=new T.Color(c)
    for(let i=0;i<colors.length;i+=3)col.toArray(colors,i)
    g.setAttribute('color',new T.BufferAttribute(colors,3))
    g.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x,y,z)
    batch.push(g)
  }
  const block=(c,x,y,z,w,h,d,...a)=>part(new T.BoxGeometry(w,h,d),c,x,y,z,...a)
  const solid=(c,...a)=>{block(c,...a);box(...a)}
  const drum=(c,x,y,z,r,h,top=r,n=12)=>part(new T.CylinderGeometry(top,r,h,n),c,x,y,z)
  const foliage=(c,x,y,z,w,h,d)=>part(new T.IcosahedronGeometry(1,0).scale(w,h,d),c,x,y,z,0,rand()*pi)
  function vine(x,y,z,w){
    for(let i=0;i<19;i++){
      const u=i/18,X=x+u*w,Y=y-2.8*Math.max(0,.5-u)**2*3+.14*rand()
      foliage(i%2?0x387448:0x569342,X,Y,z,.43,.42,.33)
      for(let j=0;j<3;j++)foliage([0xd51b68,0xff5581,0xff89a8][j],X+.55*rand()-.25,Y+.64*rand()-.22,z+.26,.16,.17,.13)
    }
  }
  function shade(x,y,z,w,c){
    for(let i=0;i<13;i++){
      const X=x-w/2+w/13*(i+.5),col=i%2?cream:c
      block(col,X,y,z,w/13,.09,1.45,.38)
      block(col,X,y-.4,z+.66,w/13,.33,.09)
    }
    for(const s of [-1,1])block(wood,x+s*w*.46,y-.56,z,.07,.07,1.34,-.44)
  }
  // Stucco frontage and deep arched entrances.
  for(const [x,w] of [[-12,8],[1,10],[13,6]]){
    solid(plaster,x,4.25,-28.3,w,8.5,.6)
    block(teal,x,.45,-28,w,.9,.13)
    block(cream,x,.94,-28,w,.12,.19)
    block(blue,x,.52,-28.61,w,1.04,.1)
  }
  function arch(x,y,z,r,side){
    const shape=new T.Shape()
    shape.moveTo(-r,r+.3)
    shape.lineTo(-r,0)
    shape.absarc(0,0,r,pi,0,true)
    shape.lineTo(r,r+.3)
    shape.closePath()
    part(new T.ExtrudeGeometry(shape,{depth:.54,bevelEnabled:false,curveSegments:16}),cream,x-(side?.27:0),y,z-(side?0:.27),0,side?pi/2:0)
    for(let i=0;i<21;i++){
      const a=pi*(i+.5)/21,dist=r+.105
      const color=i%2?plaster:stone
      const g=new T.BoxGeometry(.24,dist*pi/21,.67).rotateZ(a)
      part(g,color,x+(side?0:dist*Math.cos(a)),y+dist*Math.sin(a),z-(side?dist*Math.cos(a):0),0,side?pi/2:0)
    }
  }
  for(const x of [-6,8]){
    solid(plaster,x,6.65,-28.3,4,3.7,.6)
    arch(x,2.5,-28.3,2,false)
    for(const s of [-1,1]){
      block(cream,x+2.18*s,1.25,-28.3,.36,2.5,.83)
      block(stone,x+2.18*s,2.46,-28.3,.55,.18,.96)
    }
  }
  function windowAt(x,y,z){
    block(cream,x,y,z,1.82,2.18,.18)
    block(dark,x,y,z+.13,1.46,1.93,.11)
    block(wood,x,y,z+.21,.09,1.89,.09)
    block(wood,x,y,z+.21,1.48,.09,.09)
    for(const s of [-1,1]){
      block(teal,x+1.12*s,y,z+.13,.67,1.86,.13)
      for(let j=0;j<7;j++)block(blue,x+1.12*s,y+.69-.23*j,z+.22,.52,.07,.08)
    }
    block(cream,x,y-1.11,z+.15,2.2,.17,.66)
  }
  for(const x of [-13,-9.6,-6,-2.5,1,4.5,8,11.5,14.7])windowAt(x,6.37,-28)
  for(const x of [-12,1,13]){
    block(wood,x,2.2,-27.98,4.4,2.26,.28)
    for(let i=0;i<11;i++)block(blue,x-1.96+i*.392,2.2,-27.8,.37,2.08,.12)
    block(cream,x,1.14,-27.76,4.67,.2,.52)
    shade(x,3.84,-27.32,5,red)
  }
  for(const x of [-15.7,-3.3,10.8])vine(x,4.97,-27.75,4.46)
  block(cream,0,8.45,-28.22,32.6,.4,1.22)
  block(red,0,8.94,-29.4,33,.23,4.42,.235)
  for(let i=0;i<96;i++)part(new T.CylinderGeometry(.098,.098,4.45,7),i%4?red:0xff9162,-16.13+.34*i,9.1,-29.4,pi/2+.235)
  // Two offset display walls shield the interior from the square.
  for(const x of [-6.5,8.75]){
    const w=x<0?6:7
    solid(cream,x,2.3,-33,w,4.6,.68)
    block(blue,x,.6,-33,w+.06,1.2,.76)
    block(teal,x,4.55,-33,w+.26,.23,.91)
    for(let i=-1;i<=1;i++){
      block(blue,x+i*1.52,2.75,-32.62,1.32,1.32,.16,0,0,pi/4)
      block(gold,x+i*1.52,2.75,-32.51,.91,.91,.1,0,0,pi/4)
      block(teal,x+i*1.52,2.75,-32.4,.74,.74,.12,0,0,pi/4)
    }
    vine(x-w/2,4.65,-32.67,w*.64)
  }
  // Pale ceramic paving, contrasting stone strips and bowl-shaped pendants.
  block(stone,0,-1,-48,32,1.966,40)
  for(let i=0;i<16;i++)for(let j=0;j<20;j++)
    block([0xffecc9,0xf6e0bf,0xf2deb9,0xfee8c3][Math.floor(rand()*4)],2*i-15,-.021,-29-j*2,1.976,.04,1.976)
  for(const x of [-14.6,-9,-8,4.9,6.99,14.6]){
    block(teal,x,.006,-50.5,.155,.01,33)
    for(let i=0;i<33;i++)block(blue,x,.014,-34.5-i,.22,.01,.22,0,pi/4)
  }
  solid(cream,0,4.25,-67.8,32,8.5,.4)
  for(const x of [-13,-9.6,-6,-2.5,1,4.5,8,11.5,14.7])windowAt(x,5.63,-67.6)
  block(blue,0,.8,-67.57,32,1.6,.15)
  for(const s of [-1,1]){
    solid(cream,s*15.8,4.25,-48,.4,8.5,40)
    block(teal,s*15.55,.65,-48,.14,1.3,40)
    block(stone,s*15.55,1.38,-48,.21,.17,40)
    block(wood,s*15.4,6.5,-48,.48,.41,40)
    for(let j=0;j<7;j++){
      const z=-30-j*5.7
      block(blue,s*15.54,4.34,z,.15,3.8,3.3)
      for(const f of [-1,1])block(teal,s*15.4,4.32,z+f*.79,.22,3.46,1.44)
      for(let k=0;k<12;k++)block(blue,s*15.23,2.77+k*.28,z,.14,.088,2.96)
      block(stone,15.29*s,2.37,z,.71,.22,3.75)
    }
  }
  for(const x of [-9,6]){
    for(let i=0;i<=5;i++){
      const z=-34-i*6.6
      solid(cream,x,3.92,z,.72,7.84,.72)
      for(const y of [.5,3.4,7.77]){
        block(stone,x,y,z,.95,.23,.95)
        block(teal,x,y+.18,z,.83,.15,.83)
      }
      if(i<5)arch(x,3.4,z-3.3,2.94,true)
    }
    block(cream,x,7.14,-50.5,.53,1.06,33)
    block(wood,x,8,-50,.88,.4,36)
  }
  for(const [x,w] of [[-13,6],[-8,4],[4,4],[10,8],[15,2]])block(0xa15a35,x,8.48,-49.4,w,.25,37.5)
  for(let j=0;j<10;j++){
    const z=-31-4*j
    block(wood,0,8.16,z,32,.39,.33)
    for(const x of [-13,11,-2]){
      drum(wood,x,7.42,z,.042,1.28)
      drum(blue,x,6.7,z,.45,.26,.15)
      drum(gold,x,6.26,z,.29,.69,.36)
      drum(blue,x,5.87,z,.18,.13,.36)
    }
  }
  for(let i=0;i<4;i++)block(cream,-5.9+i*2.6,8.45,-49.4,.15,.25,37.5)
  // Grocers' counters with striped canvas, pots and citrus.
  function counter(x,z,w,c){
    solid(wood,x,.52,z,w,1.04,1.3)
    block(stone,x,1.06,z,w+.14,.12,1.45)
    for(const s of [-1,1]){
      block(c,x,.57,z+s*.66,w-.16,.72,.055)
      solid(wood,x+s*(w/2-.14),1.96,z-.48,.13,3.92,.13)
    }
    shade(x,3.87,z+.05,w+.43,c)
    for(let i=0;i<4;i++)for(let j=0;j<7;j++){
      const offset=(i-1.5)*w/4
      foliage([gold,0xe64625,0x97be48,0xff7926][i],x+offset+(rand()-.5)*w/6,1.21+rand()*.1,z+rand()-.5,.17,.16,.17)
    }
  }
  for(const [x,z,c] of [[-13,-38,red],[-12.6,-52,teal],[-12,-63,red],[2.65,-40,teal],[-5.7,-48,red],[2.2,-54,red],[-2,-63,teal]])counter(x,z,3.85,c)
  for(const [x,z] of [[-10,-44],[-7,-58],[4.5,-47],[-14,-58],[2,-33],[13.8,-32]]){
    drum(red,x,.55,z,.48,1.1,.69)
    drum(stone,x,1.02,z,.73,.2)
    drum(wood,x,1.42,z,.12,.92)
    for(let i=0;i<3;i++)foliage([0x235851,0x367248,0x538e49][i],x,2.24+i*.66,z,.81-i*.17,1.16,.81-i*.17)
    box(x,.55,z,1.2,1.1,1.2)
  }

  const discs=[]
  for(const [x,y,z,r,travel] of [[8,1.6,-42,.68,.65],[13.32,2.13,-46,.78,.62],[10.61,1.85,-49,.73,.94],[8.13,3.45,-53,.89,.73],[13.32,3.6,-59,.94,.52],[10.8,4.53,-65,.98,1.38]]){
    const root=new T.Group()
    root.position.set(x,y,z)
    Object.assign(root.userData,{baseX:x,travel})
    const parts=batch.length
    ;[dark,gold,red,cream,red,cream,red].forEach((color,i)=>{
      const radius=[1,.94,.87,.7,.52,.35,.19][i]*r
      part(new T.CylinderGeometry(radius,radius,i?.02:.13,40),color,0,0,i?.07+i*.025:0,pi/2)
    })
    const mesh=new T.Mesh(mergeGeometries(batch.splice(parts)),new T.MeshBasicMaterial({vertexColors:true}))
    root.add(mesh)
    scene.add(root)
    discs.push({root,radius:r})
  }
  const deck=new T.Mesh(mergeGeometries(batch),new T.MeshStandardMaterial({vertexColors:true,roughness:.89}))
  deck.castShadow=deck.receiveShadow=true
  scene.add(deck)
  return discs
}

