// Exercise a local Docker image with a non-default PORT and two independent clients.
import {execFileSync} from 'node:child_process'
import {setTimeout as delay} from 'node:timers/promises'
import assert from 'node:assert/strict'
import {once} from 'node:events'

const docker=(...args)=>execFileSync('docker',args,{encoding:'utf8',timeout:30000}).trim()
const id=docker('run','--rm','-d','-p','127.0.0.1::19890','-e','PORT=19890','riptide-kern:phase56')
const sockets=[]
async function until(predicate){
  const deadline=Date.now()+10000
  while(!predicate()){
    if(Date.now()>deadline)throw Error('Zeitlimit im Docker-Duell')
    await delay(25)
  }
}
try{
  const host=docker('port',id,'19890/tcp')
  let ready=false
  for(let i=0;i<30&&!ready;i++){
    try{
      const response=await fetch('http://'+host+'/health',{signal:AbortSignal.timeout(1000)})
      ready=response.ok&&await response.text()==='ok'
    }catch{await delay(200)}
  }
  assert.ok(ready)
  async function connect(first){
    const ws=new WebSocket('ws://'+host+'/party-ws')
    sockets.push(ws)
    const client={send:data=>ws.send(JSON.stringify(data))}
    ws.onmessage=({data})=>{
      const m=JSON.parse(data)
      client[m.type]=m
    }
    await once(ws,'open',{signal:AbortSignal.timeout(5000)})
    client.send(first)
    await until(()=>client.state||client.error)
    assert.equal(client.error,undefined)
    return client
  }
  const a=await connect({type:'create',name:'A'})
  const {code}=a.state
  const b=await connect({type:'join',code,name:'B'})
  for(const c of [a,b])c.send({type:'ready',ready:true})
  await until(()=>a.state.players.length===2&&a.state.players.every(p=>p.ready))
  a.send({type:'start'})
  await until(()=>a.state.phase==='live'&&b.state.phase==='live')
  const round=a.state.round
  a.send({type:'pose',round,seq:1,index:a.state.loadout[0],x:10,y:0,z:0,pitch:0,yaw:0,
    inputs:[[1/60,0,0,0,-1,0,0,0,0]]})
  await until(()=>a.ack?.seq===1&&b.pose)
  assert.equal(a.ack.motion[0],0)
  assert.ok(a.ack.motion[2]>16&&a.ack.motion[2]<17)
  assert.equal(b.pose.z,a.ack.motion[2])
  const token=b.state.token
  sockets[1].close()
  await until(()=>!a.state.players[1].connected)
  const resumed=await connect({type:'resume',code,token})
  await until(()=>resumed.ack)
  assert.equal(resumed.state.you,b.state.you)
  assert.notEqual(resumed.state.token,token)
  console.log('Docker: Health, Duell, autoritative Position und Wiederverbindung OK')
}finally{
  for(const ws of sockets)ws.close()
  docker('stop','-t','2',id)
}
