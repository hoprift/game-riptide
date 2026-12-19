import {EMOTES} from './emote.js'

// Positive angles point clockwise from twelve o'clock, as on the wheel.
const sector=2*Math.PI/EMOTES.length
export function emoteAt(x,y,deadZone){
  if(Math.hypot(x,y)<=deadZone)return null
  return (Math.round(Math.atan2(x,-y)/sector)+EMOTES.length)%EMOTES.length
}

// Hand-drawn pose silhouettes in the same order as the animation clips.
const poses={
  Tanz:{x:-4,y:-19,limbs:'M-3 -7 L-14 -4 -21 -13 M-1 -7 L11 -12 23 -24 M1 8 L-10 12 -22 5 M1 8 L10 23',torso:'M-3 -7 L1 7',accent:'M16 0v-8l7 -2v7 M13 0h3 M20 -3h3'},
  Winken:{x:0,y:-19,limbs:'M-3 -7 L-12 0 -12 9 M3 -7 L15 -10 15 -22 M0 7 L-8 23 M0 7 L8 23',torso:'M0 -7 V7',accent:'M21 -26 Q25 -21 22 -16 M9 -26 Q6 -22 8 -18'},
  Salut:{x:0,y:-19,limbs:'M-3 -7 L-12 -4 -12 9 M3 -7 L19 -10 8 -19 M0 7 L-5 23 M0 7 L5 23',torso:'M0 -7 V7',accent:'M-6 -22 H9'},
  Boxen:{x:5,y:-18,limbs:'M-2 -6 L-14 3 -14 -9 M1 -6 L23 -10 M-4 8 L8 11 15 23 M-4 8 L-18 22',torso:'M1 -6 L-4 8',accent:'M21 -13 L25 -12 25 -8 21 -7 M-17 -11 H-12 V-8 H-17 Z'},
  Jubel:{x:0,y:-18,limbs:'M-2 -6 L-14 -12 -19 -23 M2 -6 L14 -12 19 -23 M0 6 L-9 13 -15 21 M0 6 L9 13 15 21',torso:'M0 -6 V6',accent:'M-25 -14 L-22 -10 M25 -14 L22 -10'}
}
function item(name,i){
  const angle=i*sector
  const {x,y,limbs,torso,accent}=poses[name]
  const point=(r,a)=>[Math.sin(a)*r,-Math.cos(a)*r].join(' ')
  const wedge=(r,sign)=>point(r,sign*(sector/2-2/r))
  const path='M'+wedge(216,-1)+' A216 216 0 0 1 '+wedge(216,1)+' L'+wedge(77,1)+' A77 77 0 0 0 '+wedge(77,-1)+' Z'
  return '<g class="ew-item" data-emote="'+i+'"><path d="'+path+'" transform="rotate('+angle*180/Math.PI+')"/>'+
    '<g transform="translate('+point(147,angle)+')"><g transform="translate(0 -11)" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" fill="none">'+
    '<circle cx="'+x+'" cy="'+y+'" r="6" fill="currentColor"/><path d="'+limbs+'" stroke-width="7"/>'+
    '<path d="'+torso+'" stroke-width="13"/><path d="'+accent+'" stroke-width="2.4"/></g>'+
    '<text y="36">'+name.toUpperCase()+'</text></g></g>'
}

export function createEmoteWheel(){
  const panel=document.createElement('div')
  panel.id='emote-wheel'
  panel.hidden=true
  panel.innerHTML='<svg aria-hidden="true" viewBox="-224 -224 448 448">'+
    EMOTES.map(item).join('')+
    '<g class="ew-center"><circle r="73" fill="var(--ui-ink)"/><text class="ew-title" y="-6">EMOTES</text>'+
    '<text class="ew-key" y="19"/></g><circle class="ew-dot" r="5"/></svg>'+
    '<span role="status" aria-live="polite"></span>'
  document.body.append(panel)
  const svg=panel.querySelector('svg'),items=panel.querySelectorAll('.ew-item')
  const title=panel.querySelector('.ew-title'),hint=panel.querySelector('.ew-key')
  const dot=panel.querySelector('.ew-dot'),status=panel.querySelector('span')
  let x=0,y=0,key,selected=null
  function select(index){
    if(selected!==null)items[selected].classList.remove('ew-selected')
    selected=index
    if(index!==null)items[index].classList.add('ew-selected')
    title.textContent=index===null?'EMOTES':EMOTES[index].toUpperCase()
    if(key===null){
      hint.textContent=index!==null?'Anklicken':document.body.classList.contains('emoting')?'Stoppen':'Auswählen'
    }else hint.textContent=index===null?'Maus bewegen':key+' loslassen'
    status.textContent=title.textContent+' · '+hint.textContent
    dot.style.visibility=index===null?'hidden':'visible'
  }
  function open(label='T'){
    if(!panel.hidden)return
    key=label===null?null:label.length>7?'Taste':label
    if(key===null)panel.setAttribute('data-picker','')
    panel.hidden=false
    x=y=0
    select(null)
  }
  function move(e){
    if(panel.hidden)return
    const box=svg.getBoundingClientRect()
    if(!box.width)return
    const locked=!!document.pointerLockElement
    if(locked){
      x+=e.movementX
      y+=e.movementY
    }else{
      x=e.clientX-box.left-box.width/2
      y=e.clientY-box.top-box.height/2
    }
    const distance=Math.hypot(x,y)
    if(!Number.isFinite(distance)){x=y=0;select(null);return}
    const limit=box.width*.34
    if(distance>limit){x*=limit/distance;y*=limit/distance}
    const next=key===null&&distance>box.width*216/448?null:emoteAt(x,y,locked?Math.min(32,box.width*.1):box.width*75/448)
    if(next!==selected)select(next)
    if(next!==null)dot.setAttribute('transform','translate('+x*68/Math.hypot(x,y)+' '+y*68/Math.hypot(x,y)+')')
  }
  function cancel(){
    panel.hidden=true
    if(key===null)panel.removeAttribute('data-picker')
    status.textContent=''
    if(selected!==null)items[selected].classList.remove('ew-selected')
    selected=null
  }
  function release(){
    const choice=selected
    cancel()
    return choice
  }
  return {open,move,release,cancel,get picking(){return !panel.hidden&&key===null},get active(){return !panel.hidden}}
}
