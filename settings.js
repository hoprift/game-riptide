import {gameSettings} from './hoprift-session.js'
import {hotkeys,inputCode,keyLabel as labelFor} from './vendor/hoprift-sdk/game.js'
import {palettes,skinNames} from './variants.js'
import './settings.css'

const groups = {
  Bewegung:{
    KeyW:'Vorwärts', KeyS:'Rückwärts', KeyA:'Nach links', KeyD:'Nach rechts',
    ShiftLeft:'Sprinten', Space:'Springen', KeyC:'Ducken / Rutschen', KeyG:'Lautlos gehen',
    KeyQ:'Quick Peek links', KeyE:'Quick Peek rechts'
  },
  Waffen:{
    Mouse0:'Schießen', Mouse2:'Zielen', KeyR:'Nachladen', KeyI:'Waffe ansehen',
    WheelUp:'Vorherige Waffe', WheelDown:'Nächste Waffe',
    Digit1:'Slot 1', Digit2:'Slot 2', Digit3:'Slot 3 · Bayonet', KeyB:'Kaufmenü'
  },
  Allgemein:{Tab:'Spielerliste', KeyV:'Perspektive', KeyT:'Emote-Rad (halten)', KeyM:'Ton umschalten'}
}
const codes = Object.values(groups).flatMap(Object.keys)
const held = new Set(['Tab','KeyW','KeyS','KeyA','KeyD','ShiftLeft','KeyC','KeyG','KeyQ','KeyE','KeyT','Mouse2','Space'])
const labels = {
  ShiftLeft:'Shift',ShiftRight:'Shift R',ControlLeft:'Strg',ControlRight:'Strg R',Space:'Leertaste',
  AltLeft:'Alt',AltRight:'Alt Gr',CapsLock:'Feststell',Backspace:'Zurück',Enter:'Enter',
  ArrowUp:'↑',ArrowLeft:'←',ArrowRight:'→',ArrowDown:'↓',Mouse0:'M1',Mouse1:'M3',Mouse2:'M2',
  Mouse3:'M4',Mouse4:'M5',WheelUp:'Rad ↑',WheelDown:'Rad ↓',Delete:'Entf',Insert:'Einfg',
  PageUp:'Bild ↑', PageDown:'Bild ↓',Home:'Pos1',End:'Ende'
}
export function keyLabel(code){
  return labelFor(code,labels).replace(/^Numpad/,'Num ')
}

export function drawCrosshair(element, crosshair){
  const {color,gap,length,thickness,dot,outline}=crosshair
  element.classList.add('rt-sight')
  element.style.setProperty('--sight-color',color)
  element.style.setProperty('--sight-gap',gap+'px')
  element.style.setProperty('--sight-size',length+'px')
  element.style.setProperty('--sight-width',thickness+'px')
  element.style.setProperty('--sight-shadow',outline?'0 0 0 1px #041422d9':'none')
  element.innerHTML='<span></span>'.repeat(4)+(dot?'<span></span>':'')
}

