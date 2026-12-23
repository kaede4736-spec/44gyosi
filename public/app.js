import * as R from './rules.js'
import { draw, GEAR } from './art.js'
import { makeExam } from './exam.js'
import { todayHtml } from './today.js'
import { Fx, M, SCENE, an, calm, motionButton, overlay, wait } from './motion.js'
const app = document.getElementById('app')
const pics = {}
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids.filter(k => k != null && k !== false)); return n }
const src = art => { const [n, q] = art.split('?'); const u = new URLSearchParams(q || ''); const w = (u.get('g') || '').split('.'); return 'data:image/svg+xml,' + encodeURIComponent(draw(n, GEAR.filter(g => w.includes(g)).join('.'), u.get('m') || undefined)) }
const img = (art, alt = '', cls = '') => el('img', { src: src(art), alt, className: cls })
const hero = (mood = '') => `choco?g=${['pencil', ...s.items].join('.')}${mood && '&m=' + mood}`
const btn = (cls, text, on) => el('button', { type: 'button', className: cls, onclick: on }, text)
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0;[a[i], a[j]] = [a[j], a[i]] } return a }
let deck; let queue; let s

// 소리: 짧은 삑 소리만 코드로 낸다
let ac; let mute = localStorage.getItem('44-mute') === '1'
function beep (...notes) {
  if (mute) return
  try {
    ac ||= new AudioContext(); let t = ac.currentTime
    for (const f of notes) { const o = ac.createOscillator(); const g = ac.createGain(); o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(0.12, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.16); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + 0.17); t += 0.09 }
  } catch {}
}
const put = (n, ...kids) => n.replaceChildren(...kids.filter(k => k != null && k !== false))
function show (...nodes) { put(app, ...nodes); app.scrollIntoView({ block: 'start' }); app.querySelector('h2')?.focus({ preventScroll: true }) }
const h2 = t => el('h2', { tabIndex: -1 }, t)

// 화면 하나에 맞추기: 넘치면 글자와 단추를 조금씩 줄인다. 가장 작게 해도 넘칠 때만 밀어서 본다
function fit () {
  app.classList.remove('long'); if (!document.body.classList.contains('playing')) return
  let k = 1; const over = () => { app.style.setProperty('--s', k); const desk = app.querySelector('.desk'); return app.scrollHeight > app.clientHeight + 1 || (desk && Math.max(desk.getBoundingClientRect().bottom, desk.lastElementChild?.getBoundingClientRect().bottom || 0) > app.getBoundingClientRect().bottom - 10) || [...app.querySelectorAll('.comic .panel')].some(p => p.lastChild.offsetTop + p.lastChild.offsetHeight > p.clientHeight + 1 || p.firstChild.offsetHeight < 56) }
  while (over() && k > 0.62) k = Math.round((k - 0.04) * 100) / 100
  if (over()) app.classList.add('long')
}
new MutationObserver(l => { if (l.some(m => !m.target.closest?.('.arena'))) fit() }).observe(app, { childList: true, subtree: true })
addEventListener('resize', fit); document.fonts.addEventListener?.('loadingdone', fit)

