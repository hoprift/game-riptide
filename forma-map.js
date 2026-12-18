import {AssetCache,boxDimensions} from './game-cache.js'

// Only immutable release packs are cached. Live Sync must always read the new revision.
const cache=new AssetCache(8*1024*1024)
export const packOptions=import.meta.env?.PROD?{fetch:cache.fetcher()}:{}

// Loads a Forma world export for a map and connects it to the game: collision boxes for movement and sight, plus the
// map's own runtime binding (attach: declared runtime exceptions such as a sky shader or a falling-leaves effect).
// In development (`npm run dev` with ?forma-live) the map follows Forma Live Sync: a new world or asset revision in
// Forma is reloaded in place; camera, player and match state stay untouched. Production builds never contact Forma.
export async function loadFormaMap(scene,solid,{map,pack,loadWorld,attach}){
  let current
  async function mount(base){
    const world=await loadWorld(scene,base,packOptions)
    const boxes=[]
    try{
      const sizes=world.colliders.map(c=>boxDimensions(c))
      world.colliders.forEach((c,i)=>boxes.push(solid(...c.c,...sizes[i])))
      const binding=attach?.(world)??{}
      return {world,boxes,binding}
    }catch(error){
      for(const box of boxes)solid.remove?.(box)
      world.dispose()
      throw error
    }
  }
  function unmount(m){
    m.binding.dispose?.()
    m.world.dispose()
    for(const box of m.boxes)solid.remove?.(box)
  }
  current=await mount(pack)
  const animate=t=>current.binding.update?.(t)
  Object.defineProperty(animate,'world',{get:()=>current.world})
  animate.dispose=()=>{if(disposed)return;disposed=true;stop?.();unmount(current)}
  let stop,disposed=false
  if(import.meta.env&&import.meta.env.DEV&&typeof location!=='undefined'&&/[?&]forma-live\b/.test(location.search)){
    const {subscribe}=await import('./forma-live.js')
    let loading=Promise.resolve()
    stop=subscribe(map,base=>{
      // Serialise reloads; a failing live pack keeps the previous world.
      loading=loading.then(async()=>{
        const next=await mount(base).catch(e=>{console.warn('Forma Live Sync: '+map,e);return null})
        if(!next)return
        if(disposed){unmount(next);return}
        const previous=current
        current=next
        unmount(previous)
      })
    })
  }
  return animate
}
