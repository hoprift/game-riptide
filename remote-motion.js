import {playbackClock} from '@kern/runtime'
import {catalog} from './gameplay.js'

// WebSocket preserves order, but adjacent updates can arrive together. Sample
// on the sender's timeline a little over one network frame behind the newest.
const channels=['crouch','x','y','z','pitch','speed','aim','forward','strafe','vertical','land']
const rounded=[...channels,'yaw','reload','mantle','fire']
// Kern packs only the original 23 pose fields. Extend the tuple only when
// the peer advertised support. Plain JSON poses already carry both fields.
export function encodeMotion(link,data,cosmetics){
  const encoded=link.encode(data)
  if(!cosmetics||data.type!=='pose'||encoded[0]!=='[')return encoded
  const emote=data.emoteTime==null?0:data.emoteId??0
  if(!emote&&!data.variant)return encoded
  return encoded.slice(0,-1)+','+emote+','+(data.variant??0)+']'
}

export function createMotionBuffer(){
  const clock=playbackClock(55,4)
  const frames=[],pool=Array.from({length:10},()=>({}))
  let cursor=0
  const out={},yawSteps=new WeakMap()
  let offset=Infinity
  function reset(){
    clock.reset()
    frames.length=0
    offset=Infinity
  }
  function push(data,now){
    const stamp=Number.isFinite(data.stamp)?data.stamp:now
    const last=frames.at(-1)
    if(last){
      if(stamp<=last.stamp)return false
      // Rebase after idle, background throttling or a discontinuity. Never
      // sweep the avatar across the entire arena to catch up.
      if(stamp-last.stamp>200||now-last.received>250||
         Math.hypot(data.x-last.x,data.y-last.y,data.z-last.z)>3)reset()
    }
    // Let the clock estimate converge slowly upward as network delay rises.
    offset=Math.min(offset+.35,now-stamp)
    // Whitelist animation fields. Never expose arbitrary socket keys to the rig.
    const frame=pool[cursor]
    cursor=(cursor+1)%pool.length
    frame.stamp=stamp;frame.received=now;frame.index=data.index;frame.steps=data.steps;frame.surface=data.surface
    frame.rightShot=data.rightShot!==false
    frame.reloadEmpty=!!data.reloadEmpty
    frame.ammo=data.reloadEmpty?0:undefined
    frame.slide=!!data.slide;frame.sneak=!!data.sneak;frame.grounded=data.grounded!==false;frame.silent=!!data.silent
    for(const key of rounded)frame[key]=Number.isFinite(data[key])?data[key]:0
    frame.draw=Number.isFinite(data.draw)?Math.max(0,Math.min(1,data.draw)):1
    frame.variant=Number.isInteger(data.variant)&&data.variant>=0&&data.variant<=2?data.variant:0
    frame.emoteId=Number.isInteger(data.emoteId)&&data.emoteId>=0&&data.emoteId<=4?data.emoteId:0
    frame.emoteTime=Number.isFinite(data.emoteTime)&&data.emoteTime>=0&&data.emoteTime<8?data.emoteTime:undefined
    if(frames.length){
      const delta=frame.yaw-last.yaw
      yawSteps.set(last,Math.atan2(Math.sin(delta),Math.cos(delta)))
    }
    clock.observe(stamp,now)
    frames.push(frame)
    if(frames.length>10)frames.shift()
    return true
  }
  function sample(now){
    if(!frames.length)return null
    const at=clock.sample(now-offset)
    while(frames.length>1&&frames[1].stamp<=at)frames.shift()
    const [a,b]=frames
    Object.assign(out,a)
    if(a.emoteTime!=null){
      out.emoteTime+=Math.max(0,at-a.stamp)/1000
      if(out.emoteTime>=8)out.emoteTime=undefined
    }
    if(b&&at>a.stamp){
      const t=(at-a.stamp)/(b.stamp-a.stamp)
      if(a.index===b.index&&b.draw>=a.draw)out.draw=a.draw+(b.draw-a.draw)*t
      for(const key of channels){
        const x=a[key]??0
        out[key]=x+((b[key]??0)-x)*t
      }
      out.yaw=a.yaw+yawSteps.get(a)*t
      // Completion returns progress to zero. Do not rewind the animation.
      for(const key of ['reload','mantle']){
        const x=a[key]||0,y=b[key]||0
        out[key]=x+((y<x?1:y)-x)*t
      }
    }
    out.fire=Math.max(0,(a.fire||0)-Math.max(0,at-a.stamp)/((catalog[a.index]?.animation??.15)*1000))
    if(now-a.received>220){
      out.speed=out.strafe=out.forward=out.land=0
    }
    return out
  }
  return {push,sample,reset}
}

// Keep a heartbeat for stationary players, preserving animation edges even
// when they fall between the regular 20 Hz position samples.
export function createPoseSender(){
  let sent,pendingMiss,last=-Infinity
  function update(local,now,publish){
    if(local.fire===1||local.index!==sent?.index)pendingMiss=local.miss
    const elapsed=now-last
    const edge=!sent||pendingMiss||(local.emoteTime!=null)!==(sent.emoteTime!=null)||local.fire===1||local.steps!==sent.steps||
      local.variant!==sent.variant||(local.emoteTime!=null&&(local.emoteId!==sent.emoteId||local.emoteTime<sent.emoteTime))||
      local.index!==sent.index||local.grounded!==sent.grounded||local.silent!==sent.silent
    const due=publish.due?.()
    if(!due&&elapsed<(edge?12:50))return
    if(!due&&!edge&&elapsed<300&&!local.speed&&!sent.speed&&
       local.x===sent.x&&local.y===sent.y&&local.z===sent.z&&local.yaw===sent.yaw&&
       Math.abs(local.pitch-sent.pitch)<.0001&&Math.abs(local.aim-sent.aim)<.001&&
       local.sneak===sent.sneak&&local.draw===sent.draw&&!local.reload&&!sent.reload&&!local.fire&&!sent.fire&&
       !local.land&&!sent.land&&!local.mantle&&!sent.mantle)return
    const packet={type:'pose',...local,stamp:Math.round(now*10)/10}
    if(pendingMiss)packet.miss=pendingMiss
    for(const key of rounded){
      if(typeof packet[key]==='number')packet[key]=Math.round(packet[key]*10000)/10000
    }
    if(publish(packet)===false)return
    pendingMiss=undefined
    last=now
    sent=local
  }
  return {update,reset(){last=-Infinity;sent=pendingMiss=undefined}}
}
