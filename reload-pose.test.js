import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createWeapon} from './arsenal.js'
import {choices} from './gameplay.js'
import {reloadBeats} from './handling-sounds.js'

test('partial magazines and empty weapons have distinct poses and return to rest',()=>{
  for(const id of choices.flat()){
    const weapon=createWeapon(id,true)
    const rig=id===8?weapon.root.children[0]:weapon.root
    const [out,,close]=reloadBeats[id]
    const draw=(reload,reloadEmpty)=>{
      weapon.update({reload,reloadEmpty,ammo:reloadEmpty?0:1})
      assert.ok(rig.position.toArray().every(Number.isFinite))
      return rig.rotation.z
    }
    const rest=draw(0,false)
    assert.ok(draw(out+.06,false)-draw(out+.06,true)>.2)
    assert.ok(draw(close-.035,false)-draw(close-.035,true)>.14)
    assert.equal(draw(0,false),rest)
  }
})
