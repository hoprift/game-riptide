import {MathUtils} from 'three'
import {reloadBeats} from './handling-sounds.js'

const smooth=MathUtils.smoothstep

// Applied after the clip, which reconstructs the base transforms every frame.
// Full reloads drop the empty magazine, then cycle the action. On a tactical
// change the support hand carries the part-full magazine back towards the belt.
export function applyReloadPose(root,pose,index){
  const t=pose.reload
  if(!t||!reloadBeats[index])return
  const [out,seat,close]=reloadBeats[index]
  function animate(rig,side){
    const glove=rig.getObjectByName('glove')
    if(!glove)return
    if(pose.reloadEmpty){
      const rack=smooth(t,seat,close-.035)*(1-smooth(t,close-.035,close+.03))
      const slam=smooth(t,close-.035,close)*(1-smooth(t,close,1))
      rig.rotation.z-=side*.16*rack
      // Turn the visible receiver face towards the camera through the pull.
      if(index===1||index===2||index===3||index===7){
        rig.rotation.y+=.31*smooth(t,seat-.08,seat+.03)*(1-smooth(t,close,1))
      }
      rig.rotation.x+=.048*rack-.045*slam
      rig.position.z+=.019*rack-.011*slam
      // Follow the moving handle with the thumb, then release before closure.
      const bolt=rig.getObjectByName('boltCarrier')
      const grip=bolt?.userData.grip
      if(grip){
        const grasp=smooth(t,seat-.035,close-.14)*(1-smooth(t,close-.05,close+.065))
        const lift=index===3?-bolt.getObjectByName('boltHandle').rotation.z:0
        glove.position.x+=(grip.x+4.6-glove.position.x)*grasp
        glove.position.y+=(grip.y+3.4*Math.sin(lift)-6.4-glove.position.y)*grasp
        glove.position.z+=(grip.z+bolt.position.z+36-glove.position.z)*grasp
        glove.rotation.z+=(-.22-glove.rotation.z)*grasp
        return
      }
      // The cylinder and hinge close in their own articulated clips.
      if(index<11){
        glove.position.z+=(index===4?9:index===0||index===9?10:21)*rack
        glove.position.y+=(index===4?1:11)*rack
        glove.position.x+=(index===4?0:3)*rack
        glove.rotation.z-=.36*rack
      }
      return
    }
    const change=smooth(t,0,out)*(1-smooth(t,seat,1))
    rig.rotation.z+=side*.24*change
    rig.rotation.y-=side*.13*change
    rig.position.y-=.019*change
    const saved=rig.children.find(part=>part.name==='charge'&&part.material?.transparent)
    if(saved?.visible){
      const withdraw=smooth(t,out,seat-.08)
      saved.rotation.set(-.19*withdraw,.12*withdraw,.26*withdraw)
      saved.position.set(-23*withdraw,-28*withdraw,13*withdraw)
      saved.material.opacity=1-smooth(withdraw,.6,1)
    }
  }
  if(index===8){
    animate(root.children[0],1)
    animate(root.children[1],-1)
  }else animate(root,1)
}
