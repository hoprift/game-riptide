import {createPartyUI} from './party-ui.js'

function endpoint(){
  if(import.meta.env.VITE_PARTY_URL)return import.meta.env.VITE_PARTY_URL
  if(location.protocol==='http:'&&['127.0.0.1','localhost'].includes(location.hostname))
    return 'ws://127.0.0.1:8790/party-ws'
  return (location.protocol==='https:'?'wss://':'ws://')+location.host+'/party-ws'
}

export function createParty({prepare,round,exit,pose,hit,phase,emote,equipment}){
  let socket,state,pinger,timeout,attempt=0
  const playing=()=>state&&state.phase!=='lobby'
  function reset(error){
    attempt++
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
      case 'emote':if(state?.phase==='lobby')emote(message.on);break
      case 'state':{
        const previous=state
        state=message
        if(playing()){
          if(!previous||previous.round!==state.round||previous.phase==='lobby')round(state)
          if(previous?.phase!==state.phase)phase(state)
        }else if(previous&&previous.phase!=='lobby')exit()
        ui.update(state)
        break
      }
      case 'pose':if(playing()&&message.round===state.round)pose(message);break
      case 'hit':if(playing())hit(message,state);break
      case 'pong':{
        const ms=Math.round(performance.now()-message.at)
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
      case 'error':ui.error(message.message);break
    }
  }
  async function send(data){
    if(socket?.readyState===WebSocket.OPEN)return transmit(data)
    if(!['create','join'].includes(data.type)||socket)return
    const token=++attempt
    try{await prepare()}catch(error){
      console.error(error)
      if(token===attempt)ui.error('Die Duellkarten konnten nicht geladen werden.')
      return
    }
    if(token!==attempt)return
    let ws
    try{ws=socket=new WebSocket(endpoint())}
    catch{return reset('Party-Adresse ungültig.')}
    timeout=setTimeout(()=>reset('Party-Server antwortet nicht.'),9000)
    ws.onopen=()=>{
      if(socket!==ws)return
      clearTimeout(timeout)
      transmit(data)
      const ping=()=>transmit({type:'ping',at:Math.floor(performance.now())})
      ping()
      pinger=setInterval(ping,3000)
    }
    ws.onmessage=e=>{if(socket===ws)receive(JSON.parse(e.data))}
    ws.onclose=()=>{if(socket===ws)reset('Verbindung zum Party-Server unterbrochen. Bitte erneut beitreten.')}
  }
  function leave(){
    transmit({type:'leave'})
    reset()
  }
  const ui=createPartyUI({send,leave,equipment})
  return {
    leave,
    get state(){return state},
    emote(on){if(state?.phase==='lobby')transmit({type:'emote',on})},
    get live(){return state?.phase==='live'},
    publish(data){
      return playing()&&transmit({...data,round:state.round})
    }
  }
}
