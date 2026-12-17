import assert from 'node:assert/strict'
import {cpus} from 'node:os'
import {Box3, Vector3} from 'three'
import {createMovement} from '../movement.js'
import maps from '../backend/maps.json' with {type:'json'}

console.log(process.version,process.platform,cpus()[0].model)
for(const [name,map] of Object.entries(maps)){
 const boxes=[]
 for(let i=0;i<map.boxes.length;i+=6)
   boxes.push(new Box3(new Vector3().fromArray(map.boxes,i),new Vector3().fromArray(map.boxes,i+3)))
 function run(fixed){
   const player=createMovement(boxes,map.minZ,fixed)
   const input=[1/120,0,0,0,-1,0,0,0,0]
   const start=performance.now()
   for(let i=0;i<10000;i++){
     input[1]=Math.floor(i/180)*1.5
     player.step(input)
   }
   return {ms:performance.now()-start,state:player.snapshot()}
 }
 const live=[],cached=[]
 for(let i=0;i<9;i++){
   const a=run(i%2===0),b=run(i%2!==0)
   assert.deepEqual(a.state,b.state)
   if(i<2)continue
   live.push(i%2===0?b.ms:a.ms)
   cached.push(i%2===0?a.ms:b.ms)
 }
 const median=a=>+a.sort((x,y)=>x-y)[3].toFixed(3)
 console.log({name,boxes:boxes.length,steps:10000,liveMs:median(live),cachedMs:median(cached)})
}
if(global.gc){
 const measure=()=>{global.gc();return process.memoryUsage().heapUsed}
 const before=measure()
 for(let n=0;n<250;n++){
   const player=createMovement([], -21,true)
   for(let i=0;i<120;i++)player.update(1/120,new Set(['KeyW']),0)
 }
 console.log({cycles:250,heapBefore:before,heapAfter:measure()})
}
