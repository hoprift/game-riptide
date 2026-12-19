import {shooter_weapon} from './kern.js'
import balance from './balance.json' with {type:'json'}

export const catalog=balance
export const knife=catalog.findIndex(item=>item.melee)
export const choices=[1,2].map(slot=>catalog.flatMap((item,i)=>item.slot===slot?[i]:[]))

// Operation numbers and packet layouts are defined in engine-core/shooter_weapon.rs.
function apply(op,packet){
  if(!shooter_weapon(op,packet))throw new RangeError('Ungültige Waffendaten')
  return packet[0]
}

const damage=new Float64Array(5)
export function damageAt(index,distance,head=false){
  const item=catalog[index]
  damage.set([head?item.head:item.body,distance,item.falloffStart,item.falloffEnd,item.minFactor])
  return apply(0,damage)
}

export function createRecoil(){
  const p=new Float64Array(8)
  p[0]=1
  return {
    get x(){return p[4]},get y(){return p[5]},
    push(index,aim){
      p[6]=catalog[index].kick
      p[7]=aim
      apply(1,p)
    },
    update(dt){p[6]=dt;apply(2,p)},
    reset(){p.fill(0);p[0]=1}
  }
}

// The server applies the same factor using its own remaining stock.
const reloadDuration=(index,ammo)=>catalog[index].reload*(ammo>0?.8:1)
const events=['','switch','reload','shot','slash']
export function createLoadout(event=()=>{}){
  const p=new Float64Array(9+catalog.length*5)
  p.set([0,1,0,knife])
  catalog.forEach((item,i)=>p.set([item.slot,item.max,item.draw,item.reload],9+5*i))
  apply(5,p)
  const modelAt=i=>Number.isInteger(i)&&i>=0&&i<3?p[1+i]:undefined
  const ammoAt=i=>p[13+5*modelAt(i)]
  function command(op){
    if(!shooter_weapon(op,p))return false
    const code=p[8]
    if(code===2)p[12+5*modelAt(p[0])]=reloadDuration(modelAt(p[0]),ammoAt(p[0]))
    if(code)event(events[code],modelAt(p[0]))
    // An empty trigger can request a reload without firing.
    return op!==9||code!==2
  }
  return {
    get index(){return modelAt(p[0])},
    get slot(){return p[0]},
    get ammo(){return ammoAt(p[0])},
    get max(){return catalog[modelAt(p[0])].max},
    get draw(){return p[4]},
    get reload(){return p[5]},
    get reloadEmpty(){return p[5]>0&&ammoAt(p[0])===0},
    get reloadSeconds(){return reloadDuration(modelAt(p[0]),ammoAt(p[0]))},
    modelAt,ammoAt,
    syncStock({index,ammo,remaining}){
      if(index!==modelAt(p[0])||!Number.isInteger(ammo)||ammo<0||ammo>catalog[index].max||
         !Number.isFinite(remaining)||remaining<0||(remaining>0&&ammo===catalog[index].max)||remaining>reloadDuration(index,ammo)+1e-9)return false
      p[13+5*index]=ammo
      const seconds=reloadDuration(index,ammo)
      p[12+5*index]=seconds
      p[5]=remaining?Math.max(Number.EPSILON,1-remaining/seconds):0
      return true
    },
    restart(){apply(5,p)},
    equip(pair){
      if(!Array.isArray(pair)||pair.length!==2||!Number.isInteger(pair[0])||!Number.isInteger(pair[1]))return false
      p.set(pair,6)
      const ok=command(6)
      p[6]=p[7]=0
      return ok
    },
    switchTo(i){
      if(!Number.isInteger(i)||i<0||i>2)return false
      p[6]=i
      return command(7)
    },
    refill(){return command(8)},
    shoot(){return command(9)},
    update(dt){p[6]=dt;apply(10,p)}
  }
}

const spread=new Float64Array(7)
export function spreadAngle({aim=0,grounded=true,speed=0,sneak=false,index=0}){
  const item=catalog[index]
  spread[0]=item.hip
  spread[1]=item.focused
  spread[2]=aim
  spread[3]=speed
  spread[4]=grounded?1:0
  spread[5]=sneak?1:0
  spread[6]=item.melee?1:0
  return apply(3,spread)
}

const sample=new Float64Array(6)
export function scatter(direction,angle,random=Math.random){
  const azimuth=random(),depth=random()
  direction.toArray(sample)
  sample[3]=angle
  sample[4]=azimuth
  sample[5]=depth
  apply(4,sample)
  return direction.fromArray(sample)
}

const rays=new Float64Array(40)
export function nearMiss(paths,eye,rotation){
  if(!Array.isArray(paths)||paths.length<6||paths.length>33||paths.length%3||!paths.every(Number.isFinite))return
  eye.toArray(rays)
  rotation.toArray(rays,3)
  rays.set(paths,7)
  if(shooter_weapon(11,rays.subarray(0,paths.length+7))&&rays[1]>0)return {angle:rays[0],strength:rays[1]}
}

// One trigger starts a volley. Only a successful shot queues its successor.
export function createBurst(){
  let remaining=0
  return {
    get pending(){return remaining>0},
    cancel(){remaining=0},
    fired(item,ammo){
      if(!item.burst)return item.interval
      remaining=(remaining||item.burst)-1
      if(!ammo)remaining=0
      return remaining?item.interval:item.burstDelay
    }
  }
}
