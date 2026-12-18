import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createGraphics} from './graphics.js'

test('offscreen culling is render-only and restores visibility even after a render failure',()=>{
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(60,1,.1,100)
  const scenery=new T.Group()
  scene.add(scenery)
  const prop=new T.Mesh(new T.BoxGeometry())
  prop.position.z=30
  scenery.add(prop)
  const renderer={
    shadowMap:{},clear(){},
    render(){
      assert.equal(prop.visible,false)
      throw Error('interrupted draw')
    }
  }
  const graphics=createGraphics(renderer,new T.Scene())
  assert.equal(graphics.configure({graphics:'low',shadows:true}),.75)
  assert.equal(renderer.shadowMap.enabled,false)
  assert.throws(()=>graphics.draw({scene,scenery},camera,1/60,false,0,0),/interrupted draw/)
  assert.equal(prop.visible,true)
  prop.position.z=-10
  renderer.render=()=>assert.equal(prop.visible,true)
  graphics.draw({scene,scenery},camera,1/60,false,0,0)
})
