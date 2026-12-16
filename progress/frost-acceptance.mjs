// Before/after acceptance for the Frostwerk Forma migration (same method as progress/momiji-acceptance.mjs).
//   node progress/frost-acceptance.mjs capture <label> [legacy]  9 views + metrics → progress/frost-acceptance/<label>/
//     legacy: duel-map.js + frost-details.js from git tag forma-pre-frostwerk-migration (the state before)
//   node progress/frost-acceptance.mjs compare <a> <b>     pixel diff images + report.json/report.md
//   node progress/frost-acceptance.mjs dist [rounds]       production bundle: createArena frostwerk ↔ momiji repeatedly,
//     load times, requests and JS heap after each switch (memory release)
import {chromium} from 'playwright'
import {createServer,preview} from 'vite'
import fs from 'node:fs'
import path from 'node:path'
const [mode,a,b]=process.argv.slice(2)
import {execFileSync} from 'node:child_process'
const out=label=>path.join('progress/frost-acceptance',label)
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,args:['--enable-unsafe-swiftshader','--js-flags=--expose-gc','--enable-precise-memory-info']})
try{
  if(mode==='capture'){
    const server=await createServer({logLevel:'error',server:{port:0,host:'127.0.0.1'}})
    await server.listen()
    try{
      const page=await browser.newPage({viewport:{width:960,height:540}})
      const errors=[]
      page.on('pageerror',e=>errors.push(String(e)))
      page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
      const legacy=b==='legacy'
      if(legacy){
        fs.mkdirSync('progress/frost-acceptance',{recursive:true})
        for(const f of ['duel-map.js','frost-details.js'])fs.writeFileSync('progress/frost-acceptance/legacy-'+f,execFileSync('git',['show','forma-pre-frostwerk-migration:'+f]))
      }
      await page.goto(server.resolvedUrls.local[0]+'progress/frost-views.html'+(legacy?'?impl=legacy':''))
      await page.waitForFunction(()=>document.title==='ready',null,{timeout:120000})
      const dir=out(a)
      fs.mkdirSync(dir,{recursive:true})
      const {views,stats,colliders,heights}=await page.evaluate(()=>window.momiji)
      const perView={}
      for(const v of views){
        perView[v]=await page.evaluate(v=>window.momiji.render(v),v)
        await page.screenshot({path:path.join(dir,v+'.png')})
      }
      fs.writeFileSync(path.join(dir,'metrics.json'),JSON.stringify({stats,views:perView,colliders,heights,errors},null,1))
      console.log(a,JSON.stringify(stats),errors.length+' errors')
      if(legacy)for(const f of ['duel-map.js','frost-details.js'])fs.rmSync('progress/frost-acceptance/legacy-'+f)
    }finally{await server.close()}
  }else if(mode==='compare'){
    const A=JSON.parse(fs.readFileSync(path.join(out(a),'metrics.json'))),B=JSON.parse(fs.readFileSync(path.join(out(b),'metrics.json')))
    const page=await browser.newPage()
    const diffDir=out(a+'-vs-'+b)
    fs.mkdirSync(diffDir,{recursive:true})
    const views={}
    for(const v of Object.keys(A.views)){
      const url=f=>'data:image/png;base64,'+fs.readFileSync(path.join(out(f),v+'.png')).toString('base64')
      const r=await page.evaluate(async([x,y])=>{
        const load=src=>new Promise(res=>{const i=new Image();i.onload=()=>res(i);i.src=src})
        const [i1,i2]=await Promise.all([load(x),load(y)])
        const c=document.createElement('canvas');c.width=i1.width;c.height=i1.height
        const g=c.getContext('2d')
        g.drawImage(i1,0,0);const d1=g.getImageData(0,0,c.width,c.height)
        g.drawImage(i2,0,0);const d2=g.getImageData(0,0,c.width,c.height)
        const out=g.createImageData(c.width,c.height)
        let changed=0,sum=0,max=0
        for(let i=0;i<d1.data.length;i+=4){
          const d=Math.max(Math.abs(d1.data[i]-d2.data[i]),Math.abs(d1.data[i+1]-d2.data[i+1]),Math.abs(d1.data[i+2]-d2.data[i+2]))
          sum+=d;max=Math.max(max,d)
          if(d>8)changed++
          const k=Math.min(255,d*4)
          out.data[i]=k;out.data[i+1]=d>8?0:k;out.data[i+2]=d>8?0:k;out.data[i+3]=255
        }
        g.putImageData(out,0,0)
        return {pixels:d1.data.length/4,changed,meanAbs:sum/(d1.data.length/4),max,diff:c.toDataURL('image/png')}
      },[url(a),url(b)])
      fs.writeFileSync(path.join(diffDir,v+'-diff.png'),Buffer.from(r.diff.split(',')[1],'base64'))
      views[v]={changedPercent:+(100*r.changed/r.pixels).toFixed(3),meanAbs:+r.meanAbs.toFixed(3),maxChannel:r.max,before:A.views[v],after:B.views[v]}
    }
    const key=c=>c.join()
    const ca=new Set(A.colliders.map(key)),cb=new Set(B.colliders.map(key))
    const tol=(p,q)=>p.length===q.length&&p.every((v,i)=>Math.abs(v-q[i])<=.002)
    const unmatched=A.colliders.filter(c=>!B.colliders.some(d=>tol(c,d)))
    const extra=B.colliders.filter(c=>!A.colliders.some(d=>tol(c,d)))
    const heightDiff=A.heights.reduce((m,h,i)=>Math.max(m,Math.abs(h-B.heights[i])),0)
    const report={before:a,after:b,views,colliders:{before:A.colliders.length,after:B.colliders.length,exact:[...ca].filter(k=>cb.has(k)).length,unmatched,extra},heights:{samples:A.heights.length,maxDiff:heightDiff},stats:{before:A.stats,after:B.stats},errors:{before:A.errors,after:B.errors}}
    fs.writeFileSync(path.join(diffDir,'report.json'),JSON.stringify(report,null,1))
    const lines=['# Frostwerk: '+a+' vs. '+b,'','| View | changed px (>8/255) | mean abs | max | draw calls | triangles |','| --- | --- | --- | --- | --- | --- |']
    for(const [v,r] of Object.entries(views))lines.push('| '+v+' | '+r.changedPercent+' % | '+r.meanAbs+' | '+r.maxChannel+' | '+r.before.calls+' → '+r.after.calls+' | '+r.before.triangles+' → '+r.after.triangles+' |')
    lines.push('','Colliders: '+report.colliders.before+' → '+report.colliders.after+', exact '+report.colliders.exact+', unmatched '+unmatched.length+', extra '+extra.length+' (±2 mm)')
    lines.push('Floor heights: '+report.heights.samples+' samples, max difference '+heightDiff+' m')
    lines.push('Load: '+A.stats.loadMs.toFixed(0)+' ms → '+B.stats.loadMs.toFixed(0)+' ms · scene objects '+A.stats.objects+' → '+B.stats.objects+' · meshes '+A.stats.meshes+' → '+B.stats.meshes)
    fs.writeFileSync(path.join(diffDir,'report.md'),lines.join('\n')+'\n')
    console.log(lines.join('\n'))
  }else if(mode==='dist'){
    // Only dist/ is served (vite preview): the shipped bundle loads the shipped pack.
    const server=await preview({logLevel:'error',preview:{port:0,host:'127.0.0.1'}})
    try{
      const page=await browser.newPage()
      const errors=[]
      page.on('pageerror',e=>errors.push(String(e)))
      const base=server.resolvedUrls.local[0]
      await page.goto(base)
      const duel=fs.readdirSync('dist/assets').find(f=>/^duel-.*\.js$/.test(f))
      const rounds=Number(a??5)
      const maps=await page.evaluate(async([url,rounds])=>{
        const m=await import(url)
        const out=[]
        const heap=()=>performance.memory?Math.round(performance.memory.usedJSHeapSize/1048576):null
        for(let r=0;r<rounds;r++)for(const map of ['frostwerk','momiji']){
          const t=performance.now()
          const arena=await m.createArena({play(){}},map)
          const entry={round:r,map,ms:Math.round(performance.now()-t),colliders:arena.boxes.length,objects:arena.scene.children.length}
          const meshes=[];arena.scene.traverse(o=>{if(o.isMesh||o.isPoints)meshes.push(o)})
          entry.meshes=meshes.length
          arena.dispose()
          const left=[];arena.scene.traverse(o=>{if((o.isMesh||o.isPoints)&&!o.isSkinnedMesh&&!o.parent?.isBone)left.push(o.name||o.type)})
          entry.leftAfterDispose=left.length
          if(globalThis.gc)gc()
          entry.heapMB=heap()
          out.push(entry)
        }
        return out
      },[base+'assets/'+duel,rounds])
      const pack=await page.evaluate(()=>performance.getEntriesByType('resource').filter(e=>/worlds\/frostwerk\//.test(e.name)).map(e=>({file:e.name.split('/').pop(),kB:Math.round(e.transferSize/1024),ms:Math.round(e.duration)})))
      const result={maps,pack,errors}
      fs.mkdirSync(out('dist'),{recursive:true})
      fs.writeFileSync(path.join(out('dist'),'dist.json'),JSON.stringify(result,null,1))
      console.log(JSON.stringify(result))
      if(errors.length)process.exitCode=1
    }finally{await new Promise(r=>server.httpServer.close(r))}
  }else throw new Error('usage: capture <label> [legacy] | compare <a> <b> | dist')
}finally{await browser.close()}
