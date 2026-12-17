// Pinned release maps are static. Live reload and tests can replace or mutate boxes.
export function boundsBuffer(boxes,header=0,fixed=import.meta.env?.PROD===true){
  let packet
  return ()=>{
    const size=header+6*boxes.length
    if(packet?.length!==size)packet=new Float64Array(size)
    else if(fixed)return packet
    let at=header
    for(const box of boxes){
      box.min.toArray(packet,at)
      box.max.toArray(packet,at+3)
      at+=6
    }
    return packet
  }
}
