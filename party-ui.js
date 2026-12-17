import './party-ui.css'
import {catalog} from './gameplay.js'

const $=id=>document.getElementById(id)
const icon=path=>'<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+path+'"/></svg>'
const map='<div class="pt-map"><small class="ui-label">Frostwerk + Momiji</small><strong class="ui-title">1 gegen 1</strong></div>'
const clean=code=>code.toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,6)

// Clockwise bearing in the local player's view. Refresh the same arc on repeated hits.
function flash(element,duration,hold){
  for(const a of element.getAnimations())a.cancel()
  element.animate([{opacity:1},{opacity:1,offset:hold},{opacity:0}],{duration,easing:'ease-out'})
}

export function showDamage(angle,{damage,shieldDamage,shieldBroken}={}){
  const arc=$('duel-impact')
  if(!Number.isFinite(angle)||!arc||$('duel-hud').hidden)return
  $('duel-hud').classList.toggle('pt-shield-hit',shieldDamage>0&&shieldDamage===damage)
  arc.style.rotate=angle+'rad'
  flash(arc,780,.5)
  flash($('duel-flash'),shieldBroken?620:450,.22)
  if(shieldBroken)flash($('duel-break'),1250,.72)
}

function resetDamage(){
  for(const id of ['duel-impact','duel-flash','duel-break']){
    for(const a of $(id).getAnimations())a.cancel()
  }
  $('duel-hud').classList.remove('pt-low','pt-shield-hit')
}

