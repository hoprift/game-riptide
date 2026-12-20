import {scoreboard} from './vendor/hoprift-sdk/game.js'
import {game as session} from './hoprift-session.js'
import './scoreboard.css'

export function createScoreboard(){
  return scoreboard(()=>session.player?.name||session.values.get('riptide.name'))
}
