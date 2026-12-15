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
    if(visible){
      try{localName=localStorage.getItem('riptide.name')}catch{}
    }
  }
  function update(state,kills){
    if(board.hidden||performance.now()<next)return
    next=performance.now()+200
    const players=state?[...state.players].sort((a,b)=>Number(b.id===state.you)-Number(a.id===state.you)):
      [{name:localName||'Du',score:kills}]
    while(rows.rows.length>players.length)rows.deleteRow(-1)
    players.forEach((p,i)=>{
      const row=rows.rows[i]||rows.insertRow()
      const cells=[p.name,p.ping==null?'—':p.ping+' ms',p.score,players[1-i]?.score??0]
      cells.forEach((value,j)=>{
        const cell=row.cells[j]||row.insertCell()
        if(cell.textContent!==String(value))cell.textContent=value
      })
    })
  }
  return {show,update}
}
