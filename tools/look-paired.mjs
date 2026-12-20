import {chromium} from 'playwright'
import {createServer} from 'vite'
import {execFileSync} from 'node:child_process'
import fs from 'node:fs'
const base='7e0d5c029f6841022f399ea0e1a568fb0ccd888d'
const out='progress/riptide-look/'
const original=file=>execFileSync('git',['show',base+':'+file],{maxBuffer:24*1024*1024})
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,args:['--enable-unsafe-swiftshader','--disable-background-timer-throttling','--disable-renderer-backgrounding']})
const servers=[],pages=[],errors=[],samples={}
try{
 for(const old of [true,false]){
  const port=old?5297:5298
  const server=await createServer({cacheDir:'node_modules/.vite-look-'+port,plugins:old?[{
    name:'baseline',enforce:'pre',load(id){
      const file=id.split('/shooter/')[1]
      if(['graphics.js','forma-game.js','pelagos.js','zephyr-wind.js'].includes(file)||/^public\/worlds\/\w+\/forma-world\.js$/.test(file))
        return original(file).toString()
    }
  }]:[],server:{host:'127.0.0.1',port,hmr:false,strictPort:true}})
  servers.push(server)
  await server.listen()
  const page=await browser.newPage({viewport:{width:960,height:540}})
  pages.push(page)
  page.on('pageerror',e=>errors.push(String(e)))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  if(old)await page.route('**/worlds/**',r=>{
    const f=new URL(r.request().url()).pathname
    if(!/^\/worlds\/\w+\/[\w.-]+\.(json|glb)$/.test(f))return r.continue()
    return r.fulfill({body:original('public'+f),contentType:f.endsWith('.json')?'application/json':'model/gltf-binary'})
  })
  await page.route('**/study.html',r=>r.fulfill({contentType:'text/html',body:'<script type=module src="/tools/look-entry.js"></script>'}))
  await page.goto('http://127.0.0.1:'+port+'/study.html')
  await page.waitForFunction(()=>window.study)
 }
 for(const map of ['hafen','sirocco','nordkai','momiji','frostwerk','pelagos','zephyr']){
  const pair=samples[map]={before:[],after:[]}
  for(const i of [0,1,1,0,0,1]){
    const p=pages[i],key=i?'after':'before'
    await p.bringToFront()
    const {times,calls,triangles,gpu}=await p.evaluate(n=>window.study(n),map)
    const expected=JSON.parse(fs.readFileSync(out+key+'/'+map+'.json'))
    if(expected.triangles!==triangles||expected.calls!==calls||expected.gpu!==gpu)throw Error('Mismatched scene '+map+' '+key+' '+triangles)
    pair[key].push({times,calls,triangles,gpu})
  }
  console.log(map,pair.before.map(x=>x.times[12]),pair.after.map(x=>x.times[12]))
  fs.writeFileSync(out+'paired.json',JSON.stringify(samples,null,2))
 }
 if(errors.length)throw Error(errors.join('\n'))
}finally{await browser.close();for(const s of servers)await s.close()}
