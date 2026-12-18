import {boxDimensions} from './game-cache.js'
import {createGameRuntime} from './forma-game.js'

// Only immutable release packs are cached. Live Sync must always read the new revision.
export const formaRuntime=createGameRuntime({budget:8*1024*1024,cacheRequests:import.meta.env?.PROD===true})

// Loads a Forma world export for a map and connects it to the game: collision boxes for movement and sight, plus the
// map's own runtime binding (attach: declared runtime exceptions such as a sky shader or a falling-leaves effect).
// In development (`npm run dev` with ?forma-live) the map follows Forma Live Sync: a new world or asset revision in
// Forma is reloaded in place; camera, player and match state stay untouched. Production builds never contact Forma.
export async function loadFormaMap(scene,solid,{map,pack,loadWorld,attach}){
  let current
  function mount(base){
    return formaRuntime.mount(loadWorld,scene,base,{
      bind(world,cleanup){
        const sizes=world.colliders.map(c=>boxDimensions(c))
        world.colliders.forEach((c,i)=>{
          const box=solid(...c.c,...sizes[i])
          cleanup(()=>solid.remove?.(box))
        })
        return attach?.(world)??{}
      }
    })
  }
  current=await mount(pack)
  const animate=t=>current.binding.update?.(t)
  animate.renderWorld=(camera,time)=>current.update(camera,time)
  Object.defineProperty(animate,'world',{get:()=>current.world})
  animate.dispose=()=>{if(disposed)return;disposed=true;stop?.();current.dispose()}
  let stop,disposed=false
  if(import.meta.env&&import.meta.env.DEV&&typeof location!=='undefined'&&/[?&]forma-live\b/.test(location.search)){
    const {subscribe}=await import('./forma-live.js')
    let loading=Promise.resolve()
    stop=subscribe(map,base=>{
      // Serialise reloads; a failing live pack keeps the previous world.
      loading=loading.then(async()=>{
        const next=await mount(base).catch(e=>{console.warn('Forma Live Sync: '+map,e);return null})
        if(!next)return
        if(disposed){next.dispose();return}
        const previous=current
        current=next
        previous.dispose()
      })
    })
  }
  return animate
}
