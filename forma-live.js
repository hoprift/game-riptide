// Development-only client of Forma Live Sync (loaded by forma-map.js when the page has ?forma-live).
// ?forma-live uses dev.live from forma.config.json (default http://127.0.0.1:5199, `npm run live` in Forma);
// ?forma-live=http://127.0.0.1:5180 points at the Forma Studio dev server instead. Watch a map in Forma with
// {"op":"game_watch","a":{"map":"momiji","on":true}}.
import config from './forma.config.json'

export function subscribe(map,reload){
  const given=new URLSearchParams(location.search).get('forma-live')
  const origin=(given||config.dev?.live||'http://127.0.0.1:5199').replace(/\/$/,'')
  const project=config.projectId
  const events=new EventSource(origin+'/api/forma-live/events?project='+encodeURIComponent(project))
  let signature
  events.onmessage=e=>{
    const msg=JSON.parse(e.data)
    if(msg.type!=='world'||msg.map!==map||msg.signature===signature)return
    signature=msg.signature
    console.info('Forma Live Sync: '+map+' r'+msg.revision+' ('+msg.changed.length+' files)')
    reload(origin+'/api/forma-live/'+project+'/'+map+'/')
  }
  return ()=>events.close()
}
