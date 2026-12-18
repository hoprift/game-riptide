import {boundsBuffer} from './kern-bounds.js'
import {Box3, Matrix4, Mesh, Ray, Raycaster, Vector3} from 'three'

import {shooter_sight} from './kern.js'

function resolve(op,data){
  if(!shooter_sight(op,data))throw Error('UngÃ¼ltige Sichtabfrage')
}
function header(data,ray,limit){
  ray.origin.toArray(data)
  ray.direction.toArray(data,3)
  data[6]=limit
}

// Static scenery shares geometry with the rendered instances. Narrow the search
// with world-space bounds, then test only the triangles on the ray.
function propTree(root,include){
  const entries=[]
  const matrix=new Matrix4()
  root.updateWorldMatrix(true,true)
  root.traverse(batch=>{
    if(!batch.isMesh||!(include?include(batch):batch.isInstancedMesh))return
    const {geometry,material}=batch
    if(!geometry.boundingBox)geometry.computeBoundingBox()
    const mesh=new Mesh(geometry,material)
    if(!batch.isInstancedMesh){
      const world=batch.matrixWorld.clone()
      entries.push({mesh,world,bounds:geometry.boundingBox.clone().applyMatrix4(world)})
      return
    }
    for(let i=0;i<batch.count;i++){
      batch.getMatrixAt(i,matrix)
      const world=matrix.clone().premultiply(batch.matrixWorld)
      const bounds=geometry.boundingBox.clone().applyMatrix4(world)
      entries.push({mesh,world,bounds})
    }
  })
  function split(items){
    const bounds=new Box3()
    for(const entry of items)bounds.union(entry.bounds)
    if(items.length<=6)return {bounds,items}
    const size=bounds.getSize(new Vector3())
    const axis=size.x>size.z?'x':'z'
    items.sort((a,b)=>a.bounds.min[axis]-b.bounds.min[axis])
    const mid=items.length>>1
    return {bounds,left:split(items.slice(0,mid)),right:split(items.slice(mid))}
  }
  return entries.length?split(entries):null
}

export function createSight(walls,props,include){
  const tree=propTree(props,include)
  const cast=new Raycaster(), hits=[],tmp=new Vector3()
  const path=new Ray()
  function distance(ray,box){
    if(box.containsPoint(ray.origin))return 0
    return ray.intersectBox(box,tmp)?tmp.distanceTo(ray.origin):Infinity
  }
  function visit(node){
    if(distance(cast.ray,node.bounds)>cast.far)return
    if(!node.items){
      visit(node.left)
      visit(node.right)
      return
    }
    for(const entry of node.items){
      if(distance(cast.ray,entry.bounds)>cast.far)continue
      entry.mesh.matrixWorld.copy(entry.world)
      entry.mesh.raycast(cast,hits)
      for(const hit of hits)cast.far=Math.min(cast.far,hit.distance)
      hits.length=0
    }
  }
  const bounds=boundsBuffer(walls,7)
  let candidates=new Float64Array(137)
  let field=new Float64Array(0)
  function filterField(ray,limit,targets){
    if(!targets.length||!targets[0].extent)return false
    const length=7+targets.length*7
    if(field.length!==length)field=new Float64Array(length)
    header(field,ray,limit)
    for(let i=0;i<targets.length;i++){
      const {extent,bot}=targets[i]
      const {position:p,scale:s,rotation:r}=bot.root
      if(!extent||s.x!==1||s.y!==1||s.z!==1||r.x||r.z||!bot.root.parent?.isScene)return false
      const n=7+i*7
      field[n]=p.x-extent.radius;field[n+1]=p.y+extent.min;field[n+2]=p.z-extent.radius
      field[n+3]=p.x+extent.radius;field[n+4]=p.y+extent.max;field[n+5]=p.z+extent.radius
    }
    resolve(3,field)
    return true
  }
  const veto=new Float64Array(2)
  function obstacle(ray,limit){
    const cover=bounds()
    header(cover,ray,limit)
    resolve(0,cover)
    cast.ray.copy(ray)
    cast.far=cover[6]
    if(tree)visit(tree)
    return cast.far
  }

  // Both HUD and impacts use the same camera point and avatar visibility check.
  const normal=new Vector3()
  function trace(ray,eye,targets,discs=[]){
    const limit=obstacle(ray,125)
    const filtered=filterField(ray,limit,targets)
    header(candidates,ray,limit)
    let offset=9
    function reserve(){
      if(offset===candidates.length){
        const next=new Float64Array(2*candidates.length-9)
        next.set(candidates)
        candidates=next
      }
    }
    // Three.js provides posed triangle intersections. Kern resolves visibility,
    // target discs, ordering and the hit zone in one batch.
    for(let i=0;i<targets.length;i++){
      const target=targets[i]
      const {root,hitMeshes}=target.bot
      if(target.wait||!root.visible||(filtered&&!field[13+i*7]))continue
      root.updateWorldMatrix(true,true)
      for(const mesh of hitMeshes){
        if(!mesh.visible||mesh.parent?.visible===false)continue
        mesh.raycast(cast,hits)
        const ranges=mesh.geometry.userData.headFaces
        for(const hit of hits){
          reserve()
          const isHead=ranges?ranges.some(([a,b])=>hit.faceIndex>=a&&hit.faceIndex<b):mesh.parent.name==='head'
          candidates[offset]=i+1
          candidates[offset+1]=hit.distance
          candidates[offset+2]=Number(isHead)
          offset+=8
        }
        hits.length=0
      }
    }
    for(let i=0;i<discs.length;i++){
      const plate=discs[i]
      if(plate.wait)continue
      reserve()
      candidates[offset]=-i-1
      plate.root.position.toArray(candidates,offset+1)
      normal.set(0,0,1).applyQuaternion(plate.root.quaternion).toArray(candidates,offset+4)
      candidates[offset+7]=plate.radius
      offset+=8
    }
    resolve(1,candidates.subarray(0,offset))
    const id=candidates[7],head=candidates[8]===1
    const victim=id>0?targets[id-1]:null,disc=id<0?discs[-id-1]:null
    const impact=ray.at(candidates[6],new Vector3())
    if(eye){
      path.origin.copy(eye)
      path.direction.subVectors(impact,eye)
      const length=path.direction.length()
      path.direction.normalize()
      const reach=Math.min(length,1.5)
      const block=obstacle(path,reach)
      veto[0]=length
      veto[1]=block
      resolve(2,veto)
      if(veto[1]){
        path.at(block,impact)
        return {impact,victim:null,blocked:true}
      }
    }
    return {impact,victim,head,disc,blocked:false}
  }
  return {obstacle,trace}
}
