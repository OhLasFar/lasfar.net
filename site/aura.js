// Drifting embers, snow and petals share a depth field. Pointer movement excites nearby nodes.
export function particles(canvas, area) {
  const ctx = canvas.getContext('2d')
  const colors = ['#ff3441', '#66dfff', '#da81ff']
  const cursor = {x: -500, y: -500}
  const motes = []
  let width, height, frame, last = 0, time = 0
  let active = false, visible = false, scene = 0
  const {cos, sin, random, PI} = Math
  const leaf = new Path2D('M0 10 L-.4 4 Q-3 4 -7 5 L-6 2 -11 -2 -5 -2 -7 -8 -2 -5 0 -12 2 -5 7 -8 5 -2 11 -2 6 2 7 5 Q3 4 .4 4 L0 10Z')
  const petal = new Path2D('M0 8 Q-11 1 -4 -8 L0 -6 3 -9 Q10 0 0 8Z')
  const flakes = Array.from({length:16}, () => ({
    start:random(), height:random(), phase:random()*6.28, depth:.3+random()*.85
  }))

  function foreground() {
    const progress = scrollY / height
    for (const f of flakes) {
      const speed = .018*f.depth
      const oscillation = time*1.24+f.phase
      const x = ((f.start + speed*time + sin(oscillation*.5)*.016)%1) * (width+50) - 25
      const y = ((f.height + speed*time*1.38 + 1)%1) * (height+40)-20
        + 20*sin(oscillation) - height*progress*f.depth*.32
      if (y < -30 || y>height+30) continue
      ctx.save()
      ctx.translate(x,y)
      ctx.rotate(f.phase + oscillation*.65 + sin(oscillation)*.45)
      const scale = f.depth * (width < 700 ? .53 : .85)
      ctx.scale(scale*cos(oscillation),scale*.77)
      ctx.globalAlpha = (x < width*.48 ? .28:.69) * f.depth
      ctx.shadowBlur = scene===0 ? 7 : 12
      ctx.shadowColor = colors[scene]
      if (scene===1) {
        ctx.beginPath()
        ctx.arc(0,0,3.4,0,tau)
        ctx.fill()
      } else ctx.fill(scene===2 ? petal : leaf)
      ctx.restore()
    }
  }
  const tau = PI * 2

  function resize() {
    width = canvas.clientWidth
    height = canvas.clientHeight
    const dpr = Math.min(1.5, devicePixelRatio)
    canvas.width = width * dpr
    canvas.height = height * dpr
    ctx.setTransform(dpr,0,0,dpr,0,0)
    motes.length = 0
    const count = Math.min(165, Math.max(54, width * height / 9200))
    for (let i=0; i<count; i++) {
      motes.push({x:random()*width, y:random()*height, z:.25+random()**2, phase:random()*tau})
    }
  }
  new ResizeObserver(resize).observe(canvas)
  const locate = event => {
    const rect = canvas.getBoundingClientRect()
    cursor.x = event.clientX - rect.left
    cursor.y = event.clientY - rect.top
  }
  area.addEventListener('pointermove', locate)
  area.addEventListener('pointerleave', () => { cursor.x = -500 })
  area.addEventListener('pointerdown', event => {
    if (!active || event.target.closest('a, button')) return
    locate(event)
    for (let i=0; i<18; i++) {
      const a = random()*tau, speed = 30 + random()*110
      motes.push({x:cursor.x, y:cursor.y, z:.6+random()*.6, phase:a, vx:cos(a)*speed, vy:sin(a)*speed, life:1})
    }
  })

  function draw(now) {
    frame = requestAnimationFrame(draw)
    if (now-last < 1000/45) return
    const dt = Math.min(.05, (now-last)/1000)
    time += dt
    last = now
    ctx.clearRect(0,0,width,height)
    ctx.globalCompositeOperation = 'lighter'
    ctx.strokeStyle = ctx.fillStyle = colors[scene]
    foreground()
    const near = []
    for (let i=motes.length-1; i>=0; i--) {
      const p = motes[i]
      const sway = sin(time*.85+p.phase)
      if (p.life !== undefined) {
        p.life -= dt*.76
        if (p.life <= 0) { motes.splice(i,1); continue }
        p.x += p.vx*dt
        p.y += p.vy*dt
        p.vy += dt*26
      } else {
        p.x += dt * (14 + sway*15)*p.z
        p.y += dt * ((scene === 0 ? -18 : 24) + cos(p.phase+time)*8)*p.z
        if (p.x > width+8) p.x = -8
        if (p.y < -8) p.y = height+8
        if (p.y > height+8) p.y = -8
      }
      const distance = Math.hypot(cursor.x-p.x, cursor.y-p.y)
      const power = Math.max(0, 1-distance/175)
      const size = p.z * (1.6+power)
      const brightness = (p.life ?? 1)*Math.min(.97, (.57+sway*.29)*p.z+power)
      ctx.globalAlpha = brightness
      ctx.beginPath()
      ctx.ellipse(p.x, p.y, size*(scene===1 ? 1 : 1.65), size*.68, sway-.4, 0, tau)
      ctx.fill()
      ctx.globalAlpha = brightness*.115
      ctx.beginPath()
      ctx.arc(p.x,p.y,size*2.8,0,tau)
      ctx.fill()
      if (power > 0 && near.length < 13) {
        ctx.globalAlpha = power*.45
        ctx.lineWidth = .84
        ctx.beginPath()
        ctx.moveTo(cursor.x, cursor.y)
        ctx.lineTo(p.x,p.y)
        for (const other of near) {
          if (Math.hypot(other.x-p.x,other.y-p.y) > 78) continue
          ctx.moveTo(p.x,p.y)
          ctx.lineTo(other.x,other.y)
        }
        ctx.stroke()
        near.push(p)
      }
    }
  }
  function refresh() {
    cancelAnimationFrame(frame)
    if (active && visible && !document.hidden) frame = requestAnimationFrame(draw)
    if (!active) ctx.clearRect(0,0,width,height)
  }
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    refresh()
  }).observe(canvas)
  document.addEventListener('visibilitychange', refresh)
  return {
    run(enabled) { active = enabled; refresh() },
    theme(index) { scene = index }
  }
}
