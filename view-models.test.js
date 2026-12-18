import test from 'node:test'
import assert from 'node:assert/strict'
import {Group} from 'three'
import {viewModels} from './view-models.js'

test('weapon changes detach unused rigs and shader preparation restores the scene',()=>{
  const hands=new Group(),socket=new Group(),avatar=new Group(),scene=new Group()
  avatar.add(socket)
  const mount=viewModels(hands,socket)
  const entries=[0,1,2].map(()=>({fp:{root:new Group()},tp:{root:new Group()}}))
  mount.select(entries[0],false)
  mount.select(entries[0],false)
  assert.equal(hands.children.length,1)
  assert.throws(()=>mount.prepare(entries,avatar,scene,()=>{
    assert.equal(hands.children.length,3)
    assert.equal(socket.children.length,3)
    assert.equal(avatar.parent,scene)
    throw Error('compile interrupted')
  }),/compile interrupted/)
  assert.equal(avatar.parent,null)
  assert.deepEqual(hands.children,[entries[0].fp.root])
  mount.select(entries[2],true)
  assert.equal(hands.children.length,0)
  assert.deepEqual(socket.children,[entries[2].tp.root])
  mount.select(null)
  assert.equal(socket.children.length,0)
})
