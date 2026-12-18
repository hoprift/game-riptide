import {mockSocial} from "./mock-social.mjs"
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,args:['--enable-unsafe-swiftshader']})
const errors=[]
async function client(name){
  const page=await browser.newPage({viewport:{width:1088,height:650}})
  page.setDefaultTimeout(30000)
  page.on('pageerror',e=>{errors.push(e);console.error(e)})
  page.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,480))})
  page.on('requestfailed',r=>console.log(r.url(),r.failure()))
  const base='http://127.0.0.1:5218'
  await page.route('**/main.js*',async route=>{
    const response=await route.fetch()
    await route.fulfill({response,body:await response.text()+'\nwindow.cameraCheck=()=>[thirdPerson(),avatar.root.visible,third]'})
  })
  await page.addInitScript(()=>localStorage.setItem('riptide.settings.v1',JSON.stringify({scale:.6,shadows:false})))
  if(name==='Mika'){
    // Keep the countdown visible while software rendering loads the map.
    await page.route('**/party.js*',async route=>{
      const response=await route.fetch()
      await route.fulfill({response,body:(await response.text()).replace('state=message',`if(message.phase==='live' && !window.resumeMatch){
        window.resumeMatch=()=>receive(message)
        return
      }
      state=message`)})
    })
  }
  await mockSocial(page)
  await page.goto(base)
  if(name==='Mika'){
    await page.click('#options')
    await page.click('[data-tab="1"]')
    await page.click('[data-bind="Tab"]')
    await page.keyboard.press('k')
    await page.click('[data-done]')
    assert.equal(await page.evaluate(()=>JSON.parse(localStorage['riptide.settings.v1']).bindings.Tab),'KeyK')
  }
  return page
}
try{
  const a=await client('Luna')
  await a.evaluate(()=>window.enterMatch('Luna'))
  await a.waitForSelector('#party-room:visible')
  await a.click('[data-arena=momiji]')
  const b=await client('Mika')
  await b.evaluate(room=>window.enterMatch('Mika',room),await a.evaluate(()=>window.roomKey))
  await b.waitForSelector('#party-room:visible')
  assert.ok(await b.isDisabled('[data-camera=third]'))
  await b.click('#party-ready')
  await a.waitForSelector('#party-players .pt-check')
  await a.click('[data-camera=third]')
  await b.waitForSelector('[data-camera=third][aria-pressed=true]')
  await b.waitForSelector('#party-ready[aria-pressed=false]')
  await b.click('#party-layout')
  assert.ok(await b.isDisabled('[data-rule=fixed]'))
  await a.click('#party-layout')
  await a.click('[data-model="3"]')
  await b.waitForSelector('[data-model="3"][aria-pressed=true]')
  assert.ok(await b.isDisabled('[data-model="1"]'))
  await a.click('[data-rule=free]')
  await b.waitForSelector('[data-rule=free][aria-pressed=true]')
  for(const p of [a,b]){
    await p.click('#equipment [data-cancel]')
    await p.click('#party-ready')
  }
  console.log('Guest sees layout changes and cannot edit')
  await a.screenshot({path:'progress/129-Kamera.jpg',quality:94})
  await a.click('#party-start')
  await b.waitForSelector('#duel-hud:visible')
  await b.keyboard.down('k')
  await b.waitForSelector('#scoreboard:visible')
  await b.screenshot({path:'progress/130-Countdown.jpg',quality:94})
  assert.ok(await b.evaluate(()=>{
    const countdown=document.querySelector('#duel-result')
    const rect=countdown.getBoundingClientRect()
    return /^\d+$/.test(countdown.innerText.trim()) &&
      getComputedStyle(countdown).backgroundColor==='rgba(0, 0, 0, 0)' &&
      rect.top>document.querySelector('.duel-score').getBoundingClientRect().bottom &&
      rect.bottom<document.querySelector('#scoreboard').getBoundingClientRect().top
  }))
  await b.keyboard.up('k')
  await b.waitForFunction(()=>window.resumeMatch!==undefined)
  await b.evaluate(()=>window.resumeMatch())
  await b.waitForSelector('#duel-result',{state:'hidden'})
  for(const p of [a,b]){
    await p.waitForFunction(()=>cameraCheck()[1])
    await p.keyboard.press('v')
    assert.deepEqual(await p.evaluate(()=>cameraCheck()),[true,true,false])
  }
  console.log('Both players locked in third person with personal preference intact')
  await b.keyboard.down('k')
  await b.waitForFunction(()=>document.querySelectorAll('#scoreboard td:nth-child(2)').length===2&&[...document.querySelectorAll('#scoreboard td:nth-child(2)')].every(el=>el.textContent.endsWith(' ms')))
  assert.equal(await b.locator('#scoreboard header').count(),0)
  assert.equal(await b.locator('#scoreboard').evaluate(el=>getComputedStyle(el).backgroundColor),'rgba(0, 0, 0, 0)')
  assert.deepEqual(await b.locator('#scoreboard td:first-child').allTextContents(),['Mika','Luna'])
  await b.screenshot({path:'progress/127-Tab.jpg',quality:94})
  await b.keyboard.up('k')
  await b.waitForSelector('#scoreboard',{state:'hidden'})
  await b.keyboard.press('b')
  await b.waitForSelector('#equipment[open]')
  await b.click('[data-model="4"]')
  assert.equal(await b.evaluate(()=>JSON.parse(localStorage['riptide.pair.v1'])[1]),4)
  assert.deepEqual(errors,[])
  console.log('Remap, two real pings, compact scoreboard and free shop OK')
}finally{await browser.close()}
