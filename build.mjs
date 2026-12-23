// 서버 없이 도는 판을 docs/ 에 만든다 (GitHub Pages 용).
//   node build.mjs             data/rankings.json 으로 만든다
//   node build.mjs --refresh   .env 의 키로 GenRank.com API 에서 새 순위를 받은 뒤 만든다 (키는 이 컴퓨터에서만 읽는다)
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { cp, copyFile, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { createStore, shape } from './lib/data.mjs'
import { draw, GEAR } from './public/art.js'
import { HEAD, notFound, render, robots, sitemap } from './server.mjs'

export async function build ({ root, out, d, origin }) {
  if (d.source !== 'genrank') throw new Error('실제 순위가 없습니다. node build.mjs --refresh 를 먼저 하세요')
  await rm(out, { recursive: true, force: true })
  await cp(path.join(root, 'public'), out, { recursive: true })
  await mkdir(path.join(out, 'art')); await mkdir(path.join(out, 'c'))
  const put = (f, body) => writeFile(path.join(out, f), body)
  const csp = HEAD['Content-Security-Policy'].replace(/; frame-ancestors [^;]*/, '')
  const art = new Map()
  const html = s => s.replace('<meta charset="utf-8">', `<meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${csp}">`)
    .replace(/\/art\/([a-z0-9-]+)\.svg(?:\?([^"]*))?"/g, (_, n, q = '') => {
      const u = new URLSearchParams(q); const g = (u.get('g') || '').split('.'); const m = u.get('m') || ''
      const file = n + (u.get('g') ? '-gear' : '') + (m ? '-' + m : '') + '.svg'
      art.set(file, draw(n, GEAR.filter(x => g.includes(x)).join('.'), m || undefined)); return `/art/${file}"`
    })
  await put('index.html', html(render('/', d, origin)))
  for (const i of d.items) await put(`c/${i.key}.html`, html(render('/c/' + i.key, d, origin)))
  await put('404.html', html(notFound(origin)))
  for (const [f, s] of art) await put('art/' + f, s)
  // 지난주 대결 링크가 계속 열리도록 최근 여섯 주의 순위를 함께 둔다
  await mkdir(path.join(out, 'w')); await put(`w/${d.weekStart}.json`, JSON.stringify(d))
  const weeks = path.join(root, 'data', 'weeks'); for (const f of (await readdir(weeks).catch(() => [])).sort().slice(-6)) if (f !== d.weekStart + '.json') await put('w/' + f, JSON.stringify(shape(JSON.parse(await readFile(path.join(weeks, f), 'utf8')))))
  await put('deck.json', JSON.stringify(d)); await put('robots.txt', robots(origin)); await put('sitemap.xml', sitemap(d, origin)); await put('.nojekyll', '')
  return (await readdir(out, { recursive: true })).length
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const root = path.dirname(fileURLToPath(import.meta.url))
  if (process.argv.includes('--refresh')) {
    try { process.loadEnvFile(path.join(root, '.env')) } catch {}
    const s = createStore({ root, apiKey: process.env.GENRANK_API_KEY || '' }); await s.load(); await s.update()
    if (s.status().error || s.get().source !== 'genrank') throw new Error('순위를 받지 못했습니다: ' + s.status().error)
    await copyFile(path.join(root, '.cache', 'rankings.json'), path.join(root, 'data', 'rankings.json'))
    await mkdir(path.join(root, 'data', 'weeks'), { recursive: true }); await copyFile(path.join(root, '.cache', 'rankings.json'), path.join(root, 'data', 'weeks', s.get().weekStart + '.json'))
  }
  const { site } = JSON.parse(await readFile(path.join(root, 'package.json'), 'utf8'))
  const store = createStore({ root }); await store.load(); const d = store.get()
  console.log(`docs/ ${await build({ root, out: path.join(root, 'docs'), d, origin: site })}개, ${d.week}, ${d.items.length}개 주제, ${site}`)
}
