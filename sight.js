import {Box3, Matrix4, Mesh, Ray, Raycaster, Vector3} from 'three'

// Only nearby cover can veto a shoulder-camera shot. Distant gaps use the reticle ray.
const PEEK_DISTANCE=1.5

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
  function obstacle(ray,limit){
    for(const wall of walls)limit=Math.min(distance(ray,wall),limit)
    if(ray.direction.y<0)limit=Math.min(limit,-ray.origin.y/ray.direction.y)
    cast.ray.copy(ray)
    cast.far=limit
    if(tree)visit(tree)
    return cast.far
  }

  // Both HUD and impacts use the same camera point and avatar visibility check.
  const normal=new Vector3()
  function trace(ray,eye,targets,discs=[]){
    let limit=obstacle(ray,125),victim=null,disc=null,head=false
    for(const target of targets){
      const {root,hitMeshes}=target.bot
      if(target.wait||!root.visible)continue
      root.updateWorldMatrix(true,true)
      for(const mesh of hitMeshes){
        if(!mesh.visible||mesh.parent?.visible===false)continue
        mesh.raycast(cast,hits)
        for(const hit of hits){
          if(hit.distance>=limit)continue
          cast.far=limit=hit.distance
          victim=target
          // Holograms merge the same body parts into one mesh per detail level.
          const ranges=mesh.geometry.userData.headFaces
          head=ranges?ranges.some(([a,b])=>hit.faceIndex>=a&&hit.faceIndex<b):mesh.parent.name==='head'
        }
        hits.length=0
      }
    }
    for(const plate of discs){
      if(plate.wait)continue
      normal.set(0,0,1).applyQuaternion(plate.root.quaternion)
      const dot=ray.direction.dot(normal)
      if(Math.abs(dot)<1e-6)continue
      const center=plate.root.position
      const d=tmp.subVectors(center,ray.origin).dot(normal)/dot
      if(d<0||d>=limit||ray.at(d,tmp).distanceToSquared(center)>plate.radius**2)continue
      limit=d
      victim=null
      head=false
      disc=plate
    }
    const impact=ray.at(limit,new Vector3())
    if(eye){
      path.origin.copy(eye)
      path.direction.subVectors(impact,eye)
      const length=path.direction.length()
      path.direction.normalize()
      const reach=Math.min(length,PEEK_DISTANCE)
      const block=obstacle(path,reach)
      if(block<reach&&block+.002<length){
        path.at(block,impact)
        return {impact,victim:null,blocked:true}
      }
    }
    return {impact,victim,head,disc,blocked:false}
  }
  return {obstacle,trace}
}
