// Rebuild the native subset from the very same Kern checkout that produced the SDK.
import {readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
process.chdir(fileURLToPath(new URL('../',import.meta.url)))
const sdk='vendor/kern-runtime-0.12.0.tgz'
const vendor='backend/vendor/engine-core/src/'
const sources=['shooter_motion.rs','shooter_weapon.rs']
const read=name=>readFileSync(name,'utf8').replaceAll('\r\n','\n')
const digest=file=>createHash('sha256').update(file).digest('hex')
const bytes=readFileSync(sdk)
const wasm=readFileSync('node_modules/@kern/runtime/engine_wasm_bg.wasm')
const stamp='backend/vendor/kern.json'
const update=process.argv.includes('--sync')
if(update){
 const core='../gameengine/'
 assert.ok(bytes.equals(readFileSync(core+'.engine/sdk/kern-runtime-0.12.0.tgz')))
 assert.ok(wasm.equals(readFileSync(core+'crates/engine-wasm/pkg/engine_wasm_bg.wasm')))
 for(const file of sources)writeFileSync(vendor+file,read(core+'crates/engine-core/src/'+file))
 writeFileSync('backend/balance.json',read('balance.json'))
}
const hashes={sdk:digest(bytes),wasm:digest(wasm)}
for(const name of sources)hashes[name]=digest(read(vendor+name))
if(update)writeFileSync(stamp,JSON.stringify(hashes,null,2)+'\n')
assert.deepEqual(hashes,JSON.parse(read(stamp)))
assert.deepEqual(JSON.parse(read('backend/balance.json')),JSON.parse(read('balance.json')))
console.log('Kern SDK, native Servermodule und Spielwerte geprüft.')