// 이야기 장면: [그림, 말, 움직임, 진화 전 그림]
const c = (g, m) => `choco?g=${g}${m ? '&m=' + m : ''}`
const SCENES = {
  0: [[c(''), '쵸코는 4교시인 줄 알았다. 그런데 시간표가 44교시까지 있었다.', 'drop'], [c('', 'faint'), '쵸코 추락! 그리고 기절.', 'fall'], ['m1', '일어나 보니 괴물이 온다!', 'zoom'], [c('pencil'), '연필칼을 주웠다. 잃은 하트는 다시 안 찬다. 다 사라지면 게임 오버!', 'dash']],
  1: [['shop', '담임 몬스터를 물리치고 상점에 들렀다.', 'drop'], [c('pencil.horns', 'win'), '쵸코 머리에 도깨비 뿔이 생겼다. 이제 꼴찌 카드가 찌릿 느껴진다.', 'zoom'], [c('pencil.horns.cloak', 'win'), '망토도 얻었다. 하트 한 칸 추가.', 'spin'], ['pomi1', '뽀미가 따라왔다. 뭐든지 삼킨다.', 'drop'], ['m3', '너무 빨라서 안 보이는 몬스터다.', 'left']],
  2: [['pomi1', '꿀꺽. …우웩!', 'zoom'], ['i-shield', '뽀미가 뱉은 건 왕관 방패였다.', 'spin'], ['pomi2', '뽀미가 왕눈이로 진화했다. 효능 UP!', 'evolve', 'pomi1'], ['i-carrot', '불당근도 얻었다. 야미!', 'drop'], [c('pencil.horns.cloak.carrot.shoes', 'win'), '번개 신발을 신었다. 엄청 빠르다! 가즈아!', 'dash'], ['m5', '별 몬스터다!', 'spin']],
  sword: [['t3', '공격이 안 통해!', 'zoom'], ['i-sword', '그때 태양검이 나타났다. 이제 모든 공격이 세진다.', 'spin']],
  3: [['i-kit', '궁극의 치료상자를 찾았다. 그런데 뽀미가 꿀꺽!', 'drop'], ['pomi3', '뽀미가 궁극의 펫이 됐다.', 'evolve', 'pomi2'], ['cave', '밤이 돼서 동굴에 들어가 잤다.', 'zoom'], ['morning', '아침이 됐다!', 'drop'], ['pomi4', '경험치를 먹고 한 번 더 진화!', 'evolve', 'pomi3'], ['m7', '활 몬스터가 길을 막았다. 교장실이 코앞이다!', 'left']]
}
async function comic (key, title, next) {
  const figs = SCENES[key].map(([art, text]) => { const wide = art === 'cave' || art === 'morning'; return el('figure', { className: 'panel' + (wide ? ' wide' : '') }, el('div', { className: 'shot' }, img(art)), el('figcaption', {}, text)) })
  let done; const tap = new Promise(resolve => { done = resolve })
  const strip = el('div', { className: 'comic' }, ...figs)
  show(h2(title), strip, btn('go', next, done))
  const fx = new Fx(strip)
  for (const [i, f] of figs.entries()) {
    const [, , move, from] = SCENES[key][i]; const pic = f.querySelector('img')
    wait(i * 420).then(() => { if (!f.isConnected) return; beep(300 + i * 60); return SCENE[move](pic, from && src(from), fx) }); M.pop(f, i * 420)
  }
  await tap
}

// 교시 시작과 보스 등장
async function bell (period) {
  const o = el('div', { className: 'splash' }, el('i'), el('i'), el('i'), el('p', {}, el('b', {}, String(period)), '교시'))
  const [a, b, d, p] = o.children; beep(660, 520, 660, 520)
  ;[a, b, d].forEach((x, i) => an(x, [{ transform: 'skewX(-14deg) translateX(-140%)' }, { transform: 'skewX(-14deg)' }], 420, { delay: i * 80 }))
  an(p, [{ transform: 'scale(3) rotate(-12deg)', opacity: 0 }, { transform: 'scale(.9) rotate(3deg)', opacity: 1, offset: 0.6 }, { transform: 'none' }], 520, { delay: 240 })
  await overlay(o, 1250)
}
async function versus (st) {
  const me = img(hero(), '쵸코'); const foe = img(st.art, st.name); const v = el('strong', {}, 'VS'); const name = el('p', {}, st.name, el('small', {}, '1위 카드를 먹어 버렸다!'))
  const o = el('div', { className: 'versus' }, el('div', { className: 'left' }, me), el('div', { className: 'right' }, foe), v, name); beep(140, 110, 140, 90)
  an(o.children[0], [{ transform: 'translateX(-100%)' }, { transform: 'none' }], 380); an(o.children[1], [{ transform: 'translateX(100%)' }, { transform: 'none' }], 380)
  an(v, [{ transform: 'translate(-50%,-50%) scale(5)', opacity: 0 }, { transform: 'translate(-50%,-50%) scale(1)', opacity: 1 }], 300, { delay: 380 }).then(() => M.shake(o, 12)); M.rise(name, 520)
  await overlay(o, 1700)
}

