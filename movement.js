import { Vector3, MathUtils } from 'three'

const radius = 0.34
const stepHeight = 0.36
const strafeScale = .85
const epsilon = 1e-6
const { clamp } = MathUtils

// Keep a firm acceleration limit at speed and settle gently on the last few cm/s.
function approach(value, target, rate, dt) {
  const delta = target - value
  if (Math.abs(delta) < .04) return target
  return value + clamp(delta * -Math.expm1(-45*dt), -rate*dt, rate*dt)
}

// Feet are the origin. A circular footprint lets the player skim around corners.
export function createMovement(boxes,minZ=-68) {
  const p = new Vector3(0, 0, 18)
  const v = new Vector3()
  const player = { position: p, velocity: v, grounded: true, sprinting: false, slide: false, sneak: false, silent: false, crouch: 0, mantle: 0, land: 0, update }
  const origin = new Vector3(), ledge = new Vector3()
  let climbing = false, duration = 0, jumpBase = 0, reach = 0
  let jumpHeld = false, duckHeld = false, standUntilRelease = false
  let jumpBuffer = 0, grace = 0, slideBuffer = 0, slideTime = 0, cooldown = 0, stride = 0
  let impact = 0, impactAge = 0
  let wallContact = false

  function land(strength) {
    impact = player.land = strength
    impactAge = 0
  }

  function overlaps({min, max}, px=p.x, pz=p.z) {
    const x = px - clamp(px, min.x, max.x)
    const z = pz - clamp(pz, min.z, max.z)
    return x*x + z*z < radius*radius - epsilon
  }

  function clear(y, height) {
    return !boxes.some(b => b.max.y > y + epsilon && b.min.y < y + height - epsilon && overlaps(b))
  }

  function tryMantle(dx,dz,event) {
    // Test the lift first, then the whole standing volume between lip and landing.
    for (const b of boxes) {
      const {min,max}=b, rise=max.y-jumpBase
      if (rise<.58 || rise>1.72 || max.y<=p.y+.08) continue
      if (max.x-min.x<.6 || max.z-min.z<.6 || !overlaps(b,p.x+.23*dx,p.z+.23*dz)) continue
      const x=clamp(p.x+dx*.84,min.x+.3,max.x-.3)
      const z=clamp(p.z+dz*.84,min.z+.3,max.z-.3)
      // Stacked cases can be grabbed, but a floating ledge above a gap cannot.
      if (min.y>jumpBase+stepHeight && !boxes.some(o=>o.min.y<=jumpBase+stepHeight &&
          Math.abs(o.max.y-min.y)<.02 && overlaps(o,x,z))) continue
      if (Math.abs(x)>16-radius || z<minZ+radius || z>21-radius) continue
      const travel=Math.hypot(x-p.x,z-p.z)
      if (travel>1.05 || (x-p.x)*dx+(z-p.z)*dz<travel*.86) continue
      if (!clear(p.y,max.y-p.y+1.8)) continue
      if (boxes.some(o=>o.max.y>max.y+epsilon && o.min.y<max.y+1.8-epsilon &&
          o.min.x<Math.max(p.x,x)+radius && o.max.x>Math.min(p.x,x)-radius &&
          o.min.z<Math.max(p.z,z)+radius && o.max.z>Math.min(p.z,z)-radius)) continue
      origin.copy(p)
      ledge.set(x,max.y,z)
      duration=.21+.145*(max.y-p.y)
      climbing=true
      player.grounded=player.sneak=player.slide=player.silent=false
      reach=jumpBuffer=grace=slideTime=stride=0
      land(0)
      v.set(0,0,0)
      event('mantle')
      return
    }
  }

  function climb(dt) {
    const t=Math.min(1,player.mantle+dt/duration)
    const lift=MathUtils.smoothstep(t,0,.58), over=MathUtils.smoothstep(t,.58,1)
    p.lerpVectors(origin,ledge,over)
    p.y=MathUtils.lerp(origin.y,ledge.y,lift)
    player.mantle=t
    if(t>=1){
      p.copy(ledge)
      climbing=false
      player.grounded=true
      player.mantle=0
      land(.26)
    }
  }

  function horizontal(dt, height) {
    wallContact = false
    p.x += v.x * dt
    p.z += v.z * dt
    if (player.grounded) {
      let step = p.y
      for (const b of boxes) {
        if (b.max.y > step && b.max.y <= p.y + stepHeight && overlaps(b)) step = b.max.y
      }
      if (step > p.y && clear(step, height)) p.y = step
    }

    // Project velocity onto the tangent, retaining speed parallel to the wall.
    for (let pass = 0; pass < 4; pass++) {
      let changed = false
      for (const {min, max} of boxes) {
        if (max.y <= p.y + epsilon || min.y >= p.y + height - epsilon) continue
        let x = p.x - clamp(p.x, min.x, max.x)
        let z = p.z - clamp(p.z, min.z, max.z)
        if (x*x + z*z >= radius*radius - epsilon) continue
        const dist = Math.hypot(x, z)
        if (!dist) continue
        x /= dist
        z /= dist
        p.x += x * (radius - dist)
        p.z += z * (radius - dist)
        const into = Math.min(0, x*v.x + z*v.z)
        if (into<0) wallContact = true
        v.x -= x * into
        v.z -= z * into
        changed = true
      }
      if (!changed) break
    }
    if (Math.abs(p.x) > 16 - radius) {
      wallContact = true
      p.x = Math.sign(p.x)*(16 - radius)
      v.x = 0
    }
    if (p.z > 21 - radius || p.z < minZ + radius) {
      wallContact = true
      p.z = clamp(p.z,minZ+radius,21-radius)
      v.z = 0
    }
  }

  function vertical(dt, height, event) {
    const snap = player.grounded ? stepHeight : 0
    let floor = 0, ceiling = Infinity
    for (const b of boxes) {
      if (!overlaps(b)) continue
      if (b.max.y <= p.y + epsilon) floor = Math.max(floor, b.max.y)
      if (b.min.y >= p.y + height - epsilon) ceiling = Math.min(ceiling, b.min.y)
    }
    // Integrate the whole arc so that jump height is independent of substep size.
    p.y += (v.y - 12 * dt) * dt
    v.y -= 24 * dt
    if (p.y + height > ceiling) {
      p.y = ceiling - height
      v.y = 0
    }
    player.grounded = p.y <= floor + snap + epsilon && v.y <= 0
    if (player.grounded) {
      reach=0
      if (v.y < -3.2) {
        land(clamp((-v.y-2.5)/7,0,1))
        event('land')
      }
      p.y = floor
      v.y = 0
    }
  }

  function update(dt, keys, yaw, event = () => {}, aim = 0) {
    const jump = keys.has('Space')
    const duckPressed = keys.has('ControlLeft') || keys.has('ControlRight') || keys.has('KeyC')
    if (!duckPressed) standUntilRelease=false
    const stand = jump && !jumpHeld && player.grounded && !player.slide &&
      (player.crouch>0 || (duckPressed && !standUntilRelease))
    if (stand) {
      standUntilRelease=duckPressed
      jumpBuffer=reach=0
    }
    const duck = duckPressed && !standUntilRelease
    const silent = keys.has('KeyG')
    const sprint = keys.has('ShiftLeft') || keys.has('ShiftRight')
    const x = Number(keys.has('KeyD')) - Number(keys.has('KeyA'))
    const z = Number(keys.has('KeyS')) - Number(keys.has('KeyW'))
    // Scale only the side component, keeping diagonal forward speed intact.
    const side = duck || silent ? x : x*strafeScale
    const length = Math.hypot(side,z) || 1
    const speedScale = length / (Math.hypot(x,z) || 1)
    const dx = (side*Math.cos(yaw) + z*Math.sin(yaw)) / length
    const dz = (z*Math.cos(yaw) - side*Math.sin(yaw)) / length
    if (jump && !jumpHeld && !climbing && !stand) jumpBuffer = 0.14
    if (!duck || silent || climbing) slideBuffer = 0
    else if (!duckHeld) slideBuffer = .12
    jumpHeld = jump
    duckHeld = duck

    // Keep each horizontal displacement much smaller than the player radius.
    dt = Math.min(dt, 0.15)
    const count = Math.ceil(dt * 120)
    const h = dt / count
    for (let i=0; i<count; i++) {
      cooldown -= h
      if (player.land>0) {
        impactAge+=h
        player.land=impact*(1-MathUtils.smoothstep(impactAge,0,.09+.1*impact))
      }
      player.sprinting = false
      if (climbing) { climb(h); continue }
      grace = player.grounded ? 0.1 : grace - h
      if (jumpBuffer > 0 && grace > 0) {
        reach=.35
        jumpBase=p.y
      }
      if (!jump || duck || z>=0 || player.crouch>0) reach=0
      if (reach>0) {
        reach-=h
        tryMantle(dx,dz,event)
        if (climbing) { climb(h); continue }
      }
      if (jumpBuffer > 0 && grace > 0) {
        jumpBuffer = grace = slideTime = 0
        land(0)
        v.y = 8.4
        player.grounded = false
        event('jump')
      }
      jumpBuffer -= h
      const speed = Math.hypot(v.x,v.z)
      // Allow a crouch just before touchdown, consuming the press only once.
      if (slideBuffer > 0 && player.grounded) {
        slideBuffer = 0
        if (cooldown <= 0 && speed > 6) {
          slideTime = .78
          cooldown = 1.1
          const boost = Math.min(1.28, 11/speed)
          v.x *= boost
          v.z *= boost
          event('slide')
        }
      }
      slideBuffer -= h
      if (!duck || silent || !player.grounded || speed < 3.2) slideTime = 0
      player.slide = slideTime > 0
      slideTime -= h
      const crouch = clamp(player.crouch + (duck ? 10 : -7)*h, 0, 1)
      if (duck || !player.crouch || clear(p.y, 1.8 - crouch*0.62)) player.crouch = crouch
      const height = 1.8 - player.crouch*0.62
      if (player.slide) {
        const turn = 2.1*h
        const angle = (x || z) ? clamp(Math.atan2(v.x*dz - v.z*dx, v.x*dx + v.z*dz), -turn, turn) : 0
        const scale = 1 - 9*h/Math.hypot(v.x,v.z)
        const vx = v.x
        v.x = (vx*Math.cos(angle) - v.z*Math.sin(angle))*scale
        v.z = (vx*Math.sin(angle) + v.z*Math.cos(angle))*scale
      } else {
        const low = duck || player.crouch > .25
        player.sprinting = sprint && !low && !silent && (x !== 0 || z !== 0)
        const pace = low ? 2.2 : silent ? 2.8 : (player.sprinting ? 8.6 : 5.3)*speedScale
        // Sprint takes priority, even while the camera is zooming back out.
        const target = player.sprinting ? pace : pace*(1 - .4*aim)
        if (!(x || z)) {
          // Coast freely in flight. Ground friction resumes on touchdown.
          if (player.grounded && speed) {
            const brake = approach(speed,0,84,h)/speed
            v.x *= brake
            v.z *= brake
          }
        } else if (!wallContact) {
          // Grip across the new heading independently of acceleration along it.
          // Changing strafe direction shouldn't leave a long diagonal drift.
          const along = v.x*dx + v.z*dz
          const across = v.z*dx - v.x*dz
          const cap = Math.max(speed,target)
          // In flight, push along the input independently of the old drift.
          // Releasing sprint or preparing a landing slide keeps takeoff speed.
          const groundRate = along<0 ? 125 : along>target ? 68 : 60
          const airRate = along<0 ? 42 : 34
          const forward = player.grounded ? approach(along,target,groundRate,h)
            : approach(along,cap,airRate,h)
          const lateral = approach(across,0,player.grounded ? 94 : 19,h)
          // A slight turn can finish accelerating before the last lateral drift ends.
          const nextSq = forward*forward + lateral*lateral
          const scale = nextSq > cap*cap ? cap/Math.sqrt(nextSq) : 1
          v.x = (dx*forward - dz*lateral)*scale
          v.z = (dz*forward + dx*lateral)*scale
        } else {
          // A wall already removed the normal velocity. Extra lateral grip here
          // would slow down a diagonal run along the wall on every substep.
          const ax = dx*target - v.x, az = dz*target - v.z
          const error = Math.hypot(ax,az)
          const accel = player.grounded ? 76 : 34
          const blend = error ? Math.min(1,accel*h/error) : 0
          v.x += ax*blend
          v.z += az*blend
        }
      }
      horizontal(h, height)
      vertical(h, height, event)
      player.sneak = player.grounded && !player.slide && (duck || player.crouch > 0.25)
      player.silent = player.grounded && silent
      const pace = Math.hypot(v.x,v.z)
      if (!player.grounded || player.slide || player.silent || pace < 0.4) stride = 0
      else {
        stride += pace*h
        const distance=(player.sneak ? .9 : 1.15) + pace*.095
        if (stride > distance) {
          stride -= distance
          event('step')
        }
      }
    }
  }
  return player
}
