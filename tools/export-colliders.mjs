// Build the server snapshot through the pinned browser loaders. Never edit maps.json by hand.
import assert from 'node:assert/strict'
import {readFile, writeFile} from 'node:fs/promises'
import {Box3, Scene, Vector3} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {createFrostwerk} from '../frostwerk.js'
import {createNordkai} from '../nordkai.js'
import {createSirocco} from '../sirocco.js'
import {createMomiji} from '../momiji.js'
import config from '../forma.config.json' with {type:'json'}

const output = new URL('../backend/maps.json',import.meta.url)
const local = path => {
  const base = new URL('../public/worlds/',import.meta.url)
  const url = new URL('../public'+path,import.meta.url)
  assert.ok(url.href.startsWith(base.href),'Only local Forma exports are allowed')
  return readFile(url)
}

async function arena(map,create) {
  const pin = config.maps.find(m=>m.id===map)
  const boxes = []
  const scene = new Scene()
  const animate = await create(scene,(x,y,z,w,h,d)=>{
    const box = new Box3().setFromCenterAndSize(new Vector3(x,y,z),new Vector3(w,h,d))
    assert.ok(!box.isEmpty() && w>0 && h>0 && d>0,map+' invalid box')
    boxes.push(...box.min.toArray(),...box.max.toArray())
    return box
  })
  try {
    const {id,revision} = animate.world.manifest.world
    assert.deepEqual({id,revision},pin.world,map+' differs from forma.config.json')
    assert.ok(boxes.length>0 && boxes.every(Number.isFinite))
    const spawns = animate.world.markers.filter(m=>m.kind==='spawn').map(m=>m.position).sort((a,b)=>b[2]-a[2])
    if(map==='sirocco'||map==='nordkai'){
      assert.equal(spawns.length,4)
      assert.equal(new Set(spawns.map(p=>p.join())).size,4)
      assert.ok(Number.isFinite(animate.minZ))
    }else assert.deepEqual(spawns,[[0,0,17],[0,0,-17]],map+' differs from the client spawn rules')
    console.log(map+'@'+revision+' · '+boxes.length/6+' Boxen')
    return {world:id,revision,minZ:animate.minZ??-21,spawns,boxes}
  } finally {
    animate.dispose()
  }
}

const fetchOriginal = globalThis.fetch
const loadOriginal = GLTFLoader.prototype.loadAsync
try {
  globalThis.fetch = async path=>new Response(await local(path))
  GLTFLoader.prototype.loadAsync = async function(path) {
    const bytes = await local(path)
    return this.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'')
  }
  const maps = {frostwerk:await arena('frostwerk',createFrostwerk),momiji:await arena('momiji',createMomiji),sirocco:await arena('sirocco',createSirocco),nordkai:await arena('nordkai',createNordkai)}
  const data = JSON.stringify(maps)+'\n'
  if(process.argv.includes('--check')){
    assert.equal((await readFile(output,'utf8')).replaceAll('\r\n','\n'),data,
      'Serverkarten veraltet. node tools/export-colliders.mjs ausführen.')
  } else {
    await writeFile(output,data)
  }
} finally {
  globalThis.fetch = fetchOriginal
  GLTFLoader.prototype.loadAsync = loadOriginal
}
