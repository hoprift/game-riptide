import fs from 'node:fs'
import * as T from 'three'
const b=fs.readFileSync('../agent-threejs-os/output/Frostwerk_Transit_Lab-'+process.argv[2]+'/lod0.glb')
const l=b.readUInt32LE(12)
const p=JSON.parse(b.toString('utf8',20,20+l))
const data=new Float32Array(b.buffer,b.byteOffset+28+l,p.accessors[0].count*3)
const faces=new Map()
for(let i=0;i<data.length;i+=9){
 const tri=new T.Triangle(...[0,3,6].map(k=>new T.Vector3().fromArray(data,i+k)))
 const norm=tri.getNormal(new T.Vector3())
 const m=tri.getMidpoint(new T.Vector3())
 const key=norm.toArray().map(a=>Math.round(a*500)).join(',')+' '+Math.round(norm.dot(m)*2000)
 const others=faces.get(key)||[]
 const inside=(a,b)=>a.getBarycoord(b,new T.Vector3())?.toArray().every(f=>f>.02)
 for(const other of others)if(inside(tri,other.m)||inside(other.tri,m))console.log(i/9,other.i,key,m.toArray().map(v=>v.toFixed(2)).join(','))
 others.push({tri,m,i:i/9})
 faces.set(key,others)
}
