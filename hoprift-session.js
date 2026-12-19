import { openGame } from './vendor/hoprift-sdk/game.js'

export const game=await openGame('riptide')
export const gameSettings=game.settings
