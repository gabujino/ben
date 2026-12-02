# 부산에코 (Busan Eco) — 부산 지역·환경·경제 웹진

부산의 지역·환경·해양·경제 소식을 정리해 전하는 지역 웹진입니다.
부산시정, 지역경제, 해양·항만, 환경·에코, 문화·관광, 오피니언 여섯 개 면의 기사와
국내외 증시 지표를 함께 다룹니다. HTML·CSS·바닐라 JS만으로 만들어져
별도 빌드나 서버 프로그램 없이 바로 열립니다.

- 사이트: <https://busaneco.co.kr>
- 운영: 조창우 · 부산광역시
- 기사 제보·정정 요청: 홈 화면 제보 카드 · 푸터 **참여 > 제보하기** (모바일 상단 바에서는 2026-11-30 제거)

---

## 1. 면 구성

| 면 | 다루는 것 |
|---|---|
| 부산시정 | 시정·의회·행정·조례 |
| 지역경제 | 산업·일자리·유통·금융 |
| 해양·항만 | 부산항·해운·수산·해양산업 |
| 환경·에코 | 대기·수질·생태·기후 |
| 문화·관광 | 행사·축제·문화시설·관광 |
| 오피니언 | 사설·칼럼 |
| 국내외 증시 | 코스피·코스닥·해외 주요 지수 (`markets.html`) |

---

## 2. 파일 구조

```
busan-eco-news/
├─ index.html                홈 (1면·카테고리·구·군별 소식·에코 특집)
├─ articles/{기사ID}.html    기사 상세 정적 페이지 (검색 색인용 · build_sitemap.py 가 생성)
├─ article.html              기사 상세 (예전 주소 article.html?id=기사ID · 계속 열림)
├─ markets.html              국내외 증시 지표
├─ privacy.html              개인정보처리방침 (Analytics·AdSense 쿠키 안내)
├─ sitemap.xml · robots.txt  검색엔진 수집용
├─ ads.txt                   Google AdSense 게시자 정보
├─ assets/
│  ├─ css/style.css          디자인 시스템 + 전체 레이아웃 + 반응형
│  ├─ css/markets.css        증시 탭 추가 스타일
│  ├─ js/data.js             사이트 정보·카테고리·기사 데이터 (단일 데이터 소스)
│  ├─ js/site.js             홈 렌더링, 카테고리/구·군 필터, 검색, 모달, 티커
│  ├─ js/article.js          기사 렌더링, 글자 크기, 공유, 댓글, 관련 기사
│  ├─ js/markets.js          지수 카드·차트(SVG)·실시간 시세 갱신
│  ├─ data/markets.json      지수 일별 종가 (Yahoo Finance)
│  └─ img/                   심볼(emblem.svg)과 기사 이미지
│     └─ *-wide.jpg (1280×720) · *-4x3.jpg (800×600) · *-thumb.jpg (320×240)
└─ tools/                    렌더링 확인·스모크 테스트·사이트맵 생성 스크립트
```

---

## 3. 실행 방법

가장 간단한 방법(권장):

```bash
cd busan-eco-news
python3 -m http.server 8000
# 브라우저에서 http://localhost:8000/index.html
```

`index.html` 파일을 더블클릭해도 대부분 동작하지만, 공유 링크 복사(클립보드) 기능은
`file://` 보안 정책 때문에 동작하지 않을 수 있습니다. 로컬 서버 사용을 권합니다.

---

## 4. 기사 추가

기사는 `assets/js/data.js`의 `ARTICLES` 배열에서 관리합니다.
같은 형식의 객체를 배열에 넣고 `python3 tools/build_sitemap.py`를 실행하면
홈·카테고리·검색·관련 기사는 물론 `articles/{id}.html` 정적 페이지와 `sitemap.xml`까지 함께 갱신됩니다.

| 필드 | 설명 |
|---|---|
| `id` | 기사 주소에 쓰이는 식별자 (`articles/{id}.html`) |
| `category` / `kicker` / `district` | 면·상단 표제·구·군 |
| `title` / `subtitle` / `summary` / `lead` | 제목·부제·요약·리드 문장 |
| `image` / `imageCaption` | 이미지 키(`assets/img/`의 파일 접두어)·사진 설명 |
| `date` / `time` / `readTime` / `views` | 입력일·시각·읽기 시간·조회수 |
| `author` / `authorRole` | 바이라인 (없으면 사이트 이름으로 표기) |
| `isTop` / `isBreaking` / `inEcoFeature` | 1면 톱·1면 톱의 속보 표시·에코 특집 노출 |
| `tags` / `comments` | 태그·기사 댓글 |
| `body` | 본문 블록 배열 — `{type:"p"}` 문단, `{type:"h2"}` 소제목, `{type:"quote"}` 인용, `{type:"list", items:[…]}` 목록 |

카테고리·구·군 목록은 `data.js`의 `CATEGORIES`·`DISTRICTS`, 사이트 기본 정보는 `SITE` 객체에서 수정합니다.

---

## 5. 증시 지표

`assets/data/markets.json`에 담긴 일별 종가로 지수 카드·스파크라인·기간별 차트를 먼저 그리고,
브라우저에서 실시간 시세를 조회해 현재가·등락률을 갱신합니다(60초 간격).
실시간 조회가 막히면 저장된 종가를 그대로 보여 줍니다. 차트는 외부 라이브러리 없이 SVG로 그립니다.

## 5-1. 실시간 날씨·대기질

상단 유틸리티 바의 부산 날씨와 홈 우측 **부산 에코 브리프**는 Open-Meteo 실측값으로 채웁니다
(`assets/js/weather.js`).

- 날씨: `api.open-meteo.com` — 기온·습도·풍속(m/s)·날씨 상태
- 대기질: `air-quality-api.open-meteo.com` — PM2.5·PM10·오존(㎍/㎥)
- 값이 도착하기 전이나 조회에 실패하면 가짜 수치 대신 `-`를 표시하고, 12분 세션 캐시로 페이지 이동 시 깜박임을 줄입니다.

---

## 6. 이미지·저작권

- 기사 이미지는 실제 사건·인물을 촬영한 사진이 아니라 부산에코가 인공지능(AI)으로 제작한 이미지이며,
  사이트 푸터에도 같은 내용을 표기합니다.
- 모든 글·사진의 저작권은 운영자에게 있습니다. 인용할 때는 출처를 밝혀 주세요.
- 무단 전재·재배포 및 AI 학습용 수집을 금합니다.

---

## 7. 개발 도구 (선택)

| 스크립트 | 하는 일 |
|---|---|
| `tools/smoke.py` | 데이터·페이지 스모크 확인 (JS 오류, 기사 수, 기사 페이지 렌더) |
| `tools/screenshot.py` | 로컬 서버 + headless Chromium으로 PC·모바일 화면 캡처 |
| `tools/shot_markets.py` | 증시 탭 렌더·클릭 동작 확인 및 캡처 |
| `tools/build_sitemap.py` | `data.js` 기사 목록으로 기사 정적 HTML(`articles/*.html`)과 `sitemap.xml` 재생성 |

---

ⓒ 부산에코 (Busan Eco) · 부산 지역·환경 정보 아카이브 · 운영 조창우
