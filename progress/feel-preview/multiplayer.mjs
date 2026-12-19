import {chromium} from 'playwright'
import {createServer} from 'vite'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {readFileSync,copyFileSync,unlinkSync} from 'node:fs'
import {WebSocket} from 'ws'
import {mockSocial} from '../../mock-social.mjs'
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'

const dir=fileURLToPath(new URL('.',import.meta.url))
const url='http://127.0.0.1:5349',socket='ws://127.0.0.1:8949/party-ws'
const errors=[],frames=[]
const trial=readFileSync('check-party.mjs','utf8')
const approach=trial.slice(trial.indexOf('approach(goal){'),trial.indexOf('fire(down){')).replace('x===0&&z===goal','Math.hypot(x+9,z-17)<4&&arena.visibility.obstacle(new T.Ray(new V(x,1.61,z),new V(-9-x,0,17-z).normalize()),5)>Math.hypot(x+9,z-17)')
let browser,vite,other
const binary=dir+'test-party.exe'
copyFileSync('backend/target/debug/riptide-party.exe',binary)
const server=spawn(binary,[],{env:{...process.env,PORT:'8949'},windowsHide:true,stdio:'inherit'})
async function client(name,room){
  const page=await browser.newPage({viewport:{width:1152,height:648},deviceScaleFactor:room?.8:.25})
  page.setDefaultTimeout(45000)
  page.on('pageerror',err=>{errors.push(err.message);if(errors.length<4)console.error(err)})
  await page.route('**/main.js*',async route=>{
    const response=await route.fetch()
    await route.fulfill({response,body:await response.text()+'\n'+`
      window.check={
        ${approach}
        get status(){return [party.state?.phase,player.position.toArray(),active,party.state?.players.map(p=>[p.name,p.hp,p.shield]),arena?.watching]},
        get state(){return party.state},
        get mode(){return arena?.watching?.mode},
        face(name){
          const q=arena.find(party.state.players.find(p=>p.name===name).id).bot.root.position
          yaw=Math.atan2(player.position.x-q.x,player.position.z-q.z)
          pitch=-.07
        },
        shoot(){keys.add('Mouse0');requested=true},
        stop(){keys.delete('Mouse0');keys.add('KeyD')}
      }`})
  })
  await mockSocial(page)
  await page.goto(url)
  await page.waitForFunction(()=>window.check!==undefined)
  await page.evaluate(([n,c])=>enterMatch(n,c),[name,room])
  await page.waitForSelector('#party-room:visible')
  return page
}
let a,b
try{
  process.env.VITE_PARTY_URL=socket
  vite=await createServer({logLevel:'error',server:{port:5349,strictPort:true,host:'127.0.0.1',hmr:false,watch:null}})
  await vite.listen()
  browser=await chromium.launch({executablePath:process.env.CHROME_PATH||process.env.LOCALAPPDATA+'/ms-playwright/chromium_headless_shell-1243/chrome-headless-shell-win64/chrome-headless-shell.exe',args:['--enable-gpu','--use-angle=d3d11','--enable-unsafe-swiftshader','--disable-background-timer-throttling']})
  a=await client('Luna')
  await a.click('[data-match=ffa]')
  await a.waitForFunction(()=>check.state.mode==='ffa')
  const code=await a.evaluate(()=>window.roomKey)
  other=new WebSocket(socket)
  await once(other,'open')
  other.send(JSON.stringify({type:'join',name:'Alex',code}))
  await once(other,'message')
  other.send(JSON.stringify({type:'ready',ready:true}))
  b=await client('Mika',code)
  await a.click('#party-ready')
  await b.click('#party-ready')
  await a.click('#party-start')
  await b.waitForFunction(()=>check.state.phase==='live')
  console.log('live',await b.evaluate(()=>check.status))
  await b.evaluate(()=>check.approach(14))
  await b.waitForFunction(()=>window.arrived,null,{timeout:80000})
  await b.waitForTimeout(500)
  await a.evaluate(()=>check.face('Mika'))
  await b.evaluate(()=>check.face('Luna'))
  console.log('approach',await b.evaluate(()=>check.status))
  const cdp=await b.context().newCDPSession(b)
  cdp.on('Page.screencastFrame',({data,metadata,sessionId})=>{
    frames.push([metadata.timestamp,Buffer.from(data,'base64')])
    cdp.send('Page.screencastFrameAck',{sessionId}).catch(()=>{})
  })
  await cdp.send('Page.startScreencast',{format:'jpeg',quality:90})
  await b.waitForTimeout(850)
  await a.evaluate(()=>check.shoot())
  await b.waitForFunction(()=>check.state.players.find(p=>p.name==='Mika').hp===0,null,{timeout:12000})
  console.log('death',await b.evaluate(()=>check.status))
  await a.evaluate(()=>check.stop())
  await b.waitForFunction(()=>check.mode==='killcam',null,{timeout:2500})
  await b.waitForTimeout(2130)
  await b.screenshot({path:dir+'killcam.jpg'})
  await b.waitForFunction(()=>check.mode==='spectator',null,{timeout:5000})
  console.log('spectator',await b.evaluate(()=>check.status))
  await b.screenshot({path:dir+'spectator.jpg'})
  const previous=await b.evaluate(()=>check.status[4].id)
  await b.keyboard.press('Space')
  await b.waitForFunction(id=>check.status[4]?.id!==id,previous,{timeout:2000})
  await b.waitForTimeout(1400)
  await cdp.send('Page.stopScreencast')
  assert.deepEqual(errors,[])
  console.log('frames',frames.length)
  const ff=spawn(process.env.LOCALAPPDATA+'/ms-playwright/ffmpeg-1013/ffmpeg-win64.exe',['-y','-loglevel','error','-f','image2pipe','-framerate','25','-c:v','mjpeg','-i','pipe:0','-c:v','libvpx-vp9','-pix_fmt','yuv420p','-deadline','realtime','-cpu-used','6','-b:v','3M',dir+'killcam-spectator.webm'],{stdio:['pipe','inherit','inherit'],windowsHide:true})
  const done=once(ff,'exit')
  let n=0
  for(let i=0;i<frames.length;i++){
    const end=Math.round(((frames[i+1]?.[0]??frames[i][0]+.12)-frames[0][0])*25)
    for(;n<end;n++)if(!ff.stdin.write(frames[i][1]))await once(ff.stdin,'drain')
  }
  ff.stdin.end()
  assert.equal((await done)[0],0)
} catch(err){
  for(const p of [a,b])if(p)console.log(await p.evaluate(()=>check.status).catch(String))
  throw err
} finally {
  other?.terminate()
  if(server.kill())await once(server,'exit')
  unlinkSync(binary)
  await browser?.close()
  await vite?.close()
}

