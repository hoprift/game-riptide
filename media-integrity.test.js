import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync,readdirSync,statSync} from 'node:fs'

// Offline verification of the committed Forma exports. The sync tool also checks
// the previous revision against the authoritative library before replacing it.
for(const folder of ['forma-media','forma-motion']){
  test(folder+' matches its pinned Forma export',()=>{
    const root=new URL('./'+folder+'/',import.meta.url)
    const manifest=JSON.parse(readFileSync(new URL('forma-pack.json',root),'utf8'))
    assert.equal(manifest.format,'forma.media-pack/1')
    assert.ok(Object.keys(manifest.files).length)
    const files=readdirSync(root,{recursive:true}).map(file=>file.replaceAll('\\','/'))
      .filter(file=>file!=='forma-pack.json'&&statSync(new URL(file,root)).isFile())
    assert.deepEqual(files.sort(),Object.keys(manifest.files).sort())
    for(const file of files){
      const bytes=readFileSync(new URL(file,root))
      assert.equal(createHash('sha256').update(bytes).digest('hex'),manifest.files[file],manifest.key+'/'+file)
    }
  })
}
