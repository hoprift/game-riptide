import {readFile} from 'node:fs/promises'
export const loadBytes=()=>readFile(new URL(import.meta.resolve('@kern/runtime/wasm')))
