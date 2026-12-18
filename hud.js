import './hud.css'
import {catalog} from './gameplay.js'
import {drawCrosshair} from './settings.js'

const wave = '<path d="M1 17Q6 4 16 6Q10 7 11 12Q12 17 21 11Q16 20 9 16Q5 14 1 17ZM1 20Q5 16 10 18T23 14Q18 23 10 20Q6 18 1 20Z"/>'
const skull = '<path fill-rule="evenodd" d="M3 6L8 2H16L21 6V15L17 17V21H14V18H13V21H11V18H10V21H7V17L3 15ZM6 9L11 11V13L8 14L6 13ZM18 9L13 11V13L16 14L18 13Z"/>'
const icon = path => '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">' + path + '</svg>'

export function createHUD() {
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  const panel = document.createElement('div')
  panel.id = 'rt-hud'
  panel.innerHTML = `
    <div class="rt-scope" hidden aria-hidden="true">
      <svg viewBox="-300 -300 600 600" fill="none" stroke="#080f17">
        <path stroke-width="1.6" d="M-300 0H-6M6 0H300M0 -300V-6M0 6V300"/>
        <path stroke-width="7" d="M-300 0H-155M155 0H300M0 155V300"/>
        ${[0,90,180,270].map(angle=>`<g transform="rotate(${angle})">
          <path stroke-width="2" d="M25 -4v8M50 -8v16M75 -4v8M100 -8v16M125 -4v8"/>
          <path stroke="#bcebe7" opacity=".45" d="M264 -116A288 288 0 0 1 286 -34"/>
        </g>`).join('')}
        <circle r="3" fill="#ff684e" stroke-width="1.2"/>
      </svg>
    </div>
    <div class="rt-location"><div>${icon(wave)}</div>
      <span>CALA SOL<small data-zone>ALTSTADT</small></span>
    </div>
    <div class="rt-score">${icon(skull)} <b data-count>00</b> <small>ELIMS</small></div>
    <div class="rt-discs" hidden><span>◎</span> <b data-discs>0</b> <small>TREFFER</small></div>
    <div class="rt-bull" hidden></div>
    <div class="rt-reticle"></div>
    <div class="rt-blocked" role="img" aria-label="Schussweg blockiert" hidden></div>
    <div class="rt-metrics"><span class="rt-fps" hidden></span><span id="duel-ping" hidden></span></div>
    <div class="rt-hit"><i></i><i></i><i></i><i></i>
      <span class="rt-burst" aria-hidden="true"></span>
      <span class="rt-kill-wave" aria-hidden="true"></span>
      <svg viewBox="0 0 24 12" fill="currentColor"><path d="M1 2l6 4 5-6 5 6 6-4-3 9H4Z"/></svg>
    </div>
    <div class="rt-reward">
      <div class="rt-medal"><span aria-hidden="true"></span>${icon(skull)}</div>
      <div><strong>ELIMINIERT</strong><small data-reason></small></div>
      <span class="rt-chain" hidden></span>
    </div>
    <div class="rt-stock" aria-label="Ausrüstung">
      ${'<div class="rt-slot"><span role="img"></span></div>'.repeat(2)}
      <div class="rt-slot rt-knife"><span role="img"></span></div>
    </div>`
  document.body.append(panel)
  const get = selector => panel.querySelector(selector)
  const fields = Object.fromEntries(['count','reason','zone','discs'].map(
    key => [key,get('[data-'+key+']')]
  ))
  const slots = [...panel.querySelectorAll('.rt-slot')]
  const ammo=document.createElement('b')
  ammo.className='rt-ammo'
  const reticle = get('.rt-reticle'), marker = get('.rt-hit'), reward = get('.rt-reward')
  function set(key,value) {
    if (fields[key].textContent !== value) fields[key].textContent = value
  }
  const counter=get('.rt-fps'), warning=get('.rt-blocked')
  function configure({variants,crosshair,fps,ping,hudScale},loadout){
    panel.style.setProperty('--hud-scale',hudScale)
    counter.hidden=!fps
    get('#duel-ping').hidden=!ping
    drawCrosshair(reticle,crosshair)
    slots.forEach((slot,position)=>{
      const i=loadout.modelAt(position)
      slot.querySelector("span").setAttribute("aria-label",catalog[i].name)
      if(catalog[i].melee)return
      slot.classList.toggle("rt-short",i===0||i===9||i===11)
      slot.style.setProperty('--profile','url("/live/look-'+i+'-'+variants[i]+'.png")')
    })
  }
  const score=get('.rt-discs'),bull=get('.rt-bull')
  const scope=get('.rt-scope')
  function update({loadout,kills,spread,fps,dx,dy,blocked,zone,discHits,scoped=false}) {
    if(scope.hidden===scoped){
      scope.hidden=!scoped
      reticle.hidden=scoped
    }
    if(scoped)scope.style.translate=dx.toFixed(2)+'px '+dy.toFixed(2)+'px'
    set('zone',zone)
    set('discs',String(discHits))
    score.hidden=zone!=='GALERIE'&&!discHits
    const {slot:index,reload}=loadout
    if(!counter.hidden)counter.textContent=fps+' FPS'
    reticle.classList.toggle('rt-reloading',Boolean(reload))
    set('count',String(kills).padStart(2,'0'))
    slots.forEach((slot,i)=>{
      slot.classList.toggle('rt-active',index===i)
    })
    if(loadout.max>0){
      const current=slots[index]
      if(ammo.parentNode!==current)current.prepend(ammo)
      const count=loadout.ammo+'/'+loadout.max
      if(ammo.textContent!==count)ammo.textContent=count
    }else if(ammo.parentNode)ammo.remove()
    warning.hidden=!blocked
    reticle.classList.toggle('rt-obstructed',blocked)
    warning.style.translate=reticle.style.translate=marker.style.translate=dx.toFixed(2)+'px '+dy.toFixed(2)+'px'
    reticle.style.setProperty('--spread',spread.toFixed(1)+'px')
  }
  const short = {duration:185,easing:'ease-out'}
  function shot() {
    if(reduced.matches)return
    reticle.animate([{transform:'scale(1.48)'},{transform:'scale(1)'}],short)
  }
  const burst=get('.rt-burst'),killWave=get('.rt-kill-wave'),echo=get('.rt-medal span'),medal=get('.rt-medal svg')
  // Keep the hold and fade even when players opt out of movement.
  function show(el,frames,duration){
    return el.animate(reduced.matches?frames.map(({opacity,offset})=>({opacity,offset})):frames,{duration})
  }
  const chain=get('.rt-chain')
  let markerAnimation,lastKill=-Infinity,streak=0,priority=0,lastHit=-Infinity
  function resetFeedback(){
    lastKill=lastHit=-Infinity
    streak=priority=0
    for(const el of [marker,reward,bull,fields.count])el.getAnimations({subtree:true}).forEach(a=>a.cancel())
  }
  function hit(killed,head,reason='HOLOGRAMM') {
    const now=performance.now()
    const rank=Number(killed)*2+Number(head)
    // Keep the strongest confirmation when multiple contacts arrive together.
    if(rank>=priority||now-lastHit>95){
      priority=rank
      lastHit=now
      marker.classList.toggle('rt-critical',head)
      marker.classList.toggle('rt-final',killed)
      killWave.getAnimations().forEach(a=>a.cancel())
      if(killed&&!reduced.matches){
        killWave.animate([
          {opacity:0,scale:'.58'},
          {opacity:.94,scale:'.86',offset:.17},
          {opacity:.48,scale:'1.22',offset:.48},
          {opacity:0,scale:'1.58'}
        ],{duration:285,easing:'ease-out'})
      }
      markerAnimation?.cancel()
      markerAnimation=show(marker,[
        {opacity:1,transform:'scale(1.42)'},
        {opacity:1,transform:'scale(.91)',offset:.18},
        {opacity:1,transform:'scale(1)',offset:.36},
        {opacity:0,transform:'scale(1.13)'}
      ],killed?410:head?310:205)
      if(!reduced.matches&&(killed||head)){
        burst.getAnimations().forEach(a=>a.cancel())
        burst.animate([
          {opacity:0,scale:'.52'},
          {opacity:1,scale:'.87',offset:.27},
          {opacity:0,scale:killed?'1.55':'1.12'}
        ],{duration:killed?350:215})
      }
    }
    if (!killed) return
    streak=now-lastKill<3500?streak+1:1
    lastKill=now
    chain.hidden=streak<2
    if(streak>1)chain.textContent='×'+streak
    reward.classList.toggle('rt-critical',head)
    set('reason',head?'KOPFTREFFER':reason)
    bull.getAnimations().forEach(a=>a.cancel())
    reward.getAnimations({subtree:true}).forEach(animation=>animation.cancel())
    show(reward,[
      {opacity:0,transform:'scale(.88) translateY(10px)'},
      {opacity:1,transform:'scale(1.05)',offset:.08},
      {opacity:1,transform:'scale(1)',offset:.14},
      {opacity:1,transform:'scale(1)',offset:.78},
      {opacity:0,transform:'translateY(-18px)'}
    ],1200)
    if(reduced.matches)return streak
    echo.animate([{opacity:1,scale:'.96'},{opacity:0,scale:'1.85'}],{duration:395,easing:'ease-out'})
    if(streak>1)chain.animate([{scale:'1.7',rotate:'-9deg'},{scale:'1',rotate:'0deg'}],{duration:290,easing:'ease-out'})
    medal.animate([{transform:'rotate(-30deg) scale(1.6)'},{transform:'none'}],short)
    fields.count.animate([{transform:'scale(1.7)',color:'var(--orange)'},{transform:'none'}],{duration:350,easing:'ease-out'})
    return streak
  }
  function discHit(distance,center){
    hit(false,false)
    reward.getAnimations({subtree:true}).forEach(a=>a.cancel())
    bull.textContent=(center?'VOLLTREFFER':'TREFFER')+'  ·  '+Math.round(distance)+' m'
    bull.hidden=false
    bull.getAnimations().forEach(a=>a.cancel())
    show(bull,[{opacity:1,translate:'0 6px'},{opacity:1,translate:'0 0',offset:.65},{opacity:0,translate:'0 -6px'}],1100)
  }
  function flyby({angle,strength}){
    const streak=document.createElement('i')
    streak.className='rt-flyby'
    streak.style.rotate=angle+'rad'
    const edge=Math.min(innerWidth/Math.abs(Math.cos(angle)),innerHeight/Math.abs(Math.sin(angle)))/2
    streak.style.width=edge*.51+'px'
    panel.append(streak)
    const peak=.42+.58*strength
    const animation=show(streak,[
      {opacity:0,transform:'translateX(26%) scaleX(.24)'},
      {opacity:peak,offset:.24,transform:'translateX(57%) scaleX(.86)'},
      {opacity:peak*.8,offset:.52,transform:'translateX(104%)'},
      {opacity:0,transform:'translateX(178%) scaleX(.55)'}
    ],175)
    animation.onfinish=()=>streak.remove()
  }
  return {update,hit,shot,flyby,configure,discHit,resetFeedback}
}
