import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

// Original Forma exports, pinned revisions and triangle counts in props/sources.json.
const names = ['CafeSet', 'TricolorePennants', 'PiazzaLamp', 'Scooter', 'PiazzaBench', 'ProduceCart', 'FruitCrate']

export async function createProps(scene, box) {
  const loader = new GLTFLoader()
  const models = new Map(await Promise.all(names.map(async name => {
    const url = new URL(`./props/${name}.glb`, import.meta.url)
    const gltf = await loader.loadAsync(url.href)
    return [name, gltf.scene.children[0]]
  })))
  const root = new THREE.Group()
  root.name = 'Port market'
  scene.add(root)
  let seed = 9842
  const rand = () => (seed = Math.imul(seed, 16807) >>> 0) / 4294967296
  const blocks = new THREE.BoxGeometry()
  const leaf = new THREE.IcosahedronGeometry(1, 0)
  const pot = new THREE.CylinderGeometry(1, .7, 1, 12)
  const ring = new THREE.CylinderGeometry(1, 1, 1, 12)
  const paint = new THREE.MeshStandardMaterial({flatShading:true, roughness:.92})
  const batches = new Map()
  const transform = new THREE.Object3D()
  function draw(shape, color, x,y,z, w,h,d, yaw=0, tilt=0) {
    if (!batches.has(shape)) batches.set(shape, [])
    transform.position.set(x,y,z)
    transform.scale.set(w,h,d)
    transform.rotation.set(0,yaw,tilt,'YXZ')
    transform.updateMatrix()
    batches.get(shape).push([transform.matrix.clone(), color])
  }
  function place(name,x,z,scale,yaw=0,y=0) {
    draw(name, null, x,y,z, scale,scale,scale, yaw)
  }
  function cypress(x,z,H) {
    draw(pot, 0xc36643,x,.34,z,.57,.68,.57)
    draw(ring, 0xf3a168,x,.64,z,.61,.12,.61)
    draw(ring, 0x753e33,x,.702,z,.51,.025,.51)
    draw(ring, 0x603e33,x,1.22,z,.112,1.14,.112)
    for (let i=0;i<5;i++){
      const t=i/4, radius=.72-t*.39
      draw(leaf,[0x174839,0x236043,0x30794a,0x458548,0x599248][i],
           x+rand()*.12-.06,1.02+H*(.24+.56*t),z,radius,H*.24,radius,rand()*6)
    }
    box(x,.35,z,1.13,.7,1.13)
    box(x,.7+H*.5,z,.78,H,.78)
  }

  function flowers(x,y,z,side) {
    const petals = [0xeb2474, 0xff5085, 0xff859a, 0xc31760]
    for (let i=0;i<25;i++) {
      const t = i/24
      const X = x+side*(1.9*t-.42), Z=z+side*(rand()-.5)*.24
      const Y = y - Math.max(0,.35-t)**2*16 + rand()*.27
      draw(leaf, i%2?0x387448:0x569342,X,Y,Z,.37,.31,.38,rand()*6)
      for (let k=0;k<4;k++){
        const a = rand()*6.28, r = .09+rand()*.115
        draw(leaf,petals[Math.floor(rand()*4)], X+.32*Math.sin(a),Y+.24*Math.cos(a),
          Z+.28*(rand()>.5?1:-1),r,r*.86,r,a)
      }
    }
  }

  function cargo(x,z,y=0) {
    const oak=0xde9b5b, frame=0xefbc7a, metal=0x28485a
    draw(blocks,0x7d492e,x,y+.55,z,1.15,1.06,1.15)
    for(let i=0;i<5;i++){
      const off=(i-2)*.226
      draw(blocks,i%2?oak:0xcb834b,x,y+.55+i*.19-.38,z,1.17,.18,1.17)
      draw(blocks,oak,x+off,y+1.085,z,.215,.03,1.16)
    }
    for (const s of [-1,1]) {
      for (const h of [.07,1.03]) {
        draw(blocks,frame,x,y+h,z+s*.58,1.22,.14,.06)
        draw(blocks,frame,x+s*.58,y+h,z,.06,.14,1.16)
      }
      draw(blocks,metal,x+s*.407,y+.551,z,.076,1.109,1.23)
      draw(blocks,metal,x,y+.55,z+s*.407,1.23,1.1,.076)
      draw(blocks,0xffefd0,x,y+.61,z+s*.59,.37,.24,.02)
      for(let j=0;j<3;j++)
        draw(blocks,metal,x-.035,y+.68-j*.064,z+s*.604,j===1?.16:.23,.028,.012)
    }
    box(x,y+.55,z,1.22,1.1,1.22)
  }
  for (const s of [-1,1]) {
    const turn = s<0 ? Math.PI : 0
    // Identical cover heights under a half-turn, including the far spawn.
    place('ProduceCart',5.38*s,13.3*s,.76,turn)
    box(5.38*s,1.22,13.3*s,3.04,2.44,1.35)
    place('FruitCrate',3.31*s,13.6*s,.64,turn+.09)
    box(3.31*s,.315,13.6*s,.93,.63,.7)
    cargo(-5.3*s,13.4*s)
    cargo(-5.3*s,13.4*s,1.11)
    cargo(-4.05*s,13.4*s)
    place('FruitCrate',-5.3*s,14.55*s,.76,turn-.12)
    box(-5.3*s,.36,14.55*s,1.12,.72,.84)
    place('Scooter',-8.76*s,12.02*s,.84,turn+1.41)
    box(-8.76*s,.64,12.02*s,1.8,1.28,.72)
    cargo(8*s,.65*s)
    cargo(8*s,.65*s,1.11)
    cargo(8*s,-.6*s)
    cargo(9.25*s,.65*s)
    cargo(14.98*s,-.4*s)
    cargo(14.98*s,-.4*s,1.11)
    cargo(13.73*s,-.4*s)
    cypress(14.94*s,1.25*s,4.7)
    cypress(5.35*s,-4.55*s,3.83)
    if(s>0){
      place('PiazzaBench',4.55,20,.71,Math.PI/2)
      box(4.55,.51,20,2.4,1.02,.68)
    }
    const edge=s>0?6.7:13.6
    cypress(edge,19.82*s,4.2)
    cypress(-edge,19.82*s,5.1)
    // A second strand frames the seafront promenade, well outside the central lane.
    place('TricolorePennants',15.17*s,0,26/34,Math.PI/2,2.58)
    for (const f of [-1,1]) {
      flowers(6.28*s,4.24,11.22*f,s)
      flowers(6.28*s,4.24,4.78*f,s)
      cypress(14.65*s,19.48*f,4.8+rand()*1.6)
      cypress(15*s,5.71*f,3.5+rand())
      place('PiazzaLamp',15.17*s,13*f,.64)
      box(15.17*s,2.1,13*f,.27,4.2,.27)
      place('CafeSet',11.92*s,16.22*f,.72,rand())
      box(11.92*s,.56,16.22*f,1.88,1.12,1.88)
      box(11.92*s,1.98,16.22*f,.14,1.75,.14)
      box(11.92*s,2.39,16.22*f,2.62,.31,2.62)
    }
  }
  for(const side of [-1,1]){
    cypress(2.85*side,-26.96,3.55)
    cypress(14.55*side,-26.9,4.2)
    place('PiazzaLamp',11.9*side,-22.3,.57)
    box(11.9*side,1.8,-22.3,.26,3.6,.26)
    flowers(2.5*side,1.38,-26.9,side)
  }
  place('PiazzaBench',-11.65,-26.65,.83,Math.PI/2)
  box(-11.65,.55,-26.65,2.8,1.1,.78)
  place('ProduceCart',12.23,-25.15,.71,-.19)
  box(12.23,1.12,-25.15,2.8,2.24,1.51)
  place('FruitCrate',10.7,-24.16,.65,.1)
  box(10.7,.32,-24.16,1,.64,.78)
  for(const [shape,items] of batches){
    const src = models.get(shape)
    const mesh = new THREE.InstancedMesh(src?.geometry ?? shape,src?.material ?? paint,items.length)
    mesh.name = src?.name ?? shape.type
    mesh.castShadow = mesh.receiveShadow = true
    items.forEach(([matrix,color],i)=>{
      mesh.setMatrixAt(i,matrix)
      if(color!==null) mesh.setColorAt(i,new THREE.Color(color))
    })
    mesh.computeBoundingSphere()
    root.add(mesh)
  }
  return root
}
