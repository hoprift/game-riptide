import {createSight} from './sight.js'

// Market boxes block movement. Sight uses the actual market triangles instead.
// Material imp_7 is the procedural market batch in the pinned Forma export.
export function marketSight(world,boxes){
  const ref=world.markers.find(m=>m.data?.source==='props.js.createProps')?.data.ref
  if(!ref)throw Error('Missing market reference')
  const walls=boxes.filter((_,i)=>'group:'+world.colliders[i].src!==ref)
  return createSight(walls,world.root,m=>m.material?.name==='imp_7'||Array.isArray(m.userData.ids))
}
