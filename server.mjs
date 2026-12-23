import http from 'node:http'
import path from 'node:path'
import { readFile } from 'node:fs/promises'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { createStore, SITE } from './lib/data.mjs'
import { draw, GEAR } from './public/art.js'
import { dayOf, question } from './public/rules.js'
import { esc, link, todayHtml } from './public/today.js'

const root = path.dirname(fileURLToPath(import.meta.url))
const TYPES = { '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg' }
const baseOf = origin => { try { return new URL(origin).pathname.replace(/\/$/, '') } catch { return '' } }
export const HEAD = {
  'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Content-Security-Policy': "default-src 'self'; style-src 'self' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data: blob:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"
}

function page ({ title, desc, body, url, origin, sample, script = '', og = 'og.png' }) {
  const b = baseOf(origin)
  return `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(desc)}">
${sample ? '<meta name="robots" content="noindex">' : ''}
<link rel="canonical" href="${esc(origin + url)}"><meta property="og:type" content="website"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:image" content="${esc(origin)}/${og}"><meta property="og:url" content="${esc(origin + url)}"><meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="${b}/art/pomi2.svg"><link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Jua&family=Gowun+Dodum&display=swap"><link rel="stylesheet" href="${b}/style.css">${script}</head><body>${body}</body></html>`
}
const source = d => `<p class="source">출처: <a href="${SITE}/ko-kr">GenRank.com</a> ${esc(d.week)} 측정${d.source === 'sample' ? ' (개발용 예시)' : ''}. AI 답변에 많이 나온 순서이며, 품질이나 판매 순위가 아닙니다.</p>`

export function render (url, d, origin, day = dayOf()) {
  const sample = d.source === 'sample'; const b = baseOf(origin)
  if (url === '/') {
    return page({
      url, origin, sample, title: '44교시 생존: AI 추천 1위를 맞혀야 끝나는 학교', script: `<script type="module" src="${b}/app.js"></script>`,
      desc: '아이가 지은 만화 이야기가 게임이 됐습니다. AI 여섯 곳이 가장 많이 추천한 답을 맞혀 괴물을 물리치고 44교시를 버티세요.',
      body: `<main id="app"><section class="title"><img class="bgimg" src="${b}/art/bg44.svg" alt=""><h1 aria-label="44교시 생존"><span>4</span><span>4</span><span>교</span><span>시</span><b>생존</b></h1>
<div class="cast"><img src="${b}/art/t1.svg" alt="담임 몬스터"><img src="${b}/art/m1.svg" alt="날개 괴물"><img src="${b}/art/choco.svg?g=horns.cloak.shield.carrot.shoes.sword" alt="도깨비 뿔과 망토, 태양검을 갖춘 쵸코"><img src="${b}/art/pomi2.svg" alt="뽀미"><img src="${b}/art/t4.svg" alt="교장 몬스터"></div>
<p class="lead">AI들이 가장 많이 추천한 답을 맞히면 쵸코가 괴물을 세게 때려요.</p>
<div class="two"><button id="start" class="go" type="button" disabled>1교시 시작</button><button id="quick" class="go plain" type="button" disabled>오늘의 네 문제</button></div><div id="status" role="status" hidden></div><noscript><p>게임을 하려면 자바스크립트를 켜 주세요.</p></noscript></section>
<section id="today">${todayHtml(d, day)}</section></main>
<footer><h2>한 문제만 풀어 보기</h2><ul class="topics">${d.items.map(i => `<li><a href="${b}/c/${esc(i.key)}">${esc(i.name)}</a></li>`).join('')}</ul>${source(d)}<p class="source">이야기: 아이가 연필로 그린 만화 '44교시 생존'</p></footer>`
    })
  }
  const it = url.startsWith('/c/') && d.items.find(i => '/c/' + i.key === url)
  if (!it) return null
  const cards = [...it.top].sort((a, b) => a.name.localeCompare(b.name, 'ko'))
  return page({
    url, origin, sample, og: `og/${it.key}.jpg`, title: `${question(it.name)} | 44교시 생존`,
    desc: `${cards.map(c => c.name).join(', ')} 가운데 AI 여섯 곳이 가장 많이 말한 답을 맞혀 보세요.`,
    body: `<main class="quiz"><a class="home" href="${b}/">44교시 생존</a><section class="panel"><img class="asker" src="${b}/art/pomi2.svg" alt=""><h1>${esc(question(it.name))}</h1>
<ul class="names">${cards.map(c => `<li>${esc(c.name)}</li>`).join('')}</ul><details><summary>답 보기</summary><ol>${it.top.map(c => `<li value="${c.rank}">${link(c.url, c.name)}</li>`).join('')}</ol><p><a href="${esc(it.url)}">GenRank.com에서 ${esc(it.name)} 전체 순위 보기</a></p></details></section>
<a class="go" href="${b}/">괴물이랑 싸우러 가기</a></main><footer>${source(d)}</footer>`
  })
}

