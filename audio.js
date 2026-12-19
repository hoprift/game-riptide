export {createAudio,relativeSound} from './forma-media/audio.js'

export function createDuelCues(play) {
  let overtimeAt = null, nextBeat = 0
  return (state, audible, now) => {
    if (state?.phase !== 'live') {
      overtimeAt = null
      nextBeat = 0
      return
    }
    overtimeAt ??= now + 45000
    if (now >= overtimeAt) {
      overtimeAt = Infinity
      if (audible) play('overtime')
    }
    const hp = state.players.find(p => p.id === state.you)?.hp
    if (!audible || !(hp > 0 && hp <= 30)) {
      nextBeat = 0
      return
    }
    if (now >= nextBeat) {
      const stress = 1 - hp/30
      play('heartbeat', stress)
      nextBeat = now + 860 - 210*stress
    }
  }
}
