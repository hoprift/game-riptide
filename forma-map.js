// Loads a Forma world export for a map and connects it to the game: collision boxes for movement and sight, plus the
// map's own runtime binding (attach: declared runtime exceptions such as a sky shader or a falling-leaves effect).
// In development (`npm run dev` with ?forma-live) the map follows Forma Live Sync: a new world or asset revision in
// Forma is reloaded in place; camera, player and match state stay untouched. Production builds never contact Forma.
export async function loadFormaMap(scene,solid,{map,pack,loadWorld,attach}){
  let current
  async function mount(base){
    const world=await loadWorld(scene,base)
    const boxes=[]
    for(const c of world.colliders){
      if(c.shape!=='box'||c.trigger||c.q||c.tilt)throw new Error(map+': collider '+c.id+' is not an axis-aligned box')
      const cos=Math.abs(Math.cos(c.yaw||0)),sin=Math.abs(Math.sin(c.yaw||0))
      boxes.push(solid(c.c[0],c.c[1],c.c[2],cos*c.s[0]+sin*c.s[2],c.s[1],sin*c.s[0]+cos*c.s[2]))
    }
    const binding=attach?.(world)??{}
    return {world,boxes,binding}
  }
  function unmount(m){
    m.binding.dispose?.()
    m.world.dispose()
    for(const box of m.boxes)solid.remove?.(box)
  }
  current=await mount(pack)
  const animate=t=>current.binding.update?.(t)
  Object.defineProperty(animate,'world',{get:()=>current.world})
  animate.dispose=()=>{stop?.();unmount(current)}
  let stop
  if(import.meta.env&&import.meta.env.DEV&&typeof location!=='undefined'&&/[?&]forma-live\b/.test(location.search)){
    const {subscribe}=await import('./forma-live.js')
    let loading=Promise.resolve()
    stop=subscribe(map,base=>{
      // Serialise reloads; a failing live pack keeps the previous world.
      loading=loading.then(async()=>{
        const next=await mount(base).catch(e=>{console.warn('Forma Live Sync: '+map,e);return null})
        if(!next)return
        const previous=current
        current=next
        unmount(previous)
      })
    })
  }
  return animate
}
