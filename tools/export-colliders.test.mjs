import test from 'node:test'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'

test('the duel server snapshot matches both pinned Forma maps loaded by the client',()=>{
  execFileSync(process.execPath,[fileURLToPath(new URL('./export-colliders.mjs',import.meta.url)),'--check'],{timeout:30000})
})
