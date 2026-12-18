import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({viewport:{width:1280,height:800}})
  await page.goto('http://127.0.0.1:5218/')
  await page.click('#mode')
  const dialog=page.locator('#lb-modes')
  const check=async file=>{
    await page.mouse.move(1,1)
    await page.waitForTimeout(300)
    const styles=await dialog.locator('[data-mode]').evaluateAll(cards=>cards.map(card=>{
      const css=getComputedStyle(card)
      return [css.backgroundOrigin,css.backgroundRepeat,card.getAttribute('aria-pressed')]
    }))
    assert.equal(styles.filter(s=>s[2]==='true').length,1)
    for(const [origin,repeat] of styles){
      assert.ok(origin.split(', ').every(value=>value==='border-box'))
      assert.ok(repeat.split(', ').every(value=>value==='no-repeat'))
    }
    await dialog.screenshot({path:'progress/'+file+'.jpg',quality:98})
  }
  await check('100-Modi')
  await page.click('#duel-mode')
  await page.click('#mode')
  await check('109-Frostwerk')
  await page.setViewportSize({width:390,height:844})
  await check('110-Mobil')
  await page.keyboard.press('Escape')
  assert.equal(await page.innerText('#mode strong'),'1v1 · 2v2 · FFA')
  console.log('Both mode cards, desktop and mobile OK')
}finally{await browser.close()}
