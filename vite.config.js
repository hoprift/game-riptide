import {defineConfig} from 'vite'

const proxy={'/party-ws':{target:'ws://127.0.0.1:8790',ws:true}}
export default defineConfig({
  server:{proxy,watch:{ignored:['**/backend/target/**','**/progress/**','**/public/live/*.jpg']}},
  preview:{proxy}
})
