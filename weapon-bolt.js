import {createBoltMotion} from '@kern/runtime'
import {attachBolt} from './weapon-models.js'
import {reloadBeats} from './forma-media/handling-sounds.js'

export function bindBolt(root,id,firstPerson){
  if(id===5||id===12)return ()=>{}
  const motion=createBoltMotion(id,reloadBeats[id][2],firstPerson)
  if(id===11){
    const hammer=root.getObjectByName('hammer')
    return (input={})=>{hammer.rotation.z=motion(input).hammerZ}
  }
  const action=root.getObjectByName('action')
  const other=id===8?root.children[1].getObjectByName('action'):null
  const bolt=id===0||id===8||id===9?null:attachBolt(root,id)
  return (input={})=>{
    const pose=motion(input,action?.position.z)
    if(action&&pose.actionZ!==undefined)action.position.z=pose.actionZ
    if(other)other.position.z=pose.otherZ
    if(bolt)bolt.position.z=bolt.userData.stroke*pose.bolt
    if(id===3)bolt.children[0].rotation.z=pose.handleZ
  }
}
