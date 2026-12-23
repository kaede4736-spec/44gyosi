// 순위 데이터. 키가 있으면 GenRank.com API를 서버에서만 읽어 저장해 두고, 없으면 예시 데이터를 쓴다.
import { readFile, writeFile, mkdir, rename } from 'node:fs/promises'
import path from 'node:path'

export const SITE = 'https://www.genrank.com'
export const categoryUrl = key => `${SITE}/ko-kr/c/${encodeURIComponent(key)}`
const sleep = ms => new Promise(r => setTimeout(r, ms))

// API가 영어로 주는 이름만 한글로 바꿔 보여 준다. 순위는 그대로다.
const KO = { 'Lionel Messi': '리오넬 메시', 'Cristiano Ronaldo': '크리스티아누 호날두', 'Samsung Electronics': '삼성전자', 'Sanrio characters': '산리오 캐릭터', 'Jaksim Study Cafe': '작심 스터디카페', 'TOZ Study Cafe': '토즈 스터디카페', 'Chosim Study Cafe': '초심 스터디카페', 'YouTube Live': '유튜브 라이브', YouTube: '유튜브', Godiva: '고디바', 'Genshin Impact': '원신', Roblox: '로블록스', 'Honkai: Star Rail': '붕괴: 스타레일', 'Block Blast!': '블록 블라스트', 'The Legend of Zelda: Ocarina of Time': '젤다의 전설: 시간의 오카리나', 'Mario Kart 8 Deluxe': '마리오 카트 8 디럭스', 'Astro Bot': '아스트로 봇', 'Stardew Valley': '스타듀 밸리', "Baldur's Gate 3": '발더스 게이트 3', Yamaha: '야마하', Kawai: '가와이', Cort: '콜트', 'Steinway & Sons': '스타인웨이', gamescom: '게임스컴', '〈패왕별희〉': '패왕별희' }
// 이름 뒤에 붙는 '(웹툰)' 같은 설명과 책 제목 괄호는 뗀다
const ko = raw => { const name = raw.replace(/\s*\([^)]*\)$/, '').replace(/^《(.*)》$/, '$1') || raw; return Object.hasOwn(KO, name) ? KO[name] : name }
const brandUrl = slug => slug && `${SITE}/ko-kr/e/${encodeURIComponent(slug)}`
const withUrls = (items) => items.map(i => ({ key: i.key, name: i.name, url: categoryUrl(i.key), top: i.top.map(t => ({ rank: t.rank, name: ko(t.name), url: brandUrl(t.slug) || categoryUrl(i.key) })) }))
// 화면에 보내는 모양. weekStart는 대결 링크가 어느 주의 순위로 만들어졌는지 찾을 때 쓴다
export const shape = d => ({ source: d.source, week: d.week, weekStart: (d.weekStart || '2000-01-01').slice(0, 10), items: withUrls(d.items) })

export function weekLabel (weekStart) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(weekStart || '')
  return m ? `${+m[1]}년 ${+m[2]}월 ${+m[3]}일 주` : ''
}

export function parseRankings (body) {
  const top = (body?.rankings || [])
    .filter(r => r?.name && Number.isInteger(r.rank)).sort((a, b) => a.rank - b.rank)
    .filter((r, i, all) => i === 0 || r.rank > all[i - 1].rank) // 동점 순위는 정답이 둘이 되므로 뺀다
    .slice(0, 4).map(r => ({ rank: r.rank, name: r.name, slug: r.slug }))
  return { weekStart: body?.week_start || '', top }
}

