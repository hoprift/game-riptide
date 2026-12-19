// Only confirmed server eliminations enter the feed. Keep the names as text,
// even when a player leaves or changes their display name after a round.
export function elimination(hit,state){
  if(!hit.killed||state?.phase!=='live')return
  const {players,you,mode}=state
  const me=players.find(p=>p.id===you)
  const killer=players.find(p=>p.id===hit.by)
  const victim=players.find(p=>p.id===hit.target)
  if(!me||!killer||!victim||killer===victim)return
  function person(p){
    const side=p===me?'self':mode==='2v2'&&p.team===me.team?'ally':'enemy'
    return {name:p.name,side}
  }
  return {killer:person(killer),victim:person(victim)}
}

export function createKillFeed(hud){
  const feed=document.createElement('div')
  feed.id='duel-feed'
  feed.setAttribute('role','log')
  feed.setAttribute('aria-label','Eliminierungen')
  hud.append(feed)
  const timers=new Map()
  function remove(row){
    clearTimeout(timers.get(row))
    timers.delete(row)
    row.remove()
  }
  function reset(){
    for(const row of timers.keys())remove(row)
  }
  function label({name,side}){
    const tag=document.createElement('bdi')
    tag.textContent=name
    tag.dataset.side=side
    return tag
  }
  function hit(data,state){
    const event=elimination(data,state)
    if(!event)return
    const {killer,victim}=event
    const row=document.createElement('div')
    row.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor"><path fill-rule="evenodd" d="M12 2C6 2 2 6 2 12c0 3 1.5 5 5 6v3h3v-2h1v2h2v-2h1v2h3v-3c3.5-1 5-3 5-6 0-6-4-10-10-10ZM8 10a2.5 2.5 0 1 0 0 5 2.5 2.5 0 1 0 0-5Zm8 0a2.5 2.5 0 1 0 0 5 2.5 2.5 0 1 0 0-5Zm-4 4-1.5 3h3Z"/></svg>'
    row.append(label(killer),' killed ',label(victim))
    if(feed.childElementCount===3)remove(feed.firstElementChild)
    feed.append(row)
    timers.set(row,setTimeout(()=>remove(row),5000))
  }
  return {hit,reset}
}
