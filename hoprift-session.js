import { initGame } from './vendor/hoprift-sdk/game.js'

await initGame({
    game: 'riptide',
    origin: 'https://shooter.ahsmus.com',
    localOrigin: 'http://127.0.0.1:5193'
})
