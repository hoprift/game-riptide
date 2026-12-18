import * as T from 'three'
import {createWeapon} from '../../arsenal.js'
import {catalog} from '../../gameplay.js'
for(const [id,item] of catalog.entries()){
  if(id<6||id>9)continue
  const el=document.createElement('section')
  document.body.append(el)
  el.innerHTML='<strong>'+item.name+'</strong>'
  for(const fp of [false,true]){
    const {root}=createWeapon(id,fp)
    const scene=new T.Scene()
    const fill=new T.DirectionalLight(0xfff4db,2.1)
    fill.position.set(-2,4,1)
    scene.add(fill,new T.HemisphereLight(0xeafaff,0xd7b5a3,1.8))
    const renderer=new T.WebGLRenderer({alpha:true,antialias:true})
    renderer.setSize(960,480,false)
    el.append(renderer.domElement)
    let cam=new T.PerspectiveCamera(item.melee?40:74,2,.025,4)
    if(fp)scene.add(root)
    else{
      if(id===8)root.children[1].position.set(-.04,.062,-.32)
      root.traverse(o=>{for(const child of [...o.children])if(!child.visible)o.remove(child)})
      const group=new T.Group()
      group.add(root)
      root.rotation.y=Math.PI/2
      const box=new T.Box3().setFromObject(root),size=box.getSize(new T.Vector3())
      root.position.sub(box.getCenter(new T.Vector3()))
      group.rotation.set(.22,-.32,-.05,'YXZ')
      scene.add(group)
      const w=Math.max(size.x*.62,size.y*1.35)
      cam=new T.OrthographicCamera(-w,w,w*.56,-w*.44,.01,10)
      cam.position.z=3
    }
    renderer.render(scene,cam)
  }
}
