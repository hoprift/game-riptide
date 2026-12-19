import {test} from 'node:test'
import assert from 'node:assert/strict'
import {emoteAt,createEmoteWheel} from './emote-wheel.js'
import {EMOTES} from './emote.js'

test('all emote icons map clockwise from north with a neutral centre',()=>{
  assert.equal(emoteAt(0,0,30),null)
  assert.equal(emoteAt(-30,0,30),null)
  EMOTES.forEach((name,index)=>{
    for(const offset of [-.49,0,.49]){
      const angle=(index+offset)*Math.PI*2/EMOTES.length
      assert.equal(emoteAt(100*Math.sin(angle),-100*Math.cos(angle),30),index,name)
    }
  })
})

test('absolute and locked movement, cancellation and repeated keydown',t=>{
  const stub=()=>({classList:{add(){},remove(){}},style:{},setAttribute(){},getBoundingClientRect:()=>({width:448,height:448,left:0,top:0})})
  globalThis.document={body:{append(){}},createElement:()=>({querySelector:stub,querySelectorAll:()=>EMOTES.map(stub)})}
  t.after(()=>delete globalThis.document)
  const wheel=createEmoteWheel()
  wheel.open()
  assert.equal(wheel.release(),null)
  wheel.open()
  wheel.move({clientX:224,clientY:50})
  wheel.open()
  assert.equal(wheel.release(),0)
  assert.equal(wheel.release(),null)
  wheel.open()
  wheel.move({clientX:12,clientY:200})
  wheel.cancel()
  assert.equal(wheel.active,false)
  assert.equal(wheel.release(),null)
  document.pointerLockElement={}
  wheel.open()
  wheel.move({movementX:66,movementY:0})
  assert.equal(wheel.release(),1)
  wheel.open()
  wheel.move({movementX:-70,movementY:0})
  wheel.move({movementX:70,movementY:0})
  assert.equal(wheel.release(),null)
})
