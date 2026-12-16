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
  return stations.map(([x,z],i)=>{
    const root=new T.Mesh(far,material)
    root.castShadow=true
    root.position.set(x,0,z)
    const badge=new T.Mesh(badgeGeometry,badgeMaterial)
    root.add(badge)
    scene.add(root)
    return {bot:{root,hitMeshes:[root]},near,far,badge,x,z,i,hp:100,wait:0}
  })
}

export function updateTargets(targets,dt,time,player,burst){
  for(const t of targets){
    const {bot,z,i,badge}=t
    if(t.wait){
      t.wait=Math.max(0,t.wait-dt)
      if(t.wait)continue
      t.hp=100
      burst(bot.root.position,14,0xff7650)
    }
    bot.root.visible=true
    const d2=bot.root.position.distanceToSquared(player)
    if(d2<12*12)bot.root.geometry=t.near
    else if(d2>14*14)bot.root.geometry=t.far

    bot.root.rotation.y=Math.atan2(bot.root.position.x-player.x,z-player.z)
    badge.rotation.y=time*2
    badge.position.y=2.07+.05*Math.sin(time*4+i)
  }
}

export function updateDiscs(discs,dt,time,player){
  discs.forEach((disc,i)=>{
    const {root}=disc
    const {baseX,travel}=root.userData
    disc.baseY??=root.position.y
    disc.wait=Math.max(0,(disc.wait||0)-dt)
    root.visible=!disc.wait
    root.position.x=baseX+travel*Math.sin(time*.83+i*1.7)
    root.position.y=disc.baseY+.12*Math.sin(time*1.6+i)
    root.rotation.y=Math.atan2(player.x-root.position.x,player.z-root.position.z)
  })
}