const storage='riptide.settings.v1'
const defaults={
  volSelf:.55,volOpponent:.8,volShots:.85,volMusic:.3,volWorld:.8,volFeedback:1,
  variants:[1,1,1,1,1,0,0,0,0,0,0,0,0],
  cameraMotion:matchMedia('(prefers-reduced-motion: reduce)').matches?0:1,
  cap:'0',targetFps:'0',graphics:'medium',fps:false, ping:false, shadows:true, hudScale:1, scale:1, sensitivity:1, third:false, muted:false,
  crosshair:{color:'#ffffff', gap:6, length:7, thickness:2, dot:true, outline:true},
  bindings:Object.fromEntries(codes.map(key=>[key,key]))
}
const ranges={
  volSelf:[0,1,.01,'Eigene Bewegungen'],volOpponent:[0,1,.01,'Gegnerische Schritte'],
  volShots:[0,1,.01,'Schüsse'],volMusic:[0,1,.01,'Lobby-Musik'],
  volWorld:[0,1,.01,'Umgebung'],volFeedback:[0,1,.01,'Treffer & Menüs'],
  cameraMotion:[0,1,.05,'Kamerabewegung'],
  hudScale:[.65,1.5,.05,'HUD-Größe'],scale:[.5,1.5,.05,'Auflösung'],sensitivity:[.1,4,.05,'Mausempfindlichkeit'],
  gap:[0,20,1,'Abstand'],length:[1,25,1,'Länge'],thickness:[1,8,1,'Stärke']
}
const keys=hotkeys(defaults.bindings,{held:[...held],fallback:['KeyH','KeyP','KeyI','KeyL','Digit3']})
function validVariant(n,slot){return n===0||n===2||(n===1&&slot!==5)}
function load(){
  const sliderRule=name=>({default:defaults[name],min:ranges[name][0],max:ranges[name][1]})
  const percent=(name,shared)=>({...sliderRule(name),shared,encode:v=>Math.round(v*100),decode:v=>v/100})
  const flag=name=>({default:defaults[name]})
  const rate=options=>({default:'0',options,encode:Number,decode:String})
  return gameSettings.create({
    graphics:{
      graphics:true,cap:{shared:'cap',...rate(['0','60','120','144'])},
      targetFps:{shared:'targetFps',...rate(['0','30','60','90','120','144','240'])},
      fps:{shared:'showFps'},hudScale:percent('hudScale','hud'),
      scale:sliderRule('scale'),cameraMotion:sliderRule('cameraMotion'),
      ping:flag('ping'),shadows:flag('shadows')
    },
    controls:{bindings:keys,sensitivity:sliderRule('sensitivity')},
    crosshair:{crosshair:{default:defaults.crosshair,validate:v=>!!v&&typeof v==='object'&&
      /^#[a-f0-9]{6}$/i.test(v.color)&&typeof v.dot==='boolean'&&typeof v.outline==='boolean'&&
      ['gap','length','thickness'].every(k=>Number.isFinite(v[k])&&v[k]>=ranges[k][0]&&v[k]<=ranges[k][1])}},
    looks:{variants:{default:defaults.variants,validate:v=>Array.isArray(v)&&v.length===defaults.variants.length&&v.every(validVariant)}},
    audio:{
      volMusic:percent('volMusic','music'),volWorld:percent('volWorld','world'),
      volSelf:sliderRule('volSelf'),volOpponent:sliderRule('volOpponent'),
      volShots:sliderRule('volShots'),volFeedback:sliderRule('volFeedback')
    },
    general:{third:flag('third'),muted:true}
  },{key:storage,migrate:s=>{
    const crosshair={...defaults.crosshair}
    for(const k of Object.keys(crosshair)){
      const v=s.crosshair?.[k]
      if(typeof v!==typeof crosshair[k])continue
      if(typeof v==='boolean'||(k==='color'&&/^#[a-f0-9]{6}$/i.test(v))||
        (ranges[k]&&v>=ranges[k][0]&&v<=ranges[k][1]))crosshair[k]=v
    }
    const variants=defaults.variants.map((v,i)=>validVariant(s.variants?.[i],i)?s.variants[i]:v)
    return {...s,variants,crosshair,bindings:keys.restore(s.bindings)}
  }})
}
function slider(key){
  const [min,max,step,label]=ranges[key]
  return `<label class="st-row"><span>${label}</span><input type="range" min="${min}" max="${max}" step="${step}" name="${key}"><output data-for="${key}"></output></label>`
}
function toggle(key,text){
  return `<label class="st-row"><span>${text}</span><input type="checkbox" name="${key}"></label>`
}

export function createSettings(onChange=()=>{},onClose=()=>{}){
  const preferences=load()
  const cfg=preferences.values
  const panel=document.createElement('dialog')
  panel.id='rt-settings'
  panel.setAttribute('aria-labelledby','st-title')
  panel.className='ui-panel'
  const icons=[
    'M3 4h18v13H3z M8 21h8 M12 17v4',
    'M2 5h20v14H2z M6 9h.1 M10 9h.1 M14 9h.1 M18 9h.1 M6 12h.1 M10 12h.1 M14 12h.1 M18 12h.1 M8 15h8',
    'M12 4a8 8 0 1 0 .01 0 M12 1v6 M12 17v6 M1 12h6 M17 12h6 M12 12h.1',
    'M4 20l5-1 12-12-4-4L5 15z M14 6l4 4 M5 15l4 4',
    'M6 6l12 12M6 18L18 6',
    'M4 5v6h6 M4 11a8 8 0 1 1 2 7',
  ]
  const icon=i=>`<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${icons[i]}"/></svg>`
  icons.push('M3 9h4l5-4v14l-5-4H3z M16 9a5 5 0 0 1 0 6 M19 6a9 9 0 0 1 0 12')
  const tabs=['Grafik','Steuerung','Fadenkreuz','Looks','Audio']
  const volumes=Object.keys(ranges).filter(k=>k.startsWith('vol'))
  const styles=[
    ['Deagle','#909aa2','Solar','#b29a73'],
    ['AK-47','#8b6954','Neon','#647382'],
    ['SCAR','#b19d7f','Glacier','#b4bdc1'],
    ['Sniper','#687869','Eclipse','#656176'],
    ['Pump','#945f4a','Jungle','#858a62'],
    ['Bayonet','#b1bec8'],
    ['Vector','#647382','Jungle','#858a62'],
    ['MK14','#b29a73','Forest','#687869'],
    ['Dual Pistols','#b19d7f','Steel','#909aa2'],
    ['Glock 19','#525a63','Eclipse','#656176'],
    ['FAMAS','#687869','Desert','#b19d7f'],
    ['Magnum','#945f4a','Graphite','#343941'],
    ['Double Barrel','#945f4a','Slate','#647382']
  ]
  const colors=['#ffffff','#68ffdb','#c0ff49','#ffcf33','#ff516d','#cb94ff']
  panel.innerHTML=`
    <div class="ui-dialog-header">
      <h2 tabindex="-1" autofocus id="st-title" class="ui-title">Einstellungen</h2>
      <button class="ui-button ui-ghost ui-icon" data-close aria-label="Schließen">${icon(4)}</button>
    </div>
    <nav aria-label="Bereiche">${tabs.map((name,i)=>`<button data-tab="${i}">${icon(i===4?6:i)}<span>${name}</span></button>`).join('')}</nav>
    <div class="st-body">
      <section>
        <h3 class="ui-label">Bild</h3>
        <label class="ui-label">Grafikprofil
          <select name="graphics" class="ui-button">
            <option value="low">Low</option><option value="medium">Medium</option>
            <option value="high">High</option><option value="ultra">Ultra</option>
          </select>
        </label>
        <label class="ui-label">Adaptive Auflösung · FPS-Ziel
          <select name="targetFps" class="ui-button">
            <option value="0">Aus</option><option>30</option><option>60</option><option>90</option>
            <option>120</option><option>144</option><option>240</option>
          </select>
        </label>
          <label class="ui-label">FPS-Limit
            <select name="cap" class="ui-button">
              <option value="0">Aus</option><option>60</option><option>120</option><option>144</option>
            </select>
          </label>
          ${slider('scale')}
        ${slider('cameraMotion')}
        ${toggle('shadows','Dynamische Schatten')}
        <h3 class="ui-label">Spielanzeige</h3>
        ${slider('hudScale')}
        ${toggle('fps','FPS anzeigen')}
        ${toggle('ping','Ping im Duell anzeigen')}
      </section>
      <section>
        <h3 class="ui-label">Maus</h3>
        ${slider('sensitivity')}
        <h3 class="ui-label">Tastenbelegung</h3>
        <p>Taste auswählen, dann neue Eingabe drücken. Bereits belegte Tasten tauschen die Plätze. Esc bricht ab.</p>
        ${Object.entries(groups).map(([name,actions])=>`
          <h4 class="ui-label">${name}</h4>
          <div class="st-keys">${Object.entries(actions).map(([key,label])=>`
            <div><span>${label}</span><button aria-label="${label}" data-bind="${key}"></button></div>
          `).join('')}</div>
        `).join('')}
      </section>
      <section>
        <div class="st-preview"><small class="st-tag">Vorschau</small><div class="st-mark"></div></div>
        <div class="st-row st-colors"><span>Farbe</span>
          ${colors.map(c=>`<button data-color="${c}" aria-label="Farbe ${c}" style="background:${c}"></button>`).join('')}
          <input type="color" aria-label="Eigene Farbe" name="color">
        </div>
        ${slider('gap')}${slider('length')}${slider('thickness')}
        ${toggle('dot','Mittelpunkt')}${toggle('outline','Kontur')}
      </section>
      <section>
        ${styles.map((style,slot)=>{
          const [name,color,look,accent]=style
          const finishes=['Original',look,skinNames[slot]]
          const swatches=[color,accent,'#'+palettes[slot][2].toString(16).padStart(6,'0')]
          return `
          <div class="st-looks">
            <span>${name}</span>
            ${finishes.map((label,variant)=>!label?'':`
              <button data-slot="${slot}" data-variant="${variant}" style="--accent:${swatches[variant]}" aria-label="${name} ${label}">
                <img src="/live/look-${slot}-${variant}.png" alt="">
                <span>${label}</span>
              </button>`).join('')}
          </div>`}).join('')}
      </section>
      <section><h3 class="ui-label">Lautstärke</h3>${volumes.map(slider).join('')}</section>
    </div>
    <div class="ui-dialog-footer st-bottom"><button class="ui-button ui-secondary" data-reset>${icon(5)}Zurücksetzen</button><span role="status"></span><button class="ui-button ui-primary" data-done>Fertig</button></div>`
  document.body.append(panel)
  const find=s=>panel.querySelector(s)
  const all=s=>panel.querySelectorAll(s)
  const status=find('[role=status]')
  const group=k=>Object.hasOwn(cfg.crosshair,k)?cfg.crosshair:cfg
  let tab=0, binding=null
  // Physical codes stay stable. Show the legends printed on the active keyboard.
  navigator.keyboard?.getLayoutMap?.().then(layout=>{
    layout.forEach((value,code)=>{
      if(value.length===1 && value.trim() && !code.startsWith('Numpad'))labels[code]=value.toUpperCase()
    })
    if(panel.open)render()
    onChange(cfg)
  }).catch(()=>{})
  function select(index){
    tab=index
    all('[data-tab]').forEach((el,i)=>el.setAttribute('aria-pressed',String(i===index)))
    all('section').forEach((el,i)=>el.hidden=i!==index)
    find('.st-body').scrollTop=0
    status.textContent=''
    find('[data-reset]').title=tabs[tab]+' zurücksetzen'
  }
  function render(){
    find('[name=shadows]').disabled=cfg.graphics==='low'
    for(const el of all('input,select')){
      const k=el.name,v=group(k)[k]
      if(el.type==='checkbox') el.checked=v
      else el.value=v
      if(el.type==='range'){
        el.style.setProperty('--value',((v-el.min)/(el.max-el.min)*100)+'%')
        find('[data-for="'+k+'"]').textContent=volumes.includes(k)||k==='scale'||k==='hudScale'||k==='cameraMotion'||k==='sensitivity'?Math.round(v*100)+' %':v+' px'
      }
    }
    for(const el of all('[data-bind]')){
      const k=el.dataset.bind
      el.textContent=k===binding?'…':keyLabel(cfg.bindings[k])
      el.classList.toggle('st-active',k===binding)
    }
    for(const el of all('[data-color]'))el.setAttribute('aria-pressed',String(el.dataset.color===cfg.crosshair.color))
    for(const el of all('[data-slot]'))el.setAttribute('aria-pressed',String(cfg.variants[el.dataset.slot]===+el.dataset.variant))
    drawCrosshair(find('.st-mark'),cfg.crosshair)
  }
  function commit(msg='Gespeichert'){
    status.textContent=msg
    if(!preferences.save())status.textContent='Nur für diese Sitzung'
    render()
    onChange(cfg)
  }
  function close(){
    binding=null
    panel.close()
    onClose()
  }
  panel.oncancel=e=>{e.preventDefault();close()}
  panel.oninput=e=>{
    const el=e.target
    group(el.name)[el.name]=el.type==='checkbox'?el.checked:el.type==='range'?el.valueAsNumber:el.value
    commit()
  }
  let suppressClick=false
  panel.oncontextmenu=e=>e.preventDefault()
  panel.onauxclick=e=>e.preventDefault()
  panel.onclick=e=>{
    if(suppressClick&&e.detail){e.preventDefault();suppressClick=false;return}
    const btn=e.target.closest('button')
    if(!btn)return
    const d=btn.dataset
    if(d.tab!==undefined)select(+d.tab)
    if(d.close!==undefined||d.done!==undefined)close()
    if(d.bind){
      binding=d.bind
      status.textContent='Eingabe erwartet …'
      render()
    }
    if(d.color){cfg.crosshair.color=d.color;commit()}
    if(d.slot!==undefined){cfg.variants[d.slot]=+d.variant;commit()}
    if(d.reset!==undefined){
      const ok=preferences.reset(['graphics','controls','crosshair','looks','audio'][tab])
      status.textContent=ok?tabs[tab]+' zurückgesetzt':'Nur für diese Sitzung'
      render()
      onChange(cfg)
    }
  }
  function capture(e){
    if(e.type==='mousedown')suppressClick=!!binding
    if(!binding||!panel.open)return
    e.preventDefault()
    e.stopImmediatePropagation()
    if(e.repeat)return
    const code=inputCode(e)
    if(code==='Escape'){binding=null;render();status.textContent='Abgebrochen';return}
    if(!code||code==='Unidentified'||code.startsWith('Meta')){status.textContent='Andere Taste wählen';return}
    const result=keys.bind(cfg.bindings,binding,code)
    if(!result){status.textContent='Zum Halten eine Taste wählen';return}
    binding=null
    commit(result==='swapped'?'Belegung getauscht':'Gespeichert')
  }
  for(const name of ['keydown','mousedown','wheel'])panel.addEventListener(name,capture,{capture:true,passive:false})
  return {
    action:code=>keys.action(cfg.bindings,code),
    savePreferences(third,muted){
      cfg.third=third
      cfg.muted=muted
      preferences.save()
    },
    open(){select(tab);render();panel.showModal()},
    close,
    get value(){return cfg},
    get isOpen(){return panel.open}
  }
}
