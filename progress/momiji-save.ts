import fs from 'node:fs'
import {call} from '../../agent-threejs-os/src/agents/ops'
const dir=process.cwd()+'/progress/'
process.chdir('../agent-threejs-os')
const report=dir+'momiji-audit.json'
const receipts=fs.existsSync(report)?JSON.parse(fs.readFileSync(report,'utf8')):{}
for(const f of fs.readdirSync(dir).filter(x=>/^momiji-[a-z]+\.json$/.test(x)&&x!=='momiji-audit.json')){
 const draft=JSON.parse(fs.readFileSync(dir+f,'utf8'))
 const prev=receipts[draft.s]
 if(!draft.script||prev&&prev.status!=='warning')continue
 const out=await call('model',prev?{...draft,from:prev.rev[0]+'@'+prev.rev[1],save:{expectedRevision:prev.rev[1]}}:{...draft,save:{asNew:true,alias:draft.s,tags:['sh-momiji']}})
 console.log(draft.s,out.saved,out.status)
 receipts[draft.s]={rev:out.saved,status:out.status,lods:out.lods,issues:out.issues}
 fs.writeFileSync(report,JSON.stringify(receipts,null,2))
}
const ids=Object.values(receipts).map(({rev})=>rev[0]+'@'+rev[1])
const audit=await call('assets_check',{ids})
fs.writeFileSync(dir+'momiji-checks.json',JSON.stringify(audit,null,2))
