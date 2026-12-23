// 주제마다 공유 그림(1200x630)을 public/og/ 에 만든다. 주제 이름이 바뀌거나 늘었을 때만 돌린다.
//   node tools/og.mjs "<Edge나 Chrome 실행 파일>"
import { spawn } from 'node:child_process'
import { mkdtemp, readFile, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { draw } from '../public/art.js'
import { MINIS, question } from '../public/rules.js'
const root = path.join(import.meta.dirname, '..'); const port = 9477; const sleep = t => new Promise(r => setTimeout(r, t))
const { items } = JSON.parse(await readFile(path.join(root, 'data', 'sample.json'), 'utf8'))
const p = spawn(process.argv[2], ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${await mkdtemp(path.join(os.tmpdir(), 'og-'))}`, 'about:blank'], { stdio: 'ignore' })
let t; for (let i = 0; i < 60 && !t; i++) { await sleep(250); try { t = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(x => x.type === 'page') } catch {} }
const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise(r => { ws.onopen = r }); let id = 0; const cb = {}; ws.onmessage = m => { m = JSON.parse(m.data); cb[m.id]?.(m.result) }
const send = (method, params = {}) => new Promise(r => { cb[++id] = r; ws.send(JSON.stringify({ id, method, params })) }); const ev = async e => (await send('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true })).result?.value
const im = (n, g, s) => `<img src="data:image/svg+xml;base64,${Buffer.from(draw(n, g)).toString('base64')}" style="${s}">`
await send('Emulation.setDeviceMetricsOverride', { width: 1200, height: 630, deviceScaleFactor: 1, mobile: false })
const html = `<style>@import url("https://fonts.googleapis.com/css2?family=Jua&display=block");*{margin:0}body{width:1200px;height:630px;overflow:hidden;position:relative;font-family:Jua;word-break:keep-all}img{position:absolute}h1{position:absolute;left:50px;right:50px;top:44px;font-size:78px;line-height:1.2;font-weight:400;color:#1c2333;background:#fff8e6;border:6px solid #1c2333;border-radius:26px;padding:26px 40px;text-align:center}p{position:absolute;left:50px;bottom:44px;background:#1c2333;color:#ffc93c;font-size:44px;padding:12px 28px;border-radius:14px}</style>${im('bg1', '', 'left:0;top:0;width:1200px;height:630px;object-fit:cover')}<h1>AI들이 가장 많이</h1>${im('choco', 'pencil', 'left:470px;bottom:20px;height:330px')}<img id="foe" style="right:70px;bottom:30px;height:270px"><p>44교시 생존</p>`
await ev(`document.documentElement.innerHTML=${JSON.stringify(html)}`); await sleep(3000)
for (const [i, it] of items.entries()) {
  const foe = 'data:image/svg+xml;base64,' + Buffer.from(draw(MINIS[i % 6][0], '')).toString('base64')
  await ev(`(async()=>{document.querySelector('h1').textContent=${JSON.stringify(question(it.name))};foe.src=${JSON.stringify(foe)};await foe.decode();await document.fonts.load('78px Jua',document.body.innerText)})()`); await sleep(80)
  await writeFile(path.join(root, 'public', 'og', it.key + '.jpg'), Buffer.from((await send('Page.captureScreenshot', { format: 'jpeg', quality: 72 })).data, 'base64'))
}
console.log(items.length + '장'); ws.close(); p.kill()
