import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({viewport:{width:1200,height:750}})
  const errors=[]
  page.on('pageerror',error=>{console.error(error);errors.push(error)})
  page.setDefaultTimeout(15000)
  const base='http://127.0.0.1:5218'
  await page.route(base+'/**',route=>{
    const url=new URL(route.request().url())
    return route.fulfill({path:'dist'+(url.pathname==='/'?'/index.html':url.pathname)})
  })
  const press=key=>page.keyboard.press(key)
  const shot=name=>page.screenshot({path:'progress/'+name+'.jpg',quality:93})
  const checkSpacing=async()=>{
    const gaps=await page.locator('dialog[open]').evaluate(dialog=>{
      const header=dialog.querySelector('.ui-dialog-header')
      const footer=dialog.querySelector('.ui-dialog-footer')
      const h=header.getBoundingClientRect(), f=footer.getBoundingClientRect()
      const close=header.querySelector('button').getBoundingClientRect()
      const buttons=[...footer.querySelectorAll('button')]
      const depth=parseFloat(getComputedStyle(footer).getPropertyValue('--ui-button-depth'))
      const insets=[close.top-h.top,h.right-close.right,f.right-buttons.at(-1).getBoundingClientRect().right]
      if(buttons.length>1)insets.push(buttons[0].getBoundingClientRect().left-f.left)
      for(const button of buttons)insets.push(f.bottom-button.getBoundingClientRect().bottom-depth)
      return {insets,lines:[getComputedStyle(header).borderBottomWidth,getComputedStyle(footer).borderTopWidth]}
    })
    console.log(gaps)
    assert.ok(Math.max(...gaps.insets)-Math.min(...gaps.insets)<.1)
    assert.deepEqual(gaps.lines,['0px','0px'])
  }
  const playing=async()=>{
    await page.waitForFunction(()=>document.querySelector('#start').hidden&&!document.querySelector('dialog[open]')&&(document.pointerLockElement||!document.querySelector('#mouse-hint').hidden))
    if(await page.isVisible('#mouse-hint')){
      console.log('Mouse recapture via click')
      await page.mouse.click(550,360)
    }
    await page.waitForFunction(()=>!!document.pointerLockElement)
  }
  await page.goto(base)
  await page.click('#options')
  assert.equal(await page.locator('.st-preview:visible').count(),0)
  await checkSpacing()
  await shot('75-Grafik')
  await press('Escape')
  await page.click('#play')
  await playing()
  await press('Escape')
  await page.waitForSelector('#start:visible')
  await page.click('#pause-settings')
  await press('Escape')
  await page.waitForSelector('#rt-settings',{state:'hidden'})
  assert.ok(await page.isVisible('#start'))
  await press('Escape')
  await playing()
  console.log('Pause, nested settings and Escape resume OK')
  for(const close of ['Escape','X','b']){
    console.log('Checking shop with',close)
    await press('b')
    await page.waitForSelector('#equipment[open]')
    assert.equal(await page.locator('#equipment img').count(),0)
    assert.equal(await page.locator('.eq-profile').evaluateAll(nodes=>nodes.filter(n=>getComputedStyle(n).maskImage!=='none').length),12)
    assert.equal(await page.locator('#equipment [aria-pressed=true]').count(),2)
    if(close==='Escape'){
      await page.mouse.move(20,20)
      await page.waitForTimeout(300)
      assert.equal(await page.locator('#equipment footer, [data-apply]').count(),0)
      await shot('76-Kaufmenue')
      await page.hover('#equipment [data-model="7"]')
      assert.equal(await page.textContent('.eq-heading strong'),'MK14')
      await page.mouse.move(20,20)
      assert.equal(await page.textContent('.eq-heading strong'),'AK-47')
      for(const [width,height] of [[390,844],[844,390],[1200,750]]){
        await page.setViewportSize({width,height})
        assert.ok(await page.locator('#equipment').evaluate(el=>el.scrollWidth<=el.clientWidth),String(width))
      }
    }
    await page.click('[data-model="3"]')
    assert.equal(await page.evaluate(()=>JSON.parse(localStorage['riptide.pair.v1'])[0]),3)
    if(close==='Escape'){
      await page.keyboard.down('Escape')
      assert.ok(await page.isHidden('#equipment'))
      assert.ok(await page.isHidden('#start'))
      await page.keyboard.up('Escape')
    }else if(close==='X')await page.click('[data-cancel]')
    else await press(close)
    await playing()
    assert.ok(await page.isHidden('#start'))
    assert.equal(await page.locator('.rt-active span').getAttribute('aria-label'),'Sniper')
  }
  console.log('Instant purchases persist on Escape, X and B OK')
  assert.deepEqual(errors,[])
}finally{await browser.close()}
