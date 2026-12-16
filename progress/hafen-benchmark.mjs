// Forma 1.3 Hafen benchmark (P4, dry run: no migration, the game keeps map.js/range.js/props.js).
//   node progress/hafen-benchmark.mjs capture <label> <legacy|pack-dir> [impl]   9 views + metrics → progress/hafen-benchmark/<label>/
//     pack-dir: a Forma export (world_export of a dry-run import); copied to progress/hafen-benchmark/.pack-<impl>/ and removed after
//   node progress/hafen-benchmark.mjs compare <a> <b>   pixel diff images + report.json/report.md (as frost-acceptance.mjs)
import {chromium} from 'playwright'
import {createServer} from 'vite'
import fs from 'node:fs'
import path from 'node:path'
import {execFileSync} from 'node:child_process'
const [mode,a,b,c]=process.argv.slice(2)
const out=label=>path.join('progress/hafen-benchmark',label)
if(mode==='compare'){
  // Same pixel comparison as the Frostwerk acceptance, other folder.
  const src=fs.readFileSync('progress/frost-acceptance.mjs','utf8')
  if(!src.includes("const out=label=>path.join('progress/frost-acceptance',label)"))throw new Error('frost-acceptance.mjs changed')
  const tmp='progress/.hafen-compare.mjs'
  fs.writeFileSync(tmp,src.replace("const out=label=>path.join('progress/frost-acceptance',label)","const out=label=>path.join('progress/hafen-benchmark',label)").replace("'# Frostwerk: '","'# Hafen: '"))
  try{execFileSync(process.execPath,[tmp,'compare',a,b],{stdio:'inherit'})}finally{fs.rmSync(tmp)}
}else if(mode==='capture'){
  const legacy=b==='legacy',impl=legacy?'legacy':(c??'auto')
  const packDir=out('.pack-'+impl)
  if(!legacy){fs.rmSync(packDir,{recursive:true,force:true});fs.cpSync(b,packDir,{recursive:true})}
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,args:['--enable-unsafe-swiftshader']})
  const server=await createServer({logLevel:'error',server:{port:0,host:'127.0.0.1'}})
  await server.listen()
  try{
    const page=await browser.newPage({viewport:{width:960,height:540}})
    const errors=[]
    page.on('pageerror',e=>errors.push(String(e)))
    page.on('console',m=>{if(m.type()==='error'&&!/favicon/.test(m.location()?.url??''))errors.push(m.text())})
    await page.goto(server.resolvedUrls.local[0]+'progress/hafen-views.html?impl='+impl)
    await page.waitForFunction(()=>document.title==='ready',null,{timeout:180000})
    const dir=out(a)
    fs.mkdirSync(dir,{recursive:true})
    const {views,stats,colliders,heights}=await page.evaluate(()=>window.momiji)
    const perView={}
    for(const v of views){
      perView[v]=await page.evaluate(v=>window.momiji.render(v),v)
      await page.screenshot({path:path.join(dir,v+'.png')})
    }
    if(!legacy)stats.pack=Object.fromEntries(fs.readdirSync(packDir).filter(f=>/\.(glb|json)$/.test(f)).map(f=>[f,Math.round(fs.statSync(path.join(packDir,f)).size/1024)]))
    fs.writeFileSync(path.join(dir,'metrics.json'),JSON.stringify({stats,views:perView,colliders,heights,errors},null,1))
    console.log(a,JSON.stringify(stats),errors.length+' errors',errors.slice(0,3).join(' | '))
  }finally{
    await server.close()
    await browser.close()
    if(!legacy)fs.rmSync(packDir,{recursive:true,force:true})
  }
}else throw new Error('usage: capture <label> <legacy|pack-dir> [impl] | compare <a> <b>')
