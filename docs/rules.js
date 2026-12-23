// 게임 규칙. 화면과 무관한 계산만 둔다 (서버 시험과 브라우저가 같이 쓴다).
// 구역 네 개. 구역마다 만화 속 괴물이 먼저 나오고, 끝에는 학교 보스가 기다린다
export const STAGES = [
  { period: 1, last: 12, bg: 1, bossBg: 8, mobs: [['m1', '날개 괴물'], ['m2', '뱀상자']], boss: { art: 't1', name: '담임 몬스터', hp: 3 } },
  { period: 13, last: 24, bg: 15, bossBg: 22, mobs: [['m3', '초스피드 몬스터'], ['m4', 'ㄴ몬스터']], boss: { art: 't2', name: '주임 몬스터', hp: 4 } },
  { period: 25, last: 36, bg: 30, bossBg: 37, mobs: [['m5', '별 몬스터'], ['m6', '이빨 몬스터']], boss: { art: 't3', name: '교감 몬스터', hp: 4, immune: true } },
  { period: 37, last: 44, bg: 1, bossBg: 44, mobs: [['m7', '활 몬스터']], boss: { art: 't4', name: '교장 몬스터', hp: 6 } }
]
STAGES.forEach(t => { t.boss.boss = true })
export const MINIS = [['n1', '지우개 괴물'], ['n2', '숙제 괴물'], ['n3', '분필 괴물'], ['n4', '시계 괴물'], ['n5', '가방 괴물'], ['n6', '공 괴물']]
export const foe = s => s.mini || STAGES[s.stage].boss
export const ITEMS = {
  horns: { name: '도깨비 뿔', art: 'i-horns', use: '보스 전에 한 번, 보스전에서 한 번, 순위가 가장 낮은 카드를 알아챈다' },
  cloak: { name: '망토', art: 'i-cloak', use: '하트가 한 칸 늘어난다' },
  shield: { name: '왕관 방패', art: 'i-shield', use: '보스 전에 한 번, 보스전에서 한 번, 하트가 줄어드는 공격을 막는다', sell: true },
  carrot: { name: '불당근', art: 'i-carrot', use: '보스전의 첫 공격이 2 세진다', sell: true },
  shoes: { name: '번개 신발', art: 'i-shoes', use: '보스 전에 한 번, 보스전에서 한 번, 4위를 골라도 피하고 다시 고른다', sell: true },
  sword: { name: '태양검', art: 'i-sword', use: '모든 공격이 1 세진다' }
}
export const PET = [null, { art: 'pomi1', name: '아기 뽀미' }, { art: 'pomi2', name: '왕눈이 뽀미' }, { art: 'pomi3', name: '궁극의 뽀미' }, { art: 'pomi4', name: '진화한 궁극의 뽀미' }]
export const GAUGE = 3
export const PRICE = 10

export const newGame = () => ({ stage: 0, period: 1, hearts: 5, max: 5, coins: 0, items: [], pet: 0, gauge: 0, mhp: 1, met: 0, step: 0, used: {}, log: [], over: false, tries: 0 })
export const has = (s, i) => s.items.includes(i)

