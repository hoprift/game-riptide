import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {applyEnvironment} from './environment.js'

test('quality changes preserve authored light baselines and apply the grade once',()=>{
 const root=new T.Group()
 root.userData.environmentStyle={preset:'golden',sunIntensity:1.2,wind:.7}
 const lamp=new T.DirectionalLight('#ffffff',2)
 const palm=new T.Mesh(new T.BoxGeometry(),new T.MeshStandardMaterial())
 palm.name='Sirocco_palm'
 root.add(lamp,palm)
 const high=applyEnvironment(root,'high',true)
 const shader={...T.ShaderLib.standard,uniforms:{}}
 palm.material.onBeforeCompile(shader)
 assert.equal(shader.uniforms.rtDirect.value,false)
 assert.ok(shader.vertexShader.includes('kernBreeze'))
 high.update(.1)
 assert.ok(shader.uniforms.kernBreeze.value.x>0)
 const low=applyEnvironment(root,'low',false)
 assert.equal(lamp.intensity,2.4)
 assert.equal(shader.uniforms.rtDirect.value,true)
 assert.equal(low.profile.shadowSize,0)
 assert.ok(low.profile.wind<high.profile.wind)
 assert.equal(root.userData.environmentStyle.wind,.7)
})

test('only the authored water material receives the surface shader',()=>{
 for(const name of ['riptide_sea','blockout']){
  const mesh=new T.Mesh(new T.BoxGeometry(),new T.MeshStandardMaterial({name}))
  applyEnvironment(mesh,'medium',false)
  const shader={...T.ShaderLib.standard,uniforms:{}}
  mesh.material.onBeforeCompile(shader)
  assert.equal(shader.fragmentShader.includes('rtSea'),name==='riptide_sea')
  assert.equal(shader.fragmentShader.includes('kernLand'),name==='blockout')
 }
})
