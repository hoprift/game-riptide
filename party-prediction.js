import {knife} from './gameplay.js'
import {correctionWeight} from '@kern/runtime'
// Input batches and their acknowledgments use the same sequence within a round.
// Replaying movement must not replay sounds or other one-shot effects.
export function createPrediction(){
  const outstanding=[]
  const drift=[0,0,0]
  function smooth(position,dt){
    const decay=correctionWeight(dt,Math.hypot(...drift),.18)
    position.x+=drift[0]*=decay
    position.y+=drift[1]*=decay
    position.z+=drift[2]*=decay
  }
  let player,seq=0,ack=-1,batch=[],elapsed=0,snapshot,lastKeys,edge=false
  function reset(){
    player=snapshot=undefined
    seq=0
    lastKeys=undefined
    ack=-1
    drift.fill(0)
    outstanding.length=0
    discard()
  }
  function discard(){
    edge=false
    batch=[]
    elapsed=0
  }
  function suspend(){
    snapshot=undefined
    drift.fill(0)
    outstanding.length=0
    discard()
    lastKeys=undefined
    ack=-1
  }
  function predict(next,dt,keys,yaw,event,aim){
    player=next
    if(snapshot){
      player.restore(snapshot)
      snapshot=undefined
    }
    if(dt<=0||batch.length>=24||elapsed+dt>.35||outstanding.length>=16)return
    const step=player.update(dt,keys,yaw,event,aim)
    // Keep an edge pending across backpressure until the batch is accepted.
    if(lastKeys)for(let i=3;i<9;i++)if(step[i]!==lastKeys[i])edge=true
    lastKeys=step
    batch.push(step)
    elapsed+=dt
  }
  function send(pose,transmit){
    if(outstanding.length>=16||!transmit({...pose,seq:seq+1,inputs:batch}))return false
    // The wire protocol carries a single equipped weapon per input batch.
    outstanding.push({seq:++seq,inputs:batch,knife:pose.index===knife})
    discard()
    return true
  }
  function reconcile({seq:id,motion}){
    if(!Number.isSafeInteger(id)||id<0||id<=ack||id>seq||
       !Array.isArray(motion)||motion.length<34||!motion.every(Number.isFinite))return false
    ack=id
    while(outstanding.length&&outstanding[0].seq<=ack)outstanding.shift()
    if(!player){snapshot=motion;return true}
    const before=player.position.toArray()
    player.restore(motion)
    for(const entry of outstanding)for(const input of entry.inputs)player.step(input,undefined,entry.knife)
    for(const input of batch)player.step(input)
    // Only the rendered view eases small corrections. Never interpolate a respawn.
    drift[0]+=before[0]-player.position.x
    drift[1]+=before[1]-player.position.y
    drift[2]+=before[2]-player.position.z
    if(Math.hypot(...drift)>.18)drift.fill(0)
    return true
  }
  return {reset,suspend,predict,send,reconcile,smooth,get sent(){return seq},
    get due(){return (edge&&elapsed>=.016)||batch.length>=20||elapsed>=.24}}
}
