import {test} from 'node:test'
import assert from 'node:assert/strict'
import {elimination} from './killfeed.js'

const state={you:'a',phase:'live',mode:'2v2',players:[
  {id:'a',name:'Mika',team:0},{id:'b',name:'Alex',team:0},
  {id:'c',name:'Luna',team:1},{id:'d',name:'<b>X</b>',team:1}
]}
const hit={by:'b',target:'c',killed:true}

test('kill feed ignores nonlethal hits, unknown players and stale rounds',()=>{
  assert.equal(elimination({...hit,killed:false},state),undefined)
  assert.equal(elimination({...hit,target:'?'},state),undefined)
  assert.equal(elimination({...hit,by:'?'},state),undefined)
  assert.equal(elimination(hit,{...state,phase:'finished'}),undefined)
  assert.equal(elimination(hit,null),undefined)
})

test('kill feed keeps direction and local team colors, including FFA',()=>{
  assert.deepEqual(elimination(hit,state),{killer:{name:'Alex',side:'ally'},victim:{name:'Luna',side:'enemy'}})
  assert.equal(elimination(hit,{...state,mode:'ffa'}).killer.side,'enemy')
  assert.deepEqual(elimination({...hit,by:'d',target:'a'},state),{killer:{name:'<b>X</b>',side:'enemy'},victim:{name:'Mika',side:'self'}})
})

test('kill feed renders a skull followed by the English kill line using safe names',async()=>{
  const {createKillFeed}=await import('./killfeed.js')
  const node=()=>({dataset:{},children:[],setAttribute(){},remove(){},append(...parts){this.children.push(...parts)}})
  const hud=node()
  globalThis.document={createElement:node}
  const feed=createKillFeed(hud)
  try{
    feed.hit({...hit,by:'c',target:'a'},state)
    const row=hud.children[0].children[0]
    assert.match(row.innerHTML,/^<svg aria-hidden="true"/)
    assert.equal(row.children.map(p=>p.textContent??p).join(''),'Luna killed Mika')
    feed.hit({...hit,by:'d'},state)
    const other=hud.children[0].children[1]
    assert.equal(other.children[0].textContent,'<b>X</b>')
    assert.ok(!other.innerHTML.includes('<b>'))
  }finally{
    feed.reset()
    delete globalThis.document
  }
})
