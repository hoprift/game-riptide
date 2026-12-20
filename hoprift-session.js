import { gameSession } from './vendor/hoprift-sdk/game.js'

export const game=await gameSession('riptide')()
export const gameSettings=game.settings
