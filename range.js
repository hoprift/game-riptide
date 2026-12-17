// Runtime bindings for the authored Cala Sol gallery.
export function createRange(world){
  const stations=world.markers.filter(m=>Number.isInteger(m.data?.station))
    .sort((a,b)=>a.data.station-b.data.station).map(m=>[m.position[0],m.position[2]])
  const discs=world.markers.filter(m=>m.kind==='object'&&m.data?.group&&m.data.radius).map(({data})=>{
    const root=world.group(data.group)
    if(!root)throw Error('Missing gallery group '+data.group)
    Object.assign(root.userData,{baseX:root.position.x,travel:data.travel})
    return {root,radius:data.radius}
  })
  return {stations,discs}
}
