import test from 'node:test'
import assert from 'node:assert/strict'
import {createAvatar} from './avatar.js'
import {createMotionBuffer} from './remote-motion.js'

test('Forward stance tracks ground speed and running includes flight',()=>{
  for(const speed of [2.8,5.3,8.6]){
    const {root,update}=createAvatar()
    const feet=[-1,1].map(s=>root.getObjectByName('shoe'+s))
    const waist=root.getObjectByName('waist')
    const dt=1/120
    let flight=0,contacts=0
    for(let i=0;i<360;i++){
      const z=feet[0].position.z
      update({dt,speed,silent:speed===2.8})
      if(i<120)continue
      if(feet.every(f=>f.position.y+waist.position.y>.13))flight++
      if(feet[0].position.y+waist.position.y<.099&&Math.abs(z)<.12){
        assert.ok(Math.abs((feet[0].position.z-z)/dt-speed)<.08)
        contacts++
      }
    }
    assert.ok(contacts>5)
    assert.equal(flight>0,speed>3)
  }
})

test('Forward runs keep knees over their own foot track and elbows close to the torso',()=>{
  for(const speed of [5.3,8.6]){
    const {root,update}=createAvatar()
    const limbs=[-1,1].map(s=>({
      s,knee:root.getObjectByName('shin'+s),foot:root.getObjectByName('shoe'+s),
      elbow:root.getObjectByName('lower'+s)
    }))
    for(let i=0;i<240;i++){
      update({dt:1/120,speed})
      if(i<120)continue
      root.updateMatrixWorld()
      for(const {s,knee,foot,elbow} of limbs){
        const track=s*foot.matrixWorld.elements[12]
        assert.ok(track>.075&&track<.11)
        assert.ok(Math.abs(s*knee.matrixWorld.elements[12]-track)<.025)
        assert.ok(Math.abs(elbow.matrixWorld.elements[12])<.31)
      }
    }
  }
})

test('Sprint keeps the grip in front of the chest through the full arm swing',()=>{
  const {socket,update}=createAvatar()
  const samples=[]
  for(let i=0;i<240;i++){
    update({dt:1/120,speed:8.6})
    if(i>=120)samples.push(socket.position.z)
  }
  assert.ok(Math.max(...samples)<-.12)
  assert.ok(Math.min(...samples)<-.31)
})

test('Draw clears the shoulder and returns to the original pose without elbow flips',()=>{
  const {root,socket,update}=createAvatar()
  const elbow=root.getObjectByName('lower1').position
  const rest=socket.position.clone(),previous=elbow.clone()
  for(let i=0;i<=100;i++){
    update({draw:i/100})
    assert.ok(previous.distanceTo(elbow)<.05)
    previous.copy(elbow)
    if(i===0)assert.equal(socket.visible,false)
    if(i===26)assert.ok(socket.visible&&socket.position.z>.18)
    if(i===45)assert.ok(socket.position.y>.26&&socket.position.x>.34)
  }
  assert.ok(socket.position.equals(rest))
})

test('Remote draw interpolates only within the current item',()=>{
  const motion=createMotionBuffer()
  for(const [stamp,index,draw] of [[0,0,1],[50,1,.1],[100,1,.3]]){
    motion.push({stamp,index,draw,x:0,y:0,z:0},stamp)
  }
  assert.equal(motion.sample(80).draw,1)
  assert.equal(motion.sample(130).draw,.2)
})
