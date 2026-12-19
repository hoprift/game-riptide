import {game as session} from './hoprift-session.js'
import './scoreboard.css'

export function createScoreboard(){
  const board=document.createElement('section')
  board.id='scoreboard'
  board.hidden=true
  board.setAttribute('aria-label','Spielerliste')
  board.innerHTML=`
    <table><thead><tr><th>Spieler</th><th>Ping</th><th>Kills</th><th>Tode</th></tr></thead>
    <tbody></tbody></table>`
  document.body.append(board)
  const rows=board.querySelector('tbody')
  let next=0,localName
  function show(visible){
    board.hidden=!visible
    next=0
    if(visible)localName=session.player?.name||session.values.get('riptide.name')
  }
  function update(state,kills){
    if(board.hidden||performance.now()<next)return
    next=performance.now()+200
    const players=state?[...state.players].sort((a,b)=>Number(b.id===state.you)-Number(a.id===state.you)):
      [{name:localName||'Du',score:kills}]
    const ranked=state?.mode==='ffa'
    board.querySelector('th').textContent=ranked?'Spieler · Siege':'Spieler'
    while(rows.rows.length>players.length)rows.deleteRow(-1)
    players.forEach((p,i)=>{
      const row=rows.rows[i]||rows.insertRow()
      const name=(state?.mode==='2v2'?(p.team?'B · ':'A · '):'')+p.name
      const cells=[ranked?p.score+' · '+name:name,p.ping==null?'—':p.ping+' ms',p.kills??p.score,p.deaths??0]
      cells.forEach((value,j)=>{
        const cell=row.cells[j]||row.insertCell()
        if(cell.textContent!==String(value))cell.textContent=value
      })
    })
  }
  return {show,update}
}