const muteButton = () => { const m = btn('mute', mute ? '소리 켜기' : '소리 끄기', () => { mute = !mute; localStorage.setItem('44-mute', mute ? '1' : '0'); m.textContent = mute ? '소리 켜기' : '소리 끄기' }); return m }
const exam = makeExam({ app, el, img, btn, h2, put, show, beep, shuffle, muteButton })
function hud () {
  const fill = el('i', {}); fill.style.width = `${s.period / 44 * 100}%`; const dots = el('div', { className: 'days' }, el('b', { className: 'now' }, `${s.period}교시`), el('span', { className: 'road' }, fill, ...R.STAGES.slice(0, 3).map(t => { const m = el('em'); m.style.left = `${t.last / 44 * 100}%`; return m })), el('span', {}, '44교시'))
  return el('header', { className: 'hud' }, dots, el('div', { className: 'stat' }, el('span', { className: 'hearts', ariaLabel: `하트 ${s.hearts}개` }, '♥'.repeat(s.hearts), el('i', {}, '♥'.repeat(s.max - s.hearts))), el('span', {}, `동전 ${s.coins}`), muteButton(), motionButton()))
}

function drawSome (n) { if (queue.length < n) queue.push(...shuffle(deck.items.filter(i => !queue.includes(i)))); return queue.splice(0, n) }

// 하트가 다 사라졌을 때: 이번 구역부터 다시 할지, 처음부터 할지 고른다
function gameOver (from) {
  return new Promise(resolve => {
    beep(400, 320, 240, 160); const pic = img(hero('faint'), '쓰러진 쵸코')
    const strip = el('div', { className: 'comic' }, el('figure', { className: 'panel' }, el('div', { className: 'shot' }, pic), el('figcaption', {}, `${s.period}교시에서 하트가 다 사라졌다.`)))
    strip.style.cssText = 'grid-template-columns:1fr;width:min(100%,440px);margin-inline:auto'
    show(h2('게임 오버'), strip, btn('go', `${from}교시부터 다시 하기`, () => resolve(true)), from > 1 && btn('go plain', '처음부터 하기', () => resolve(false))); SCENE.fall(pic)
  })
}

