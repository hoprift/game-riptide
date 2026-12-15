import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'

// Geometry is authored in Forma. Keep the two opposing service yards rotationally symmetric.
export async function addFrostDetails(scene,solid){
  const loader=new GLTFLoader()
  const items=['case','marker','cylinders','generator','lift','cable']
  const models=new Map(await Promise.all(items.map(async id=>{
    const {scene:model}=await loader.loadAsync('/frostwerk/'+id+'.glb')
    model.traverse(o=>{if(o.isMesh)o.castShadow=o.receiveShadow=true})
    return [id,model]
  })))
  function place(id,x,y,z,yaw=0){
    const object=models.get(id).clone()
    object.position.set(x,y,z)
    object.rotation.y=yaw
    scene.add(object)
    return object
  }
  for(const s of [-1,1]){
    const yard=(id,x,z,w,h,d,y=0,turn=false)=>{
      place(id,s*x,y,s*z,(s===1?0:Math.PI)+(turn?Math.PI/2:0))
      solid(s*x,y+h/2,s*z,turn?d:w,h,turn?w:d)
    }
    const pack=(x,z,y=0,turn=false)=>yard('case',x,z,1.35,.74,.87,y,turn)
    const rack=(x,z,turn=false)=>yard('cylinders',x,z,1.31,1.56,.86,0,turn)
    function generator(x,z){
      yard('generator',x,z,2.25,1.37,1.24)
      solid((x-.64)*s,1.675,s*z,.3,.65,.3)
    }
    // A maintenance bay, two low steps by the freight stack, and a loading dock.
    generator(-4.42,14.05)
    rack(-5.3,12.35,true)
    pack(-3.92,12.74)
    pack(-3.92,12.74,.74)
    pack(-2.51,12.77)
    pack(3.43,12.05)
    pack(4.85,12.05)
    pack(4.85,12.05,.74)
    rack(5.1,7.92)
    generator(10.43,14.37)
    pack(12.37,14.38)
    rack(13.71,12.5,true)
    pack(12.73,9.24,0,true)
    pack(12.73,9.24,.74,true)
    pack(-13.46,8.05)
    rack(-12.03,8.05)
    pack(-4.58,6.83)
    rack(-5.4,3.21)
    pack(3.33,3.57)
    for(const [x,z] of [[-5.62,16.75],[6.27,11.86],[8.93,6.68],[13.17,6.68],[-2.65,2.65],[13.95,15.2]]){
      yard('marker',x,z,.26,1.32,.26)
    }
  }
  place('cable',0,-1.2,0)
  const lift=place('lift',-6,7.78,0)
  return time=>{
    lift.position.x=19*Math.sin(time*.135-.32)
  }
}
