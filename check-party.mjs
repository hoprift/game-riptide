import {mockSocial} from "./mock-social.mjs"
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,args:process.env.KERN_GPU==='1'?['--enable-gpu','--use-angle=d3d11','--disable-software-rasterizer']:['--enable-unsafe-swiftshader']})
// Compare identical control values, excluding WebSocket headers and other traffic.
const wire={legacy:0,packed:0,count:0,compact:0,expanded:0,rtt:[]}
function measure(socket){
  if(!socket.url().includes('/party-ws'))return
  const pings=new Map()
  socket.on('framesent',({payload})=>{
    const packet=JSON.parse(payload)
    if(packet.type==='ping')pings.set(packet.at,performance.now())
    if(packet[0]!=='p1'&&packet[0]!=='p2')return
    if(packet[0]==='p2'){
      wire.packed++
      let last
      packet[10]=packet[10].map(row=>{
        if(!Array.isArray(row))return [row,...last.slice(1)]
        const [dt,yaw,aim,m]=row,k=Math.floor(m/9)
        return last=[dt,yaw,aim,m%3-1,Math.floor(m/3)%3-1,k&1,(k>>1)&1,(k>>2)&1,(k>>3)&1]
      })
      packet[0]='p1'
    }
    wire.legacy+=Buffer.byteLength(JSON.stringify(packet))
    const expanded={type:'pose'}
    'round seq index stamp x y z yaw pitch inputs steps fire aim surface draw land reload mantle strafe forward emoteTime miss refill'.split(' ').forEach((key,i)=>{
      if(packet[i+1]!=null)expanded[key]=packet[i+1]
    })
    wire.count++
    wire.compact+=Buffer.byteLength(payload)
    wire.expanded+=Buffer.byteLength(JSON.stringify(expanded))
  })
  socket.on('framereceived',({payload})=>{
    const packet=JSON.parse(payload)
    if(packet.type==='pong'&&pings.has(packet.at)){
      wire.rtt.push(Math.round((performance.now()-pings.get(packet.at))*100)/100)
      pings.delete(packet.at)
    }
  })
}
const errors=[]
async function client(url){
  const page=await browser.newPage({viewport:{width:1088,height:650},deviceScaleFactor:process.env.SHOOTER_SCREENSHOTS?1:.4})
  page.on('websocket',measure)
  page.setDefaultTimeout(90000)
  page.on('pageerror',e=>{errors.push(e);console.error(e)})
  page.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,200))})
  await page.addInitScript(()=>{
    const Native=window.WebSocket
    window.WebSocket=class extends Native{
      constructor(...args){
        super(...args)
        if(this.url.includes('/party-ws')){
          window.connections=(window.connections||0)+1
          window.closePartyConnection=()=>this.close()
          window.partySocket=this
          this.addEventListener('message',e=>{if(JSON.parse(e.data).type==='ack')window.ackSocket=this})
        }
      }
    }
  })
  // Inject test-only input controls into two isolated dev tabs. No debug hooks ship with the game.
  await page.route('**/main.js*',async route=>{
    const response=await route.fetch()
    await route.fulfill({response,body:await response.text()+'\n'+`
      const heard=[]
      const playStep=sound.remoteStep
      sound.remoteStep=event=>{heard.push(event);playStep(event)}
      window.checkParty={
        heard,
        get steps(){return steps},
        get silent(){return player.silent&&!player.crouch},
        get state(){return party.state},
        get map(){return world.map},
        get drawn(){return loadout.slot===2&&loadout.draw===1},
        get inspecting(){return inspectStart!==null},

        get z(){return player.position.z},
        get remote(){return arena.targets[0].bot.root.position.z},
        paths(){
          const free=(x,z)=>!arena.boxes.some(b=>b.min.y<1.8&&b.max.y>.36&&x>b.min.x-.34&&x<b.max.x+.34&&z>b.min.z-.34&&z<b.max.z+.34)
          const visits=new Set(['0,17']),queue=[[0,17]]
          for(const [x,z] of queue)for(const [dx,dz] of [[.5,0],[-.5,0],[0,.5],[0,-.5]]){
            const a=x+dx,b=z+dz,k=a+','+b
            if(Math.abs(a)>15.5||Math.abs(b)>20.5||visits.has(k)||!free(a,b))continue
            visits.add(k)
            queue.push([a,b])
          }
          const line=new T.Ray(new V(0,1.61,17),new V(0,0,-1))
          return {
            connected:free(0,17)&&visits.has('0,-17'),
            left:queue.some(([x,z])=>z===0&&x<0),
            right:queue.some(([x,z])=>z===0&&x>0),
            shielded:arena.visibility.obstacle(line,34)<34
          }
        },
        // Follow a walkable grid path with real WASM input. Never teleport a player.
        approach(goal){
          const blockers=arena.boxes.filter(b=>b.min.y<1.8&&b.max.y>.36)
          const free=(x,z)=>Math.abs(x)<=15.5&&Math.abs(z)<=20.5&&
            !blockers.some(b=>x>b.min.x-.4&&x<b.max.x+.4&&z>b.min.z-.4&&z<b.max.z+.4)
          const parent=new Map()
          const start=[Math.round(player.position.x*2)/2,Math.round(player.position.z*2)/2]
          const queue=[start],seen=new Set([String(start)])
          let end
          for(const node of queue){
            const [x,z]=node
            if(x===0&&z===goal){end=node;break}
            for(const [dx,dz] of [[0,.5],[0,-.5],[-.5,0],[.5,0]]){
              const next=[x+dx,z+dz]
              if(seen.has(String(next))||!free(...next))continue
              seen.add(String(next))
              parent.set(next,node)
              queue.push(next)
            }
          }
          if(!end)throw Error('No approach path: '+goal)
          const path=[]
          for(let node=end;node!==start;node=parent.get(node))path.unshift(node)
          const steer=()=>{
            const {x,z}=player.position
            while(path.length&&Math.hypot(path[0][0]-x,path[0][1]-z)<.19)path.shift()
            if(!path.length){
              keys.delete('KeyW')
              keys.delete('KeyG')
              window.arrived=true
              return
            }
            yaw=Math.atan2(x-path[0][0],z-path[0][1])
            keys.add('KeyW')
            if(path.length<=3)keys.add('KeyG')
            requestAnimationFrame(steer)
          }
          window.arrived=false
          steer()
        },
        fire(down){
          if(down){
            const target=arena.targets[0].bot.root.position
            yaw=Math.atan2(player.position.x-target.x,player.position.z-target.z)
            pitch=loadout.slot===2?-.22:-.03
          }
          input('Mouse0',down,{type:'mousedown',preventDefault(){}})
        }
      }
    `})
  })
  await mockSocial(page)
  await page.goto(url)
  await page.waitForFunction(()=>!!window.checkParty)
  return page
}
const shot=(p,name)=>process.env.SHOOTER_SCREENSHOTS&&p.screenshot({path:'progress/'+name+'.jpg',quality:92,timeout:30000})
try{
  const a=await client(process.env.SHOOTER_TEST_URL||'http://127.0.0.1:5218/')
  await a.click('#mode')
  await a.waitForSelector('dialog#lb-modes[open]')
  await shot(a,'100-Modi')
  await a.click('#duel-mode')
  assert.equal(await a.innerText('#mode strong'),'1v1 · 2v2 · FFA')
  await a.click('#play')
  assert.ok(await a.evaluate(()=>window.socialOpened))
  await a.evaluate(()=>window.enterMatch('Luna'))
  await a.waitForSelector('#party-room:visible')
  assert.deepEqual(await a.evaluate(()=>checkParty.paths()),{connected:true,left:true,right:true,shielded:true})
  await a.click('[data-goal="2"]')
  const code=await a.evaluate(()=>window.roomKey)
  assert.match(code,/^\d{6}$/)
  console.log('Room created')
  const b=await client(a.url())
  await b.evaluate(room=>window.enterMatch('Mika',room),code)
  await b.waitForSelector('#party-room:visible')
  await a.click('#party-ready')
  assert.ok(await a.isDisabled('#party-start'))
  await b.click('#party-ready')
  await a.waitForSelector('#party-start:enabled')
  await shot(a,'87-Party')
  await a.click('#party-start')
  console.log('Link, ready and host start OK')
  for(const round of [1,2]){
    for(const p of [a,b])await p.waitForFunction(n=>checkParty.state?.round===n&&checkParty.state.phase==='live',round)
    const z=round===1?17:-17
    assert.equal(await a.evaluate(()=>checkParty.z),z)
    assert.equal(await b.evaluate(()=>checkParty.z),-z)
    assert.equal(await b.innerText('#duel-hp'),'100')
    if(round===1){
      await b.keyboard.down('g')
      await b.keyboard.down('w')
      await b.waitForFunction(()=>checkParty.silent&&checkParty.z>-15.2)
      assert.equal(await b.evaluate(()=>checkParty.steps),0)
      assert.equal(await a.evaluate(()=>checkParty.heard.length),0)
      await b.keyboard.up('g')
      await a.waitForFunction(()=>checkParty.heard.some(s=>s.distance<32&&s.speed>3))
      await b.keyboard.up('w')
      console.log('Silent walk and opponent steps OK')
    }
    if(round===1){
      await b.evaluate(()=>{window.closePartyConnection()})
      await b.waitForFunction(()=>window.connections>1&&window.ackSocket===window.partySocket&&checkParty.state.players.every(p=>p.connected))
      console.log('Reconnected and received authoritative snapshot')
    }
    await b.evaluate(goal=>checkParty.approach(goal),Math.sign(z)*13)
    await b.waitForFunction(()=>window.arrived)
    await a.waitForFunction(goal=>Math.abs(checkParty.remote-goal)<.4,Math.sign(z)*13)
    if(round===1)await shot(a,'88-Duell')
    await a.waitForTimeout(300)
    await a.evaluate(()=>checkParty.fire(true))
    await a.waitForFunction(()=>checkParty.state.phase!=='live')
    await a.evaluate(()=>checkParty.fire(false))
    console.log('Round',round,'winner',await a.innerText('#duel-left'))
    assert.equal(await a.innerText('#duel-left'),String(round))
    if(round===2){
      await b.waitForFunction(()=>checkParty.state.phase==='finished')
      assert.equal(await b.textContent('#elimination strong'),'Luna')
      await a.waitForSelector('#duel-rematch:visible')
      await b.waitForSelector('#duel-rematch:visible')
      await shot(a,'101-Revanche')
    }
  }
  await a.click('#duel-rematch')
  await b.waitForFunction(()=>checkParty.state.players[0].rematch)
  await a.click('#duel-rematch')
  await b.waitForFunction(()=>!checkParty.state.players[0].rematch)
  await b.click('#duel-rematch')
  await a.waitForFunction(()=>checkParty.state.players[1].rematch)
  await a.click('#duel-rematch')
  for(const p of [a,b]){
    await p.waitForFunction(()=>checkParty.state.phase==='live')
    assert.ok(await p.isHidden('#lobby'))
    assert.ok(await p.isHidden('#start'))
    assert.ok(await p.evaluate(code=>checkParty.state.code===code&&checkParty.state.round===1&&checkParty.state.players.every(x=>x.score===0&&x.hp===100&&x.shield===100&&!x.rematch),code))
  }
  console.log('Rematch with withdrawal, same room, clean restart OK')
  await a.keyboard.press('Escape')
  await a.click('#leave')
  await b.waitForFunction(()=>checkParty.state.players.length===1&&checkParty.state.you===checkParty.state.host)
  await b.click('#party-leave')
  await b.evaluate(()=>window.enterMatch('Mika'))
  await b.waitForSelector('#party-room:visible')
  await a.evaluate(room=>window.enterMatch('Luna',room),await b.evaluate(()=>window.roomKey))
  await a.waitForSelector('#party-room:visible')
  await b.click('[data-arena=momiji]')
  await a.waitForSelector('[data-arena=momiji][aria-pressed=true]')
  assert.ok(await a.isDisabled('[data-arena=frostwerk]'))
  await shot(b,'120-Momiji-Party')
  await a.click('#party-ready')
  await b.click('#party-ready')
  await b.click('#party-start')
  await a.waitForFunction(()=>checkParty.state?.phase==='live')
  for(const p of [a,b])assert.equal(await p.evaluate(()=>checkParty.map),'momiji')
  await shot(a,'121-Momiji')
  await a.keyboard.press('3')
  await a.waitForFunction(()=>checkParty.drawn)
  await a.keyboard.press('i')
  await a.waitForTimeout(3050)
  assert.ok(await a.evaluate(()=>checkParty.inspecting))
  await shot(a,'122-Bayonet')
  await a.keyboard.press('i')
  assert.ok(!await a.evaluate(()=>checkParty.inspecting))
  await b.evaluate(()=>checkParty.approach(-15.5))
  await b.waitForFunction(()=>window.arrived)
  await a.waitForFunction(()=>Math.abs(checkParty.remote+15.5)<.4)
  await a.waitForTimeout(300)
  await a.evaluate(()=>checkParty.fire(true))
  await a.waitForFunction(()=>checkParty.state.players[0].shield===45&&checkParty.state.players[0].hp===100)
  await a.evaluate(()=>checkParty.fire(false))
  console.log('Momiji, shared selection, permanent knife, continuous inspection and contact OK')
  await b.close()
  await a.waitForSelector('#party-room:visible')
  assert.ok(await a.isDisabled('#party-start'))
  await a.click('#party-leave')
  console.log('Code join and mid-match disconnect OK')
  await a.click('#mode')
  await a.click('.lb-choice')
  await a.click('#play')
  await a.waitForFunction(()=>!!document.pointerLockElement)
  // Pointer lock can resolve before the HUD has rendered the solo state.
  await a.waitForSelector('.rt-score:visible',{timeout:5000})
  assert.ok(await a.isVisible('.rt-score'))
  console.log('Phase60',JSON.stringify(wire))
  assert.ok(wire.count>0&&wire.compact<wire.expanded&&wire.rtt.length)
  assert.deepEqual(errors,[])
  console.log('Respawn, results, return, host migration and solo OK')
}finally{await browser.close()}