export function notFound (origin) {
  const b = baseOf(origin)
  return page({ url: '/', origin, sample: true, title: '없는 교실 | 44교시 생존', desc: '', body: `<main class="quiz"><section class="panel"><img class="asker" src="${b}/art/choco.svg?m=faint" alt=""><h1>여기는 없는 교실이에요</h1></section><a class="go" href="${b}/">1교시로 돌아가기</a></main>` })
}
export const robots = origin => `User-agent: *\nAllow: /\n${origin ? `Sitemap: ${origin}/sitemap.xml\n` : ''}`
export const sitemap = (d, origin) => `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${['/', ...d.items.map(i => '/c/' + i.key)].map(u => `<url><loc>${esc(origin + u)}</loc></url>`).join('')}</urlset>`

export function createServer (store, { publicUrl = '' } = {}) {
  return http.createServer(async (req, res) => {
    const send = (code, type, body, extra = {}) => { res.writeHead(code, { ...HEAD, 'Content-Type': type, ...extra }); res.end(req.method === 'HEAD' ? undefined : body) }
    try {
      if (!['GET', 'HEAD'].includes(req.method)) return send(405, 'text/plain; charset=utf-8', '허용하지 않는 요청')
      const full = new URL(req.url, 'http://x'); const url = decodeURIComponent(full.pathname)
      const origin = publicUrl.replace(/\/$/, '')
      store.update()
      const d = store.get()
      if (url === '/health') return send(200, 'application/json', JSON.stringify(store.status()))
      if (url === '/deck.json') return send(200, 'application/json; charset=utf-8', JSON.stringify(d), { 'Cache-Control': 'no-store' })
      const wk = /^\/w\/([\d-]+)\.json$/.exec(url); const old = wk && await store.week(wk[1])
      if (old) return send(200, 'application/json; charset=utf-8', JSON.stringify(old))
      if (url === '/robots.txt') return send(200, 'text/plain; charset=utf-8', robots(origin))
      if (url === '/sitemap.xml') return send(200, 'application/xml; charset=utf-8', sitemap(d, origin))
      const art = /^\/art\/([a-z0-9-]+)\.svg$/.exec(url)
      if (art) {
        const want = (full.searchParams.get('g') || '').split('.')
        const body = draw(art[1], GEAR.filter(g => want.includes(g)).join('.'), ['win', 'faint'].find(m => m === full.searchParams.get('m')))
        if (body) return send(200, 'image/svg+xml; charset=utf-8', body, { 'Cache-Control': 'public, max-age=3600' })
      }
      const html = render(url, d, origin)
      if (html) return send(200, 'text/html; charset=utf-8', html)
      const type = TYPES[path.extname(url)]
      const pub = path.join(root, 'public'); const file = path.join(pub, url)
      if (type && file.startsWith(pub + path.sep)) {
        try { return send(200, type, await readFile(file), { 'Cache-Control': 'public, max-age=300' }) } catch {}
      }
      send(404, 'text/html; charset=utf-8', notFound(origin))
    } catch (e) {
      if (e instanceof URIError) return send(400, 'text/plain; charset=utf-8', '잘못된 주소')
      console.error(e); if (res.headersSent) return res.destroy()
      send(500, 'text/plain; charset=utf-8', '서버 오류')
    }
  })
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  try { process.loadEnvFile(path.join(root, '.env')) } catch {}
  const store = createStore({ root, apiKey: process.env.GENRANK_API_KEY || '' })
  await store.load()
  store.update()
  const port = +process.env.PORT || 8802; const host = process.env.HOST || '127.0.0.1'
  createServer(store, { publicUrl: process.env.PUBLIC_URL || `http://${host}:${port}` }).listen(port, host, () => console.log(`http://${host}:${port} (${store.get().source})`))
}