async function battle () {
  const st = R.foe(s); let fresh = true
  while (s.mhp > 0 && !s.over) {
    const two = drawSome(st.mini ? 1 : 2)
    const bar = el('div', { className: 'hp' }, el('b', {})); const pct = () => { bar.firstChild.style.width = `${s.mhp / st.hp * 100}%`; bar.setAttribute('aria-label', `체력 ${s.mhp}/${st.hp}`) }; bar.setAttribute('role', 'img'); pct()
    const foe = img(st.art, st.name, 'foe' + (st.small ? ' small' : st.mini ? ' mob' : '')); const me = img(hero(), '쵸코', 'me' + (s.pet ? '' : ' solo')); const pet = s.pet ? img(R.PET[s.pet].art, R.PET[s.pet].name, 'pet') : null
    const boom = el('div', { className: 'boom' })
    const top = el('div', { className: 'hudbox' }, hud())
    const arena = el('section', { className: 'panel arena' }, img('bg' + R.STAGES[s.stage][st.mini ? 'bg' : 'bossBg'], '', 'bgimg'), el('div', { className: 'foebox' }, el('p', { className: 'foename' }, st.name), bar, foe), me, pet, boom)
    const desk = el('section', { className: 'desk' })
    show(top, el('div', { className: 'battle' }, arena, desk))
    const fx = new Fx(arena)
    if (fresh) { fresh = false; an(foe, [{ transform: 'translateX(240px) rotate(20deg)' }, { transform: 'none' }], 520); an(me, [{ transform: 'translateX(-200px)' }, { transform: 'none' }], 460); if (pet) an(pet, [{ transform: 'translateY(-220px)' }, { transform: 'scale(1.2,.7)', offset: 0.7 }, { transform: 'none' }], 620, { easing: 'ease-in' }) }
    const say = t => { boom.textContent = t; an(boom, [{ transform: 'scale(.3) rotate(-14deg)', opacity: 0 }, { transform: 'scale(1.3) rotate(5deg)', opacity: 1, offset: 0.14 }, { transform: 'scale(1)', opacity: 1, offset: 0.75 }, { transform: 'translateY(-30px)', opacity: 0 }], 1100, { easing: 'linear' }) }
    const land = (big, color) => { const [x, y] = fx.at(foe); fx.slash(x, y, color); fx.burst(x, y, big ? 26 : 12, big ? 420 : 260); fx.ring(x, y, color, big ? 2 : 1); if (big) M.shake(arena, 10); pct() }
    const attack = async (e) => {
      const gap = foe.getBoundingClientRect().left - me.getBoundingClientRect().right + 34; const dy = -18
      await M.dash(me, gap, dy); beep(...(e.best ? [520, 780, 1040] : [360, 420]))
      if (e.immune) { const [x, y] = fx.at(foe); fx.ring(x, y, '#cfd8e3', 3); say('팅!'); M.shake(foe, 5) } else { land(e.best, R.has(s, 'sword') ? '#ff9238' : '#ffc93c'); say(!st.mini ? `-${e.dmg}` : e.best ? '한 방!' : '퍽!'); if (!e.win) M.knock(foe) }
        await M.back(me, gap, dy); if (e.win) { beep(660, 880, 1100, 1320); await M.defeat(foe); foe.style.visibility = 'hidden' }
    }
    const counter = async (e) => {
      const gap = me.getBoundingClientRect().right - foe.getBoundingClientRect().left - 40
      await M.dash(foe, gap, 16); const [x, y] = fx.at(me)
      if (e.dodge) { say('휙!'); beep(500, 800); an(me, [{ transform: 'none', opacity: 1 }, { transform: 'translate(-20px,-74px) rotate(-20deg)', opacity: 0.5, offset: 0.4 }, { transform: 'none', opacity: 1 }], 460) } else if (e.block) { say('막았다!'); beep(700, 500); fx.ring(x, y, '#39a7e0', 3); M.shake(me, 4) } else { say(`하트 -${e.hurt}`); beep(180, 120); fx.burst(x, y, 12, 260, ['#e0402f', '#fff']); M.shake(arena, 12); if (e.over) me.src = src(hero('faint')); else M.shake(me, 14) }
      top.replaceChildren(hud()); await M.back(foe, gap, 16)
    }

    // 1) 과목 고르기 (또는 뽀미)
    const choice = st.mini ? two[0] : await new Promise(resolve => {
      put(desk, h2(`${s.period}교시. 어떤 문제로 싸울까?`), el('div', { className: 'slips' }, ...two.map(q => btn('slip', q.name, () => resolve(q)))))
      if (s.pet) {
        const b = btn('burp', R.canBurp(s) ? '뽀미, 꺼억! 문제 없이 공격' : `뽀미 배 ${s.gauge}/${R.GAUGE} (정답을 맞히면 차요)`, () => resolve('burp')); b.disabled = !R.canBurp(s); desk.append(b)
      }
    })
    if (choice === 'burp') { queue.push(...two); const e = R.burp(s); desk.inert = true
      await an(pet, [{ transform: 'none' }, { transform: 'scale(1.9,1.7) translateY(-8px)', offset: 0.7 }, { transform: 'scale(1.8,1.8) translateY(-8px)' }], 620); beep(120, 90, 70)
      const [x, y] = fx.at(pet); fx.ring(x, y, '#6fbf4b', 5); say(`꺼억! -${e.dmg}`); await wait(240); land(true, '#6fbf4b'); top.replaceChildren(hud()); if (e.win) { await M.defeat(foe); foe.style.visibility = 'hidden' } else await M.knock(foe)
      await wait(300); continue }
    if (!st.mini) queue.push(two.find(q => q !== choice))

    // 2) 카드 고르기
    const q = choice; let cards = shuffle(R.cardsFor(s, q)); let again = false
    for (;;) {
      const pick = await new Promise(resolve => {
        const list = el('div', { className: 'cards' }, ...cards.map(c => { const b = btn('card', c.name, () => resolve(c)); c.node = b; return b }))
        put(desk, h2(R.question(q.name, st.boss)), st.boss && el('p', { className: 'eaten' }, `보스가 먹은 1위: ${q.top[0].name}`), s.log.length < 3 && !again && el('p', { className: 'eaten' }, st.boss ? '2위가 정답! 3위 하트 -1, 4위 하트 -2' : '1위 2교시 점프, 2위 통과, 3위 하트 -1, 4위 하트 -2'), again && el('p', { className: 'eaten' }, '번개 신발로 피했다! 다시 골라요.'), list)
        if (R.canPeek(s, cards)) { const b = btn('burp', '도깨비 뿔로 꼴찌 찾기', () => { const w = R.peek(s, cards); w.node.disabled = true; w.node.append(' (꼴찌)'); b.remove() }); desk.append(b) }
      })
      const e = R.strike(s, q, cards, pick, { again })
      if (e.dodge) { cards = cards.filter(c => c !== pick); again = true; desk.inert = true; await counter(e); desk.inert = false; if (cards.length > 1) continue }
      const np = R.next(s); const skip = st.mini ? np - s.period - 1 : 0; const jump = skip > 0 && `${skip}교시 건너뛰기!`
      const lost = e.hurt && `${pick.rank}위였다. 하트 -${e.hurt}.`
      const msg = (e.over ? [lost, '하트가 다 사라졌다…'] : st.mini ? [e.best ? '정답! 한 방에 끝.' : lost || (e.block ? `${pick.rank}위지만 방패가 막았다.` : e.dodge ? '번개 신발로 피하고 물리쳤다.' : '2위! 무사히 물리쳤다.'), jump] : [e.dodge ? '번개 신발로 피했다!' : e.best ? (e.immune ? '정답!' : '정답! 세게 때렸다.') : lost || `${pick.rank}위지만 방패가 막았다.`, e.carrot && '불당근 추가 공격!', e.immune && '그런데 공격이 안 통해!']).filter(Boolean).join(' ')
      desk.inert = true; if (e.hurt || e.block) await counter(e); if (!e.over) await attack(e); top.replaceChildren(hud()); if (jump) say(`+${skip}교시 점프!`); desk.inert = false
      await new Promise(resolve => put(desk, h2(msg), el('ol', { className: 'answer' }, ...q.top.map((c, i) => { const li = el('li', { className: c.name === pick.name ? 'mine' : '' }, el('b', {}, `${c.rank}위`), el('a', { href: c.url, target: '_blank', rel: 'noopener' }, c.name), c.name === pick.name ? el('em', {}, '내 카드') : ''); M.rise(li, i * 90); return li })), el('p', { className: 'source' }, '출처: ', el('a', { href: q.url, target: '_blank', rel: 'noopener' }, `GenRank.com ${q.name}`), ` ${deck.week} 측정`), btn('go', e.over ? '게임 오버' : st.mini ? (np === R.STAGES[s.stage].last ? `${np}교시 보스로` : `${np}교시로`) : e.win ? '물리쳤다!' : '다음 문제', resolve)))
      if (e.immune) { await comic('sword', `${s.period}교시`, '태양검으로 다시!'); R.gain(s, 'sword'); fresh = true }
      break
    }
  }
}

