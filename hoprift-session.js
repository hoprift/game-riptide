import { Hoprift, standaloneSettings } from './vendor/hoprift-sdk/game.js'

const sdk=await Hoprift.init('shooter')

export const gameSettings=sdk?.settings??standaloneSettings('riptide')
