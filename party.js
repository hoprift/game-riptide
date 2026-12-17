import {createPartyUI} from './party-ui.js'
import {createPrediction} from './party-prediction.js'

function endpoint(){
  if(import.meta.env.VITE_PARTY_URL)return import.meta.env.VITE_PARTY_URL
  if(location.protocol==='http:'&&['127.0.0.1','localhost'].includes(location.hostname))
    return 'ws://127.0.0.1:8790/party-ws'
  return (location.protocol==='https:'?'wss://':'ws://')+location.host+'/party-ws'
}

export function createParty({stock,prepare,round,exit,pose,hit,phase,emote,equipment}){
  let socket,state,pinger,timeout,retry,attempt=0,deadline=0,backoff=300,latency=0,lastResponse
  const prediction=createPrediction(),shots=[]
  let refill,stockAfter=0,access=''
  function clearMotion(){
    prediction.reset()
    refill=undefined
    stockAfter=0
    shots.length=0
  }
  const playing=()=>state&&state.phase!=='lobby'
  function reset(error){
    access=''
    attempt++
    clearMotion()
    clearTimeout(retry)
    deadline=latency=0
    backoff=300
    const wasPlaying=playing()
    clearInterval(pinger)
    clearTimeout(timeout)
    const old=socket
    socket=state=null
    old?.close()
    if(wasPlaying)exit()
    ui.clear()
    if(error)ui.error(error)
  }
  function transmit(data){
    if(socket?.readyState!==WebSocket.OPEN)return false
    if(data.type==='pose'&&socket.bufferedAmount>2048)return false
    socket.send(JSON.stringify(data))
    return true
  }
  function receive(message){
    switch(message.type){
      case 'ack':
        if(state?.phase==='live'&&message.round===state.round&&prediction.reconcile(message)&&
          message.stock&&message.seq>=stockAfter&&!shots.length&&refill===undefined)stock(message.stock)
        break
      case 'emote':if(state?.phase==='lobby')emote(message.on);break
      case 'state':{
        const previous=state
        clearTimeout(timeout)
        deadline=0
        backoff=300
        if(message.round!==previous?.round||message.phase!=='live')clearMotion()
        state=message
        if(playing()){
          if(!previous||previous.round!==state.round||previous.phase==='lobby'||(previous.phase==='finished'&&state.phase!=='finished'))round(state)
          if(previous?.phase!==state.phase)phase(state)
        }else if(previous&&previous.phase!=='lobby')exit()
        ui.update(state)
        break
      }
      case 'pose':if(playing()&&message.round===state.round)pose(message);break
      case 'hit':if(playing())hit(message,state);break
      case 'pong':{
        const ms=Math.round(performance.now()-message.at)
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
      case 'denied':reset('Testpasswort fehlt oder ist falsch.');break
      case 'left':reset();break
      case 'error':if(deadline)reset(message.message);else ui.error(message.message);break
    }
  }
  async function send(data,key=''){
    if(socket?.readyState===WebSocket.OPEN)return transmit(data)
    if(!['create','join'].includes(data.type)||socket)return
    const token=++attempt
    try{await prepare()}catch(error){
      console.error(error)
      if(token===attempt)ui.error('Die Duellkarten konnten nicht geladen werden.')
      return
    }
    if(token!==attempt)return
    access=key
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
    },Math.min(backoff,remaining))
    backoff=Math.min(backoff*2,2200)
  }
  function connect(data){
    let ws
    try{ws=socket=new WebSocket(endpoint())}
    catch{return reset('Party-Adresse ungültig.')}
    timeout=setTimeout(()=>recover(ws),deadline?Math.min(3500,deadline-performance.now()):9000)
    ws.onopen=()=>{
      if(socket!==ws)return
      lastResponse=performance.now()
      if(access){
        if(!ws.url.startsWith('wss:')&&!['localhost','127.0.0.1','[::1]'].includes(new URL(ws.url).hostname))return reset('Testzugang benötigt WSS.')
        transmit({type:'access',key:access})
      }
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
    if(deadline||state?.phase!=='live')return false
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
    leave,smooth:prediction.smooth,
    get state(){return state},
    emote(on){if(state?.phase==='lobby')transmit({type:'emote',on})},
    get live(){return !deadline&&state?.phase==='live'},
    publish,
    predict(player,dt,keys,yaw,event,aim){
      if(!playing())return player.update(dt,keys,yaw,event,aim)
      if(!deadline&&state.phase==='live')prediction.predict(player,dt,keys,yaw,event,aim)
    }
  }
}
