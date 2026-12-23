// 첫 화면의 '오늘의 시간표'. 서버(첫 HTML)와 브라우저(날짜가 바뀐 뒤)가 같은 글을 만든다
import { ROLES, daily, question } from './rules.js'
export const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`)
export const link = (url, text) => `<a href="${esc(url)}" target="_blank" rel="noopener">${esc(text)}</a>`
export function todayHtml (d, day, { stamps = 0, done = null } = {}) {
  const qs = daily(d.items, day); const q = qs[0]; const y = daily(d.items, day - 1)[0]
  const cards = [...q.top].sort((a, b) => a.name.localeCompare(b.name, 'ko'))
  return `<h2>오늘의 시간표</h2><p class="when">저녁 먹고 숙제 시작하기 전에 아이랑 딱 네 문제.</p>
${done == null
    ? `<div class="panel sheet"><p class="no">오늘 1교시</p><h3>${esc(question(q.name))}</h3><div class="cards">${cards.map(c => `<button type="button" class="card" data-rank="${c.rank}">${esc(c.name)}</button>`).join('')}</div><p class="next">2교시 ${esc(qs[1].name)}, 3교시 ${esc(qs[2].name)}, 4교시 ${esc(qs[3].name)}</p></div>`
    : `<div class="panel sheet"><p class="no">오늘 시간표 끝</p><h3>4문제 중 ${done}개가 AI랑 같았다</h3><button type="button" class="go" data-again>시험지 다시 보고 가족에게 보내기</button><p class="next">새 문제는 밤 12시에 나와요.</p></div>`}
${stamps ? `<p class="stamps"><b>${'<i></i>'.repeat(Math.min(stamps, 7))}</b> 출석 도장 ${stamps}일째</p>` : ''}
<div class="yesterday"><h3>어제 1교시 답: ${esc(y.name)}</h3><ol>${y.top.map(t => `<li value="${t.rank}">${link(t.url, t.name)}</li>`).join('')}</ol><p class="source">출처: ${link(y.url, 'GenRank.com ' + y.name)} ${esc(d.week)} 측정</p></div>
<h2>가족이랑 붙기</h2><p>네 문제를 풀고 링크를 보내면 ${ROLES.slice(0, 4).join(', ')}가 같은 문제를 풀어요. 다 풀면 우리 답과 AI들 답이 시험지 한 장에 나란히 나와요.</p>`
}