export function createStore ({ root, apiKey = '', base = `${SITE}/api/v2`, gapMs = 6500, fetchImpl = fetch, log = console.log }) {
  const cacheFile = path.join(root, '.cache', 'rankings.json')
  const seedFile = path.join(root, 'data', 'rankings.json') // 배포할 때 넣어 두는 마지막 실제 순위. 서버가 새로 켜져도 예시 대신 이것으로 시작한다
  let current = null; let sample = null; let running = null; let lastError = ''; let retryAt = 0

  async function call (key) {
    const url = `${base}/categories/${encodeURIComponent(key)}/rankings?language=ko&limit=6`
    for (let n = 0; n < 3; n++) {
      const r = await fetchImpl(url, { headers: { Authorization: `Bearer ${apiKey}` }, signal: AbortSignal.timeout(15000) })
      if (r.ok) return parseRankings(await r.json())
      if (r.status === 401 || r.status === 403) throw Object.assign(new Error(`GenRank API ${r.status}: 키를 확인하세요`), { fatal: true })
      if (r.status !== 429 && r.status < 500) throw new Error(`GenRank API ${r.status}: ${key}`)
      if (n < 2) await sleep(Math.min((+r.headers.get('retry-after') || 60) * 1000, 90000) * (gapMs ? 1 : 0))
    }
    throw new Error(`GenRank API 응답 없음: ${key}`)
  }

  async function refresh () {
    const first = await call(sample.items[0].key)
    // 같은 주면 이미 받은 주제는 다시 읽지 않고, 새로 늘어난 주제만 받는다
    const have = new Map(current?.source === 'genrank' && current.weekStart === first.weekStart ? current.items.map(i => [i.key, i]) : [])
    const items = []
    for (const [i, it] of sample.items.entries()) {
      try {
        if (have.get(it.key)?.top[0].slug) { items.push({ ...have.get(it.key), name: it.name }); continue }
        if (i) await sleep(gapMs)
        const got = i ? await call(it.key) : first
        if (got.weekStart === first.weekStart && got.top.length >= 3 && got.top[0].rank === 1) items.push({ key: it.key, name: it.name, top: got.top })
      } catch (e) { if (e.fatal) throw e; log(e.message) }
    }
    if (items.length < 12) throw new Error(`읽은 카테고리가 ${items.length}개뿐이라 바꾸지 않음`)
    current = { source: 'genrank', weekStart: first.weekStart, week: weekLabel(first.weekStart), checkedAt: Date.now(), asked: sample.items.map(i => i.key), items }
    await save()
    log(`GenRank.com ${current.week} 순위 ${items.length}개를 저장했습니다`)
  }
  async function save () {
    await mkdir(path.dirname(cacheFile), { recursive: true })
    await writeFile(cacheFile + '.tmp', JSON.stringify(current)); await rename(cacheFile + '.tmp', cacheFile)
  }

  return {
    async load () {
      sample = JSON.parse(await readFile(path.join(root, 'data', 'sample.json'), 'utf8'))
      for (const f of apiKey ? [cacheFile, seedFile] : [seedFile]) {
        try {
          const d = JSON.parse(await readFile(f, 'utf8'))
          if (d.source === 'genrank' && d.items.length >= 12 && (!current || d.weekStart > current.weekStart)) current = d
        } catch {}
      }
    },
    update () {
      if (!apiKey) return Promise.resolve()
      const grown = current && sample.items.some(i => !(current.asked || current.items.map(x => x.key)).includes(i.key)) // 주제가 늘었으면 기다리지 않는다
      const bare = current?.items.some(i => !i.top[0].slug) // 브랜드 주소가 없는 예전 파일이면 다시 받는다
      if (current && !grown && !bare && Date.now() - current.checkedAt < 6 * 3600e3) return Promise.resolve()
      if (Date.now() < retryAt) return Promise.resolve() // 실패 뒤 10분은 다시 부르지 않는다
      running ||= refresh().then(() => { lastError = '' }, e => { lastError = e.message; retryAt = Date.now() + 600e3; log(e.message) }).finally(() => { running = null })
      return running
    },
    get () {
      return shape(current || { source: 'sample', week: sample.week, items: sample.items })
    },
    // 지난주에 보낸 대결 링크도 그 주의 순위로 채점한다
    async week (start) {
      const now = this.get(); if (start === now.weekStart) return now
      if (!/^\d{4}-\d{2}-\d{2}$/.test(start)) return null
      try { return shape(JSON.parse(await readFile(path.join(root, 'data', 'weeks', start + '.json'), 'utf8'))) } catch { return null }
    },
    status: () => ({ source: current ? current.source : 'sample', updating: !!running, error: lastError })
  }
}