function shop () {
  return new Promise(resolve => {
    const draw = () => {
      const row = (art, name, use, label, ok, act) => { const b = btn('trade', label, () => { act(); beep(700, 900); draw() }); b.disabled = !ok; b.setAttribute('aria-label', `${name} ${label}`); return el('li', {}, img(art), el('div', {}, el('b', {}, name), el('span', {}, use)), b) }
      show(hud(), el('div', { className: 'shophead' }, img('shop', '상점'), h2(`상점. 동전 ${s.coins}개가 있다`)),
        el('ul', { className: 'goods' },
          row(R.PET[s.pet].art, '뽀미 간식', '뽀미 배를 바로 채운다', '10에 사기', s.coins >= R.PRICE && s.gauge < R.GAUGE, () => R.buy(s, 'snack')),
          ...s.items.filter(i => R.ITEMS[i].sell).map(i => row(R.ITEMS[i].art, R.ITEMS[i].name, R.ITEMS[i].use, '10에 팔기', true, () => R.sell(s, i)))),
        btn('go', '다시 가자!', resolve))
    }
    draw()
  })
}

async function play () {
  s = R.newGame(); document.body.classList.add('playing')
  const seen = JSON.parse(localStorage.getItem('44-seen') || '[]')
  queue = [...shuffle(deck.items.filter(i => !seen.includes(i.key))), ...shuffle(deck.items.filter(i => seen.includes(i.key)))]
  for (let n = 0; n < R.STAGES.length; n++) {
    if (n === 1) { R.gain(s, 'horns'); R.gain(s, 'cloak'); s.pet = 1 }
    if (n === 2) { R.gain(s, 'shield'); R.gain(s, 'carrot'); R.gain(s, 'shoes'); s.pet = 2 }
    if (n === 3) s.pet = 4
    const t = R.STAGES[n]; R.startStage(s, n); if (!n) await bell(1)
    await comic(n, `${t.period}교시`, n > 1 ? '상점으로' : '싸우자!'); if (n > 1) await shop()
    const save = structuredClone(s); let tries = s.tries
    for (;;) {
      while (s.period < t.last && !s.over) { R.startMob(s); await battle(); if (!s.over) s.period = R.next(s) }
      if (!s.over) { R.startBoss(s); await bell(t.last); await versus(t.boss); await battle() }
      if (!s.over) break
      if (!await gameOver(t.period)) return play()
      s = structuredClone(save); s.hearts = s.max; s.tries = ++tries
    }
  }
  localStorage.setItem('44-seen', JSON.stringify(s.log.map(l => l.key)))
  result()
}

