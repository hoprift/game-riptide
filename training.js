import * as formaMotion from './forma-motion/presentation.js'
import {uploadInstances} from './feedback.js'
import {presentationClock} from '@kern/runtime'
import {shooter_training} from './kern.js'
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {createAvatar} from './avatar.js'

// Reuse one baked pose across the training field instead of updating 20 skeletons.
function bakePose(low){
  const source=createAvatar(1,low)
  source.update({dt:1})
  source.root.updateMatrixWorld(true)
  const parts=[]
  const headFaces=[]
  let face=0
  source.root.traverse(node=>{
    if(!node.isMesh)return
    const g=node.geometry.index?node.geometry.toNonIndexed():node.geometry.clone()
    g.applyMatrix4(node.matrixWorld)
    g.deleteAttribute('uv')
    if(!g.attributes.color){
      const colors=new T.BufferAttribute(new Float32Array(g.attributes.position.count*3),3)
      for(let i=0;i<colors.count;i++)node.material.color.toArray(colors.array,i*3)
      g.setAttribute('color',colors)
    }
    const end=face+g.attributes.position.count/3
    if(node.parent.name==='head')headFaces.push([face,end])
    face=end
    parts.push(g)
  })
  const geometry=mergeGeometries(parts)
  geometry.userData.headFaces=headFaces
  geometry.computeBoundingBox()
  return geometry
}

export function createHolograms(scene,stations){
  const near=bakePose(false),far=bakePose(true)
  const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.72})
  const badgeGeometry=new T.OctahedronGeometry(.096)
  const badgeMaterial=new T.MeshBasicMaterial({color:0xff4838})
  // Rotating around Y cannot move any vertex beyond this cylinder.
  const box=near.boundingBox.clone().union(far.boundingBox)
  const radius=Math.hypot(Math.max(-box.min.x,box.max.x),Math.max(-box.min.z,box.max.z))+.00001
  const extent={radius,min:box.min.y-.00001,max:box.max.y+.00001}
  const targets=stations.map(([x,z],i)=>{
    const root=new T.Mesh(far,material)
    root.castShadow=true
    root.position.set(x,0,z)
    const badge=new T.Mesh(badgeGeometry,badgeMaterial)
    root.add(badge)
    scene.add(root)
    return {extent,bot:{root,hitMeshes:[root]},near,far,badge,x,z,i,hp:100,wait:0}
  })
  // Preserve the original meshes for authoritative aim and per-triangle head tests.
  if(targets.length){
    targets.badgeDue=presentationClock()
    const batches=[near,far,badgeGeometry].map((geometry,i)=>{
      const batch=new T.InstancedMesh(geometry,i===2?badgeMaterial:material,targets.length)
      batch.castShadow=i!==2
      batch.instanceMatrix.setUsage(T.DynamicDrawUsage)
      batch.visible=false
      scene.add(batch)
      return batch
    })
    const hidden=[],bound=new T.Sphere()
    targets.batch={
      begin(frustum,prepared=false){
        for(const b of batches)b.count=0
        for(const {bot,badge,renderNear} of targets){
          const root=bot.root
          if(!root.visible)continue
          hidden.push(root)
          root.visible=false
          if(frustum&&!frustum.intersectsSphere(bound.set(root.position,3)))continue
          if(!prepared)root.updateMatrix()
          const b=batches[(renderNear??(root.geometry===near))?0:1]
          b.setMatrixAt(b.count++,root.matrix)
          if(badge.visible){
            if(!prepared){
              badge.updateMatrix()
              badge.matrixWorld.multiplyMatrices(root.matrix,badge.matrix)
            }
            batches[2].setMatrixAt(batches[2].count++,badge.matrixWorld)
          }
        }
        for(const b of batches){
          b.visible=b.count>0
          if(!b.visible)continue
          uploadInstances(b,b.count)
          // The field spans the range. Avoid rebuilding its sphere per frame.
          b.frustumCulled=false
        }
      },
      end(){
        for(const root of hidden)root.visible=true
        hidden.length=0
        for(const b of batches)b.visible=false
      }
    }
  }
  return targets
}

// Reuse a single packed row buffer for each range, regardless of station count.
const buffers=new WeakMap()
function frame(items,stride,dt,time,player){
  const length=4+items.length*stride
  let data=buffers.get(items)
  if(data?.length!==length){
    data=new Float64Array(length)
    buffers.set(items,data)
  }
  data[0]=dt
  data[1]=time
  data[2]=player.x
  data[3]=player.z
  return data
}

export function updateTargets(targets,dt,time,player,burst,constrained=false,detail=1){
  const animate=!constrained||!targets.badgeDue||targets.badgeDue(dt,30)
  const data=frame(targets,6,dt,time,player)
  let n=4
  for(const t of targets){
    data[n]=t.bot.root.position.x
    data[n+1]=t.z
    data[n+2]=t.hp
    data[n+3]=t.wait
    n+=6
  }
  if(!shooter_training(0,data))throw Error('Ungültiger Trainingszustand')
  n=4
  for(const t of targets){
    const {bot,i,badge}=t
    t.hp=data[n+2]
    t.wait=data[n+3]
    bot.root.visible=!t.wait
    if(data[n+5])burst(bot.root.position,14,0xff7650)
    if(!t.wait){
      const d2=bot.root.position.distanceToSquared(player)
      // Hit geometry stays independent of frame pressure.
      if(d2<144)bot.root.geometry=t.near
      else if(d2>196)bot.root.geometry=t.far
      if(detail===1)t.renderNear=bot.root.geometry===t.near
      else if(d2<(12*detail)**2)t.renderNear=true
      else if(d2>(14*detail)**2)t.renderNear=false
      bot.root.rotation.y=data[n+4]
      if(animate||data[n+5]){
        formaMotion.targetBadge(badge,time,i)
      }
    }
    n+=6
  }
}

export function updateDiscs(discs,dt,time,player){
  const data=frame(discs,8,dt,time,player)
  let n=4
  for(const disc of discs){
    const {root}=disc
    disc.baseY??=root.position.y
    data[n]=root.userData.baseX
    data[n+1]=disc.baseY
    data[n+2]=root.position.z
    data[n+3]=root.userData.travel
    data[n+4]=disc.wait??0
    n+=8
  }
  if(!shooter_training(1,data))throw Error('Ungültiger Scheibenzustand')
  n=4
  for(const disc of discs){
    const {root}=disc
    disc.wait=data[n+4]
    root.visible=!disc.wait
    root.position.x=data[n+5]
    root.position.y=data[n+6]
    root.rotation.y=data[n+7]
    n+=8
  }
}

const hit=new Float64Array(6)
export function hitTarget(target,amount,score){
  hit[0]=target.hp
  hit[1]=target.wait
  hit[2]=amount
  hit[3]=score
  if(!shooter_training(2,hit))return null
  target.hp=hit[0]
  target.wait=hit[1]
  target.bot.root.visible=!target.wait
  return {score:hit[3],damage:hit[4],killed:!!hit[5]}
}

export function hitDisc(disc,offset,score){
  hit[0]=disc.radius
  hit[1]=disc.wait??0
  hit[2]=offset
  hit[3]=score
  if(!shooter_training(3,hit))return null
  disc.wait=hit[1]
  disc.root.visible=!disc.wait
  return {score:hit[3],center:!!hit[5]}
}
