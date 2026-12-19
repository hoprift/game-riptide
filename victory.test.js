import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createAvatar} from './avatar.js'
import {bindVictory,winners} from './victory.js'

test('victory only includes the winning squad after match completion',()=>{
  const players=[{id:'a',team:1},{id:'b',team:0},{id:'c',team:1}]
  const match={players,winner:'c',mode:'2v2',phase:'finished'}
  assert.deepEqual(winners(match),[players[2],players[0]])
  assert.deepEqual(winners({...match,mode:'ffa'}),[players[2]])
  assert.deepEqual(winners({...match,phase:'break'}),[])
  assert.deepEqual(winners({...match,winner:null}),[])
})

test('victory chest tap and punch keep glove and elbow connected on both rigs',()=>{
  for(const s of [-1,1]){
    const actor=createAvatar(s>0?1:0),pose=bindVictory(actor,s)
    const point=name=>actor.root.getObjectByName(name+s).position
    for(let i=0;i<180;i++){
      pose(i/60,1/60)
      for(const [a,b] of [['arm','lower'],['lower','palm']]){
        assert.ok(Math.abs(point(a).distanceTo(point(b))-.298)<.001,'arm length frame '+i)
      }
      if(i===24)assert.ok(Math.abs(point('palm').x)<.09)
      if(i===60)assert.ok(point('palm').y>.5)
    }
  }
})
