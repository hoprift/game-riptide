import {MathUtils} from 'three'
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
  function apply(camera,floor){
    const t=MathUtils.clamp((performance.now()-start)/760,0,1)
    if(reduced.matches)return
    const fall=MathUtils.smoothstep(t,0,1)
    camera.position.y=MathUtils.lerp(camera.position.y,floor+.29,fall)
    camera.rotation.z-=1.19*fall
    camera.rotation.x=MathUtils.lerp(camera.rotation.x,.065,fall)
  }
  return {finish,reset,apply,get down(){return document.body.classList.contains('eliminated')}}
}
