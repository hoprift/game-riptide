import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createAvatar} from './avatar.js'
import {EMOTES} from './emote.js'

test('all emotes hide equipment mid-clip and restore the ordinary pose on cancellation',()=>{
  const actor=createAvatar()
  const bone=name=>actor.root.getObjectByName(name)
  const rest=bone('palm1').position.clone()
  const poses=new Set()
  for(let id=0;id<EMOTES.length;id++){
    actor.update({emoteId:id,emoteTime:.62})
    assert.equal(actor.socket.visible,false)
    poses.add(bone('palm1').position.toArray().map(n=>n.toFixed(2)).join(','))
    actor.update({})
    assert.equal(bone('fingers').visible,false)
    assert.equal(bone('gesture').visible,false)
    assert.equal(actor.socket.visible,true)
    assert.ok(rest.distanceTo(bone('palm1').position)<1e-6)
  }
  assert.equal(poses.size,5)
})
test('new emotes keep elbows in reach and feet grounded throughout each loop',()=>{
  const actor=createAvatar(1,true)
  const bone=name=>actor.root.getObjectByName(name)
  for(let id=1;id<=4;id++)for(let f=0;f<=480;f++){
    actor.update({emoteId:id,emoteTime:f/60,dt:1/60})
    for(const s of [-1,1]){
      const elbow=bone('lower'+s).position
      assert.ok(elbow.distanceTo(bone('arm'+s).position)<.30)
      assert.ok(elbow.distanceTo(bone('palm'+s).position)<.30)
      assert.ok(Math.abs(bone('shoe'+s).position.y+bone('waist').position.y-.098)<.001)
    }
  }
})
