// Forma Live Sync end to end against the running dev server (npm run dev, port 5218) and Forma's live server
// (`npm run live` in Forma, port 5199) with momiji watched ({"op":"game_watch","a":{"map":"momiji","on":true}}).
//   node progress/forma-live-check.mjs --forma ../agent-threejs-os
// Run Forma and this script with the same FORMA_WORLDS (a scratch copy) so the check creates no real revisions.
// Steps: open progress/forma-live.html?forma-live, move one prop and add a collider in Forma (world_edit), expect the
// running page to show both without a reload while camera, bot and the collision array stay; then revert and expect
// the original state and stable GPU memory. Pins in forma.config.json must not change.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import {chromium} from 'playwright'

const arg=k=>process.argv.includes(k)?process.argv[process.argv.indexOf(k)+1]:undefined
const forma=path.resolve(arg('--forma')??'../agent-threejs-os')
const base=arg('--url')??'http://127.0.0.1:5218'
const studio=(op,a)=>JSON.parse(execFileSync(process.execPath,[path.join(forma,'node_modules/tsx/dist/cli.mjs'),'cli.ts',op,JSON.stringify(a)],{cwd:forma,encoding:'utf8'}))
const pinned=()=>JSON.parse(fs.readFileSync('forma.config.json','utf8')).maps.find(m=>m.id==='momiji').world.revision
const pin0=pinned()
const world=studio('world_get',{id:'sh-momiji'}).world
const head=world.revision
const maple='maple-avynp4'
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage()
  const logs=[]
  page.on('console',m=>logs.push(m.text()))
  await page.goto(base+'/progress/forma-live.html?forma-live')
  await page.waitForFunction(()=>window.liveCheck&&liveCheck.frames()>5,null,{timeout:60000})
  const before=await page.evaluate(()=>({roots:liveCheck.roots(),boxes:liveCheck.boxes(),camera:liveCheck.camera(),bot:liveCheck.bot(),memory:liveCheck.memory()}))
  const p0=await page.evaluate(id=>liveCheck.prop(id),maple)
  assert.equal(before.roots.length,1)
  assert.ok(p0,'prop '+maple+' found')
  console.log('Loaded: '+before.boxes+' collision boxes, '+maple+' at '+p0.join(', '))

  // Change in Forma: move the maple 2 m along x and add a collider.
  const t0=Date.now()
  const doc=studio('world_get',{id:'sh-momiji'}).world
  const prop=doc.props.find(p=>p.id===maple)
  const r1=studio('world_edit',{id:'sh-momiji',expectedRevision:head,edits:[
    {op:'update',coll:'props',id:maple,patch:{position:[prop.position[0]+2,prop.position[1],prop.position[2]]}},
    {op:'add',coll:'colliders',item:{id:'live-check',shape:'box',position:[0,1,30],size:[1,2,1]}}]})
  await page.waitForFunction(n=>liveCheck.boxes()===n+1,before.boxes,{timeout:30000})
  const applied=Date.now()-t0
  const after=await page.evaluate(id=>({roots:liveCheck.roots(),boxes:liveCheck.boxes(),same:liveCheck.sameBoxes(),camera:liveCheck.camera(),bot:liveCheck.bot(),prop:liveCheck.prop(id)}),maple)
  assert.equal(after.roots.length,1,'old world removed')
  assert.notEqual(after.roots[0],before.roots[0],'new world mounted')
  assert.ok(after.same,'collision array kept (movement and sight keep their reference)')
  assert.deepEqual(after.camera,before.camera)
  assert.deepEqual(after.bot,before.bot)
  assert.ok(Math.abs(after.prop[0]-p0[0]-2)<1e-3,'maple moved by 2 m: '+after.prop)
  console.log('r'+r1.revision+' applied in '+applied+' ms without reload: maple '+after.prop.join(', ')+', '+after.boxes+' boxes, camera and bot unchanged')

  // Revert (new revision with the original content) and check memory after several swaps.
  const r2=studio('world_edit',{id:'sh-momiji',expectedRevision:r1.revision,edits:[
    {op:'update',coll:'props',id:maple,patch:{position:prop.position}},{op:'remove',coll:'colliders',id:'live-check'}]})
  await page.waitForFunction(n=>liveCheck.boxes()===n,before.boxes,{timeout:30000})
  await page.waitForTimeout(500)
  const back=await page.evaluate(id=>({roots:liveCheck.roots(),prop:liveCheck.prop(id),memory:liveCheck.memory()}),maple)
  assert.deepEqual(back.prop,p0)
  assert.equal(back.roots.length,1)
  assert.ok(back.memory.geometries<=before.memory.geometries+2,'geometries '+before.memory.geometries+' -> '+back.memory.geometries)
  assert.ok(back.memory.textures<=before.memory.textures+1,'textures '+before.memory.textures+' -> '+back.memory.textures)
  console.log('r'+r2.revision+' reverted: maple back at '+back.prop.join(', ')+', GPU memory geometries '+before.memory.geometries+' -> '+back.memory.geometries+', textures '+before.memory.textures+' -> '+back.memory.textures)
  assert.equal(pinned(),pin0,'pin unchanged')
  const events=logs.filter(l=>l.startsWith('Forma Live Sync'))
  console.log('Pin still r'+pin0+'. Page log: '+events.join(' | '))
}finally{
  await browser.close()
}
