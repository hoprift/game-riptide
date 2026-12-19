import test from 'node:test'
import assert from 'node:assert/strict'
import {createDamageLog} from './death-recap.js'

test('recap counts only local combat, reveals surviving rivals only after the round',()=>{
  const log=createDamageLog()
  const state={you:1,mode:'2v2',round:2,phase:'live',players:[
    {id:1,team:0,hp:100},{id:2,team:0,hp:85},
    {id:3,team:1,hp:100,shield:27,name:'Mika'},{id:4,team:1,hp:0}
  ]}
  log.hit({by:1,target:3,damage:73},1)
  log.hit({by:2,target:4,damage:33},1)
  log.hit({by:4,target:1,damage:183},1)
  assert.equal(log.report(state),null)
  log.hit({by:3,target:1,damage:17,killed:true},1)
  state.players[0].hp=0
  assert.deepEqual(log.report(state),{dealt:73,received:200,killer:'Mika',round:2,survivors:[]})
  state.phase='break'
  assert.deepEqual(log.report(state).survivors,[{name:'Mika',hp:100,shield:27}])
  state.phase='finished'
  state.mode='ffa'
  assert.equal(log.report(state).survivors.length,2)
})
test('after reconnect the server supplies the entire round, including missed hits',()=>{
  const log=createDamageLog()
  log.hit({by:1,target:3,damage:18},1)
  const state={you:1,mode:'1v1',round:2,phase:'finished',players:[
    {id:1,hp:0,dealt:91,received:200,killer:3},{id:3,hp:100,shield:9,name:'Mika'}
  ]}
  assert.deepEqual(log.report(state),{dealt:91,received:200,killer:'Mika',round:2,
    survivors:[{name:'Mika',hp:100,shield:9}]})
})