// Fixture: runtime code that the check must accept (pack loading, dynamic effect under a declared exception).
import * as T from 'three'
export async function createOk(scene,loadWorld,solid){
  const world=await loadWorld(scene,'/worlds/yard/')
  for(const c of world.colliders)solid(c.c[0],c.c[1],c.c[2],c.s[0],c.s[1],c.s[2])
  const spawn=world.spawn()
  // forma-exception: yard-sparks
  function sparks(){
    const mesh=new T.InstancedMesh(new T.SphereGeometry(.05),new T.MeshBasicMaterial(),40)
    for(let i=0;i<40;i++) mesh.setMatrixAt(i,new T.Matrix4())
    scene.add(mesh)
  }
  sparks()
  return {world,spawn}
}
