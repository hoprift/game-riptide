// The server sends actual damage including shield loss, capped at remaining HP.
export function createDamageLog(){
  let dealt=0,received=0,killer=null
  function hit({by,target,damage,killed},you){
    if(by===you)dealt+=damage
    if(target===you){
      received+=damage
      if(killed)killer=by
    }
  }
  function report({players,you,phase,mode,round}){
    const me=players.find(p=>p.id===you)
    const ended=phase==='break'||phase==='finished'
    if(!ended&&!(phase==='live'&&me.hp===0))return null
    const rivals=players.filter(p=>p.id!==you&&(mode!=='2v2'||p.team!==me.team))
    // A resumed connection may have missed hit events while offline.
    return {dealt:me.dealt??dealt,received:me.received??received,round,
      killer:rivals.find(p=>p.id===(me.killer??killer))?.name,
      survivors:ended?rivals.filter(p=>p.hp>0).map(({name,hp,shield})=>({name,hp,shield})):[]}
  }
  return {hit,report}
}

export function createRecap(hud){
  const card=document.createElement('section')
  card.id='death-recap'
  card.setAttribute('aria-label','Rundenstatistik')
  card.hidden=true
  card.innerHTML=`
    <div class="summary-label"></div>
    <div class="summary-damage">
      <div><b></b>Schaden verteilt</div>
      <div><b></b>Schaden erlitten</div>
    </div>
    <div class="summary-rivals"></div>`
  hud.append(card)
  const [outgoing,incoming]=card.querySelectorAll('b')
  const label=card.firstElementChild,rivals=card.lastElementChild
  let log=createDamageLog(),previous=null
  function reset(){
    log=createDamageLog()
    previous=null
    card.hidden=true
    showReplay(null)
  }
  function update(state){
    if(state.phase==='lobby')return reset()
    if(state.phase==='countdown'||state.phase==='live'){
      if(previous?.round!==state.round||previous?.phase==='finished'){
        log=createDamageLog()
        showReplay(null)
      }
    }
    const last=previous
    previous=state
    // Keep the previous round visible during the next countdown.
    if(state.phase==='countdown'){
      if(last?.phase==='finished'||last?.phase==='lobby')card.hidden=true
      return
    }
    const report=log.report(state)
    card.hidden=!report
    if(!report)return
    label.textContent=report.killer?'Eliminiert von '+report.killer:'Runde '+report.round
    outgoing.textContent=report.dealt
    incoming.textContent=report.received
    rivals.replaceChildren(...report.survivors.map(p=>{
      const row=document.createElement('div')
      const name=document.createElement('span'),health=document.createElement('b'),shield=document.createElement('b')
      name.textContent=p.name
      health.textContent=p.hp+' HP'
      shield.textContent=(p.shield??0)+' Schild'
      row.append(name,health,shield)
      return row
    }))
  }
  return {update,reset,hit:(data,you)=>log.hit(data,you)}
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