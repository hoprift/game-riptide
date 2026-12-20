import {chromium} from 'playwright'
import {createServer} from 'vite'
import fs from 'node:fs'
const label=process.argv[2]??'review',out='progress/riptide-look/'+label
if(!/^[a-z0-9-]+$/.test(label)||label.endsWith('before'))throw Error('Choose a new report name')
fs.mkdirSync(out,{recursive:true})
const server=await createServer({server:{port:5296,host:'127.0.0.1',strictPort:true,hmr:false}})
await server.listen()
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,args:['--enable-unsafe-swiftshader']})
try{
const page=await browser.newPage({viewport:{width:960,height:540}})
const errors=[]
page.on('pageerror',e=>errors.push(String(e)))
page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(-1000))})
await page.route('**/study.html*',r=>r.fulfill({contentType:'text/html',body:'<body style="margin:0"><script type=module src="/tools/look-entry.js"></script>'}))
await page.goto('http://127.0.0.1:5296/study.html'+(label.startsWith('overview')?'?wide':label==='tiers'?'?tiers':''))
await page.waitForFunction(()=>window.study)
for(const name of ['hafen','sirocco','nordkai','momiji','frostwerk','pelagos','zephyr']){
 const data=await page.evaluate(n=>window.study(n),name)
 console.log(name,data.ms,data.calls,data.triangles,data.gpu)
 fs.writeFileSync(out+'/'+name+'.json',JSON.stringify(data,null,2))
 await page.screenshot({path:out+'/'+name+'.jpg',quality:94})
}
if(!label.startsWith('overview')){
await page.goto('http://127.0.0.1:5296/')
await page.click('#play:enabled')
await page.waitForFunction(()=>document.pointerLockElement&&document.querySelector('#start').hidden)
await page.waitForTimeout(600)
await page.screenshot({path:out+'/solo.jpg'})
}
if(errors.length)throw Error(errors.join('\n'))
}finally{await browser.close();await server.close()}
