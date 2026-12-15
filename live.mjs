import http from 'node:http'
import fs from 'node:fs'
const log='progress/log.json'
const history=fs.existsSync(log)?JSON.parse(fs.readFileSync(log)):[]
function scan(){
 for(const file of fs.readdirSync('progress').filter(f=>f.endsWith('.txt'))){
  const name=file.slice(0,-4), path='progress/'+file,msg=fs.readFileSync(path,'utf8').trim()
  if(msg&&history.findLast(h=>h.name===name)?.msg!==msg){
    history.push({name,msg,time:fs.statSync(path).mtimeMs})
    fs.writeFileSync(log,JSON.stringify(history))
  }
 }
}
scan();setInterval(scan,1500)
http.createServer((req,res)=>{
 const path=req.url.split('?')[0]
 res.setHeader('Cache-Control','no-store')
 if(path==='/data')return res.end(JSON.stringify({history,media:fs.readdirSync('public/live').filter(x=>/\.(jpg|webm)$/.test(x)).sort().reverse(),audio:fs.existsSync('progress/audio.wav')}))
 const file=path==='/'?'live.html':path==='/audio.wav'?'progress/audio.wav':/^\/[\w-]+\.(jpg|webm)$/.test(path)?'public/live'+path:null
 if(!file||!fs.existsSync(file)){res.writeHead(404);return res.end()}
 res.setHeader('Content-Type',({html:'text/html; charset=utf-8',wav:'audio/wav',jpg:'image/jpeg',webm:'video/webm'})[file.split('.').pop()])
 const size=fs.statSync(file).size
 const range=/^bytes=(\d+)-(\d*)$/.exec(req.headers.range||'')
 const start=range?Number(range[1]):0
 const end=range?.[2]?Math.min(size-1,Number(range[2])):size-1
 if(start>end){res.writeHead(416,{'Content-Range':'bytes */'+size});return res.end()}
 res.setHeader('Accept-Ranges','bytes')
 res.setHeader('Content-Length',end-start+1)
 if(range){res.statusCode=206;res.setHeader('Content-Range',`bytes ${start}-${end}/${size}`)}
 const stream=fs.createReadStream(file,{start,end})
 res.on('close',()=>stream.destroy())
 stream.on('error',()=>res.destroy()).pipe(res)
}).listen(4180,'127.0.0.1')
