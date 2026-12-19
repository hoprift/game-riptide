import {createHitEffects as createCharacterEffects} from './forma-media/hit-effects.js'
import {uploadInstances} from './feedback.js'
import {
  Color, DynamicDrawUsage, Float32BufferAttribute, InstancedMesh, Matrix3, Matrix4, MeshBasicMaterial,
  Object3D, OctahedronGeometry, Raycaster, RingGeometry, Vector3
} from 'three'

const reduced=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')
const styles={
  wood:{colors:[0x945123,0xb36a31,0xffcb82],count:12,rim:0xe9a960},
  concrete:{colors:[0x877967,0xd7ccbb,0xfff0d7],count:11,rim:0xd9cdb7},
  metal:{colors:[0xff6023,0xffb226,0xfffbbe],count:15,rim:0xceefff},
  snow:{colors:[0xbedef9,0xe5f9ff,0xffffff],count:10,rim:0xb1cfef},
  shield:{colors:[0x009ded,0x24f5ff,0xd0ffff],count:30}
}

// Cosmetic query only. Use the actual face (including its instance transform)
// for named Forma props and the contact plane for plain collision surfaces.
function contactProbe(){
  const cast=new Raycaster(),hits=[],nodes=[]
  const matrix=new Matrix4(),normalMatrix=new Matrix3(),closest=new Vector3()
  let previous
  return (root,ray,point,boxes,at,normal)=>{
    if(root!==previous){
      previous=root
      nodes.length=0
      root?.traverse(mesh=>{
        if(!mesh.isMesh)return
        const kind=/cargo|generator|cylinders|relay|beacon|lift|dish|scooter|lamp|buoy/i.test(mesh.name)?'metal':
          /gate|barrel|shrine|hall|crate|bench|cart|stall|sailer|cafe/i.test(mesh.name)?'wood':null
        if(kind)nodes.push({mesh,kind})
      })
    }
    const distance=point.distanceTo(ray.origin)
    cast.ray.copy(ray)
    cast.near=Math.max(0,distance-.4)
    cast.far=distance+.4
    at.copy(point)
    normal.set(0,0,0)
    let finish
    for(const {mesh,kind} of nodes){
      if(!mesh.visible)continue
      hits.length=0
      mesh.raycast(cast,hits)
      for(const hit of hits){
        if(!hit.face||hit.distance>=cast.far)continue
        cast.far=hit.distance
        finish=kind
        at.copy(hit.point)
        if(hit.instanceId!==undefined){
          mesh.getMatrixAt(hit.instanceId,matrix)
          matrix.premultiply(mesh.matrixWorld)
        }else matrix.copy(mesh.matrixWorld)
        normal.copy(hit.face.normal).applyNormalMatrix(normalMatrix.getNormalMatrix(matrix))
        if(normal.dot(ray.direction)>0)normal.negate()
      }
    }
    if(finish)return finish
    for(const box of boxes){
      if(!ray.intersectBox(box,closest)||closest.distanceToSquared(point)>.0001)continue
      for(const axis of ['x','y','z']){
        if(Math.abs(closest[axis]-box.min[axis])<1e-5)normal[axis]=-1
        else if(Math.abs(closest[axis]-box.max[axis])<1e-5)normal[axis]=1
      }
      normal.normalize()
      break
    }
    if(!normal.lengthSq()&&Math.abs(point.y)<.01)normal.y=1
    return 'concrete'
  }
}

function batch(geometry,material,capacity,name){
  const mesh=new InstancedMesh(geometry,new MeshBasicMaterial({toneMapped:false,...material}),capacity)
  mesh.name=name
  mesh.frustumCulled=false
  mesh.instanceMatrix.setUsage(DynamicDrawUsage)
  return mesh
}
function pits(){
  const geometry=new RingGeometry(0,1,9,2)
  const pos=geometry.attributes.position,colors=[]
  for(let i=0;i<pos.count;i++){
    const c=i<20?.021:1
    colors.push(c,c,c)
    const r=i<20?1.28:1+.16*Math.sin(i%10%9*17)
    pos.setXYZ(i,pos.getX(i)*r,pos.getY(i)*r,0)
  }
  geometry.setAttribute('color',new Float32BufferAttribute(colors,3))
  return batch(geometry,{vertexColors:true,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2,depthWrite:false},48,'Bullet marks')
}

