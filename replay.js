// A bounded, round-local timeline. All timestamps use the receiving client's clock.
const windowMs=3000
const fields=['x','y','z','pitch','aim','speed','vertical','strafe','forward','crouch','land']
function interpolate(track,at){
  let lo=0,hi=track.length
  while(lo<hi){
    const mid=(lo+hi)>>1
    if(track[mid].at<=at)lo=mid+1
    else hi=mid
  }
  const a=track[Math.max(0,lo-1)],b=track[lo]
  const out={...a}
  if(!b||a===b||b.at-a.at>400)return out
  const t=(at-a.at)/(b.at-a.at)
  for(const key of fields)out[key]=(a[key]??0)*(1-t)+(b[key]??0)*t
  const dy=b.yaw-a.yaw
  out.yaw+=Math.atan2(Math.sin(dy),Math.cos(dy))*t
  return out
}

export function createReplay(){
  const tracks=new Map(),deaths=new Map()
  let clip,selected,watching,skipped
  function reset(){
    tracks.clear()
    deaths.clear()
    clip=selected=watching=null
    skipped=false
  }
  function record(id,pose,at){
    if(clip||deaths.has(id))return
    if(!tracks.has(id))tracks.set(id,[])
    const track=tracks.get(id)
    if(at-track.at(-1)?.at<24&&pose.fire!==1)return
    track.push({...pose,at})
    while(track.length>200||(track.length>1&&track[1].at<at-windowMs))track.shift()
  }
  function killed({by,target},state,at){
    if(clip)return
    deaths.set(target,at)
    if(target!==state.you||!tracks.has(by)||!tracks.has(target))return
    const start=Math.max(at-windowMs,tracks.get(by)[0].at,tracks.get(target)[0].at)
    clip={by,at,start,duration:(at-start)*.925}
    selected=by
  }
  function nextViewer(){
    if(!watching)return
    if(watching.mode==='killcam')skipped=true
    else selected=watching.next
  }
  function update(state,at){
    watching=null
    const me=state.players.find(p=>p.id===state.you)
    if(!me||me.hp>0)return null
    const live=state.phase==='live'
    const teams=state.mode==='2v2'
    if(clip&&!skipped&&!(teams&&live)){
      clip.begin??=at
      const elapsed=at-clip.begin
      if(elapsed<=clip.duration+200){
        const progress=Math.min(1,elapsed/Math.max(1,clip.duration))
        const instant=clip.start+(clip.at-clip.start)*progress
        const poses=new Map()
        for(const [id,track] of tracks){
          if(id!==me.id&&deaths.get(id)<=instant)continue
          poses.set(id,interpolate(track,instant))
        }
        const player=state.players.find(p=>p.id===clip.by)
        watching={mode:'killcam',id:clip.by,name:player?.name,progress}
        return {...watching,poses,pose:poses.get(clip.by),instant}
      }
    }
    if(!live)return null
    const candidates=state.players.filter(p=>p.hp>0&&p.connected!==false&&p.id!==me.id&&(!teams||p.team===me.team))
    if(!candidates.length)return null
    const i=Math.max(0,candidates.findIndex(p=>p.id===selected))
    const player=candidates[i]
    selected=player.id
    watching={mode:'spectator',id:selected,name:player.name,next:candidates[(i+1)%candidates.length].id}
    return watching
  }
  reset()
  return {record,killed,reset,nextViewer,update,get watching(){return watching}}
}
