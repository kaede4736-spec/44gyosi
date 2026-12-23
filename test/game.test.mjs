import test from 'node:test'
import assert from 'node:assert/strict'
import * as R from '../public/rules.js'
const q = { key: 'k', name: '장난감', url: 'u', top: [1, 2, 3].map(rank => ({ rank, name: 'b' + rank })) }
const at = (n, items = []) => { const s = R.newGame(); R.startStage(s, n); R.startBoss(s); items.forEach(i => R.gain(s, i)); return s }
const mob = (n, period, items = []) => { const s = R.newGame(); R.startStage(s, n); s.period = period; items.forEach(i => R.gain(s, i)); R.startMob(s); return s }
const q4 = { ...q, top: [1, 2, 3, 4].map(rank => ({ rank, name: 'b' + rank })) }
const pick = (s, r, quiz = q) => { const c = R.cardsFor(s, quiz); return R.strike(s, quiz, c, c.find(x => x.rank === r)) }

test('보스는 12, 24, 36, 44교시에 정해진 이름으로 나온다', () => assert.deepEqual(R.STAGES.map(t => [t.last, t.boss.name]), [[12, '담임 몬스터'], [24, '주임 몬스터'], [36, '교감 몬스터'], [44, '교장 몬스터']]))
test('1위는 2교시 점프, 2위는 통과, 3위는 하트 1개, 4위는 하트 2개', () => assert.deepEqual([1, 2, 3, 4].map(r => { const s = mob(0, 1); assert.ok(pick(s, r, q4).win); return [R.next(s), s.hearts] }), [[4, 5], [2, 5], [2, 4], [2, 3]]))
test('보스는 건너뛸 수 없다', () => { const s = mob(0, 11); pick(s, 1); assert.equal(R.next(s), 12) })
test('보스전은 순위가 높을수록 세다', () => assert.deepEqual([2, 3, 4].map(r => pick(at(0), r, q4).dmg), [3, 2, 1]))
test('보스전도 3위는 하트 1개, 4위는 2개', () => assert.deepEqual([2, 3, 4].map(r => { const s = at(0); pick(s, r, q4); return s.hearts }), [5, 4, 3]))
test('보스전은 1위가 빠지고 2위가 정답', () => { const s = at(1); assert.deepEqual(R.cardsFor(s, q).map(c => c.rank), [2, 3]); assert.equal(pick(s, 2).best, true) })
test('번개 신발은 한 번 피하고 기록은 한 번만 남는다', () => {
  const s = mob(2, 25, ['shoes']); assert.equal(pick(s, 4, q4).dodge, true); assert.equal(s.hearts, 5); assert.equal(s.mhp, 1)
  assert.ok(R.strike(s, q, q.top.slice(0, 2), q.top[0], { again: true }).win); assert.equal(s.log.length, 1); assert.equal(s.log[0].best, false)
})
test('방패는 보스 전에 한 번, 보스전에서 한 번', () => { const s = mob(2, 25, ['shield']); pick(s, 3); assert.equal(s.hearts, 5); pick(s, 3); assert.equal(s.hearts, 4); R.startBoss(s); pick(s, 3); assert.equal(s.hearts, 4) })
test('불당근은 보스전 첫 공격에만 쓴다', () => { const s = mob(1, 13, ['carrot']); pick(s, 1); assert.ok(!s.used.carrot); R.startBoss(s); assert.equal(pick(s, 2).dmg, 5) })
test('교감 몬스터는 태양검 전에는 안 통한다', () => { const s = at(2); const e = pick(s, 2); assert.ok(e.immune); assert.equal(s.mhp, 4); R.gain(s, 'sword'); assert.equal(pick(s, 2).dmg, 4) })
test('하트가 다 사라지면 게임 오버', () => { for (const [h, r] of [[1, 3], [1, 4], [2, 4]]) { const s = at(3); s.hearts = h; const e = pick(s, r, q4); assert.ok(e.over && s.over); assert.equal(s.hearts, 0); assert.equal(s.mhp, R.STAGES[3].boss.hp) } })
test('잃은 하트는 정답을 맞혀도, 보스를 이겨도, 상점에서도 다시 차지 않는다', () => { const m = mob(1, 13); m.hearts = 2; pick(m, 1); assert.equal(m.hearts, 2); const s = at(0); s.hearts = 2; assert.ok(pick(s, 2, q4).win); assert.equal(s.hearts, 2); s.coins = 50; assert.equal(R.buy(s, 'heal'), false); assert.equal(s.hearts, 2) })
test('상점', () => { const s = at(2, ['shield']); assert.ok(R.sell(s, 'shield')); assert.equal(R.sell(s, 'shield'), false); s.pet = 2; assert.ok(R.buy(s, 'snack')); assert.equal(s.gauge, 3); assert.equal(s.coins, 0); assert.equal(R.buy(s, 'snack'), false) })
test('조사', () => { assert.equal(R.question('장난감'), 'AI들이 가장 많이 꼽은 장난감은?'); assert.equal(R.question('트로트 가수', true), 'AI들이 그다음으로 많이 꼽은 트로트 가수는?') })
// 카드 고르는 솜씨(1~4위를 고를 확률)를 바꿔 가며 끝까지 돌린다. 게임 오버면 그 구역부터 다시 한다
const game = odds => {
  let s = R.newGame(); const seen = []; const gives = [[], ['horns', 'cloak'], ['shield', 'carrot', 'shoes'], []]; const names = new Set(); let asked = 0; let first = true
  const choose = c => { const w = c.map(x => odds[x.rank - 1]); let x = Math.random() * w.reduce((a, b) => a + b); return c.find((_, i) => (x -= w[i]) < 0) || c[0] }
  const turn = () => { asked++; let c = R.cardsFor(s, q4); if (R.canPeek(s, c) && s.hearts < 3) { const w = R.peek(s, c); c = c.filter(x => x !== w) } const p = choose(c); const e = R.strike(s, q4, c, p); if (e.immune) R.gain(s, 'sword'); if (e.dodge) { c = c.filter(x => x !== p); const e2 = R.strike(s, q4, c, choose(c), { again: true }); if (e2.immune) R.gain(s, 'sword') } }
  R.STAGES.forEach((t, n) => {
    gives[n].forEach(i => R.gain(s, i)); R.startStage(s, n); const save = structuredClone(s); let tries = s.tries
    for (;;) {
      while (s.period < t.last && !s.over) { R.startMob(s); names.add(s.mini.name); seen.push(s.period); turn(); if (!s.over) { assert.equal(s.mhp, 0); s.period = R.next(s) } }
      if (!s.over) { R.startBoss(s); seen.push(s.period); while (s.mhp && !s.over) turn() }
      if (!s.over) break
      s = structuredClone(save); s.hearts = s.max; s.tries = ++tries; assert.ok(tries < 5000)
    }
  })
  return { s, seen, names, asked }
}
test('끝까지 가면 보스 넷과 만화 속 괴물 일곱을 모두 만난다', () => {
  for (const [name, odds] of [['찍기', [1, 1, 1, 1]], ['조금 앎', [3, 3, 2, 2]], ['꽤 앎', [5, 3, 1, 1]], ['늘 1위', [1, 1e-9, 1e-9, 1e-9]]]) {
    let asked = 0; let clean = 0; let tries = 0; const N = 300
    for (let g = 0; g < N; g++) { const { s, seen, names, asked: a } = game(odds); for (const p of [1, 12, 24, 36, 44]) assert.ok(seen.includes(p)); R.STAGES.flatMap(t => t.mobs).forEach(([, m]) => assert.ok(names.has(m), m)); asked += a; clean += !s.tries; tries += s.tries }
    console.log(name, '푼 문제', (asked / N).toFixed(1), '게임 오버', (tries / N).toFixed(1), '한 번에 졸업', (clean / N * 100).toFixed(0) + '%')
  }
})
test('뽀미 공격은 보스전에만 쓴다', () => { const s = mob(1, 13); s.pet = 2; s.gauge = 3; assert.equal(R.canBurp(s), false); R.startBoss(s); assert.equal(R.canBurp(s), true) })
const deck56 = Array.from({ length: 56 }, (_, i) => ({ ...q4, key: 'k' + i }))
test('오늘의 네 문제: 같은 날은 같고, 14일 동안 겹치지 않는다', () => {
  const day = R.dayOf(Date.parse('2026-12-24T00:00:00+09:00')); assert.equal(R.dayOf(Date.parse('2026-12-23T23:59:59+09:00')), day - 1)
  assert.deepEqual(R.daily(deck56, day), R.daily(deck56, day)); const from = Math.ceil(day / 14) * 14
  assert.equal(new Set(Array.from({ length: 14 }, (_, i) => R.daily(deck56, from + i)).flat().map(x => x.key)).size, 56)
})
test('출석 도장은 이어서 온 날만 센다', () => { assert.equal(R.streak([5, 6, 7], 7), 3); assert.equal(R.streak([5, 6], 7), 2); assert.equal(R.streak([5], 7), 0); assert.equal(R.streak([], 7), 0) })
test('대결 링크는 그대로 되돌아오고, 이상한 주소는 거절한다', () => {
  const qs = [3, 55, 0, 12].map(i => deck56[i]); const players = [{ role: 0, ranks: [1, 2, 3, 4] }, { role: 2, ranks: [1, 1, 1, 1] }]
  const text = R.packDuel({ week: '2026-12-20', qs, players }, deck56); assert.equal(text, '20261220_3-55-0-12_0.1234-2.1111')
  const d = R.readDuel(text); assert.equal(d.week, '2026-12-20'); assert.deepEqual(R.openDuel(d, deck56), { qs, players })
  for (const bad of ['', '<script>', '20261220_3-55', text + 'x', '20261220_3-3-0-1_0.1234', '20261220_3-99-0-1_0.1234', '20261220_3-5-0-1_9.1234', '20261220_3-5-0-1_0.12']) { const r = R.readDuel(bad); assert.equal(r && R.openDuel(r, deck56), null, bad) }
})
test('대결 채점: 많이 맞힌 사람, 비김, 우리만 다른 답', () => {
  const qs = [q4, q4]; const v = R.verdict(qs, [{ name: '나', ranks: [1, 2] }, { name: '딸', ranks: [3, 2] }]); assert.deepEqual(v.hits, [1, 0]); assert.deepEqual(v.winners, ['나']); assert.equal(v.odd.length, 1); assert.equal(v.agree.length, 0)
  assert.equal(R.verdict(qs, [{ name: '나', ranks: [1, 2] }, { name: '딸', ranks: [2, 1] }]).winners.length, 2); assert.deepEqual(R.roleNames([{ role: 0 }, { role: 2 }, { role: 0 }]), ['딸', '엄마', '딸 2'])
})