function result () {
  document.body.classList.remove('playing')
  const g = R.grade(s.log); beep(523, 659, 784, 1047)
  const wrong = s.log.filter(l => !l.best); const right = s.log.filter(l => l.best)
  const rows = a => el('ul', { className: 'notes' }, ...a.map(l => el('li', {}, el('a', { href: l.url, target: '_blank', rel: 'noopener' }, l.name), el('span', {}, `나는 ${l.pick} (${l.rank}위)`), !l.best && el('span', { className: 'red' }, `AI들은 ${l.target} (${l.targetRank}위)`))))
  const share = btn('go', '성적표 그림으로 자랑하기', async () => {
    share.disabled = true
    try {
      const blob = await card(g); const file = new File([blob], '44gyosi.png', { type: 'image/png' }); const text = `44교시 생존 졸업! ${g.n}문제 중 ${g.hit}개가 AI랑 같았어요. ${g.title}`
      if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], text: `${text} ${new URL('.', import.meta.url)}` })
      else { const a = el('a', { href: URL.createObjectURL(blob), download: '44gyosi.png' }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); share.textContent = '그림을 저장했어요' }
    } catch (e) { if (e.name !== 'AbortError') share.textContent = '그림을 못 만들었어요. 다시 눌러 주세요' }
    share.disabled = false
  })
  const num = el('b', {}, String(g.hit)); const duo = el('div', { className: 'duo' }, img('bg44', '', 'bgimg'), img(hero('win'), '쵸코'), img('pomi4', '진화한 뽀미')); const rep = el('section', { className: 'panel report' }, duo, h2('44교시 끝! 쵸코야, 집에 가자.'), el('p', { className: 'score' }, `${g.n}문제 중 `, num, '개가 AI랑 같았다'), el('p', { className: 'lead' }, g.title + (s.tries ? ` (다시 도전 ${s.tries}번)` : '')))
  const mine = [...wrong, ...right].filter(l => l.targetRank === 1).slice(0, R.PER_DAY).map(l => ({ q: deck.items.find(i => i.key === l.key), rank: l.rank }))
  const duel = mine.length === R.PER_DAY && exam.sendBox({ qs: mine.map(m => m.q), players: [], ranks: mine.map(m => m.rank), deck })
  show(rep, share, duel, btn('go plain', '다른 문제로 다시 하기', play),
    wrong.length > 0 && el('details', { open: true }, el('summary', {}, `오답노트: 나랑 AI가 달랐던 ${wrong.length}개`), rows(wrong)), right.length > 0 && el('details', {}, el('summary', {}, `AI랑 통한 ${right.length}개 보기`), rows(right)),
    el('p', { className: 'source' }, `출처: GenRank.com ${deck.week} 측정. 순위는 AI 답변에 많이 나온 순서예요. 이름을 누르면 전체 순위가 열려요.`))
  new Fx(rep).confetti(); [...duo.children].slice(1).forEach((x, i) => { x.classList.add('hop'); x.style.animationDelay = `${i * 0.25}s` })
  if (g.hit && !calm()) (async () => { for (let i = 0; i <= g.hit; i++) { num.textContent = i; await wait(600 / g.hit) } num.textContent = g.hit; M.pop(num) })()
}

