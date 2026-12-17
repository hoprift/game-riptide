// Input batches and their acknowledgments use the same sequence within a round.
// Replaying movement must not replay sounds or other one-shot effects.
export function createPrediction(){
  const outstanding=[]
  let player,seq=0,ack=-1,batch=[],elapsed=0,snapshot
  function reset(){
    player=snapshot=undefined
    seq=0
    ack=-1
    outstanding.length=0
    discard()
  }
  function discard(){
    batch=[]
    elapsed=0
  }
  function suspend(){
    outstanding.length=0
    discard()
    ack=-1
  }
  function predict(next,dt,keys,yaw,event,aim){
    player=next
    if(snapshot){
      player.restore(snapshot)
      snapshot=undefined
    }
    if(dt<=0||batch.length>=24||elapsed+dt>.35||outstanding.length>=16)return
    batch.push(player.update(dt,keys,yaw,event,aim))
    elapsed+=dt
  }
  function send(pose,transmit){
    if(outstanding.length>=16||!transmit({...pose,seq:seq+1,inputs:batch}))return false
    outstanding.push({seq:++seq,inputs:batch})
    discard()
    return true
  }
  function reconcile({seq:id,motion}){
    if(!Number.isSafeInteger(id)||id<0||id<=ack||id>seq||
       !Array.isArray(motion)||motion.length<34||!motion.every(Number.isFinite))return false
    ack=id
    while(outstanding.length&&outstanding[0].seq<=ack)outstanding.shift()
    if(!player){snapshot=motion;return true}
    player.restore(motion)
    for(const entry of outstanding)for(const input of entry.inputs)player.step(input)
    for(const input of batch)player.step(input)
    return true
  }
  return {reset,suspend,predict,send,reconcile,
    get due(){return batch.length>=20||elapsed>=.24}}
}
