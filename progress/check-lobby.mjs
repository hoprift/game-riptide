import {chromium} from "playwright"
import fs from 'node:fs'
const b=await chromium.launch({executablePath:'C:/Users/Marius/AppData/Local/ms-playwright/chromium_headless_shell-1243/chrome-headless-shell-win64/chrome-headless-shell.exe',args:['--enable-unsafe-swiftshader']})
const p=await b.newPage({viewport:{width:1200,height:720}})
p.on('pageerror',console.log)
await p.route('http://preview/**',r=>{let f=r.request().url().slice(15); return f.endsWith('.jpg')?r.abort():f?r.fulfill({contentType:'text/javascript',body:fs.readFileSync(f,'utf8').replace("import './lobby.css'",'')}):r.fulfill({contentType:'text/html',body:'<body style="margin:0;"><script type=importmap>{"imports":{"three":"/node_modules/three/build/three.module.js","three/addons/":"/node_modules/three/examples/jsm/"}}</script>'})})
await p.goto('http://preview/')
await p.addStyleTag({path:'ui.css'});await p.addStyleTag({path:'lobby.css'})
await p.evaluate(async()=>{
const T=await import('three'),{createLobby}=await import('/lobby.js')
const r=new T.WebGLRenderer({antialias:true})
r.setSize(1200,720)
document.body.appendChild(r.domElement)
const l=createLobby(r,()=>window.played=true,()=>window.config=true)
l.render(.01)
})
await p.screenshot({path:'progress/check-lobby.jpg',quality:92})
await p.click('#mode')
await p.click('.lb-choice')
await p.click('#options')
await p.click('#play')
console.log(await p.evaluate(()=>window.played&&window.config&&document.querySelector('.lb-choice').hidden))
await b.close()