async function card (g) {
  await document.fonts.load('60px Jua', '교시'); const load = n => pics[n] ||= new Promise((y, x) => { const i = new Image(); i.onload = () => y(i); i.onerror = x; i.src = src(n) })
  const [back, me, pet] = await Promise.all([load('bg44'), load(hero('win')), load('pomi4')]); const W = 1080; const H = 1350; const cv = el('canvas', { width: W, height: H }); const x = cv.getContext('2d')
  x.fillStyle = '#1f4a42'; x.fillRect(0, 0, W, H); x.drawImage(back, 0, 200, W, 720); x.fillStyle = '#1c2333'; x.fillRect(0, 194, W, 8); x.fillRect(0, 914, W, 8)
  const text = (str, y, size, color = '#fff') => { x.fillStyle = color; x.textAlign = 'center'; do { x.font = `${size}px Jua, sans-serif`; size -= 2 } while (x.measureText(str).width > W - 100); x.fillText(str, W / 2, y) }
  text('44교시 생존', 142, 124, '#ffc93c'); x.drawImage(me, 170, 300, 500, 558); x.drawImage(pet, 630, 540, 330, 330)
  text(`${g.n}문제 중 ${g.hit}개가 AI랑 같았다`, 1010, 74); text(g.title, 1090, 56, '#ffc93c')
  const w = s.log.find(l => !l.best); if (w) text(`${w.name}: 나는 ${w.pick}, AI들은 ${w.target}`, 1180, 44)
  text(`출처: GenRank.com ${deck.week} 측정 (AI 답변에 많이 나온 순서)`, 1295, 32, '#c9dcd4')
  return new Promise((y, n) => cv.toBlob(b => b ? y(b) : n(new Error('png')), 'image/png'))
}

