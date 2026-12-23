// 모션그래픽. 화면 요소는 Web Animations로, 파편과 색종이는 캔버스로 그린다.
// 기기에서 움직임을 꺼 두었으면 꺼진 채로 시작하고, 게임 안 단추로 바꿀 수 있다.
const saved = () => { try { return localStorage.getItem('44-motion') } catch { return null } }
let still = saved() ? saved() === 'off' : matchMedia('(prefers-reduced-motion: reduce)').matches
export const calm = () => still
const mark = () => document.documentElement.classList.toggle('calm', still); mark()
export function motionButton (after) {
  const b = Object.assign(document.createElement('button'), { type: 'button', className: 'mute' }); const name = () => { b.textContent = still ? '움직임 켜기' : '움직임 끄기' }
  b.addEventListener('click', () => { still = !still; try { localStorage.setItem('44-motion', still ? 'off' : 'on') } catch {} mark(); name(); after?.() }); name(); return b
}
export const wait = ms => new Promise(r => setTimeout(r, calm() ? Math.min(ms, 400) : ms))
export function an (node, frames, ms, o = {}) {
  if (!node || calm()) return Promise.resolve()
  const a = node.animate(frames, { duration: ms, easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'backwards', ...o })
  return Promise.race([a.finished.catch(() => {}), new Promise(r => setTimeout(r, ms + (o.delay || 0) + 80))])
}
const COLORS = ['#ffc93c', '#e0402f', '#fff', '#39a7e0', '#6fbf4b']
export class Fx {
  constructor (box) { this.c = Object.assign(document.createElement('canvas'), { className: 'fx' }); this.box = box; this.p = []; box.append(this.c) }
  size () { const r = this.box.getBoundingClientRect(); const k = Math.min(devicePixelRatio || 1, 2); this.w = r.width; this.h = r.height; if (this.c.width !== Math.round(r.width * k) || this.c.height !== Math.round(r.height * k)) { this.c.width = Math.round(r.width * k); this.c.height = Math.round(r.height * k) } this.k = k }
  at (node) { const a = this.box.getBoundingClientRect(); const b = node.getBoundingClientRect(); return [b.x - a.x + b.width / 2, b.y - a.y + b.height / 2] }
  add (list) { if (calm()) return; this.size(); this.p.push(...list); if (!this.on) { this.on = true; this.t = performance.now(); requestAnimationFrame(t => this.step(t)) } }
  burst (x, y, n = 18, power = 320, colors = COLORS) {
    this.add(Array.from({ length: n }, (_, i) => { const a = Math.random() * 6.28; const v = power * (0.4 + Math.random() * 0.6); return { kind: i % 3 ? 'star' : 'dot', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 80, g: 620, r: 5 + Math.random() * 8, a: Math.random() * 6, va: 8 - Math.random() * 16, life: 0.75, age: 0, color: colors[i % colors.length] } }))
  }
  ring (x, y, color = '#fff', n = 1) { this.add(Array.from({ length: n }, (_, i) => ({ kind: 'ring', x, y, vx: 0, vy: 0, g: 0, r: 12, life: 0.55, age: -i * 0.12, color }))) }
  slash (x, y, color) { this.add([-16, 0, 16].map((d, i) => ({ kind: 'slash', x: x + d, y: y + d * 0.4, vx: 0, vy: 0, g: 0, r: 88 - Math.abs(d) * 1.4, life: 0.3, age: -i * 0.04, color: i === 1 ? color : '#fff' }))) }
  confetti (n = 120) { this.size(); this.add(Array.from({ length: n }, (_, i) => ({ kind: 'paper', x: Math.random() * this.w, y: -20 - Math.random() * this.h * 0.9, vx: 30 - Math.random() * 60, vy: 130 + Math.random() * 130, g: 20, r: 6 + Math.random() * 6, a: Math.random() * 6, va: 6 - Math.random() * 12, life: 5, age: 0, color: COLORS[i % 5] }))) }
  step (t) {
    if (!this.c.isConnected) { this.on = false; return }
    const dt = Math.min((t - this.t) / 1000, 0.04); this.t = t; const x = this.c.getContext('2d'); x.setTransform(this.k, 0, 0, this.k, 0, 0); x.clearRect(0, 0, this.w, this.h)
    this.p = this.p.filter(p => p.age < p.life)
    for (const p of this.p) {
      p.age += dt; if (p.age < 0) continue
      const q = p.age / p.life; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.g * dt; p.a = (p.a || 0) + (p.va || 0) * dt
      x.save(); x.translate(p.x, p.y); x.globalAlpha = Math.max(0, Math.min(1, (1 - q) * 2)); x.fillStyle = p.color; x.strokeStyle = '#1c2333'; x.lineWidth = 2.5; x.lineJoin = 'round'
      if (p.kind === 'ring') { x.strokeStyle = p.color; x.lineWidth = 9 * (1 - q); x.beginPath(); x.arc(0, 0, p.r + q * 120, 0, 7); x.stroke() } else if (p.kind === 'slash') { x.rotate(-0.75); x.strokeStyle = p.color; x.lineCap = 'round'; x.lineWidth = 13 * (1 - q); const e = Math.min(1, q * 2.4); x.beginPath(); x.moveTo(-p.r, 0); x.quadraticCurveTo(0, -30, -p.r + 2 * p.r * e, 0); x.stroke() } else if (p.kind === 'paper') { x.rotate(p.a); x.fillRect(-p.r / 2, -p.r, p.r, p.r * 2 * Math.abs(Math.cos(p.a * 1.3))) } else {
        x.rotate(p.a); x.beginPath()
        if (p.kind === 'dot') x.arc(0, 0, p.r * 0.6, 0, 7); else for (let i = 0; i < 10; i++) { const r = i % 2 ? p.r * 0.5 : p.r * 1.2; x.lineTo(Math.cos(i * 0.628) * r, Math.sin(i * 0.628) * r) }
        x.closePath(); x.fill(); x.stroke()
      }
      x.restore()
    }
    if (this.p.length) requestAnimationFrame(n => this.step(n)); else { this.on = false; x.clearRect(0, 0, this.w, this.h) }
  }
}
// 화면을 덮는 장면 (교시 시작, 보스 등장). 누르면 바로 넘어간다.
export async function overlay (node, ms) {
  document.body.append(node)
  await Promise.race([wait(ms), new Promise(r => node.addEventListener('pointerdown', r, { once: true }))])
  await an(node, [{ clipPath: 'inset(0 0 0 0)' }, { clipPath: 'inset(0 0 100% 0)' }], 260, { easing: 'ease-in' }); node.remove()
}
export const M = {
  pop: (n, delay = 0) => an(n, [{ transform: 'scale(0)', opacity: 0 }, { transform: 'scale(1.14)', opacity: 1, offset: 0.6 }, { transform: 'scale(1)' }], 420, { delay }),
  rise: (n, delay = 0) => an(n, [{ transform: 'translateY(26px)', opacity: 0 }, { transform: 'none', opacity: 1 }], 320, { delay }),
  shake: (n, d = 9, ms = 360) => an(n, [0, -1, 1, -0.7, 0.6, -0.3, 0].map(k => ({ transform: `translate(${k * d}px,${Math.abs(k) * d * 0.4}px)` })), ms, { easing: 'linear' }),
  dash: (n, dx, dy = 0) => an(n, [{ transform: 'none' }, { transform: 'translate(-16px,4px) rotate(-7deg) scale(1.05,.95)', offset: 0.35 }, { transform: `translate(${dx}px,${dy}px) rotate(9deg)` }], 330, { easing: 'cubic-bezier(.5,0,.8,.4)', fill: 'both' }),
  back: (n, dx, dy = 0) => { n.getAnimations().forEach(a => a.cancel()); return an(n, [{ transform: `translate(${dx}px,${dy}px) rotate(9deg)` }, { transform: `translate(${dx / 2}px,-34px)`, offset: 0.5 }, { transform: 'none' }], 340) },
  knock: n => an(n, [{ transform: 'none' }, { transform: 'translateX(26px) rotate(9deg) scale(.88,1.1)', offset: 0.25 }, { transform: 'translateX(-6px) rotate(-3deg)', offset: 0.7 }, { transform: 'none' }], 420),
  defeat: n => an(n, [{ transform: 'none', opacity: 1 }, { transform: 'translate(20px,-60px) rotate(120deg)', opacity: 1, offset: 0.4 }, { transform: 'translate(150px,130px) rotate(560deg) scale(.2)', opacity: 0 }], 800, { fill: 'forwards', easing: 'ease-in' })
}
// 만화 칸마다 다른 움직임
export const SCENE = {
  fall: n => an(n, [{ transform: 'translateY(-240px) rotate(-200deg)' }, { transform: 'translateY(0) rotate(0) scale(1.12,.8)', offset: 0.7 }, { transform: 'none' }], 700, { easing: 'ease-in' }),
  zoom: n => an(n, [{ transform: 'scale(.1)' }, { transform: 'scale(1.3)', offset: 0.65 }, { transform: 'scale(1)' }], 520),
  dash: n => an(n, [{ transform: 'translateX(-260px) skewX(-18deg)' }, { transform: 'translateX(18px) skewX(8deg)', offset: 0.75 }, { transform: 'none' }], 460),
  left: n => an(n, [{ transform: 'translateX(260px) skewX(18deg)' }, { transform: 'translateX(-14px)', offset: 0.75 }, { transform: 'none' }], 460),
  drop: n => an(n, [{ transform: 'translateY(-160px)' }, { transform: 'translateY(0) scale(1.15,.8)', offset: 0.6 }, { transform: 'translateY(-14px)', offset: 0.8 }, { transform: 'none' }], 620, { easing: 'ease-in' }),
  spin: n => an(n, [{ transform: 'rotate(-540deg) scale(0)' }, { transform: 'none' }], 700),
  // 진화: 하얗게 번쩍이며 커졌다 작아졌다 하다가 새 모습이 나온다
  evolve: (n, from, fx) => {
    const to = n.src; if (from) n.src = from
    const f = []; for (let i = 0; i <= 8; i++) f.push({ transform: `scale(${i % 2 ? 1.18 : 0.86})`, filter: `brightness(${1 + i * 0.5})` })
    return an(n, f, 1000, { easing: 'linear' }).then(() => { n.src = to; const [x, y] = fx.at(n); fx.ring(x, y, '#ffc93c', 2); fx.burst(x, y, 16, 260); return an(n, [{ transform: 'scale(.4)', filter: 'brightness(5)' }, { transform: 'scale(1.25)', filter: 'brightness(1.6)', offset: 0.6 }, { transform: 'none', filter: 'none' }], 480) })
  }
}
