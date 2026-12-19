import {init,KERN_VERSION,KERN_ABI} from '@kern/runtime'
import {loadBytes} from '#kern-source'

async function boot(){
  try{
    if(KERN_VERSION!=='0.37.0-riptide.1'||KERN_ABI!==1)throw Error('Kern SDK inkompatibel')
    return await init(await loadBytes())
  }catch(error){
    if(typeof document!=='undefined'){
      const alert=document.createElement('p')
      alert.role='alert'
      alert.style.cssText='position:fixed;inset:0;display:grid;place-items:center;z-index:2147483647;background:#101d2a;color:white'
      alert.textContent='Kern konnte nicht geladen werden. Bitte lade das Spiel neu.'
      document.body.append(alert)
    }
    throw error
  }
}
export const {shooter_motion,shooter_sight,shooter_weapon,shooter_training}=await boot()
