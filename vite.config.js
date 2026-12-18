import {readFileSync, readdirSync} from 'node:fs'
import {resolve,dirname} from 'node:path'
import {createHash} from 'node:crypto'
import {defineConfig} from 'vite'

const runtimes=new Map()
const proxy={'/party-ws':{target:'ws://127.0.0.1:8790',ws:true}}
export default defineConfig({
  plugins:[{
    name:'forma-identical-runtimes',
    apply:'build',
    enforce:'pre',
    resolveId(source,importer){
      if(!importer||!/^\.\/public\/worlds\/[\w-]+\/forma-world\.js$/.test(source))return
      const dir=dirname(resolve(dirname(importer),source))
      const names=readdirSync(dir).filter(n=>n.endsWith('.js')).sort()
      const digest=createHash('sha256')
      for(const name of names){
        const path=resolve(dir,name)
        this.addWatchFile(path)
        digest.update(name).update(createHash('sha256').update(readFileSync(path)).digest())
      }
      const key=digest.digest('hex')
      if(!runtimes.has(key))runtimes.set(key,resolve(dir,'forma-world.js'))
      return runtimes.get(key)
    },
    buildStart(){runtimes.clear()}
  }],
  server:{proxy,watch:{ignored:['**/backend/target/**','**/progress/**','**/public/live/*.jpg']}},
  preview:{proxy}
})
