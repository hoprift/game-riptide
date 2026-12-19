// Render the preview sounds once, without the listening clips' leading silence.
export const feedbackRate=48000
const tau=2*Math.PI

export function renderFeedback(){
  return {
    hits:[23,67,81,43].map((seed,run)=>impact(seed,run,false)),
    kill:impact(71,0,true)
  }
}

function impact(seed,run,kill){
  const rate=feedbackRate
  const samples=new Float32Array(Math.round(rate*(kill ? .58 : .2)))
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/2147483648-1)
  const speed=(1+.05*random())*(kill ? .86 : 1)
  const damping=1+.16*run
  const level=kill ? 1.12 : 1/(1+.095*run)

  // Excite a damped resonator with noise, or use a pure tone for the body.
  function layer(delay,attack,decay,gain,hz,bandwidth=0){
    const start=Math.round(delay*rate)
    const angle=tau*hz*speed/rate
    const radius=Math.exp(-Math.PI*bandwidth/rate)
    const b=2*Math.cos(angle)*radius
    const scale=bandwidth ? Math.sqrt(4*Math.PI*bandwidth/rate)*Math.sin(angle) : 1
    let prev=0,older=0
    for(let i=0;i<rate*decay*8;i++){
      const t=i/rate
      const envelope=(1-Math.exp(-t/attack))*Math.exp(-t*damping/decay)
      const value=bandwidth ? b*prev-radius*radius*older+random() : Math.sin(angle*i)
      older=prev
      prev=value
      samples[start+i]+=gain*envelope*value*scale*level
    }
  }
  layer(0,.0007,.009,.21,1920,1850)
  layer(.001,.0006,.014,.28,860,570)
  layer(.002,.001,.02,.22,445,290)
  layer(.004,.0016,.018,.17,324)
  layer(.005,.002,.023,.24,184)
  layer(.011,.001,.008,.15,1280,950)
  layer(.014,.003,.022,.18,220,155)
  if(kill){
    layer(.015,.005,.056,.29,112)
    layer(.021,.005,.04,.16,158,105)
    layer(.056,.002,.015,.19,620,515)
    layer(.058,.002,.024,.18,321,165)
    layer(.06,.003,.045,.145,203)
    layer(.063,.006,.064,.24,91)
    layer(.063,.01,.054,.15,411,370)
  }
  function accent(t,hz,decay){
    if(t<0)return 0
    const a=Math.exp(-t/decay),p=tau*hz*t
    return (1-Math.exp(-t/.004))*a*(Math.sin(p)+.33*Math.sin(p*.5)+.19*a*Math.sin(2.03*p))
  }
  for(let i=0;i<samples.length;i++){
    const t=i/rate
    const body=22000*Math.tanh(samples[i]*1.35)
    samples[i]=(kill ? .96*body+2750*accent(t-.013,493.88,.052)+1660*accent(t-.047,587.33,.061) : body)/32768
  }
  return samples
}
