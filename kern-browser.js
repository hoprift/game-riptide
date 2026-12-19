import binary from '@kern/runtime/wasm?url'
import {fetchWasm} from '@kern/runtime'

export const loadBytes = () => fetchWasm(binary, 20000)
