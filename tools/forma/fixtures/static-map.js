// Fixture: every kind of static world content the Forma check must flag (not part of the game).
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
export function createFixture(scene,solid,loader){
  scene.background=new T.Color(0x112233)
  scene.add(new T.DirectionalLight(0xffffff,2))
  const wall=new T.Mesh(new T.BoxGeometry(4,3,.2),new T.MeshStandardMaterial())
  wall.position.set(2,1.5,0)
  scene.add(wall)
  const g=mergeGeometries([new T.BoxGeometry(1,1,1)])
  solid(2,1.5,0,4,3,.2)
  const crates=[[1,0,2],[3,0,4],[5,0,6]]
  for(const [x,y,z] of crates) scene.add(new T.Mesh(g)).position.set(x,y,z)
  loader.loadAsync('/props/crate.glb')
  place('crate',1,0,2)
}
