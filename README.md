# 44교시 생존

아이가 연필로 그린 만화의 이야기를 옮긴 브라우저 게임입니다. AI 서비스들이 가장 많이 추천한 답을 맞히며 1교시부터 44교시까지 버팁니다.

**게임 하기:** https://kaede4736-spec.github.io/44gyosi/

![44교시 생존](public/og.png)

문제와 정답은 [GenRank.com](https://www.genrank.com/ko-kr) API로 받은 실제 순위입니다. 순위는 AI 답변에 많이 나온 순서이며, 품질이나 판매 순위가 아닙니다.

## 규칙

카드 네 장 가운데 하나를 고르면 순위가 공개됩니다.

| 고른 카드 | 결과 |
|---|---|
| 1위 | 한 방에 물리치고 2교시를 건너뛴다 |
| 2위 | 다음 교시로 간다 |
| 3위 | 하트 1개를 잃고 다음 교시로 간다 |
| 4위 | 하트 2개를 잃고 다음 교시로 간다 |

- 잃은 하트는 다시 차지 않고, 다 사라지면 게임 오버입니다.
- 12교시 담임, 24교시 주임, 36교시 교감, 44교시 교장 몬스터는 건너뛸 수 없습니다. 보스는 1위 카드를 먹어 버려서 2위가 정답입니다.
- 졸업하면 내 답과 AI 답이 어디서 갈렸는지 오답노트로 봅니다.

## 실행

Node.js 22 이상이면 됩니다. 설치할 라이브러리는 없습니다.

    npm start          # http://127.0.0.1:8802
    npm test
    npm run build      # 서버 없이 도는 판을 docs/ 에 만든다 (GitHub Pages가 보여 주는 것)
    npm run refresh    # GenRank.com에서 새 순위를 받은 뒤 docs/ 를 다시 만든다

`npm run refresh` 에는 API 키가 필요합니다. `.env.example` 을 `.env` 로 복사하고 `GENRANK_API_KEY` 를 적습니다. 키는 이 명령을 돌리는 컴퓨터에서만 읽고, 저장소와 브라우저에는 들어가지 않습니다.

## GenRank.com API를 쓰는 곳

`GET /api/v2/categories/{key}/rankings?language=ko&limit=6`

[lib/data.mjs](lib/data.mjs)가 56개 주제의 순위를 받습니다. 요청 사이를 6.5초씩 띄우고, 같은 주에 이미 받은 주제는 다시 부르지 않습니다. 동점 순위는 정답이 둘이 되므로 뺍니다. 받은 순위는 `data/rankings.json` 에 두고, 몇 월 며칠 주에 측정한 것인지 게임 화면에 적습니다.

## 파일

- `public/rules.js` 게임 규칙, `public/app.js` 화면
- `public/art.js` 캐릭터, 괴물, 배경 그림 (SVG 코드)
- `public/motion.js` 모션그래픽
- `lib/data.mjs` GenRank.com API 읽기와 저장
- `server.mjs` 개발용 서버와 페이지 틀, `build.mjs` 서버 없이 도는 판 만들기
- `docs/` 만들어진 판. 직접 고치지 않습니다

## 만든 방법

이야기와 캐릭터 구상은 아이가 만화로 그렸습니다. 게임 그림, 모션, 코드, 시험은 AI 코딩 도구(Claude Code)로 만들었고, 규칙은 사람이 휴대폰으로 직접 해 보며 정했습니다. 글꼴은 Google Fonts의 Jua, Gowun Dodum(OFL)입니다.
