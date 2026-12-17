// Exercise a local Docker image with a non-default PORT and two independent clients.
import {execFileSync} from 'node:child_process'
import {setTimeout as delay} from 'node:timers/promises'
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {WebSocket} from 'ws'
import {randomBytes} from 'node:crypto'
import {createServer} from 'vite'
import {spawn} from 'node:child_process'
const origin='http://127.0.0.1:5219'
const key=randomBytes(24).toString('hex')

const docker=(...args)=>execFileSync('docker',args,{encoding:'utf8',timeout:30000,env:{...process.env,RIPTIDE_ACCESS:key}}).trim()
const id=docker('run','--rm','-d','-p','127.0.0.1::19890','-e','PORT=19890','-e','RIPTIDE_ACCESS','-e','RIPTIDE_ORIGIN='+origin,'riptide-kern:phase57')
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
    const ws=new WebSocket('ws://'+host+'/party-ws',{origin})
    sockets.push(ws)
    const client={send:data=>ws.send(JSON.stringify(data))}
    ws.onmessage=({data})=>{
      const m=JSON.parse(data)
      client[m.type]=m
    }
    await once(ws,'open',{signal:AbortSignal.timeout(5000)})
    client.send({type:'access',key})
    client.send(first)
    await until(()=>client.state||client.error)
    assert.equal(client.error,undefined)
    return client
  }
  const url='ws://'+host+'/party-ws'
  const wrong=new WebSocket(url,{origin:'https://wrong.invalid'})
  const [response]=await once(wrong,'error',{signal:AbortSignal.timeout(4000)})
  assert.match(response.message,/403/)
  const denied=new WebSocket(url,{origin})
  await once(denied,'open')
  denied.send(JSON.stringify({type:'access',key:'not-the-test-key'}))
  assert.equal(JSON.parse((await once(denied,'message',{signal:AbortSignal.timeout(4000)}))[0]).type,'denied')
  console.log('Fremde Origin und falsches Passwort abgewiesen')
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
  // Deliver 50ms input batches with variable delay. Omit every fifth batch, replay stale frames.
  const snapshot=a.ack.motion.slice()
  let skipped=0,stale=0,confirmed=0
  const pose=seq=>({type:'pose',round,seq,index:a.state.loadout[0],x:0,y:0,z:16,pitch:0,yaw:0,
    inputs:[[.05,0,0,0,-1,0,0,0,0]]})
  for(let seq=2;seq<=31;seq++){
    await delay([95,25,130,45][seq%4])
    if(seq%5===0){skipped++;continue}
    a.send(pose(seq))
    await until(()=>a.ack.seq===seq)
    confirmed++
    if(seq%4===0){a.send(pose(seq-1));stale++}
    assert.ok(a.ack.motion.every(Number.isFinite))
  }
  assert.ok(a.ack.motion[2]<snapshot[2])
  await until(()=>b.pose.z===a.ack.motion[2])
  console.log({confirmed,skipped,stale})
  const index=a.state.loadout[0]
  a.send({type:'shot',round,index,sequence:1,direction:[0,0,-1]})
  a.send(pose(32))
  await until(()=>a.ack.seq===32)
  const used=a.ack.stock.ammo
  a.send({...pose(33),refill:true,inputs:[]})
  await until(()=>a.ack.seq===33)
  assert.ok(a.ack.stock.remaining>0)
  a.send({type:'shot',round,index,sequence:2,direction:[0,0,-1]})
  a.send(pose(34))
  await until(()=>a.ack.seq===34)
  assert.equal(a.ack.stock.ammo,used)
  await delay(a.ack.stock.remaining*1000+60)
  a.send(pose(35))
  await until(()=>a.ack.seq===35)
  assert.equal(a.ack.stock.ammo,used+1)
  assert.equal(a.ack.stock.remaining,0)
  const token=b.state.token
  sockets[1].close()
  await until(()=>!a.state.players[1].connected)
  const resumed=await connect({type:'resume',code,token})
  await until(()=>resumed.ack)
  assert.equal(resumed.state.you,b.state.you)
  assert.notEqual(resumed.state.token,token)
  console.log('Docker: Health, Duell, autoritative Position und Wiederverbindung OK')
  if(process.argv.includes('--browser')){
    process.env.VITE_PARTY_URL=url
    const vite=await createServer({server:{port:5219,strictPort:true,host:'127.0.0.1',hmr:false,watch:null}})
    try{
      await vite.listen()
      const child=spawn(process.execPath,['check-party.mjs'],{stdio:'inherit',
        env:{...process.env,RIPTIDE_ACCESS:key,SHOOTER_TEST_URL:origin+'/'}})
      const [code]=await once(child,'exit')
      assert.equal(code,0)
    }finally{await vite.close()}
  }
}finally{
  for(const ws of sockets)ws.close()
  docker('stop','-t','2',id)
}
