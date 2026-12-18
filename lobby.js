import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {createAvatar} from './avatar.js'
import './lobby.css'

const svg=(d,w=24)=>`<svg width="${w}" height="${w}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${d}</svg>`
function controls(onPlay,onSettings){
  const el=document.createElement('div')
  el.id='lobby'
  el.innerHTML=`
    <header><h1>RIPTIDE</h1>
      <button class="ui-button ui-secondary" id="emote" title="Emote" aria-label="Emote" aria-pressed="false">${svg('<circle cx="13" cy="4" r="2"/><path d="m3 8 6 2 6-2 5-5M12 9l-2 6-6 6m6-6 6 1 4 5"/>',22)}<span>Emote</span></button>
      <button class="ui-button ui-secondary" id="party">${svg('<circle cx="9" cy="8" r="4"/><path d="M2 20v-1a6 6 0 0 1 6-6h2a6 6 0 0 1 6 6v1M16 4a4 4 0 0 1 0 8m2 2q4 1 4 6"/>',22)}Party</button>
      <button class="ui-button ui-secondary ui-icon" id="options" aria-label="Einstellungen" title="Einstellungen">${svg('<path d="m9.5 3 .55-1h3.9l.55 1 .35 1.65 1.65.95 2.45-.77 1.98 3.42-1.82 1.8v3.9l1.82 1.8-1.98 3.42-2.45-.77-1.65.95-.85 2.65h-4l-.85-2.65-1.65-.95-2.45.77-1.98-3.42 1.82-1.8v-3.9l-1.82-1.8 1.98-3.42 2.45.77 1.65-.95Z"/><circle cx="12" cy="12" r="3.3"/>',25)}</button>
    </header>
    <nav aria-label="Modusauswahl">
      <button class="ui-button" id="mode" aria-label="Spielmodus auswählen" aria-controls="lb-modes" aria-haspopup="dialog">
        ${svg('<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="2"/><path d="M12 1v5m0 12v5M1 12h5m12 0h5"/>',32)}
        <span><small>CALA SOL　/　SOLO</small><strong>Shooting Range</strong></span>
        ${svg('<path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z"/>',19)}
      </button>
      <button class="ui-button ui-primary" id="play">SPIELEN ${svg('<path stroke-width="3" d="m9 5 7 7-7 7"/>')}</button>
    </nav>
    <dialog id="lb-modes" class="ui-panel" aria-labelledby="lb-title">
      <div class="ui-dialog-header">
        <h2 class="ui-title" id="lb-title">Spielmodus</h2>
        <button class="ui-button ui-icon ui-ghost" aria-label="Schließen">${svg('<path d="M6 6l12 12M6 18L18 6"/>',21)}</button>
      </div>
      <div class="lb-cards">
        <button class="lb-choice" data-mode="solo" aria-pressed="true">
          <small>Cala Sol　/　Solo</small><strong>Shooting Range</strong>
          <span>Trainiere allein in der Markthalle.</span>
        </button>
        <button id="duel-mode" data-mode="duel" aria-pressed="false">
          <small>Multiplayer　/　Party</small><strong>1v1 · 2v2 · FFA</strong>
          <span>Wählt eure Karte und spielt 1v1, 2v2 oder FFA.</span>
        </button>
      </div>
    </dialog>`
  document.body.append(el)
  const mode=el.querySelector('#mode'),choice=el.querySelector('#lb-modes')
  const party=el.querySelector('#party')
  let duel=false
  mode.onclick=()=>{
    choice.showModal()
    choice.querySelector('[aria-pressed=true]').focus()
  }
  choice.querySelector('.ui-ghost').onclick=()=>choice.close()
  const cards=choice.querySelectorAll('[data-mode]')
  for(const card of cards)card.onclick=()=>{
    duel=card.dataset.mode==='duel'
    for(const entry of cards)entry.setAttribute('aria-pressed',String(card===entry))
    mode.querySelector('small').textContent=card.querySelector('small').textContent.toUpperCase()
    mode.querySelector('strong').textContent=card.querySelector('strong').textContent
    mode.dataset.mode=card.dataset.mode
    mode.querySelector('svg').innerHTML=duel
      ? '<path d="m3 3 18 18M21 3 3 21M3 9V3h6m6 0h6v6"/>'
      : '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="2"/><path d="M12 1v5m0 12v5M1 12h5m12 0h5"/>'
    choice.close()
    mode.focus()
  }
  el.querySelector('#play').onclick=()=>duel?party.click():onPlay()
  el.querySelector('#options').onclick=onSettings
  return el
}

