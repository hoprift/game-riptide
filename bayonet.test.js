import test from 'node:test'
import assert from 'node:assert/strict'
import {createBayonet} from './bayonet.js'

test('Inspect starts in the current pose without snapping either hand or cancelling stride',()=>{
  const {root,update}=createBayonet(true)
  for(const speed of [0,8.6]){
    function sample(seconds){
      update({time:.75,speed,dt:1/60},seconds)
      root.updateMatrixWorld(true)
      const values=[]
      root.traverse(node=>{if(node.isMesh)values.push(...node.matrixWorld.elements)})
      return values
    }
    const idle=sample(0)
    const delta=t=>Math.max(...sample(t).map((v,i)=>Math.abs(v-idle[i])))
    assert.ok(delta(1/60)<.0001)
    assert.ok(delta(.25)>.001)
    assert.ok(delta(6)<.0001)
  }
})
