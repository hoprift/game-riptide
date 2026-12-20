import {next} from '@vercel/functions'
import {createGameMiddleware} from './vendor/hoprift-sdk/server.js'

export default createGameMiddleware({
    game:'riptide',
    origin:'https://shooter.hoprift.com',
    secret:()=>process.env.RIPTIDE_KEY,
    next,
})