// 보통 괴물은 한 문제로 끝난다. 1위면 2교시를 건너뛰고, 나머지는 바로 다음 교시로 간다. 보스는 건너뛸 수 없다
// 하트: 3위는 1개, 4위는 2개를 잃는다. 잃은 하트는 다시 차지 않는다. 다 사라지면 게임 오버
export const next = s => Math.min(STAGES[s.stage].last, s.period + s.step)
export function startStage (s, n) { s.stage = n; s.period = STAGES[n].period; s.used = {}; s.met = 0 }
export function startMob (s) {
  const own = STAGES[s.stage].mobs[s.met / 2]; const [art, name] = own || MINIS[(s.met + s.stage * 2) % MINIS.length]
  s.met++; s.step = 0; s.mhp = 1; s.mini = { art, name, hp: 1, mini: true, small: !own }
}
export function startBoss (s) { s.period = STAGES[s.stage].last; s.mini = null; s.mhp = STAGES[s.stage].boss.hp; s.used = {} }
export function gain (s, item) {
  if (!has(s, item)) s.items.push(item)
  if (item === 'cloak') { s.max = 6; s.hearts = Math.min(s.max, s.hearts + 1) }
}
// 보스는 1위 카드를 먹어 버렸다. 남은 카드 가운데 가장 높은 순위를 찾는다.
export const cardsFor = (s, q) => foe(s).boss ? q.top.slice(1) : q.top
export const canPeek = (s, cards) => has(s, 'horns') && !s.used.horns && cards.length > 2
export function peek (s, cards) { s.used.horns = true; return cards.reduce((a, b) => b.rank > a.rank ? b : a) }

function damage (s, n) {
  s.mhp = Math.max(0, s.mhp - n)
}
export const loss = card => Math.max(0, Math.min(2, card.rank - 2))
export function strike (s, q, cards, pick, { again = false } = {}) {
  const order = [...cards].sort((a, b) => a.rank - b.rank)
  const best = pick.rank === order[0].rank; const lose = loss(pick)
  const st = foe(s); const ev = { best, dmg: 0 }
  if (!again) s.log.push({ key: q.key, name: q.name, url: q.url, pick: pick.name, rank: pick.rank, target: order[0].name, targetRank: order[0].rank, best, top: q.top[0].name })
  if (best) { s.coins += 2; if (s.pet) s.gauge = Math.min(GAUGE, s.gauge + 1) }
  if (lose) {
    if (lose === 2 && has(s, 'shoes') && !s.used.shoes) { s.used.shoes = true; ev.dodge = true; return ev }
    if (has(s, 'shield') && !s.used.shield) { s.used.shield = true; ev.block = true } else {
      s.hearts = Math.max(0, s.hearts - lose); ev.hurt = lose
      if (!s.hearts) { s.over = ev.over = true; return ev }
    }
  }
  if (st.immune && !has(s, 'sword')) { ev.immune = true; return ev }
  ev.dmg = best ? 3 : 2 - lose + 1
  if (st.mini) { s.step = best ? 3 : 1; s.mhp = 0; ev.win = true; return ev }
  if (has(s, 'carrot') && !s.used.carrot) { s.used.carrot = true; ev.dmg += 2; ev.carrot = true }
  if (has(s, 'sword')) ev.dmg++
  damage(s, ev.dmg)
  ev.win = s.mhp === 0
  return ev
}
export const canBurp = s => s.pet > 0 && s.gauge >= GAUGE && !s.mini && !(STAGES[s.stage].boss.immune && !has(s, 'sword'))
export function burp (s) { const dmg = s.pet + 1; s.gauge = 0; damage(s, dmg); return { dmg, win: s.mhp === 0 } }
export function sell (s, i) { if (!has(s, i) || !ITEMS[i].sell) return false; s.items = s.items.filter(x => x !== i); s.coins += PRICE; return true }
export function buy (s, what) {
  if (s.coins < PRICE) return false
  if (what === 'snack') { if (!s.pet || s.gauge >= GAUGE) return false; s.gauge = GAUGE } else return false
  s.coins -= PRICE; return true
}
export function grade (log) {
  const n = log.length; const hit = log.filter(l => l.best).length; const r = n ? hit / n : 0
  return { hit, n, title: r >= 0.7 ? 'AI랑 텔레파시 통하는 사이' : r >= 0.4 ? 'AI랑 반쯤 통하는 사이' : 'AI 말고 내 취향대로 사는 사람' }
}
const batchim = w => { const c = w.charCodeAt(w.length - 1) - 0xac00; return c >= 0 && c < 11172 && c % 28 > 0 }
export const question = (name, boss) => `AI들이 ${boss ? '그다음으로 많이' : '가장 많이'} 꼽은 ${name}${batchim(name) ? '은' : '는'}?`

