import './party-ui.css'
import {catalog} from './gameplay.js'

const $=id=>document.getElementById(id)
const icon=path=>'<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+path+'"/></svg>'
const map='<div class="pt-map"><small class="ui-label">Frostwerk · Momiji · Sirocco · Nordkai</small><strong class="ui-title">1v1 · 2v2 · FFA</strong></div>'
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
    <section id="party-room" aria-label="Party" hidden>
      <div class="pt-panels">
        <button id="party-toggle" class="ui-button ui-secondary" aria-controls="party-settings" aria-expanded="false" hidden>Match-Einstellungen</button>
        <div class="pt-social">
          <section class="ui-panel" aria-label="Spieler">
            <div class="pt-heading"><span class="ui-label" id="party-count"></span><span id="party-mode"></span></div>
            <div id="party-players"></div>
            <div id="party-note" role="status"></div>
          </section>
          <div class="ui-panel pt-invite">
            <div class="pt-share">
              <div><small class="ui-label">Party-Code</small><b id="party-invite"></b></div>
              <button id="party-copy" class="ui-button ui-secondary">${icon('M10 14a5 5 0 0 0 7 0l4-4a5 5 0 0 0-7-7l-2 2M14 10a5 5 0 0 0-7 0l-4 4a5 5 0 0 0 7 7l2-2')}Link kopieren</button>
            </div>
            <input id="party-link" aria-label="Einladungslink" readonly hidden>
          </div>
        </div>
        <section class="ui-panel" id="party-settings" aria-label="Match-Einstellungen" hidden>
          <span class="ui-label">Match-Einstellungen</span>
          <div class="pt-goal pt-camera" role="group" aria-label="Spielmodus">
            <button data-match="1v1">1v1</button>
            <button data-match="2v2">2v2</button>
            <button data-match="ffa">FFA</button>
          </div>
          <div id="party-team-maps" class="pt-maps" role="group" aria-label="2v2-Karte" hidden>
            <button class="pt-map" data-arena="sirocco">Sirocco</button>
            <button class="pt-map" data-arena="nordkai">Nordkai</button>
          </div>
          <div id="party-small-maps" class="pt-maps" role="group" aria-label="Karte">
            <button class="pt-map" data-arena="frostwerk">Frostwerk</button>
            <button class="pt-map" data-arena="momiji">Momiji</button>
            <button class="pt-map" data-arena="random">${icon('M3 6h3c4 0 7 12 11 12h4m-3-3 3 3-3 3M3 18h3c2 0 3-2 4-4m4-6c1-1 2-2 3-2h4m-3-3 3 3-3 3')}Zufall</button>
          </div>
          <button id="party-layout" class="ui-button ui-secondary">Waffenlayout <span></span>${icon('m9 6 6 6-6 6')}</button>
          <div class="pt-goal pt-camera" role="group" aria-label="Perspektive für alle Spieler">
            <button data-camera="first">First Person</button>
            <button data-camera="third">Third Person</button>
          </div>
          <div class="pt-goal">Siege zum Gewinn
            ${[2,3,5].map(goal=>'<button data-goal="'+goal+'">'+goal+'</button>').join('')}
          </div>
        </section>
      </div>
      <button id="party-leave" class="ui-button ui-secondary" aria-label="Party verlassen" title="Party verlassen">${icon('M10 3H4v18h6M10 12h11m-5-5 5 5-5 5')}<span>Party verlassen</span></button>
      <div id="party-actions">
        <div id="party-team" class="pt-goal pt-camera" role="group" aria-label="Dein Team" hidden>
          <span class="ui-label">Dein Team</span>
          <button data-side="random">Zufällig</button>
          <button data-side="0">Team A</button>
          <button data-side="1">Team B</button>
        </div>
        <button id="party-ready" class="ui-button ui-primary">Bereit melden</button>
        <button id="party-start" class="ui-button ui-primary">Starten</button>
      </div>
    </section>`)
  const dialog=$('party-entry'),name=$('party-name'),code=$('party-code')
  const ready=$('party-ready'),start=$('party-start'),join=$('party-join'),create=$('party-create')
  const room=$('party-room'),hud=$('duel-hud'),note=$('party-note'),status=$('party-status')
  let state=null,pending=false,copyTimer,hopriftMatch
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
    try{name.value=(globalThis.hopriftStorage??localStorage).getItem('riptide.name')||''}catch{}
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
    try{(globalThis.hopriftStorage??localStorage).setItem('riptide.name',name.value.trim())}catch{}
    pending=true
    entry()
    send({type,name:name.value.trim(),...(type==='join'?{code:code.value}:{})})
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
  for(const button of room.querySelectorAll('[data-match]')){
    button.onclick=()=>send({type:'mode',mode:button.dataset.match})
  }
  const toggle=$('party-toggle')
  function showSettings(open){
    toggle.setAttribute('aria-expanded',String(open))
    toggle.textContent=open?'Zur Spielerliste':'Match-Einstellungen'
  }
  toggle.onclick=()=>showSettings(toggle.getAttribute('aria-expanded')!=='true')
  const teamButtons=room.querySelectorAll('[data-side]')
  for(const button of teamButtons){
    button.onclick=()=>send({type:'team',team:button.dataset.side==='random'?null:Number(button.dataset.side)})
  }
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

  function showRoom(me){
    const host=state.host===me.id
    const teams=state.mode==='2v2',ffa=state.mode==='ffa'
    const count=state.players.length,capacity=teams||ffa?4:2
    const enough=teams?count===4:count>=2
    const connected=state.players.every(p=>p.connected)
    const canStart=enough&&connected&&state.players.every(p=>p.ready)
    for(const button of room.querySelectorAll('[data-match]')){
      button.setAttribute('aria-pressed',String(button.dataset.match===state.mode))
      button.disabled=!host||(button.dataset.match==='1v1'&&count>2)
    }
    $('party-team').hidden=!teams
    $('party-team-maps').hidden=!teams
    $('party-small-maps').hidden=teams
    if(teams){
      for(const button of teamButtons){
        const side=button.dataset.side
        const selected=side===String(me.preference??'random')
        button.setAttribute('aria-pressed',String(selected))
        if(side==='random')continue
        const size=state.players.filter(p=>p.preference===Number(side)).length
        button.textContent=(side==='0'?'Team A':'Team B')+' · '+size+'/2'
        button.disabled=!selected&&size>=2
      }
    }
    $('party-count').textContent='Spieler · '+count+' / '+capacity
    $('party-mode').textContent=teams?'2v2 · Kein Teamschaden':ffa?'FFA':''
    toggle.hidden=$('party-settings').hidden=!host
    if(!host)showSettings(false)
    lobby.dataset.partySize=String(state.players.length)
    lobby.toggleAttribute('data-party-host',host)
    $('party-layout').querySelector('span').textContent=state.free?'Freier Kauf':state.loadout.map(i=>catalog[i].name).join(' + ')
    if(host)equipment.syncParty(state)
    else equipment.closeParty()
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
    $('party-players').replaceChildren(...Array.from({length:capacity},(_,i)=>{
      const p=state.players[i]
      const row=document.createElement('div')
      const label=document.createElement('strong'),badge=document.createElement('small')
      if(teams&&p)row.dataset.team=p.preference==null?'?':p.preference?'B':'A'
      label.textContent=p?(p.id===state.host?'★ ':'')+p.name+(p===me?' (Du)':''):'Freier Platz'
      badge.textContent=p?(p.connected===false?'Verbindung verloren':p.ready?'Bereit':'Nicht bereit'):''
      if(p?.connected!==false&&p?.ready)badge.className='pt-check'
      row.append(label,badge)
      return row
    }))
    note.textContent=!connected?'Warte auf Wiederverbindung …':!enough?'':canStart?(host?'Alle bereit. Starte das Match!':'Warte auf den Start durch den Host.'):me.ready?'Warte auf die anderen.':'Melde dich bereit.'
    ready.setAttribute('aria-pressed',String(me.ready))
    ready.textContent=me.ready?'✓ Bereit':'Bereit melden'
    ready.title=me.ready?'Bereit zurücknehmen':'Bereit melden'
    ready.classList.toggle('ui-secondary',me.ready)
    ready.classList.toggle('ui-primary',!me.ready)
    start.hidden=!host
    start.disabled=!canStart
  }
  function tick(element,value,animate){
    if(element.textContent===String(value))return
    element.textContent=value
    if(!animate||reduced.matches)return
    element.getAnimations().forEach(a=>a.cancel())
    element.animate([{scale:'1.2'},{scale:'.96',offset:.65},{scale:'1'}],{duration:245,easing:'ease-out'})
  }
  function showMatch(me){
    const {phase,winner,remaining}=state
    const teams=state.mode==='2v2',ffa=state.mode==='ffa'
    const rivals=state.players.filter(p=>p.team!==me.team)
    const other=rivals.reduce((best,p)=>p.score>best.score?p:best)
    const teamName=p=>'Team '+(p.team?'B':'A')
    $('duel-you').textContent=teams?teamName(me):me.name
    $('duel-other').textContent=teams?teamName(other):other.connected===false?'Verbindung verloren':other.name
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
    result.hidden=phase==='live'&&hp>0
    if(result.hidden)return
    const count=Math.ceil(remaining/1000)
    const win=state.won
    if(phase==='live'){
      result.classList.remove('pt-win')
      $('duel-outcome').textContent='Ausgeschieden'
      $('duel-caption').hidden=false
      $('duel-caption').textContent=state.players.filter(p=>p.hp>0).length+' Spieler noch im Spiel'
      return
    }
    result.classList.toggle('pt-win',win)
    tick($('duel-outcome'),phase==='countdown'?count:end?(win?'Sieg':'Niederlage'):(win?'Rundensieg':'Runde verloren'),phase==='countdown')
    const level={momiji:'Momiji',frostwerk:'Frostwerk',sirocco:'Sirocco',nordkai:'Nordkai'}[state.map]
    $('duel-caption').hidden=phase==='countdown'
    $('duel-caption').textContent=end?level+' · '+me.score+' : '+other.score:'Nächste Runde in '+count+' s'
    if(teams&&phase==='countdown'){
      const ally=state.players.find(p=>p!==me&&p.team===me.team)
      $('duel-caption').hidden=false
      $('duel-caption').textContent=teamName(me)+' · Mit '+ally.name
    }
    if(ffa&&winner){
      const name=state.players.find(p=>p.id===winner).name
      $('duel-caption').textContent=name+' gewinnt'+(end?'':' · Weiter in '+count+' s')
    }
    if(end){
      rematch.setAttribute('aria-pressed',String(!!me.rematch))
      rematch.textContent=me.rematch?'Zurückziehen':'Revanche'
      $('duel-consent').textContent=state.players.filter(p=>p.rematch).length+' / '+state.players.length+' bereit für die Revanche'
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
    room.hidden=!inRoom
    const me=state.players.find(p=>p.id===state.you)
    if(inRoom&&hopriftMatch?.host&&state.host===me.id){
      if(hopriftMatch.size>2&&state.mode==='1v1')send({type:'mode',mode:'ffa'})
      else hopriftMatch.ready(state.code)
    }
    if(inRoom)showRoom(me)
    else showMatch(me)
    if(entering)rematch.focus({preventScroll:true})
  }
  function clear(){
    hopriftMatch?.end()
    hopriftMatch=null
    equipment.closeParty()
    resetDamage()
    pending=false
    state=null
    showSettings(false)
    delete lobby.dataset.partySize
    delete lobby.dataset.partyHost
    clearTimeout(copyTimer)
    copy.lastChild.textContent='Link kopieren'
    room.hidden=hud.hidden=link.hidden=true
    url(null)
    ping(null)
    if(dialog.open)entry()
  }
  function ping(ms){
    $('duel-ping').textContent=ms==null?'':Math.round(ms)+' ms'
  }
  function error(message){
    if(!state){hopriftMatch?.end();hopriftMatch=null}
    pending=false
    if(!state){
      if(!dialog.open)open(code.value)
      entry()
      status.textContent=message
    }else note.textContent=message
  }
  const invite=new URL(location.href).searchParams.get('party')
  if(invite)open(invite)
  if(['http://127.0.0.1:5193','https://shooter.ahsmus.com'].includes(location.origin)){
  const origin=location.hostname==='127.0.0.1'?'http://127.0.0.1:5189':'https://hoprift.ahsmus.com'
  const script=document.createElement('script')
  script.src=origin+'/hoprift-social.js'
  script.onload=()=>window.HopriftSocial.mount('riptide',{
      enter(match){
        if(state||pending||hopriftMatch)leave()
        hopriftMatch=match
        open(match.room||'')
        name.value=match.name
        connect(match.host?'create':'join')
      },
      resize(size){
        if(hopriftMatch?.host&&state?.phase==='lobby'&&size>2&&state.mode==='1v1')send({type:'mode',mode:'ffa'})
      },
      leave(){if(hopriftMatch)leave()}
    })
    document.head.append(script)
  }
  function reconnecting(){
    note.textContent=$('duel-ping').textContent='Verbinde erneut …'
    start.disabled=true
  }
  return {update,clear,ping,error,reconnecting}
}
