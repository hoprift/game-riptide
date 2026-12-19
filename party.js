import {game as session} from './hoprift-session.js'
import {networkLink,retryDelay} from '@kern/runtime'
import {createPartyUI} from './party-ui.js'
import {encodeMotion} from './remote-motion.js'
import {createPrediction} from './party-prediction.js'

function endpoint(){
  if(session.supports('cloud') && location.hostname==='127.0.0.1')return (location.protocol==='https:'?'wss://':'ws://')+location.host+'/party-ws'
  if(import.meta.env.VITE_PARTY_URL)return import.meta.env.VITE_PARTY_URL
  if(location.protocol==='http:'&&['127.0.0.1','localhost'].includes(location.hostname))
    return 'ws://127.0.0.1:8790/party-ws'
  return (location.protocol==='https:'?'wss://':'ws://')+location.host+'/party-ws'
}

export function createParty({stock,prepare,round,syncPlayers,exit,pose,hit,phase,emote,equipment}){
  const link=networkLink()
  let cosmetics=false
  let socket,state,pinger,timeout,retry,attempt=0,deadline=0,backoff=0,latency=0,lastResponse
  const prediction=createPrediction(),shots=[]
  let refill,stockAfter=0
  function clearMotion(){
    prediction.reset()
    refill=undefined
    stockAfter=0
    shots.length=0
  }
  const playing=()=>state&&state.phase!=='lobby'
  const live=()=>!deadline&&state?.phase==='live'&&state.players.some(p=>p.id===state.you&&p.hp>0)
  function reset(error){
    attempt++
    clearMotion()
    clearTimeout(retry)
    deadline=latency=0
    backoff=0
    const wasPlaying=playing()
    clearInterval(pinger)
    clearTimeout(timeout)
    const old=socket
    socket=state=null
    old?.close()
    if(wasPlaying)exit()
    ui.clear(error)
    if(error)ui.error(error)
  }
  function transmit(data){
    if(socket?.readyState!==WebSocket.OPEN)return false
    if(data.type==='pose'&&socket.bufferedAmount>2048)return false
    socket.send(encodeMotion(link,data,cosmetics))
    return true
  }
  function receive(message){
    switch(message.type){
      case 'ack':
        if(state?.phase==='live'&&message.round===state.round&&prediction.reconcile(message)&&
          message.stock&&message.seq>=stockAfter&&!shots.length&&refill===undefined)stock(message.stock)
        break
      case 'emote':if(state?.phase==='lobby')emote(message.on,message.emoteId??0);break
      case 'state':{
        const previous=state
        clearTimeout(timeout)
        deadline=0
        backoff=0
        if(message.round!==previous?.round||message.phase!=='live')clearMotion()
        const winner=message.players.find(p=>p.id===message.winner)
        message.won=!!winner&&message.players.some(p=>p.id===message.you&&p.team===winner.team)
        state=message
        if(playing()){
          if(!previous||previous.round!==state.round||previous.phase==='lobby'||(previous.phase==='finished'&&state.phase!=='finished'))round(state)
          syncPlayers(state.players)
          if(previous?.phase!==state.phase)phase(state)
        }else if(previous&&previous.phase!=='lobby')exit()
        ui.update(state)
        break
      }
      case 'pose':if(playing()&&message.round===state.round)pose(message);break
      case 'hit':if(playing()){ui.hit(message,state.you);hit(message,state)}break
      case 'pong':{
        cosmetics=message.cosmetics===true
        const ms=Math.round(link.pong(performance.now()-message.at,message.controls,message.packedInputs))
        latency=ms
        ui.ping(ms)
        const me=state?.players.find(p=>p.id===state.you)
        if(me){me.ping=ms;transmit({type:'latency',ms})}
        break
      }
      case 'latency':{
        const other=state?.players.find(p=>p.id===message.id)
        if(other)other.ping=message.ms
        break
      }
      case 'left':reset();break
      case 'error':if(!state||deadline)reset(message.message);else ui.error(message.message);break
    }
  }
  async function send(data){
    if(socket?.readyState===WebSocket.OPEN)return transmit(data)
    if(!['create','join','resume'].includes(data.type)||socket)return
    const token=++attempt
    try{await prepare()}catch(error){
      console.error(error)
      if(token===attempt)ui.error('Die Duellkarten konnten nicht geladen werden.')
      return
    }
    if(token!==attempt)return
    connect(data)
  }
  function recover(ws){
    if(ws!==socket)return
    clearTimeout(timeout)
    clearInterval(pinger)
    socket=null
    ws?.close()
    if(!state?.token)return reset('Verbindung zum Party-Server unterbrochen. Bitte erneut beitreten.')
    if(!deadline)deadline=performance.now()+18000
    const remaining=deadline-performance.now()
    if(remaining<=0)return reset('Wiederverbindung fehlgeschlagen. Bitte erneut beitreten.')
    shots.length=0
    refill=undefined
    stockAfter=0
    prediction.suspend()
    ui.reconnecting()
    retry=setTimeout(()=>{
      if(performance.now()>=deadline)return reset('Wiederverbindung fehlgeschlagen. Bitte erneut beitreten.')
      connect({type:'resume',code:state.code,token:state.token})
    },Math.min(retryDelay(backoff++),remaining))
  }
  function connect(data){
    cosmetics=false
    link.reset()
    let ws
    try{ws=socket=new WebSocket(endpoint())}
    catch{return reset('Party-Adresse ungültig.')}
    timeout=setTimeout(()=>recover(ws),deadline?Math.min(3500,deadline-performance.now()):9000)
    ws.onopen=()=>{
      if(socket!==ws)return
      lastResponse=performance.now()
      if(!ws.url.startsWith('wss:')&&!['localhost','127.0.0.1','[::1]'].includes(new URL(ws.url).hostname))return reset('Online-Duelle benötigen WSS.')
      transmit(data)
      const ping=()=>{
        if(performance.now()-lastResponse>9000)return recover(ws)
        transmit({type:'ping',at:Math.floor(performance.now())})
      }
      ping()
      pinger=setInterval(ping,3000)
    }
    ws.onmessage=e=>{
      if(socket!==ws)return
      lastResponse=performance.now()
      link.receive(e.data)
      const message=JSON.parse(e.data)
      if(message.type==='error')clearTimeout(timeout)
      receive(message)
    }
    ws.onclose=()=>recover(ws)
  }
  function leave(){
    transmit({type:'leave'})
    reset()
  }
  function publish(data){
    if(!live())return false
    const packet={...data,round:state.round}
    if(data.type==='refill'){refill=data.index;return true}
    if(data.type==='shot'){
      if(shots.length>=32)return false
      shots.push(packet)
      return true
    }
    if(data.type!=='pose')return false
    if(refill===data.index)packet.refill=true
    if(!prediction.send(packet,transmit))return false
    if(packet.refill||shots.length)stockAfter=prediction.sent+(shots.length?1:0)
    refill=undefined
    for(const shot of shots)transmit(shot)
    shots.length=0
    return true
  }
  publish.due=()=>refill!==undefined||shots.length>0||prediction.due
  const ui=createPartyUI({send,leave,equipment})
  return {
    networkStats:link.stats,leave,smooth:prediction.smooth,
    get state(){return state},
    emote(on,emoteId=0){if(state?.phase==='lobby')transmit({type:'emote',on,emoteId})},
    get live(){return live()},
    publish,
    predict(player,dt,keys,yaw,event,aim){
      if(!playing())return player.update(dt,keys,yaw,event,aim)
      if(live())prediction.predict(player,dt,keys,yaw,event,aim)
    }
  }
}