export function createPartyUI({send,leave,equipment}){
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  const lobby=$('lobby')
  document.body.insertAdjacentHTML('beforeend',`
    <dialog class="ui-panel" id="party-entry" aria-labelledby="party-title">
      <header class="ui-dialog-header">
        <h2 class="ui-title" id="party-title">Party</h2>
        <button id="party-close" class="ui-button ui-ghost ui-icon" aria-label="Schließen">${icon('M6 6l12 12M6 18L18 6')}</button>
      </header>
      <div class="pt-fields">
        ${map}
        <label>Spielername<input id="party-name" maxlength="16" placeholder="Dein Name" autocomplete="nickname" autofocus></label>
        <label>Testpasswort<input id="party-access" type="password" maxlength="128" placeholder="Nur für geschlossene Tests" autocomplete="off"></label>
        <label>Party-Code<input id="party-code" placeholder="Optional" autocomplete="off" spellcheck="false"></label>
        <div id="party-status" role="status"></div>
      </div>
      <footer class="ui-dialog-footer">
        <button id="party-create" class="ui-button ui-primary">Erstellen</button>
        <button id="party-join" class="ui-button ui-secondary">Beitreten</button>
      </footer>
    </dialog>
    <div id="duel-hud" hidden>
      <div id="duel-flash" aria-hidden="true"></div>
      <svg id="duel-impact" viewBox="0 0 200 200" aria-hidden="true">
        <path d="M30 43 Q100 -20 170 43 Q100 10 30 43Z" fill="currentColor" stroke="#132238" stroke-width=".8"/>
        <path d="M89 18 L100 5 L111 18Z" fill="#fff6e9"/>
      </svg>
      <div class="duel-score">
        <span id="duel-you"></span><b id="duel-left"></b>
        <small>VS</small>
        <b id="duel-right"></b><span id="duel-other"></span>
      </div>
      <div class="duel-health">
        <small id="duel-break" class="ui-label">Schild gebrochen</small>
        <div class="duel-shield" role="group" aria-label="Schild">
          ${icon('M12 2 3 6v5q0 7 9 11 9-4 9-11V6Z')}<b id="duel-shield"></b><div><i id="duel-shield-bar"></i></div>
        </div>
        <div role="group" aria-label="Leben">
          ${icon('M9 3h6v6h6v6h-6v6H9v-6H3V9h6Z')}<b id="duel-hp"></b><div><i id="duel-bar"></i></div>
        </div>
      </div>
      <div id="duel-result">
        <strong class="ui-title" id="duel-outcome" role="status"></strong>
        <small class="ui-label" id="duel-caption"></small>
        <div id="duel-replay" hidden>
          <div id="duel-consent" role="status"></div>
          <div class="duel-actions">
            <button id="duel-return" class="ui-button ui-secondary">Zur Party</button>
            <button id="duel-rematch" class="ui-button ui-primary" aria-pressed="false">Revanche</button>
          </div>
        </div>
      </div>
    </div>`)
  lobby.insertAdjacentHTML('beforeend',`
    <section id="party-room" class="ui-panel" aria-label="Party" hidden>
      <div class="pt-share">
        <div><small class="ui-label">Party-Code</small><b id="party-invite"></b></div>
        <button id="party-copy" class="ui-button ui-secondary">${icon('M10 14a5 5 0 0 0 7 0l4-4a5 5 0 0 0-7-7l-2 2M14 10a5 5 0 0 0-7 0l-4 4a5 5 0 0 0 7 7l2-2')}Link kopieren</button>
      </div>
      <input id="party-link" aria-label="Einladungslink" readonly hidden>
      <div class="pt-maps" role="group" aria-label="Karte">
        <button class="pt-map" data-arena="frostwerk">Frostwerk</button>
        <button class="pt-map" data-arena="momiji">Momiji</button>
        <button class="pt-map" data-arena="random">${icon('M3 6h3c4 0 7 12 11 12h4m-3-3 3 3-3 3M3 18h3c2 0 3-2 4-4m4-6c1-1 2-2 3-2h4m-3-3 3 3-3 3')}Zufall</button>
      </div>
      <button id="party-layout" class="ui-button ui-secondary">Waffenlayout <span></span>${icon('m9 6 6 6-6 6')}</button>
      <div class="pt-goal pt-camera" role="group" aria-label="Perspektive für beide Spieler">
        <button data-camera="first">First Person</button>
        <button data-camera="third">Third Person</button>
      </div>
      <div class="pt-goal">Siege zum Gewinn
        ${[2,3,5].map(goal=>'<button data-goal="'+goal+'">'+goal+'</button>').join('')}
      </div>
      <div id="party-players"></div>
      <div id="party-note" role="status"></div>
      <div class="pt-tools"><button id="party-leave" class="ui-button ui-ghost">${icon('M10 3H4v18h6M10 12h11m-5-5 5 5-5 5')}Party verlassen</button><small id="party-ping"></small></div>
    </section>
    <div id="party-actions" hidden>
      <button id="party-ready" class="ui-button ui-primary">Bereit melden</button>
      <button id="party-start" class="ui-button ui-primary">Starten</button>
    </div>`)
  const dialog=$('party-entry'),name=$('party-name'),code=$('party-code')
  const ready=$('party-ready'),start=$('party-start'),join=$('party-join'),create=$('party-create')
  const room=$('party-room'),hud=$('duel-hud'),note=$('party-note'),status=$('party-status')
  let state=null,pending=false,copyTimer
  function url(value){
    const u=new URL(location.href)
    if(value)u.searchParams.set('party',value)
    else u.searchParams.delete('party')
    history.replaceState(history.state,'',u)
  }
  function entry(){
    code.value=clean(code.value)
    create.disabled=join.disabled=pending
    for(const button of [create,join]){
      const primary=button===join?!!code.value:!code.value
      button.classList.toggle('ui-primary',primary)
      button.classList.toggle('ui-secondary',!primary)
    }
    status.textContent=pending?'Verbindung wird hergestellt …':code.value?'Mit deinem Namen der Party beitreten.':'Erstelle eine Party oder gib einen Einladungscode ein.'
  }
  function open(invitation=''){
    try{name.value=localStorage.getItem('riptide.name')||''}catch{}
    code.value=invitation
    entry()
    dialog.showModal()
  }
  function close(){
    dialog.close()
    leave()
  }
  function connect(type){
    if(pending)return
    if(!name.value.trim()){status.textContent='Gib deinen Spielernamen ein.';name.focus();return}
    if(type==='join'&&code.value.length!==6){status.textContent='Der Party-Code hat sechs Zeichen.';code.focus();return}
    try{localStorage.setItem('riptide.name',name.value.trim())}catch{}
    pending=true
    entry()
    send({type,name:name.value.trim(),...(type==='join'?{code:code.value}:{})},$('party-access').value)
    $('party-access').value=''
  }
  $('party').onclick=()=>open()
  $('party-close').onclick=close
  dialog.oncancel=e=>{e.preventDefault();close()}
  dialog.onkeydown=e=>{
    if(e.key==='Enter'&&e.target.tagName==='INPUT'){
      e.preventDefault()
      connect(code.value?'join':'create')
    }
  }
  code.oninput=()=>{
    try{code.value=new URL(code.value).searchParams.get('party')||''}catch{}
    entry()
  }
  create.onclick=()=>connect('create')
  join.onclick=()=>connect('join')
  $('party-leave').onclick=()=>leave()
  $('party-layout').onclick=()=>equipment.showParty(state,send)
  for(const button of room.querySelectorAll('[data-camera]')){
    button.onclick=()=>{
      const third=button.dataset.camera==='third'
      if(third!==state.third)send({type:'camera',third})
    }
  }
  for(const button of room.querySelectorAll('[data-arena]')){
    button.onclick=()=>{if(button.dataset.arena!==state.choice)send({type:'map',map:button.dataset.arena})}
  }
  for(const button of room.querySelectorAll('[data-goal]')){
    button.onclick=()=>{if(+button.dataset.goal!==state.goal)send({type:'plan',goal:+button.dataset.goal})}
  }
  ready.onclick=()=>send({type:'ready',ready:ready.getAttribute('aria-pressed')!=='true'})
  start.onclick=()=>send({type:'start'})
  const rematch=$('duel-rematch')
  rematch.onclick=()=>{
    if(state?.phase==='finished')send({type:'rematch',ready:rematch.getAttribute('aria-pressed')!=='true'})
  }
  $('duel-return').onclick=()=>{
    if(state?.phase==='finished')send({type:'return'})
  }
  const copy=$('party-copy'),link=$('party-link')
  copy.onclick=async()=>{
    try{
      await navigator.clipboard.writeText(location.href)
      copy.lastChild.textContent='Kopiert'
      clearTimeout(copyTimer)
      copyTimer=setTimeout(()=>copy.lastChild.textContent='Link kopieren',1800)
    }catch{
      link.value=location.href
      link.hidden=false
      link.select()
      note.textContent='Einladungslink markiert. Jetzt kopieren.'
    }
  }
  link.onclick=()=>link.select()

  function showRoom(me,other){
    const host=state.host===me.id
    const both=!!other&&other.connected!==false&&me.ready&&other.ready
    lobby.dataset.partySize=String(state.players.length)
    $('party-layout').querySelector('span').textContent=state.free?'Freier Kauf':state.loadout.map(i=>catalog[i].name).join(' + ')
    equipment.syncParty(state)
    for(const button of room.querySelectorAll('[data-camera]')){
      button.setAttribute('aria-pressed',String((button.dataset.camera==='third')===!!state.third))
      button.disabled=!host
    }
    $('party-invite').textContent=state.code
    for(const button of room.querySelectorAll('[data-arena]')){
      button.setAttribute('aria-pressed',String(button.dataset.arena===(state.choice??state.map)))
      button.disabled=!host
    }
    for(const b of room.querySelectorAll('[data-goal]')){
      b.setAttribute('aria-pressed',String(+b.dataset.goal===state.goal))
      b.disabled=!host
    }
    $('party-players').replaceChildren(...[me,other].map((p,i)=>{
      const row=document.createElement('div')
      const label=document.createElement('strong'),badge=document.createElement('small')
      label.textContent=p?(p.id===state.host?'★ ':'')+p.name+(i?'':' (Du)'):'Freier Platz'
      badge.textContent=p?(p.connected===false?'Verbindung verloren':p.ready?'Bereit':'Nicht bereit'):'1 / 2'
      if(p?.connected!==false&&p?.ready)badge.className='pt-check'
      row.append(label,badge)
      return row
    }))
    note.textContent=other?.connected===false?'Warte auf Wiederverbindung …':!other?'Teile deinen Link oder Party-Code.':both?(host?'Beide bereit. Starte das Duell!':'Warte auf den Start durch den Host.'):me.ready?'Warte auf deinen Gegner.':'Melde dich bereit für das Duell.'
    ready.setAttribute('aria-pressed',String(me.ready))
    ready.textContent=me.ready?'✓ Bereit':'Bereit melden'
    ready.title=me.ready?'Bereit zurücknehmen':'Bereit melden'
    ready.classList.toggle('ui-secondary',me.ready)
    ready.classList.toggle('ui-primary',!me.ready)
    start.hidden=!host
    start.disabled=!both
  }
  function tick(element,value,animate){
    if(element.textContent===String(value))return
    element.textContent=value
    if(!animate||reduced.matches)return
    element.getAnimations().forEach(a=>a.cancel())
    element.animate([{scale:'1.2'},{scale:'.96',offset:.65},{scale:'1'}],{duration:245,easing:'ease-out'})
  }
  function showMatch(me,other){
    const {phase,winner,remaining}=state
    $('duel-you').textContent=me.name
    $('duel-other').textContent=other.connected===false?'Verbindung verloren':other.name
    tick($('duel-left'),me.score,phase!=='countdown')
    tick($('duel-right'),other.score,phase!=='countdown')
    const hp=Math.max(0,Math.min(100,me.hp))
    const shield=Math.max(0,Math.min(100,me.shield??0))
    tick($('duel-hp'),hp,phase==='live')
    tick($('duel-shield'),shield,phase==='live')
    hud.style.setProperty('--hp-width',hp+'%')
    hud.style.setProperty('--shield-width',shield+'%')
    const color=hp>=55
      ? 'color-mix(in srgb, var(--ui-mint) '+(hp-55)*100/45+'%, #ffbf5b)'
      : 'color-mix(in srgb, #ffbf5b '+Math.max(0,hp-30)*4+'%, #ff383e)'
    hud.style.setProperty('--health',color)
    hud.classList.toggle('pt-low',phase==='live'&&hp<=30&&hp>0)
    const result=$('duel-result'),end=phase==='finished'
    hud.classList.toggle('pt-finished',end)
    result.classList.toggle('pt-countdown',phase==='countdown')
    $('duel-replay').hidden=!end
    result.hidden=phase==='live'
    if(result.hidden)return
    const count=Math.ceil(remaining/1000)
    const win=winner===me.id
    result.classList.toggle('pt-win',win)
    tick($('duel-outcome'),phase==='countdown'?count:end?(win?'Sieg':'Niederlage'):(win?'Rundensieg':'Runde verloren'),phase==='countdown')
    const level=state.map==='momiji'?'Momiji':'Frostwerk'
    $('duel-caption').hidden=phase==='countdown'
    $('duel-caption').textContent=end?level+' · '+me.score+' : '+other.score:'Nächste Runde in '+count+' s'
    if(end){
      rematch.setAttribute('aria-pressed',String(!!me.rematch))
      rematch.textContent=me.rematch?'Zurückziehen':'Revanche'
      $('duel-consent').textContent=me.rematch?'Du bist bereit. Warte auf '+other.name+'.':
        other.rematch?other.name+' möchte eine Revanche.':'Sobald beide zusagen, geht es direkt weiter.'
    }
  }
  function update(next){
    const entering=next.phase==='finished'&&state?.phase!=='finished'
    if(next.phase!=='live'||state?.round!==next.round)resetDamage()
    if(state?.code!==next.code)url(next.code)
    state=next
    pending=false
    dialog.close()
    const inRoom=state.phase==='lobby'
    hud.hidden=inRoom
    room.hidden=$('party-actions').hidden=!inRoom
    const me=state.players.find(p=>p.id===state.you)
    const other=state.players.find(p=>p.id!==state.you)
    if(inRoom)showRoom(me,other)
    else showMatch(me,other)
    if(entering)rematch.focus({preventScroll:true})
  }
  function clear(){
    $('party-access').value=''
    equipment.closeParty()
    resetDamage()
    pending=false
    state=null
    delete lobby.dataset.partySize
    clearTimeout(copyTimer)
    copy.lastChild.textContent='Link kopieren'
    room.hidden=$('party-actions').hidden=hud.hidden=link.hidden=true
    url(null)
    ping(null)
    if(dialog.open)entry()
  }
  function ping(ms){
    $('party-ping').textContent=$('duel-ping').textContent=ms==null?'':Math.round(ms)+' ms'
  }
  function error(message){
    pending=false
    if(!state){
      if(!dialog.open)open(code.value)
      entry()
      status.textContent=message
    }else note.textContent=message
  }
  const invite=new URL(location.href).searchParams.get('party')
  if(invite)open(invite)
  function reconnecting(){
    note.textContent=$('party-ping').textContent=$('duel-ping').textContent='Verbinde erneut …'
    start.disabled=true
  }
  return {update,clear,ping,error,reconnecting}
}
