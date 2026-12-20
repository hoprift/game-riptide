import {init,KERN_VERSION,KERN_ABI,runtimeLoader} from '@kern/runtime'
import {loadGame} from './vendor/hoprift-sdk/game.js'
import {loadBytes} from '#kern-source'

const boot=runtimeLoader(KERN_VERSION,KERN_ABI,async()=>init(await loadBytes()),'0.41.0')
export const {shooter_motion,shooter_sight,shooter_weapon,shooter_training}=await loadGame(boot,{
  message:'Kern konnte nicht geladen werden. Bitte lade das Spiel neu.',
  background:'#101d2a'
})
