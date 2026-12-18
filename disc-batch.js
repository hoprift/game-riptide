import {BatchedMesh} from 'three'

// Batch only matching, rigid single-mesh groups. Keep Forma objects for gameplay.
export function discBatch(world){
 const discs=world.discs
 if(!discs||discs.length<2)return null
 const parts=[]
 for(const {root} of discs){
  let count=0
  root.traverse(o=>{if(o.isMesh){parts.push(o);count++}})
  if(count!==1)return null
 }
 const first=parts[0],format=g=>Object.keys(g.attributes).sort().map(k=>k+g.attributes[k].itemSize).join()
 if(first.material.transparent||parts.some(o=>o.isInstancedMesh||o.isSkinnedMesh||Array.isArray(o.material)||
    o.material!==first.material||o.castShadow!==first.castShadow||o.receiveShadow!==first.receiveShadow||
    !!o.geometry.index!==!!first.geometry.index||format(o.geometry)!==format(first.geometry)))return null
 const mesh=new BatchedMesh(parts.length,parts.reduce((n,o)=>n+o.geometry.attributes.position.count,0),
  parts.reduce((n,o)=>n+(o.geometry.index?.count??0),0),first.material)
 mesh.castShadow=first.castShadow
 mesh.receiveShadow=first.receiveShadow
 mesh.visible=false
 mesh.frustumCulled=false
 mesh.sortObjects=false
 const ids=parts.map(o=>mesh.addInstance(mesh.addGeometry(o.geometry)))
 world.scene.add(mesh)
 const hidden=[]
 return {
  begin(){
   for(let i=0;i<ids.length;i++){
    const o=parts[i]
    let visible=true
    for(let p=o;p;p=p.parent)if(!p.visible){visible=false;break}
    mesh.setVisibleAt(ids[i],visible)
    if(!visible)continue
    mesh.setMatrixAt(ids[i],o.matrixWorld)
    hidden.push(o)
    o.visible=false
   }
   mesh.visible=hidden.length>0
  },
  end(){
   mesh.visible=false
   for(const o of hidden)o.visible=true
   hidden.length=0
  }
 }
}