export function createHitEffects(){
  const actor=createCharacterEffects(),probe=contactProbe()
  const marks=pits(),bits=batch(new OctahedronGeometry(1),{},192,'Surface fragments')
  const pool=Array.from({length:bits.instanceMatrix.count},()=>({
    pos:new Vector3(),velocity:new Vector3(),color:new Color(),age:0,life:0
  }))
  const holes=Array.from({length:marks.instanceMatrix.count},()=>({node:new Object3D(),color:new Color(),age:10}))
  const up=new Vector3(0,1,0),front=new Vector3(0,0,1),direction=new Vector3()
  const pos=new Vector3(),normal=new Vector3(),scratch=new Object3D()
  marks.renderOrder=10
  let cursor=0,next=0
  function reset(){
    actor.reset()
    marks.visible=bits.visible=false
    marks.count=bits.count=cursor=next=0
    for(const h of holes)h.age=10
    for(const p of pool)p.life=0
  }
  function attach(scene){
    actor.attach(scene)
    scene.add(marks,bits)
    reset()
  }
  function spray(point,kind){
    if(reduced?.matches)return
    const style=styles[kind],shield=kind==='shield',spark=kind==='metal'
    const phase=Math.random()*6.28
    for(let i=0;i<style.count;i++){
      const p=pool[cursor]
      cursor=(cursor+1)%pool.length
      p.age=0
      p.kind=kind
      p.life=(spark?.23:shield?.4:.48)*(.65+.65*Math.random())
      p.pos.copy(point)
      p.color.setHex(style.colors[i%3])
      p.spin=phase+i*2.39996
      p.size=(shield?.063:spark?.014:.027)*(.5+Math.random()*.85)
      const speed=(shield?3.6:spark?5.4:2.4)*(.55+Math.random()*.85)
      if(shield){
        p.velocity.set(Math.cos(p.spin),Math.sin(p.spin),Math.sin(i*17)).normalize().multiplyScalar(speed)
        p.pos.addScaledVector(p.velocity,.035)
      }else{
        p.velocity.randomDirection()
        if(p.velocity.dot(normal)<0)p.velocity.reflect(normal)
        p.velocity.addScaledVector(normal,.25).normalize().multiplyScalar(speed)
        p.velocity.y+=1
      }
    }
  }
  function surface(root,ray,point,override,boxes=[]){
    const material=probe(root,ray,point,boxes,pos,normal)
    const kind=override??material
    if(normal.lengthSq()){
      const h=holes[next]
      next=(next+1)%holes.length
      h.age=0
      h.radius=kind==='snow'?.071:.043
      h.color.setHex(styles[kind].rim)
      h.node.position.copy(pos).addScaledVector(normal,.002)
      h.node.quaternion.setFromUnitVectors(front,normal)
      h.node.rotateZ(Math.random()*6.28)
    }else normal.copy(ray.direction).negate()
    spray(pos,kind)
    return kind
  }
  function update(dt,camera){
    actor.update(dt,camera)
    let count=0
    for(const h of holes){
      if(h.age>=7||(h.age+=dt)>=7)continue
      h.node.scale.setScalar(h.radius*Math.min(1,7-h.age))
      h.node.updateMatrix()
      marks.setMatrixAt(count,h.node.matrix)
      marks.setColorAt(count++,h.color)
    }
    marks.count=count
    marks.visible=count>0
    uploadInstances(marks,count)
    count=0
    for(const p of pool){
      if(p.age>=p.life||(p.age+=dt)>=p.life)continue
      const t=p.age/p.life,size=p.size*(1-t*t)
      const spark=p.kind==='metal',shield=p.kind==='shield'
      p.velocity.y-=dt*(shield?6:11)
      p.pos.addScaledVector(p.velocity,dt)
      scratch.position.copy(p.pos)
      if(spark)scratch.quaternion.setFromUnitVectors(up,direction.copy(p.velocity).normalize())
      else scratch.rotation.set(p.spin+t*6,p.spin-t*4,t*8)
      scratch.scale.set(size,size*(spark?11:p.kind==='wood'?3.4:shield?1.75:1),size*(shield?.15:.7))
      scratch.updateMatrix()
      bits.setMatrixAt(count,scratch.matrix)
      bits.setColorAt(count++,p.color)
    }
    bits.count=count
    bits.visible=count>0
    uploadInstances(bits,count)
  }
  return {attach,impact:actor.impact,surface,shieldBreak:point=>spray(point,'shield'),update,reset}
}
