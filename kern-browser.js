import binary from '@kern/runtime/wasm?url'
export async function loadBytes(){
  const response=await fetch(binary,{signal:AbortSignal.timeout(20000)})
  if(!response.ok)throw Error('Kern WASM HTTP '+response.status)
  return response.arrayBuffer()
}
