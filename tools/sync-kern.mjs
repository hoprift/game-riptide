// Rebuild the native subset from the installed, integrity-locked SDK.
import {readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
process.chdir(fileURLToPath(new URL('../',import.meta.url)))
const sdk=JSON.parse(readFileSync('package.json')).dependencies['@kern/runtime'].slice(5)
const root='node_modules/@kern/runtime/'
const {version,abi,files}=JSON.parse(readFileSync(root+'manifest.json'))
assert.equal(abi,1)
assert.equal(sdk,'vendor/kern-runtime-'+version+'.tgz')
const vendor='backend/vendor/engine-core/src/'
const sources=['shooter_motion.rs','shooter_weapon.rs']
const read=name=>readFileSync(name,'utf8').replaceAll('\r\n','\n')
const digest=file=>createHash('sha256').update(file).digest('hex')
const bytes=readFileSync(sdk)
const wasm=readFileSync('node_modules/@kern/runtime/engine_wasm_bg.wasm')
const stamp='backend/vendor/kern.json'
const update=process.argv.includes('--sync')
assert.equal(digest(wasm),files['engine_wasm_bg.wasm'])
assert.equal('sha512-'+createHash('sha512').update(bytes).digest('base64'),
 JSON.parse(read('package-lock.json')).packages['node_modules/@kern/runtime'].integrity)
// The last pre-bundle release remains verifiable for rollback.
if(version!=='0.12.0'||update){
 for(const file of sources){
  const body=read(root+'native/'+file)
  assert.equal(digest(body),files['native/'+file])
  if(update)writeFileSync(vendor+file,body)
  assert.equal(read(vendor+file),body)
 }
}
if(update&&!process.argv.includes('--sdk-only'))writeFileSync('backend/balance.json',read('balance.json'))
const hashes={sdk:digest(bytes),wasm:digest(wasm)}
for(const name of sources)hashes[name]=digest(read(vendor+name))
if(update)writeFileSync(stamp,JSON.stringify(hashes,null,2)+'\n')
assert.deepEqual(hashes,JSON.parse(read(stamp)))
assert.deepEqual(JSON.parse(read('backend/balance.json')),JSON.parse(read('balance.json')))
console.log('Kern SDK, native Servermodule und Spielwerte geprüft.')