// 순위 가져오기. 느릴 때, 못 가져왔을 때, 비어 있을 때를 화면에 알린다
const status = document.getElementById('status')
const tell = (text, retry) => { put(status, text && el('span', {}, text), retry && btn('go', '다시 가져오기', retry)); status.hidden = !text }
async function getDeck (file = 'deck.json') {
  const slow = setTimeout(() => tell('순위를 가져오고 있어요. 인터넷이 느리면 조금 걸려요.'), 1500)
  try {
    const r = await fetch(new URL(file, import.meta.url), { signal: AbortSignal.timeout(12000) }); if (r.status === 404) throw new Error('none'); if (!r.ok) throw new Error('server')
    const d = await r.json(); if (!(d.items?.length >= R.PER_DAY) || d.items.some(i => !(i.top?.length >= 3))) throw new Error('empty')
    tell(''); return d
  } finally { clearTimeout(slow) }
}
const WHY = { empty: '받은 순위가 비어 있어요. 잠시 뒤에 다시 가져와 주세요.', server: '순위 파일을 못 읽었어요. 잠시 뒤에 다시 가져와 주세요.', none: '순위 파일이 없어요. 잠시 뒤에 다시 가져와 주세요.', TimeoutError: '너무 오래 걸려서 멈췄어요. 인터넷을 확인하고 다시 가져와 주세요.' }
const why = e => WHY[e.message] || WHY[e.name] || '인터넷이 끊긴 것 같아요. 연결을 확인하고 다시 가져와 주세요.'

const read = k => { try { return JSON.parse(localStorage.getItem(k)) } catch { return null } }
const stampsOf = () => { const a = read('44-stamps'); return Array.isArray(a) ? a.filter(Number.isInteger) : [] }
const home = () => { location.href = new URL('.', import.meta.url).href }
async function today (first) {
  const day = R.dayOf(); const qs = R.daily(deck.items, day)
  const ranks = await exam.run({ qs, week: deck.week, first, label: '오늘의 시간표' })
  localStorage.setItem('44-stamps', JSON.stringify([...new Set([...stampsOf(), day])].slice(-60))); localStorage.setItem('44-day', JSON.stringify({ day, week: deck.weekStart, ranks })); todayPaper(qs, ranks)
}
const todayPaper = (qs, ranks) => exam.paper({ qs, ranks, deck, stamps: R.streak(stampsOf(), R.dayOf()), onPlay: play, onHome: home })
function drawToday () {
  const box = document.getElementById('today'); if (!box) return
  const day = R.dayOf(); const qs = R.daily(deck.items, day); const old = read('44-day'); const saved = old?.day === day && old.week === deck.weekStart && old.ranks?.length === qs.length ? old.ranks : null
  box.innerHTML = todayHtml(deck, day, { stamps: R.streak(stampsOf(), day), done: saved && saved.filter(r => r === 1).length })
  box.querySelectorAll('.card').forEach(b => { b.onclick = () => today(+b.dataset.rank) }); const again = box.querySelector('[data-again]'); if (again) again.onclick = () => todayPaper(qs, saved)
  const quick = document.getElementById('quick'); quick.disabled = false; quick.textContent = saved ? '오늘 시험지 보기' : '오늘의 네 문제'; quick.onclick = () => saved ? todayPaper(qs, saved) : today()
}
async function duel (text) {
  const d = R.readDuel(text); let set = null
  const lost = msg => show(el('section', { className: 'panel invite' }, img('choco?m=faint', '쓰러진 쵸코'), h2(msg), btn('go', '오늘의 네 문제 풀기', home)))
  if (!d) return lost('주소가 잘려서 시험지를 못 열었어요')
  try { set = d.week === deck.weekStart ? deck : await getDeck(`w/${d.week}.json`) } catch (e) { return lost(e.message === 'none' ? '너무 오래된 시험지예요' : why(e)) }
  const got = R.openDuel(d, set.items); if (!got) return lost('주소가 잘려서 시험지를 못 열었어요')
  const fresh = await exam.invite(got); const ranks = fresh ? await exam.run({ ...got, week: set.week, label: '가족 대결' }) : null
  exam.paper({ ...got, ranks, deck: set, onPlay: play, onHome: home })
}
async function start () {
  const b = document.getElementById('start')
  try { deck = await getDeck() } catch (e) { tell(why(e), start); return }
  if (b) { b.onclick = play; b.disabled = false }
  drawToday(); const m = /^#vs=(.+)$/.exec(location.hash); if (m) duel(m[1])
}
addEventListener('hashchange', () => { if (location.hash.startsWith('#vs=')) location.reload() })
start()
