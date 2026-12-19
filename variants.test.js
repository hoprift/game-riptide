import test from 'node:test'
import assert from 'node:assert/strict'
import {createWeapon} from './arsenal.js'
import {skinNames,palettes} from './variants.js'
import {catalog} from './gameplay.js'

function enamelMaps(weapon){
  const maps=new Set()
  weapon.root.traverse(m=>{
    if(!m.material?.isMeshStandardMaterial||!m.material.map?.isDataTexture)return
    assert.equal(m.geometry.attributes.uv.count,m.geometry.attributes.position.count)
    maps.add(m.material.map)
  })
  return [...maps]
}

test('each new finish has one patterned texture shared across camera views',()=>{
  assert.equal(new Set(skinNames).size,catalog.length)
  const textures=new Set()
  for(let id=0;id<catalog.length;id++){
    assert.ok(palettes[id][2])
    const [map,...extra]=enamelMaps(createWeapon(id,false,2))
    assert.ok(map,skinNames[id])
    assert.equal(extra.length,0)
    assert.equal(enamelMaps(createWeapon(id,true,2))[0],map)
    textures.add(map)
    for(const variant of [0,1])assert.equal(enamelMaps(createWeapon(id,false,variant)).length,0)
  }
  assert.equal(textures.size,catalog.length)
})

test('custom blade does not tint earlier bayonet models',()=>{
  const base=createWeapon(5,true,0)
  const grip=base.root.getObjectByName('Riptide / Breakwater').getObjectByName('Ceramic')
  const custom=createWeapon(5,true,2)
  const newGrip=custom.root.getObjectByName('Riptide / Breakwater').getObjectByName('Ceramic')
  assert.equal(grip.material.color.getHex(),palettes[5][0])
  assert.equal(newGrip.material.color.getHex(),0x424a55)
  const knife=custom.root.getObjectByName('Riptide / Breakwater')
  const spine=knife.getObjectByName('Gunmetal')
  const uv=spine.geometry.attributes.uv
  assert.ok(spine.userData.spineCount>0&&spine.userData.spineCount<uv.count)
  for(let i=0;i<uv.count;i++)assert.equal(uv.getY(i)<.75,i<spine.userData.spineCount)
  assert.equal(knife.getObjectByName('Brushed steel').material.color.getHex(),0x909aa2)
})

test('Monarch only coats the barrel shroud in both views',()=>{
  for(const first of [true,false]){
    const {root}=createWeapon(11,first,2)
    const coated=[]
    root.traverse(m=>{if(m.material?.isMeshStandardMaterial&&m.material.map?.isDataTexture)coated.push(m.name)})
    assert.deepEqual(coated,['barrelShroud'])
    assert.equal(root.getObjectByName('magnumGrip').material.color.getHex(),0x343941)
    const cylinder=root.getObjectByName('cylinder')
    assert.equal(cylinder.children[0].material.color.getHex(),0x525a63)
    assert.ok(cylinder.children.every(m=>!m.material.map))
  }
})
