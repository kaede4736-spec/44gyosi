// 네 문제 시험: 오늘의 시간표, 가족 대결, 채점한 시험지
import * as R from './rules.js'
import { Fx, M, an, motionButton, wait } from './motion.js'

export function makeExam ({ app, el, img, btn, h2, put, show, beep, shuffle, muteButton }) {
  const out = (url, text) => el('a', { href: url, target: '_blank', rel: 'noopener' }, text)
  const people = (players, ranks) => { const names = R.roleNames(players); return [...(ranks ? [{ name: '나', ranks }] : []), ...players.map((p, i) => ({ name: names[i], ranks: p.ranks }))] }

  // 문제를 차례로 풀고 고른 순위들을 돌려준다
  async function run ({ qs, players = [], week, first, label }) {
    document.body.classList.add('playing'); const ranks = []; const names = R.roleNames(players)
    for (const [i, q] of qs.entries()) {
      const fill = el('i', {}); fill.style.width = `${(i + 1) / qs.length * 100}%`
      const hud = el('header', { className: 'hud' }, el('div', { className: 'days' }, el('b', {}, `${i + 1}교시`), el('span', { className: 'road' }, fill), el('span', {}, `${qs.length}교시`)), el('div', { className: 'stat' }, el('span', {}, label), muteButton(), motionButton()))
      const [art, name] = R.MINIS[(i + q.name.length) % R.MINIS.length]
      const me = img('choco?g=pencil', '쵸코', 'me solo'); const foe = img(art, name, 'foe small'); const boom = el('div', { className: 'boom' })
      const arena = el('section', { className: 'panel arena' }, img('bg' + [1, 15, 30, 8][i % 4], '', 'bgimg'), el('div', { className: 'foebox' }, el('p', { className: 'foename' }, name), foe), me, boom)
      const desk = el('section', { className: 'desk' })
      const pick = await new Promise(resolve => {
        put(desk, h2(R.question(q.name)), players.length > 0 && el('p', { className: 'eaten' }, `${names.join(', ')}도 이 문제를 풀었다. 답은 고른 다음에!`), el('div', { className: 'cards' }, ...shuffle(q.top).map(c => btn('card', c.name, () => resolve(c)))))
        show(hud, el('div', { className: 'battle' }, arena, desk))
        an(foe, [{ transform: 'translateX(240px) rotate(20deg)' }, { transform: 'none' }], 420)
        if (!i && first) resolve(q.top.find(t => t.rank === first) || q.top[0])
      })
      ranks.push(pick.rank); desk.inert = true
      const fx = new Fx(arena); const good = pick.rank === q.top[0].rank
      const say = t => { boom.textContent = t; an(boom, [{ transform: 'scale(.3)', opacity: 0 }, { transform: 'scale(1.25)', opacity: 1, offset: 0.2 }, { transform: 'scale(1)', opacity: 1, offset: 0.75 }, { opacity: 0 }], 1000) }
      const gap = foe.getBoundingClientRect().left - me.getBoundingClientRect().right + 34; const [x, y] = fx.at(foe)
      await M.dash(me, gap, -18)
      if (good) { beep(520, 780, 1040); fx.slash(x, y, '#ffc93c'); fx.burst(x, y, 24, 400); say('통했다!'); M.shake(arena, 9); await M.back(me, gap, -18); await M.defeat(foe); foe.style.visibility = 'hidden' } else { beep(300, 220); fx.ring(x, y, '#cfd8e3', 2); say(`${pick.rank}위!`); M.knock(foe); await M.back(me, gap, -18) }
      desk.inert = false
      const who = c => [c === pick && '나', ...players.map((p, n) => p.ranks[i] === c.rank && names[n])].filter(Boolean).join(', ')
      await new Promise(resolve => put(desk, h2(good ? '정답! AI들도 이걸 제일 많이 꼽았다.' : `AI들은 ${q.top[0].name}!`), el('ol', { className: 'answer' }, ...q.top.map((c, n) => { const li = el('li', { className: c === pick ? 'mine' : '' }, el('b', {}, `${c.rank}위`), out(c.url, c.name), el('em', {}, who(c))); M.rise(li, n * 80); return li })), el('p', { className: 'source' }, '출처: ', out(q.url, `GenRank.com ${q.name}`), ` ${week} 측정`), btn('go', i + 1 < qs.length ? `${i + 2}교시로` : '시험지 받기', resolve)))
    }
    document.body.classList.remove('playing'); return ranks
  }

  // 채점한 시험지. 사람마다 고른 답과 AI들의 답을 나란히 적는다
  function paper ({ qs, players = [], ranks, deck, stamps = 0, onPlay, onHome }) {
    const all = people(players, ranks); const v = R.verdict(qs, all); const solo = all.length === 1
    const title = solo ? `${qs.length}문제 중 ${v.hits[0]}개가 AI랑 같았다` : v.winners.length === all.length ? '비겼다!' : `AI랑 제일 잘 통한 사람: ${v.winners.join(', ')}`
    const found = v.odd[0] ? `우리는 모두 '${R.nameAt(v.odd[0].q, v.odd[0].rank)}'인데 AI들은 '${v.odd[0].q.top[0].name}'!` : !solo && v.agree[0] ? `우리도 AI들도 '${v.agree[0].q.top[0].name}'! 같은 답이었다.` : ''
    const row = (q, i) => el('li', {}, el('h3', {}, `${i + 1}. `, out(q.url, q.name)), el('dl', {}, el('div', { className: 'ai' }, el('dt', {}, 'AI들'), el('dd', {}, out(q.top[0].url, q.top[0].name))), ...all.map(p => { const ok = p.ranks[i] === q.top[0].rank; return el('div', { className: ok ? 'ok' : 'no' }, el('dt', {}, p.name), el('dd', {}, R.nameAt(q, p.ranks[i]), ok ? '' : ` (${p.ranks[i]}위)`)) })))
    const sheet = el('section', { className: 'panel exam' }, h2(title), !solo && el('p', { className: 'tally' }, ...all.map((p, i) => el('span', {}, p.name, el('b', {}, String(v.hits[i]))))), found && el('p', { className: 'found' }, found), el('ol', { className: 'rows' }, ...qs.map(row)), el('p', { className: 'src' }, '출처: ', out('https://www.genrank.com/ko-kr', 'GenRank.com'), ` ${deck.week} 측정. AI 답변에 많이 나온 순서예요.`))
    show(sheet, stamps > 0 && el('p', { className: 'stamps' }, `출석 도장 ${stamps}일째. 내일 새 문제 네 개가 나와요.`), players.length < R.MAX_PLAYERS && sendBox({ qs, players, ranks, deck }), btn('go plain', '44교시 버티러 가기', onPlay), btn('go plain', '첫 화면으로', onHome))
    new Fx(sheet).confetti(60); beep(523, 659, 784)
  }

  // 같은 문제를 링크로 보낸다. 이름 대신 역할만 고른다
  function sendBox ({ qs, players, ranks, deck }) {
    let role = +(localStorage.getItem('44-role') ?? -1); if (!R.ROLES[role]) role = -1
    const note = el('p', { className: 'sent', role: 'status' }); const field = el('input', { className: 'copy', readOnly: true, hidden: true, ariaLabel: '대결 주소' })
    const chips = el('div', { className: 'roles', role: 'group', ariaLabel: '나는 누구?' }, ...R.ROLES.map((r, i) => { const b = btn('role', r, () => { role = i; localStorage.setItem('44-role', String(i)); mark(); field.hidden = true; note.textContent = '' }); return b }))
    const send = btn('go', '', async () => {
      const url = new URL('.', import.meta.url).href + '#vs=' + R.packDuel({ week: deck.weekStart, qs, players: [...players, { role, ranks }] }, deck.items)
      const text = `${R.ROLES[role]}가 시험지를 보냈어요. AI들은 뭘 1위로 꼽았을까? 같은 ${qs.length}문제를 풀어 보세요.`.replace(/^(딸|아들|선생님)가/, '$1이')
      try { if (navigator.share && matchMedia('(pointer:coarse)').matches) { await navigator.share({ title: '44교시 생존', text, url }); note.textContent = '보냈어요. 상대가 풀고 나서 다시 보내 주면 답이 모여요.'; return } } catch (e) { if (e.name === 'AbortError') return }
      try { await navigator.clipboard.writeText(`${text}\n${url}`); note.textContent = '주소를 복사했어요. 카톡에 붙여 넣어 보내세요.' } catch { field.hidden = false; field.value = url; field.select(); note.textContent = '아래 주소를 길게 눌러 복사해 보내세요.' }
    })
    const mark = () => { [...chips.children].forEach((b, i) => b.setAttribute('aria-pressed', String(i === role))); send.disabled = role < 0; send.textContent = role < 0 ? '나는 누구인지 골라요' : '같은 문제 보내기' }; mark()
    return el('section', { className: 'send' }, el('h3', {}, players.length ? '답을 보탠 시험지 보내기' : '가족에게 같은 문제 보내기'), el('p', {}, players.length ? '다시 보내면 상대도 결과를 봐요. 다른 가족에게 이어서 보내도 돼요.' : '받은 사람이 다 풀면 두 사람 답과 AI들 답이 나란히 나와요.'), chips, send, note, field)
  }

  // 링크를 받은 사람이 처음 보는 화면
  const invite = ({ qs, players }) => new Promise(resolve => {
    const names = R.roleNames(players)
    show(el('section', { className: 'panel invite' }, img('pomi2', '뽀미'), h2(`${names.join(', ')}의 시험지가 왔다`), el('p', {}, `같은 ${qs.length}문제를 풀면 답이 나란히 나와요. AI랑 더 잘 통하는 사람은 누구?`), btn('go', '1교시 시작', () => resolve(true)), btn('mute dark', '나는 이미 풀었어요. 결과만 볼래요', () => resolve(false))))
  })
  return { run, paper, invite, sendBox }
}
