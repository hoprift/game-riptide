import {writeFileSync} from 'node:fs'
import {renderCue,rate} from '../../weapon-sounds.js'
const n=rate*4
for(const [id,name] of ['FAMAS','Magnum','Double-Barrel'].entries()){
  const [l,r]=renderCue(id,'preview')
  const bytes=n*4,b=Buffer.alloc(44+bytes)
  b.write('RIFF');b.writeUInt32LE(bytes+36,4);b.write('WAVEfmt ',8)
  b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(2,22)
  b.writeUInt32LE(rate,24);b.writeUInt32LE(rate*4,28);b.writeUInt16LE(4,32)
  b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(bytes,40)
  for(let i=0;i<n;i++){
    b.writeInt16LE(Math.round(32768*l[i]),44+4*i)
    b.writeInt16LE(Math.round(32768*r[i]),46+4*i)
  }
  writeFileSync(new URL('sounds/'+name+'.wav',import.meta.url),b)
}
