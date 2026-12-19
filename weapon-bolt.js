import {MathUtils} from 'three'
import {attachBolt} from './weapon-models.js'
import {reloadBeats} from './forma-media/handling-sounds.js'

const smooth=MathUtils.smoothstep
export function bindBolt(root,id,firstPerson){
  if(id===5||id===12)return ()=>{}
  if(id===11){
    const hammer=root.getObjectByName('hammer')
    return ({fire=0}={})=>{hammer.rotation.z=-.58-.52*smooth(fire,.28,.95)}
  }
  const slide=id===0||id===8||id===9
  const action=root.getObjectByName('action')
  const other=id===8?root.children[1].getObjectByName('action'):null
  const bolt=slide?null:attachBolt(root,id)
  const close=reloadBeats[id][2]
  const holdOpen=slide||id===2||id===6||id===7
  let shot=-Infinity,previous=0
  return ({time=0,fire=0,ammo,reload=0,reloadEmpty=ammo===0,rightShot=true,draw=1,mantle=0}={})=>{
    if(fire===1||fire>previous+.1)shot=time-(1-fire)*.15
    previous=fire
    if(reload||draw<1||mantle||time<shot)shot=-Infinity
    const age=time-shot
    const closeMotion=1-smooth(reload,close-.049,close)
    const release=reload?reloadEmpty&&closeMotion:ammo===0
    if(slide){
      const recoil=reload?0:smooth(fire,.24,.89)
      // The right pistol fires on odd remaining counts, exhausting its
      // magazine one round sooner than the left.
      const lastRight=id===8&&ammo===1&&(!reload||reload<close)
      if(action)action.position.z=(id===0?5.3:4.5)*(lastRight?1:release||((!other||rightShot)?recoil:0))
      if(other)other.position.z=4.5*(release||(!rightShot?recoil:0))
      return
    }
    let cycle
    if(id===3){
      cycle=smooth(age,.14,.32)*(1-smooth(age,.39,.56))
    }else if(id===4){
      cycle=firstPerson?action.position.z/9:smooth(age,.14,.29)*(1-smooth(age,.33,.46))
      if(!firstPerson&&action)action.position.z=9*cycle
    }else{
      const threshold=(id===6||id===10) ? .65 : (id===1||id===2) ? .44 : .2
      cycle=smooth(fire,threshold,.96)
    }
    if(reload)cycle=reloadEmpty?closeMotion*(holdOpen?1:smooth(reload,close-.14,close-.065)):0
    else if(holdOpen&&ammo===0)cycle=1
    bolt.position.z=bolt.userData.stroke*cycle
    if(id===3)bolt.children[0].rotation.z=-.76*(reload?cycle:smooth(age,.07,.15)*(1-smooth(age,.55,.64)))||0
  }
}
