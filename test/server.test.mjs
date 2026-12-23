import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, copyFile, readFile, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { createStore, parseRankings } from '../lib/data.mjs'
import { createServer } from '../server.mjs'
import { build } from '../build.mjs'
const here = path.join(import.meta.dirname, '..')
const tmp = async () => { const d = await mkdtemp(path.join(os.tmpdir(), '44-')); await mkdir(d + '/data'); await copyFile(here + '/data/sample.json', d + '/data/sample.json'); return d }
// API 문서(v2)의 응답 모양을 흉내 낸 가짜 응답
const reply = (week, calls) => async (url, o) => { calls.push(url); assert.match(o.headers.Authorization, /^Bearer k$/); return Response.json({ week_start: week, rankings: [2, 1, 3, 4, 5].map(rank => ({ id: 'i' + rank, slug: 's', name: '이름' + rank, rank, score: 9 - rank })) }) }

test('서버: 화면, 데이터, 없는 주소', async t => {
  const store = createStore({ root: await tmp() }); await store.load()
  const srv = createServer(store, { publicUrl: 'https://ex.test' }); await new Promise(r => srv.listen(0, '127.0.0.1', r)); t.after(() => srv.close())
  const get = p => fetch(`http://127.0.0.1:${srv.address().port}${p}`)
  const home = await (await get('/')).text(); assert.match(home, /GenRank\.com/); assert.match(home, /noindex/)
  const c = await (await get('/c/products-baby-toys')).text(); assert.match(c, /<title>AI들이 가장 많이 꼽은 장난감은\?/); assert.match(c, /genrank\.com\/ko-kr\/c\/products-baby-toys/)
  assert.equal((await get('/c/none')).status, 404); assert.equal((await get('/%2e%2e%2fserver.mjs')).status, 404); assert.equal((await get('/..%5cserver.mjs')).status, 404); assert.equal((await get('/%zz')).status, 400)
  for (const n of ['m1', 'm7', 't1', 't4', 'n1', 'n6', 'pomi4', 'shop', 'cave', 'morning', 'bg44', 'i-kit', 'choco']) { const r = await get(`/art/${n}.svg`); assert.equal(r.headers.get('content-type'), 'image/svg+xml; charset=utf-8'); assert.doesNotMatch(await r.text(), /undefined|NaN/) }
  for (const n of ['constructor', 'm8', 't5', 'i-constructor', 'bg9999x']) assert.equal((await get(`/art/${n}.svg`)).status, 404)
  assert.doesNotMatch(await (await get('/art/choco.svg?g=%3Cscript%3E')).text(), /script/)
  const d = await (await get('/deck.json')).json(); assert.equal(d.items.length, 56); assert.ok(d.items.every(i => i.top.length >= 3 && i.url))
})
test('지난주 순위로 만든 대결 링크도 그 주 순위로 열린다', async () => {
  const root = await tmp(); await mkdir(root + '/data/weeks'); const sample = JSON.parse(await readFile(root + '/data/sample.json', 'utf8'))
  await writeFile(root + '/data/weeks/2026-12-13.json', JSON.stringify({ source: 'genrank', weekStart: '2026-12-13', week: '2026년 12월 13일 주', items: sample.items }))
  const s = createStore({ root, log () {} }); await s.load(); assert.equal((await s.week('2026-12-13')).week, '2026년 12월 13일 주'); assert.equal(await s.week('2026-12-06'), null); assert.equal(await s.week('../rankings'), null)
})
test('API 응답 읽기: 순서대로 4개, 동점 제외', () => {
  assert.deepEqual(parseRankings({ rankings: [{ rank: 2, name: 'b' }, { rank: 1, name: 'a' }, { rank: 2, name: 'c' }, { rank: 4, name: 'd' }] }).top.map(x => x.name), ['a', 'b', 'd'])
})
test('키가 있으면 실데이터로 바꾸고 저장해 두고 쓴다', async () => {
  const root = await tmp(); const calls = []; const mk = f => createStore({ root, apiKey: 'k', gapMs: 0, fetchImpl: f, log () {} })
  const a = mk(reply('2026-12-20', calls)); await a.load(); await a.update()
  assert.equal(a.get().source, 'genrank'); assert.equal(a.get().week, '2026년 12월 20일 주'); assert.equal(calls.length, 56); assert.equal(a.get().items[0].top.length, 4); assert.equal(a.get().items[0].top[0].url, 'https://www.genrank.com/ko-kr/e/s')
  const b = mk(async () => { throw new Error('부르면 안 됨') }); await b.load(); await b.update(); assert.equal(b.get().source, 'genrank'); assert.equal(b.status().error, '')
})
test('API가 고장 나면 예시로 계속 돌고 바로 다시 부르지 않는다', async () => {
  let calls = 0
  const s = createStore({ root: await tmp(), apiKey: 'k', gapMs: 0, fetchImpl: async () => { calls++; return new Response('', { status: 401 }) }, log () {} })
  await s.load(); await s.update(); await s.update(); assert.equal(calls, 1); assert.equal(s.get().source, 'sample'); assert.match(s.status().error, /401/)
})
test('주제가 늘면 같은 주에는 새 주제만 받는다', async () => {
  const root = await tmp(); const calls = []; const mk = () => createStore({ root, apiKey: 'k', gapMs: 0, fetchImpl: reply('2026-12-20', calls), log () {} })
  const a = mk(); await a.load(); await a.update(); const f = root + '/.cache/rankings.json'; const c = JSON.parse(await readFile(f, 'utf8'))
  c.items = c.items.slice(0, 30); delete c.asked; await writeFile(f, JSON.stringify(c)); calls.length = 0
  const b = mk(); await b.load(); await b.update(); assert.equal(calls.length, 27); assert.equal(b.get().items.length, 56); await b.update(); assert.equal(calls.length, 27)
})
test('배포할 때 넣어 둔 순위로 시작하고, 새 주가 나오면 바꾼다', async () => {
  const root = await tmp(); const sample = JSON.parse(await readFile(root + '/data/sample.json', 'utf8'))
  const seed = { source: 'genrank', weekStart: '2026-12-13', week: '2026년 12월 13일 주', checkedAt: 0, asked: sample.items.map(i => i.key), items: sample.items }
  await writeFile(root + '/data/rankings.json', JSON.stringify(seed))
  const none = createStore({ root, log () {} }); await none.load(); await none.update()
  assert.equal(none.get().source, 'genrank'); assert.equal(none.get().week, '2026년 12월 13일 주')
  const s = createStore({ root, apiKey: 'k', gapMs: 0, fetchImpl: reply('2026-12-20', []), log () {} }); await s.load()
  assert.equal(s.get().week, '2026년 12월 13일 주'); await s.update(); assert.equal(s.get().week, '2026년 12월 20일 주')
})
test('서버 없는 판: 주소 앞부분이 붙고 가리키는 파일이 모두 있다', async () => {
  const out = path.join(await tmp(), 'docs'); const s = createStore({ root: here }); await s.load()
  await assert.rejects(build({ root: here, out, d: { ...s.get(), source: 'sample' }, origin: 'https://ex.test/g' }), /실제 순위/)
  await build({ root: here, out, d: { ...s.get(), source: 'genrank' }, origin: 'https://ex.test/g' })
  const has = f => readFile(path.join(out, f), 'utf8')
  for (const f of ['index.html', '404.html', 'c/animals-dogs.html']) {
    const h = await has(f); const links = [...h.matchAll(/(?:src|href)="(\/[^"]*)"/g)].map(m => m[1]); assert.ok(links.length > 2)
    for (const l of links) { assert.ok(l.startsWith('/g/'), l); const p = l.slice(3); await has(p === '' ? 'index.html' : p.startsWith('c/') ? p + '.html' : p) }
    assert.doesNotMatch(h, /%23|\?g=/)
  }
  for (const i of JSON.parse(await has('deck.json')).items) { const h = await has(`c/${i.key}.html`); assert.ok(h.includes(`https://ex.test/g/og/${i.key}.jpg`)); await has(`og/${i.key}.jpg`) }
  const home = await has('index.html'); assert.match(home, /오늘 1교시/); assert.match(home, /어제 1교시 답/); assert.ok((home.match(/data-rank=/g) || []).length >= 3)
  const wk = JSON.parse(await has('deck.json')).weekStart; assert.equal(JSON.parse(await has(`w/${wk}.json`)).items.length, 56)
  assert.doesNotMatch(await has('index.html'), /noindex/); assert.match(await has('sitemap.xml'), /ex\.test\/g\/c\/animals-dogs/); assert.equal(JSON.parse(await has('deck.json')).items.length, 56)
})