// 오늘의 시간표: 날마다 네 문제. 같은 날이면 누가 열어도 같은 문제이고, 모든 주제를 한 번씩 낸 뒤에야 다시 섞는다
export const PER_DAY = 4
export const dayOf = (t = Date.now()) => Math.floor((t + 9 * 3600e3) / 864e5) // 한국 시간 0시에 바뀐다
function mixed (items, seed) {
  const a = [...items]; let x = (seed + 1) * 2654435761 >>> 0
  const rnd = () => { x = x + 0x6d2b79f5 >>> 0; let t = Math.imul(x ^ x >>> 15, x | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296 }
  for (let i = a.length - 1; i > 0; i--) { const j = rnd() * (i + 1) | 0;[a[i], a[j]] = [a[j], a[i]] }
  return a
}
export function daily (items, day) {
  const days = Math.max(1, Math.floor(items.length / PER_DAY)); const at = (day % days) * PER_DAY
  return mixed(items, Math.floor(day / days)).slice(at, at + PER_DAY)
}
// 출석 도장: 오늘(또는 어제)까지 며칠 이어서 했는지
export function streak (days, today) { const has = new Set(days); let d = has.has(today) ? today : today - 1; let n = 0; while (has.has(d--)) n++; return n }

// 대결 링크: 주_문제 번호들_사람:고른 순위들. 이름을 적는 칸이 없어서 개인 정보가 들어가지 않는다
export const ROLES = ['딸', '아들', '엄마', '아빠', '할머니', '할아버지', '친구', '선생님']
export const MAX_PLAYERS = 5
export const packDuel = ({ week, qs, players }, items) => [week.replaceAll('-', ''), qs.map(q => items.findIndex(i => i.key === q.key)).join('-'), players.map(p => p.role + '.' + p.ranks.join('')).join('-')].join('_')
export function readDuel (text) {
  const m = /^(\d{4})(\d\d)(\d\d)_(\d{1,3}(?:-\d{1,3}){0,3})_(\d\.[1-4]{1,4}(?:-\d\.[1-4]{1,4}){0,4})$/.exec(text || ''); if (!m) return null
  return { week: `${m[1]}-${m[2]}-${m[3]}`, at: m[4].split('-').map(Number), players: m[5].split('-').map(p => ({ role: +p[0], ranks: [...p.slice(2)].map(Number) })) }
}
export function openDuel (duel, items) {
  const qs = duel.at.map(i => items[i])
  if (qs.some(q => !q) || new Set(duel.at).size !== qs.length) return null
  if (duel.players.some(p => !ROLES[p.role] || p.ranks.length !== qs.length || p.ranks.some((r, i) => !qs[i].top.some(t => t.rank === r)))) return null
  return { qs, players: duel.players }
}
export const roleNames = players => players.map((p, i) => { const n = players.slice(0, i).filter(x => x.role === p.role).length; return ROLES[p.role] + (n ? ' ' + (n + 1) : '') })
export const nameAt = (q, rank) => q.top.find(t => t.rank === rank)?.name
// 채점: 1위를 고른 수로 견주고, 같으면 비긴다
export function verdict (qs, people) {
  const best = q => q.top[0].rank; const hits = people.map(p => p.ranks.filter((r, i) => r === best(qs[i])).length); const top = Math.max(...hits)
  const same = people.length > 1 ? qs.map((q, i) => ({ q, rank: people[0].ranks[i], all: people.every(p => p.ranks[i] === people[0].ranks[i]) })) : []
  return { hits, winners: people.filter((_, i) => hits[i] === top).map(p => p.name), odd: same.filter(x => x.all && x.rank !== best(x.q)), agree: same.filter(x => x.all && x.rank === best(x.q)) }
}
