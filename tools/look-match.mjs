import {chromium} from 'playwright'
import {createServer} from 'vite'
import {spawn} from 'node:child_process'
import {mockSocial} from '../mock-social.mjs'
import assert from 'node:assert/strict'
const target='ws://127.0.0.1:18796'
process.env.VITE_PARTY_URL=target+'/party-ws'
const server=await createServer({server:{host:'127.0.0.1',port:5293,strictPort:true,hmr:false,proxy:{'/party-ws':{target,ws:true}}}})
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,args:['--enable-unsafe-swiftshader']})
const backend=spawn('backend/target/look/debug/riptide-party.exe',[],{windowsHide:true,env:{...process.env,BIND_HOST:'127.0.0.1',PORT:'18796'},stdio:'inherit'})
const errors=[]
async function client(scale=1){
 const page=await browser.newPage({deviceScaleFactor:scale,viewport:{width:960,height:540}})
 page.on('pageerror',e=>errors.push(String(e)))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 await mockSocial(page)
 await page.addInitScript(()=>{
  const Native=window.WebSocket
  window.WebSocket=class extends Native{
    constructor(...args){
      super(...args)
      this.addEventListener('message',e=>{
        const packet=JSON.parse(e.data)
        if(packet.type==='state')window.snapshot=packet.state??packet
      })
    }
  }
 })
 await page.goto('http://127.0.0.1:5293/')
 await page.waitForSelector('#play:enabled')
 return page
}
try{
 await server.listen()
 for(const map of ['sirocco','nordkai','momiji','frostwerk','pelagos','zephyr']){
  assert.equal(backend.exitCode,null)
  const team=['sirocco','nordkai','zephyr'].includes(map)
  const [a,...others]=await Promise.all([client(),...Array.from({length:team?3:1},()=>client(.45))])
  console.log('Lobby',map)
  await a.bringToFront()
  await a.click('#mode')
  await a.click('#duel-mode')
  await a.click('#play')
  await a.evaluate(()=>window.enterMatch('Luna'))
  await a.waitForSelector('#party-room:visible')
  if(team)await a.click('[data-match="2v2"]')
  await a.click('[data-arena='+map+']')
  const code=await a.evaluate(()=>window.roomKey)
  await a.waitForSelector('[data-arena='+map+'][aria-pressed=true]')
  for(const [i,b] of others.entries()){
   await b.evaluate(([room,name])=>window.enterMatch(name,room),[code,['Mika','Kian','Lio'][i]])
   await b.waitForSelector('#party-room:visible')
  }
  for(const p of [a,...others])await p.click('#party-ready')
  await a.bringToFront()
  await a.click('#party-start:enabled')
  await a.waitForFunction(()=>window.snapshot?.phase==='live')
  assert.equal(await a.evaluate(()=>window.snapshot.map),map)
  await a.keyboard.down('w')
  await a.waitForTimeout(420)
  await a.keyboard.up('w')
  await a.screenshot({path:'progress/riptide-'+(process.argv[2]||'look')+'/match/'+map+'.jpg',quality:94})
  console.log(map,'live',await a.innerText('#duel-hp'))
  await Promise.all([a,...others].map(p=>p.close()))
 }
 assert.deepEqual(errors,[])
}finally{
 console.log(errors)
 await browser.close()
 backend.kill()
 await server.close()
}
