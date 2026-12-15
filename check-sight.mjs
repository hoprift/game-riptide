import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({viewport:{width:1088,height:612}})
  const base='http://127.0.0.1:5218'
  await page.route(base+'/**',route=>{
    const url=new URL(route.request().url())
    return route.fulfill({path:'dist'+(url.pathname==='/'?'/index.html':url.pathname)})
  })
  page.on('pageerror',console.error)
  const snap=name=>page.screenshot({path:'progress/'+name+'.jpg',quality:90})
  const click=selector=>page.click(selector)
  await page.goto(base)
  await click('#options')
  assert.equal(await page.locator('.st-body section:first-child .st-preview').count(),0)
  assert.equal(await page.locator('.st-preview .rt-sight').count(),1)
  await snap('55-Grafik')
  const bg=()=>page.locator('[data-close]').evaluate(el=>getComputedStyle(el).backgroundColor)
  assert.equal(await bg(),'rgba(0, 0, 0, 0)')
  await page.hover('[data-close]')
  await page.waitForTimeout(300)
  assert.notEqual(await bg(),'rgba(0, 0, 0, 0)')
  await click('[data-close]')
  await click('#play')
  await page.waitForFunction(()=>document.pointerLockElement && document.querySelector('#start').hidden)
  await page.keyboard.press('v')
  await page.waitForTimeout(450)
  await snap('56-Kamera')
  await page.evaluate(()=>{
    const warning=document.querySelector('.rt-blocked')
    const observer=new MutationObserver(()=>{
      if(warning.hidden)return
      observer.disconnect()
      window.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyA'}))
    })
    observer.observe(warning,{attributes:true,attributeFilter:['hidden']})
  })
  await page.keyboard.down('a')
  await page.waitForSelector('.rt-blocked:visible',{timeout:24000})
  await page.keyboard.up('a')
  await snap('57-Ecke')
  assert.ok(await page.locator('.rt-blocked').isVisible())
  await page.keyboard.down('d')
  await page.waitForSelector('.rt-blocked[hidden]',{state:'attached'})
  await page.keyboard.up('d')
  console.log('Graphics, hover, near camera and blocked → clear OK')
}finally{await browser.close()}