// Screen-space dusk with a broken path of sunlight, beyond the three-dimensional harbor.
function sea(){
  const mat=new T.ShaderMaterial({
    uniforms:{clock:{value:0},ratio:{value:1}},
    vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,.9999,1.);}`,
    fragmentShader:`
    varying vec2 v;uniform float clock,ratio;
    float hash(vec2 p){return fract(sin(dot(p,vec2(23.23,63.31)))*425.243);}
    void main(){
      vec2 p=vec2((v.x-.5)*ratio,v.y-.66);
      float x=p.x-min(.44,.31*ratio);
      float r=length(vec2(x,p.y-.102));
      vec3 c=mix(vec3(1.,.72,.47),vec3(.98,.39,.39),smoothstep(.0,.17,p.y));
      c=mix(c,vec3(.26,.26,.56),smoothstep(.09,.38,p.y));
      c+=vec3(.22,.24,.07)*exp(-r*6.);
      c=mix(c,vec3(1.,.97,.77),1.-smoothstep(.094,.096,r));
      if(p.y<0.){
        float depth=-p.y;
        vec2 q=vec2(p.x*11.,log(depth+.02)*44.);
        q.x+=sin(floor(q.y)*.71+clock*.45)*.7;
        float rip=hash(floor(q));
        c=mix(vec3(.48,.44,.61),vec3(.015,.23,.38),smoothstep(.0,.52,depth));
        c+=vec3(.05,.13,.14)*(rip-.45);
        float sparkle=smoothstep(.22,.86,rip)*exp(-abs(x)*8.);
        c=mix(c,vec3(1.,.61,.39),min(1.,sparkle*1.94));
        if(abs(x)<.1*rip && rip>.63)c=vec3(1.,.88,.62);
      }
      gl_FragColor=vec4(c,1.);
    }`,
    depthWrite:false,depthTest:false
  })
  const mesh=new T.Mesh(new T.PlaneGeometry(2,2),mat)
  mesh.frustumCulled=false
  mesh.renderOrder=-10
  return mesh
}

function harbor(scene){
  let seed=217
  const rand=()=> (seed=seed*16807%2147483647)/2147483647
  const parts=[]
  function part(geometry,color,x,y,z,w,h,d,ry=0,rz=0){
    const g=geometry.index?geometry.toNonIndexed():geometry
    g.deleteAttribute('uv')
    const col=new T.Color(color),colors=new Float32Array(g.attributes.position.count*3)
    for(let i=0;i<colors.length;i+=3)col.toArray(colors,i)
    g.setAttribute('color',new T.BufferAttribute(colors,3))
    parts.push(g.scale(w,h,d).rotateZ(rz).rotateY(ry).translate(x,y,z))
  }
  const box=(...args)=>part(new T.BoxGeometry(),...args)
  const rock=(...args)=>part(new T.IcosahedronGeometry(1,0),...args)
  const cyl=(...args)=>part(new T.CylinderGeometry(.42,.5,1,12),...args)
  for(let i=0;i<28;i++){
    const x=i*1.85-26
    rock(0x756793,x,-1.7,-30,4,.65+rand()*1.25,2,rand())
  }
  for(const s of [-1,1]){
    for(let j=0;j<14;j++){
      const x=s*(4.5+rand()*10),z=-13+rand()*2
      const top=.18+Math.max(0,Math.abs(x)-3)*.21*rand()
      rock(0x504669,x,-.89,z,1.7,top+1.23,1.9,rand())
      if(j%2===0){
        const h=.38+rand()*.63
        box(0xe4b698,x,top+h/2,z,1.1,h,.89)
        box(0xb95250,x,top+h,z,1.17,.13,.98)
        for(let i=-1;i<2;i++)box(i===0?0xffbe56:0x303451,x+i*.32,top+h*.52,z+.45,.15,.23,.04)
      }else rock(0x184758,x,top+.4,z,.27,.87,.27)
    }
  }
  // Cliff lighthouse and a pair of boats.
  const lx=-5.4
  rock(0x354763,lx,-1,-10,2.1,1.83,1.4)
  cyl(0xffdcb7,lx,1.5,-10,.76,1.8,.76)
  cyl(0xc14742,lx,1.83,-10,.75,.32,.75)
  cyl(0x233145,lx,2.39,-10,.92,.16,.92)
  cyl(0xffcd6b,lx,2.64,-10,.49,.39,.49)
  part(new T.ConeGeometry(.42,.3,12),0xa63d4c,lx,2.97,-10,1,1,1)
  for(const [x,z] of [[2.3,-5],[-2.8,-11]]){
    box(0x1d344c,x,-.37,z,1,.12,.32)
    box(0x382f43,x,.16,z,.03,1.15,.03)
    for(const s of [-1,1]){
      const sail=new T.BufferGeometry()
      sail.setAttribute('position',new T.Float32BufferAttribute([s*.04,-.2,0,s*.44,-.18,0,s*.04,s===1?.71:.48,0],3))
      sail.computeVertexNormals()
      part(sail,s===1?0xffe6bc:0xf27554,x,0,z,1,1,1)
    }
  }
  for(let i=0;i<9;i++){
    box(i%2?0xfbb081:0xf69981,rand()*36-18,2.4+rand()*3.8,-18,.9+rand()*6,.035+rand()*.04,.03)
  }
  // Clip the island bases below the water line.
  const ocean=new T.Mesh(new T.PlaneGeometry(90,60),new T.MeshBasicMaterial({color:0x387a91,colorWrite:false}))
  ocean.rotation.x=-Math.PI*.5
  ocean.position.set(0,-.48,-20)
  ocean.renderOrder=-5
  scene.add(ocean)
  // Circular pier.
  part(new T.CylinderGeometry(2.4,2.55,.65,48),0x183246,0,-.355,0,1,1,1)
  part(new T.CylinderGeometry(1.02,1.13,.08,48),0x42727e,0,-.041,0,1,1,1)
  for(let i=0;i<64;i++){
    const a=i*Math.PI/32
    box(i%4?0x6ab8be:0xff9f58,Math.cos(a)*1.28,-.022,-Math.sin(a)*1.28,.09,.013,.028,a)
  }
  const geo=mergeGeometries(parts)
  scene.add(new T.Mesh(geo,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})))
  for(const r of [.88,1.12]){
    const ring=new T.Mesh(new T.RingGeometry(r-.017,r,80),new T.MeshBasicMaterial({color:0x80ffe3}))
    ring.rotation.x=-Math.PI*.5
    ring.position.y=r>1?-.012:.001
    scene.add(ring)
  }
  const shade=new T.Mesh(new T.CircleGeometry(.48,36),new T.MeshBasicMaterial({color:0x0b263e,opacity:.65,transparent:true}))
  shade.rotation.x=-Math.PI*.5
  shade.scale.y=.56
  shade.position.y=.003
  scene.add(shade)
  return shade
}

export function createLobby(renderer,onPlay,onSettings,onEmote){
  const el=controls(onPlay,onSettings)
  const emote=el.querySelector('#emote')
  emote.onclick=onEmote
  let guestStart=null
  function guestDance(on){guestStart=on?performance.now():null}
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(39,1,.02,100)
  camera.position.set(0,1.35,4.35)
  camera.lookAt(0,.852,0)
  const sky=sea()
  scene.add(sky)
  const shadow=harbor(scene),otherShadow=shadow.clone()
  scene.add(otherShadow)
  const hero=createAvatar()
  let guest
  scene.add(hero.root)
  hero.root.rotation.y=Math.PI-.47
  const key=new T.DirectionalLight(0xffeddb,2.2)
  key.position.set(-3,5,4)
  const rim=new T.DirectionalLight(0xff9958,4)
  rim.position.set(3,3,-4)
  scene.add(key,rim,new T.HemisphereLight(0xffedff,0x9dddff,1.42))
  const bone=name=>hero.root.getObjectByName(name)
  const chest=bone('chest'),head=bone('head')
  const arms=[-1,1].map(s=>({s,a:bone('arm'+s),b:bone('lower'+s),p:bone('palm'+s)}))
  const down=new T.Vector3(0,-.298,0)
  let t=0
  function render(dt,emoteTime){
    if((emote.getAttribute('aria-pressed')==='true')!==(emoteTime!=null))
      emote.setAttribute('aria-pressed',String(emoteTime!=null))
    t+=dt
    camera.aspect=renderer.domElement.width/renderer.domElement.height
    const party=el.dataset.partySize
    if(party==='2'&&!guest){
      guest=createAvatar(1)
      guest.root.rotation.y=Math.PI+.47
      scene.add(guest.root)
    }
    camera.position.x=party&&innerWidth>=800&&!el.hasAttribute('data-party-host') ? -Math.min(.86,camera.aspect*.53) : 0
    shadow.position.x=hero.root.position.x=party==='2' ? -.53 : 0
    otherShadow.visible=party==='2'
    if(guest){
      guest.root.visible=party==='2'
      if(guest.root.visible){
        otherShadow.position.x=guest.root.position.x=.53
        const elapsed=guestStart==null?8:(performance.now()-guestStart)/1000
        guest.update({dt,emoteTime:elapsed<8?elapsed:undefined})
      }else guestStart=null
    }
    camera.updateProjectionMatrix()
    sky.material.uniforms.ratio.value=camera.aspect
    sky.material.uniforms.clock.value=t
    hero.update({dt,emoteTime})
    if(emoteTime==null)idle()
    renderer.clear()
    renderer.render(scene,camera)
  }
  function idle(){
    const breathe=Math.sin(t*2.15)
    chest.position.y+=.006*breathe
    chest.rotation.y=.014+.02*breathe
    head.rotation.y=.36+.12*Math.sin(t*.75)
    for(const {s,a,b,p} of arms){
      a.rotation.set(-.19+.03*breathe,0,s*.27)
      b.position.copy(down).applyQuaternion(a.quaternion).add(a.position)
      b.rotation.set(.47+.04*breathe,0,s*.03)
      p.position.copy(down).applyQuaternion(b.quaternion).add(b.position)
      p.rotation.set(0,0,s*.1)
    }
  }
  return {render,guestDance,show(){el.hidden=false},hide(){guestStart=null;el.querySelector('#lb-modes').close();el.hidden=true}}
}


