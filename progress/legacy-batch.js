// batchScenery as duel.js applied it before the Forma migrations (git tags forma-pre-momiji-migration and
// forma-pre-frostwerk-migration): repeated single-mesh GLB clones become one InstancedMesh. Only the acceptance
// harnesses use it, to render the legacy maps exactly as the game did. Forma exports instance props themselves.
import * as T from 'three'

export function batchScenery(scene){
  const groups=new Map()
  scene.updateMatrixWorld(true)
  for(const root of scene.children){
    if(!root.isGroup||root.children.length!==1)continue
    const mesh=root.children[0]
    if(!mesh.isMesh||mesh.isSkinnedMesh||mesh.children.length||mesh.material.transparent)continue
    if(!groups.has(mesh.geometry))groups.set(mesh.geometry,[])
    groups.get(mesh.geometry).push(mesh)
  }
  for(const [geometry,meshes] of groups){
    const first=meshes[0]
    if(meshes.length<2||meshes.some(m=>m.material!==first.material))continue
    const batch=new T.InstancedMesh(geometry,first.material,meshes.length)
    batch.castShadow=first.castShadow
    batch.receiveShadow=first.receiveShadow
    meshes.forEach((mesh,i)=>{
      batch.setMatrixAt(i,mesh.matrixWorld)
      scene.remove(mesh.parent)
    })
    batch.computeBoundingSphere()
    scene.add(batch)
  }
}
