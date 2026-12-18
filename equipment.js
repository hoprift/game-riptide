import {catalog,choices} from './gameplay.js'
import './equipment.css'

export function createEquipment(loadout,settings,apply,resume){
  const storage='riptide.pair.v1'
  try{loadout.equip(JSON.parse((globalThis.hopriftStorage??localStorage).getItem(storage)))}catch{}
  const dialog=document.createElement('dialog')
  dialog.id='equipment'
  dialog.className='ui-panel'
  dialog.setAttribute('aria-labelledby','eq-title')
  dialog.innerHTML=`
    <header class="ui-dialog-header">
      <h2 class="ui-title" id="eq-title" tabindex="-1" autofocus>Kaufmenü</h2>
      <button class="ui-button ui-ghost ui-icon" data-cancel aria-label="Schließen">
        <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M6 18L18 6"/></svg>
      </button>
    </header>
    <div class="eq-content">
    <div class="eq-rules" hidden>
      <div role="group" aria-label="Kaufregel">
        <button data-rule="fixed">Festes Set</button>
        <button data-rule="free">Freier Kauf</button>
      </div>
      <p></p>
    </div>
    ${choices.map((list,slot)=>`
      <section aria-labelledby="eq-group-${slot}">
        <h3 id="eq-group-${slot}" class="ui-label">Slot 0${slot+1} <span>${slot?'Sekundärwaffe':'Primärwaffe'}</span></h3>
        <div class="eq-grid">${list.map(i=>`
          <button data-model="${i}" data-position="${slot}">
            <span class="eq-profile" aria-hidden="true"></span>
            <strong>${catalog[i].name}</strong>
            <small>${catalog[i].max} Schuss</small>
          </button>`).join('')}</div>
      </section>`).join('')}
    </div>`
  document.body.append(dialog)

  const cards=[...dialog.querySelectorAll('[data-model]')]
  const rules=dialog.querySelector('.eq-rules')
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
      const selected=room?(!room.free&&room.loadout[position]===Number(model)):loadout.modelAt(position)===Number(model)
      card.setAttribute('aria-pressed',String(selected))
    }
  }
  dialog.showParty=(state,transmit)=>{
    send=transmit
    dialog.showLoadout(state)
  }
  dialog.syncParty=state=>{if(room&&dialog.open){room=state;render()}}
  dialog.closeParty=()=>{if(room){dialog.close();room=send=null}}
  dialog.showLoadout=state=>{
    room=state
    for(const card of cards){
      const i=card.dataset.model
      card.style.setProperty('--profile','url("/live/look-'+i+'-'+settings.value.variants[i]+'.png")')
    }
    render()
    dialog.showModal()
  }
  dialog.dismiss=()=>{
    if(!dialog.open)return
    if(room)return dialog.closeParty()
    dialog.close()
    resume()
  }
  dialog.oncancel=e=>{e.preventDefault();dialog.dismiss()}
  dialog.onclick=e=>{
    const button=e.target.closest('button')
    if(!button)return
    if(button.hasAttribute('data-cancel'))return dialog.dismiss()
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
      if(loadout.modelAt(position)===Number(model))return
      const pair=[0,1].map(loadout.modelAt)
      pair[position]=Number(model)
      if(!loadout.equip(pair))return
      try{(globalThis.hopriftStorage??localStorage).setItem(storage,JSON.stringify(pair))}catch{}
      apply(settings.value)
      render()
    }
  }
  return dialog
}
