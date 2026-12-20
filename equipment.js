import * as formaMotion from './forma-motion/presentation.js'
import {game} from './hoprift-session.js'
import {catalog,choices} from './gameplay.js'
import './equipment.css'

export function createEquipment(loadout,settings,apply,resume){
  const save=game.saveSlot({
    key:'riptide.pair',version:1,defaults:[0,1].map(loadout.modelAt),
    validate:pair=>Array.isArray(pair)&&pair.length===2&&choices.every((ids,i)=>ids.includes(pair[i]))
  })
  try{loadout.equip(save.read())}catch{}
  const dialog=document.createElement('dialog')
  dialog.id='equipment'
  dialog.className='ui-panel'
  dialog.setAttribute('aria-labelledby','eq-title')
  dialog.innerHTML=`
    <header class="ui-dialog-header">
      <i aria-hidden="true"></i>
      <h2 class="ui-title" id="eq-title" tabindex="-1" autofocus>Kaufmenü</h2>
      <button class="ui-button ui-ghost" data-cancel aria-label="Schließen">Esc
        <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M6 18L18 6"/></svg>
      </button>
    </header>
    <div class="eq-rules" hidden>
      <div role="group" aria-label="Kaufregel">
        <button data-rule="fixed">Festes Set</button>
        <button data-rule="free">Freier Kauf</button>
      </div>
      <p></p>
    </div>
    <div class="eq-content">
    <div class="eq-stage" aria-live="polite">
      <div class="eq-heading"><span class="ui-label"></span><strong></strong></div>
      <div class="eq-orbit"><div class="eq-weapon"></div></div>
      <div class="eq-status"></div>
      <dl></dl>
    </div>
    ${choices.map((list,slot)=>`
      <section aria-labelledby="eq-group-${slot}">
        <h3 id="eq-group-${slot}" class="ui-label"><b>0${slot+1}</b> ${slot?'Sekundärwaffe':'Primärwaffe'}</h3>
        <div class="eq-grid">${list.map(i=>`
          <button data-model="${i}" data-position="${slot}">
            <span class="eq-profile" aria-hidden="true"></span>
            <span><strong>${catalog[i].name}</strong>
            <small>${catalog[i].max} Schuss</small></span>
          </button>`).join('')}</div>
      </section>`).join('')}
    </div>`
  document.body.append(dialog)

  const cards=[...dialog.querySelectorAll('[data-model]')]
  const rules=dialog.querySelector('.eq-rules')
  const stage=dialog.querySelector('.eq-stage')
  const weapon=stage.querySelector('.eq-weapon')
  const status=stage.querySelector('.eq-status')
  let preview
  function inspect(card){
    if(card!==preview){
      preview=card
      const item=catalog[card.dataset.model]
      stage.querySelector('.ui-label').textContent=item.type
      stage.querySelector('strong').textContent=item.name
      weapon.style.backgroundImage=card.style.getPropertyValue('--profile')
      stage.querySelector('dl').innerHTML=[
        ['Schaden',item.pulses?item.pulses+' × '+item.body:item.body],
        ['Magazin',item.max],
        ['Nachladen',item.reload.toLocaleString('de-DE')+' s']
      ].map(([label,value])=>`<div><dt>${label}</dt><dd>${value}</dd></div>`).join('')
      if(!matchMedia('(prefers-reduced-motion: reduce)').matches)
        formaMotion.weaponEntry(weapon)
    }
    status.textContent=card.getAttribute('aria-pressed')==='true'?'✓ Ausgerüstet':card.disabled?'Vorschau':'Zum Ausrüsten klicken'
  }
  for(const card of cards){
    card.onpointerenter=card.onfocus=()=>inspect(card)
    card.onpointerleave=()=>{
      const selected=card.closest('section').querySelector('[aria-pressed=true]')
      if(selected)inspect(selected)
    }
  }
  let room,send,personal
  dialog.useFixed=pair=>{
    personal=[0,1].map(loadout.modelAt)
    loadout.equip(pair)
  }
  dialog.restorePersonal=()=>{
    if(!personal)return false
    loadout.equip(personal)
    personal=null
    return true
  }
  function render(){
    const guest=room&&room.host!==room.you
    rules.hidden=!room
    dialog.querySelector('#eq-title').textContent=room?'Waffenlayout':'Kaufmenü'
    if(room){
      for(const button of rules.querySelectorAll('button')){
        button.disabled=guest
        button.setAttribute('aria-pressed',String((button.dataset.rule==='free')===room.free))
      }
      rules.querySelector('p').textContent=(room.free
        ?'Alle können im Match alle Waffen kaufen.'
        :'Alle spielen mit diesem Set. Das Kaufmenü bleibt gesperrt.')+
        (guest?' Nur der Host kann das Layout ändern.':'')
    }
    for(const card of cards){
      const {model,position}=card.dataset
      card.disabled=Boolean(guest)
      const selected=room?(!room.free&&room.loadout[position]===Number(model)):loadout.modelAt(Number(position))===Number(model)
      card.setAttribute('aria-pressed',String(selected))
    }
    inspect(preview??cards.find(card=>card.getAttribute('aria-pressed')==='true')??cards[0])
  }
  dialog.showParty=(state,transmit)=>{
    send=transmit
    dialog.showLoadout(state)
  }
  dialog.syncParty=state=>{if(room&&dialog.open){room=state;render()}}
  dialog.closeParty=()=>{if(room){dialog.close();room=send=null}}
  dialog.showLoadout=state=>{
    room=state
    preview=null
    for(const card of cards){
      const i=card.dataset.model
      card.style.setProperty('--profile','url("/live/look-'+i+'-'+settings.value.variants[i]+'.png")')
    }
    render()
    dialog.showModal()
  }
  dialog.dismiss=(escape=false)=>{
    if(!dialog.open)return
    if(room)return dialog.closeParty()
    dialog.close()
    resume(escape)
  }
  dialog.oncancel=e=>{e.preventDefault();dialog.dismiss()}
  dialog.onclick=e=>{
    const button=e.target.closest('button')
    if(!button)return
    if(button.hasAttribute('data-cancel'))return dialog.dismiss()
    if(button.hasAttribute('data-model'))inspect(button)
    if(room){
      if(room.host!==room.you)return
      const pair=[...room.loadout]
      const free=button.dataset.rule==='free'
      if(button.hasAttribute('data-model'))pair[button.dataset.position]=Number(button.dataset.model)
      if(free===room.free&&pair.every((item,i)=>item===room.loadout[i]))return
      room={...room,loadout:pair,free}
      send({type:'loadout',loadout:pair,free})
      render()
      return
    }
    if(button.hasAttribute('data-model')){
      const {position,model}=button.dataset
      if(loadout.modelAt(Number(position))===Number(model))return
      const pair=[0,1].map(loadout.modelAt)
      pair[position]=Number(model)
      if(!loadout.equip(pair))return
      try{save.write(pair)}catch{}
      apply(settings.value)
      render()
    }
  }
  return dialog
}
