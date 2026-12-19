// Shared by the game and server snapshot exporter. Keep the order stable.
import {createFrostwerk} from './frostwerk.js'
import {createMomiji} from './momiji.js'
import {createSirocco} from './sirocco.js'
import {createNordkai} from './nordkai.js'
import {createPelagos} from './pelagos.js'
import {createZephyr} from './zephyr.js'

export const arenas=new Map([
  ['frostwerk',createFrostwerk],
  ['momiji',createMomiji],
  ['sirocco',createSirocco],
  ['nordkai',createNordkai],
  ['pelagos',createPelagos],
  ['zephyr',createZephyr]
])
