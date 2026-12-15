import {build} from '../../agent-threejs-os/model'
import {runScript} from '../../agent-threejs-os/src/agents/script'
import {geometryAudit} from '../../agent-threejs-os/src/quality/checks'
import fs from 'node:fs'
for(const key of ['gate','wall','light','hall','shrine']){
const {asset}=runScript(undefined,JSON.parse(fs.readFileSync('progress/momiji-'+key+'.json','utf8')).script)
const r=geometryAudit(build(asset)).findings.find(x=>x.id==='zfighting')
console.log(key,r.value,r.parts)
}
