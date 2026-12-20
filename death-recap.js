import {createRecap as mountRecap} from './vendor/hoprift-sdk/game.js'
export {createDamageLog} from './vendor/hoprift-sdk/game.js'

export function createRecap(hud){
  return mountRecap(hud,showReplay)
}

export function showReplay(view){
  const banner=document.getElementById('duel-view')
  if(!banner)return
  if(!view){
    if(banner.hidden)return
    banner.hidden=true
    document.body.classList.remove('watching')
    if(!document.body.classList.contains('finishing')&&document.querySelector('#duel-hud.pt-finished:not([hidden])')){
      document.getElementById('duel-rematch').focus({preventScroll:true})
    }
    return
  }
  const killcam=view.mode==='killcam'
  if(banner.hidden||banner.dataset.mode!==view.mode||banner.dataset.id!==String(view.id)){
    document.body.classList.add('watching')
    banner.hidden=false
    banner.dataset.mode=view.mode
    banner.dataset.id=view.id
    banner.querySelector('span').textContent=killcam?'Killcam':'Zuschauen'
    banner.querySelector('b').textContent=view.name
    const hint=banner.querySelector('small')
    hint.hidden=!killcam&&!banner.closest('#duel-hud').classList.contains('pt-cycle')
    hint.textContent=killcam?'Leertaste · Überspringen':'Leertaste · Wechseln'
  }
  if(killcam)banner.style.setProperty('--played',String(view.progress??0))
}