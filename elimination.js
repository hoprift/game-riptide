import {fallCamera} from './forma-media/fall.js'
import './elimination.css'

export function createElimination(){
  const veil=document.createElement('div')
  veil.id='elimination'
  veil.hidden=true
  veil.setAttribute('role','status')
  veil.innerHTML='<div><small>Eliminiert von</small><strong></strong></div>'
  document.body.append(veil)
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  let start=0,timer
  function reset(){
    clearTimeout(timer)
    veil.hidden=true
    document.body.classList.remove('eliminated','finishing')
  }
  function finish(state){
    reset()
    const loser=!state.won&&state.mode==='1v1'
    document.body.classList.add('finishing')
    if(loser){
      start=performance.now()
      veil.querySelector('strong').textContent=state.players.find(p=>p.id===state.winner)?.name??'Gegner'
      veil.hidden=false
      document.body.classList.add('eliminated')
    }
    // Leave the play visible for the last impact, then make the result actionable.
    timer=setTimeout(()=>{
      document.body.classList.remove('finishing')
      veil.hidden=true
      if(state.phase==='finished')document.querySelector('#duel-rematch').focus({preventScroll:true})
    },loser?1850:1100)
  }
  const apply=(camera,floor)=>fallCamera(camera,floor,start,reduced)
  return {finish,reset,apply,get down(){return document.body.classList.contains('eliminated')}}
}
