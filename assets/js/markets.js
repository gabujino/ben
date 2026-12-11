/* =========================================================
   부산에코 — 국내외 증시 탭
   1) assets/data/markets.json (Yahoo Finance 일별 종가) 으로
      지수 카드 · 스파크라인 · 기간별 차트 · 호버 툴팁을 먼저 그린다.
   2) 이어서 브라우저에서 실시간 지수 시세를 조회해 카드·현재가·등락률·
      차트 마지막 지점을 갱신하고, 60초마다 다시 맞춘다.
      · 1순위 Yahoo Finance chart API (CORS 프록시 경유, 종목별 병렬)
      · 2순위 TradingView 스캐너 (프록시 없이 CORS 허용, 7종 한 번에)
      · 모두 막히면 markets.json 종가를 그대로 유지한다.
   외부 라이브러리 없이 SVG 로 직접 그린다.
   ========================================================= */
(function () {
  "use strict";

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const NS = "http://www.w3.org/2000/svg";

  const RANGES = [
    { id: "1M", label: "1개월", days: 31 },
    { id: "3M", label: "3개월", days: 92 },
    { id: "6M", label: "6개월", days: 183 },
    { id: "1Y", label: "1년", days: 366 },
    { id: "3Y", label: "3년", days: 1200 }
  ];
  const WEEK = ["일", "월", "화", "수", "목", "금", "토"];
  const DAY = 86400000;

  const state = {
    quotes: [],
    cur: null,
    range: "1Y",
    slice: null,   // { points, startIndex }
    geom: null     // { W, H, l, r, t, b, iw, ih, n, x(i), y(v) }
  };

  /* ---------- 숫자 · 날짜 ---------- */
  const fmtNum = (v, dec = 2) => Number(v).toLocaleString("ko-KR", {
    minimumFractionDigits: dec, maximumFractionDigits: dec
  });
  const dateKo = (iso) => iso.replace(/-/g, ".");
  const weekday = (iso) => WEEK[new Date(iso + "T00:00:00+09:00").getDay()];
  const dir = (v) => (v > 0 ? "up" : v < 0 ? "down" : "flat");
  const arrow = (v) => (v > 0 ? "▲" : v < 0 ? "▼" : "–");
  const signedPct = (v) => `${v > 0 ? "+" : ""}${v.toFixed(2)}%`;

  function axisLabel(iso, spanDays) {
    const [y, m, d] = iso.split("-");
    if (spanDays <= 45) return `${Number(m)}.${Number(d)}`;
    return `${y.slice(2)}.${m}`;
  }

  /* ---------- 스파크라인 (최근 3개월) ---------- */
  function sparkSVG(q, uid) {
    const s = q.series.slice(-64);
    if (s.length < 2) return "";
    const vals = s.map((p) => p[1]);
    const min = Math.min(...vals), max = Math.max(...vals);
    const W = 200, H = 60, padY = 7;
    const span = max - min || 1;
    const X = (i) => (i / (s.length - 1)) * W;
    const Y = (v) => padY + (H - padY * 2) * (1 - (v - min) / span);
    const line = s.map((p, i) => `${i ? "L" : "M"}${X(i).toFixed(1)},${Y(p[1]).toFixed(1)}`).join(" ");
    const area = `${line} L${W},${H} L0,${H} Z`;
    const up = vals[vals.length - 1] >= vals[0];
    const gid = `spg-${uid}`;
    // 선 색은 markets.css 의 --spark (선택 카드에서는 민트색으로 바뀐다)
    return `<svg class="${up ? "up" : "down"}" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true" focusable="false">
      <defs><linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1">
        <stop class="s0" offset="0%"/><stop class="s1" offset="100%"/>
      </linearGradient></defs>
      <path class="area" d="${area}" fill="url(#${gid})"/>
      <path class="line" d="${line}"/>
      <circle class="dot" cx="${X(s.length - 1).toFixed(1)}" cy="${Y(vals[vals.length - 1]).toFixed(1)}" r="2.4"/>
    </svg>`;
  }

  /* ---------- 카드 ---------- */
  function cardHTML(q, i) {
    const c = dir(q.change);
    return `<button type="button" class="mk-card${i === 0 ? " mk-card-lead" : ""}" data-symbol="${q.symbol}"
              aria-pressed="false" aria-controls="mkChart">
      <span class="mk-card-head">
        <span class="mk-card-name"><b>${q.name}</b><span>${q.nameEn}</span></span>
        <span class="mk-pill ${c}">${arrow(q.change)} ${Math.abs(q.changePct).toFixed(2)}%</span>
      </span>
      <span class="mk-price">${fmtNum(q.price, q.decimals)}${q.unit ? `<small>${q.unit}</small>` : ""}</span>
      <span class="mk-diff ${c}"><span class="arrow">${arrow(q.change)}</span>${fmtNum(Math.abs(q.change), q.decimals)}<span class="pct">(${signedPct(q.changePct)})</span></span>
      <span class="mk-spark">${sparkSVG(q, i)}</span>
    </button>`;
  }

  function renderBoard(quotes) {
    const domestic = quotes.filter((q) => q.market === "국내");
    const abroad = quotes.filter((q) => q.market !== "국내");
    const grid = (list, cls) => list.map((q) => cardHTML(q, quotes.indexOf(q))).join("");
    const board = $("#mkBoard");
    board.innerHTML = `
      <div class="mk-group">
        <div class="mk-group-head">
          <h2><span class="sq"></span>국내 증시</h2>
          <span class="desc">코스피 · 코스닥 · 원/달러 환율</span>
          <span class="note">최근 3개월 추이</span>
        </div>
        <div class="mk-grid mk-grid-domestic">${grid(domestic)}</div>
      </div>
      <div class="mk-group">
        <div class="mk-group-head">
          <h2><span class="sq"></span>해외 증시 · 금 시세</h2>
          <span class="desc">미국 3대 지수 · 일본 닛케이 225 · 국제 금 시세</span>
          <span class="note">최근 3개월 추이</span>
        </div>
        <div class="mk-grid mk-grid-abroad">${grid(abroad)}</div>
      </div>`;
    // 국내 첫 카드(코스피)만 2칸 차지
    const first = board.querySelector(".mk-grid-domestic .mk-card");
    if (first) first.classList.add("mk-card-lead");
    $$(".mk-card", board).forEach((b) => {
      b.addEventListener("click", () => select(b.dataset.symbol));
    });
  }

  /* ---------- 선택 / 기간 ---------- */
  function select(symbol, opts) {
    const scroll = !(opts && opts.scroll === false);
    const q = state.quotes.find((x) => x.symbol === symbol);
    if (!q) return;
    state.cur = q;
    $$(".mk-card").forEach((b) => {
      const on = b.dataset.symbol === symbol;
      b.classList.toggle("is-active", on);
      b.setAttribute("aria-pressed", on ? "true" : "false");
    });
    renderHead();
    draw();
    // 차트가 화면 밖에 있으면(특히 모바일) 선택한 지수의 그래프로 이동 — 사용자가 누를 때만
    const chart = $("#mkChart");
    if (scroll && chart) {
      const r = chart.getBoundingClientRect();
      if (r.top < 56 || r.top > window.innerHeight - 140) {
        const y = window.scrollY + r.top - 58;
        window.scrollTo({ top: y, behavior: "smooth" });
      }
    }
  }

  function renderHead() {
    const q = state.cur;
    const when = !q.live ? "종가" : q.liveKind === "recent" ? "최근 시세" : "실시간";
    const stamp = q.live && q.liveKind !== "recent" && q.liveDate
      ? `${dateKo(q.liveDate)} (${weekday(q.liveDate)})`
      : `${dateKo(q.asOf)} (${weekday(q.asOf)})`;
    $("#mkMarket").textContent = q.symbol === "GC=F" ? "원자재 · 금 시세" : (q.market === "국내" ? "국내 증시" : "해외 증시");
    $("#mkName").textContent = q.name;
    $("#mkNameEn").textContent = q.nameEn;
    $("#mkPrice").innerHTML = `${fmtNum(q.price, q.decimals)}${q.unit ? `<small>${q.unit}</small>` : ""}`;
    const c = dir(q.change);
    const chg = $("#mkChg");
    chg.className = `chg ${c}`;
    chg.innerHTML = `${arrow(q.change)} ${fmtNum(Math.abs(q.change), q.decimals)} (${signedPct(q.changePct)})`;
    $("#mkDate").textContent = `${stamp} ${when}`;
    $("#mkChart").setAttribute("aria-label", `${q.name} 지수 차트, ${stamp} ${when} 기준`);
  }

  function setRange(id) {
    state.range = id;
    $$("#mkPeriods button").forEach((b) => {
      const on = b.dataset.range === id;
      b.classList.toggle("active", on);
      b.setAttribute("aria-pressed", on ? "true" : "false");
    });
    draw();
  }

  /* ---------- 시계열 자르기 ---------- */
  function sliceSeries(q, rangeId) {
    const cfg = RANGES.find((r) => r.id === rangeId);
    const s = q.series;
    const lastT = new Date(s[s.length - 1][0] + "T00:00:00+09:00").getTime();
    let i = s.findIndex((p) => new Date(p[0] + "T00:00:00+09:00").getTime() >= lastT - cfg.days * DAY);
    if (i < 0) i = 0;
    if (s.length - i < 2) i = Math.max(0, s.length - 2);
    return { points: s.slice(i), startIndex: i };
  }

  /* ---------- 차트 ---------- */
  function draw() {
    const svg = $("#mkSvg");
    if (!svg || !state.cur) return;
    const q = state.cur;
    const sl = sliceSeries(q, state.range);
    state.slice = sl;
    const pts = sl.points;

    const W = Math.max(240, Math.round(svg.clientWidth || svg.parentElement.clientWidth));
    const H = Math.max(160, Math.round(svg.clientHeight || svg.parentElement.clientHeight));
    const dec = q.decimals;
    const l = 2, t = 16, b = 24;

    const vals = pts.map((p) => p[1]);
    let vmin = Math.min(...vals), vmax = Math.max(...vals);
    if (vmax === vmin) { vmax = vmin + 1; vmin -= 1; }
    const padV = (vmax - vmin) * 0.12;
    vmin -= padV; vmax += padV;

    // 오른쪽 가격 눈금 폭만큼 여백을 확보해 좁은 화면에서도 글자가 잘리지 않게 한다
    const r = Math.max(46, Math.round(fmtNum(vmax, dec).length * 6.3) + 16);
    const iw = Math.max(10, W - l - r), ih = Math.max(10, H - t - b);

    const X = (i) => l + (pts.length === 1 ? iw / 2 : (i / (pts.length - 1)) * iw);
    const Y = (v) => t + ih * (1 - (v - vmin) / (vmax - vmin));

    const first = vals[0], last = vals[vals.length - 1];
    const ret = ((last / first) - 1) * 100;
    const up = last >= first;
    const stroke = up ? "#C93A2B" : "#1F63B0";

    // 선 · 면
    let line = "";
    for (let i = 0; i < pts.length; i++) line += `${i ? "L" : "M"}${X(i).toFixed(1)},${Y(pts[i][1]).toFixed(1)}`;
    const area = `${line} L${X(pts.length - 1).toFixed(1)},${(t + ih).toFixed(1)} L${X(0).toFixed(1)},${(t + ih).toFixed(1)} Z`;

    // 눈금
    const rows = 4;
    let grid = "";
    for (let k = 0; k <= rows; k++) {
      const yv = vmin + (vmax - vmin) * (k / rows);
      const y = Y(yv).toFixed(1);
      grid += `<line class="grid-line" x1="${l}" y1="${y}" x2="${l + iw}" y2="${y}"/>`;
      grid += `<text class="ax" x="${l + iw + 9}" y="${Number(y) + 3.5}" text-anchor="start">${fmtNum(yv, dec)}</text>`;
    }

    // 날짜 눈금 (5개)
    const spanDays = (new Date(pts[pts.length - 1][0]) - new Date(pts[0][0])) / DAY;
    const ticks = Math.min(5, pts.length);
    let xlab = "";
    for (let k = 0; k < ticks; k++) {
      const i = Math.round((pts.length - 1) * (k / (ticks - 1)));
      const anchor = k === 0 ? "start" : k === ticks - 1 ? "end" : "middle";
      const x = k === 0 ? l : k === ticks - 1 ? l + iw : X(i);
      xlab += `<text class="ax" x="${x.toFixed(1)}" y="${(t + ih + 16).toFixed(1)}" text-anchor="${anchor}">${axisLabel(pts[i][0], spanDays)}</text>`;
    }

    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    svg.innerHTML = `
      <defs>
        <linearGradient id="mkAreaFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="${stroke}" stop-opacity=".22"/>
          <stop offset="100%" stop-color="${stroke}" stop-opacity="0"/>
        </linearGradient>
      </defs>
      ${grid}
      <path d="${area}" fill="url(#mkAreaFill)"/>
      <path d="${line}" fill="none" stroke="${stroke}" stroke-width="2"
            stroke-linejoin="round" stroke-linecap="round"/>
      <line class="base-line" x1="${l}" y1="${t + ih}" x2="${l + iw}" y2="${t + ih}"/>
      ${xlab}
      <circle cx="${X(pts.length - 1).toFixed(1)}" cy="${Y(last).toFixed(1)}" r="3.2"
              fill="#fff" stroke="${stroke}" stroke-width="2"/>
      <line id="mkCross" class="cross" x1="0" y1="${t}" x2="0" y2="${t + ih}"/>
      <circle id="mkDot" class="hover-dot" cx="0" cy="0" r="4" stroke="${stroke}"/>`;

    state.geom = { W, H, l, r, t, b, iw, ih, X, Y, n: pts.length, dec, stroke };

    // 통계
    let hiI = 0, loI = 0;
    pts.forEach((p, i) => {
      if (p[1] > pts[hiI][1]) hiI = i;
      if (p[1] < pts[loI][1]) loI = i;
    });
    $("#statHigh").textContent = fmtNum(vals[hiI], dec);
    $("#statHighDate").textContent = axisLabel(pts[hiI][0], spanDays);
    $("#statLow").textContent = fmtNum(vals[loI], dec);
    $("#statLowDate").textContent = axisLabel(pts[loI][0], spanDays);
    const retEl = $("#statRet");
    retEl.textContent = signedPct(ret);
    retEl.className = `v ${dir(ret)}`;

    const rl = RANGES.find((x) => x.id === state.range).label;
    svg.setAttribute("aria-label", `${q.name} ${rl} 추이 차트, ${dateKo(q.asOf)} 기준`);
    const foot = $("#mkFootDate");
    if (foot) {
      const kind = !q.live ? "종가" : q.liveKind === "recent" ? "최근 시세" : "실시간 시세";
      const day = q.live && q.liveKind !== "recent" && q.liveDate ? q.liveDate : q.asOf;
      foot.textContent = q.live
        ? `${dateKo(day)} ${kind} · Yahoo Finance`
        : `${dateKo(q.asOf)} 종가 · Yahoo Finance 일별 종가`;
    }
    const legend = $("#mkLegend");
    legend.className = `legend ${up ? "" : "down"}`;
    legend.innerHTML = `<i></i>${rl} ${up ? "상승" : "하락"} ${signedPct(ret)}`;
    $("#mkPeriodStat").textContent = rl;
    $("#mkTip").classList.remove("show");
    const cross = $("#mkCross"), dot = $("#mkDot");
    if (cross) cross.style.opacity = 0;
    if (dot) dot.style.opacity = 0;
  }

  /* ---------- 카드 한 장만 다시 그리기 (실시간 갱신용) ---------- */
  function patchCard(q) {
    const b = $$(".mk-card").find((el) => el.dataset.symbol === q.symbol);
    if (!b) return;
    const c = dir(q.change);
    const pill = b.querySelector(".mk-pill");
    if (pill) {
      pill.className = `mk-pill ${c}`;
      pill.textContent = `${arrow(q.change)} ${Math.abs(q.changePct).toFixed(2)}%`;
    }
    const price = b.querySelector(".mk-price");
    if (price) price.innerHTML = `${fmtNum(q.price, q.decimals)}${q.unit ? `<small>${q.unit}</small>` : ""}`;
    const diff = b.querySelector(".mk-diff");
    if (diff) {
      diff.className = `mk-diff ${c}`;
      diff.innerHTML = `<span class="arrow">${arrow(q.change)}</span>${fmtNum(Math.abs(q.change), q.decimals)}<span class="pct">(${signedPct(q.changePct)})</span>`;
    }
    const spark = b.querySelector(".mk-spark");
    if (spark) spark.innerHTML = sparkSVG(q, state.quotes.indexOf(q));
    b.classList.toggle("is-live", !!q.live);
  }

  /* ---------- 실시간 시세 ---------- */
  const LIVE_MS = 60000;          // 자동 재조회 주기
  const FETCH_MS = 9000;          // 한 요청의 제한 시간

  // Yahoo Finance chart API 는 Access-Control-Allow-Origin 을 주지 않아
  // 브라우저에서 직접 읽을 수 없다. CORS 프록시를 앞에 두고, 막히면 다음 것으로 넘어간다.
  // (모두 실패해도 아래 TradingView → markets.json 순서로 안전하게 내려간다)
  const PROXIES = [
    { id: "jina", wrap: (u) => `https://r.jina.ai/${u}` },
    { id: "allorigins", wrap: (u) => `https://api.allorigins.win/raw?url=${encodeURIComponent(u)}` },
    { id: "corsproxy", wrap: (u) => `https://corsproxy.io/?url=${encodeURIComponent(u)}` }
  ];

  // TradingView 스캐너 심볼 (Yahoo 심볼 → TradingView 심볼)
  const TV_SYMBOLS = {
    "^KS11": "KRX:KOSPI", "^KQ11": "KRX:KOSDAQ", "KRW=X": "FX_IDC:USDKRW",
    "^GSPC": "SP:SPX", "^NDX": "NASDAQ:NDX", "^DJI": "DJ:DJI", "^N225": "TVC:NI225",
    "GC=F": "COMEX:GC1!"
  };

  const live = { proxyId: null, busy: false, at: 0, fresh: new Set(), source: "", timer: 0 };
  const proxyCool = {};   // 프록시별 호출 제한(429) 쿨다운

  const kstDate = (sec) => new Date(sec * 1000 + 9 * 3600 * 1000).toISOString().slice(0, 10);
  const localDate = (sec, off) => new Date((sec + (isFinite(off) ? off : 32400)) * 1000).toISOString().slice(0, 10);

  async function withTimeout(run) {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), FETCH_MS);
    try {
      return await run(ctl.signal);
    } finally {
      clearTimeout(timer);
    }
  }

  // 프록시가 한꺼번에 7건을 받으면 429 를 내는 경우가 있어 두 건씩 나눠 보낸다.
  async function pacedMap(list, fn, size = 2, gap = 180) {
    const out = [];
    for (let i = 0; i < list.length; i += size) {
      if (i) await new Promise((r) => setTimeout(r, gap));
      out.push(...(await Promise.all(list.slice(i, i + size).map(fn))));
    }
    return out;
  }

  function parseChart(text) {
    // r.jina.ai 는 본문 앞에 안내 문구를 붙여 준다 → JSON 부분만 잘라 쓴다
    const tag = "Markdown Content:";
    const at = text.indexOf(tag);
    let body = (at >= 0 ? text.slice(at + tag.length) : text).trim();
    body = body.replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/, "").trim();
    const doc = JSON.parse(body);
    if (!doc || !doc.chart) throw new Error("지수 응답 형식이 아님");
    return doc;
  }

  async function fetchChart(symbol, proxy) {
    const target = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?range=5d&interval=1d`;
    return withTimeout(async (signal) => {
      const res = await fetch(proxy.wrap(target), {
        signal, cache: "no-store", credentials: "omit", referrerPolicy: "no-referrer"
      });
      if (!res.ok) {
        const err = new Error(`HTTP ${res.status}`);
        err.status = res.status;
        throw err;
      }
      return parseChart(await res.text());
    });
  }

  // Yahoo 응답을 카드 · 차트에 반영. 값이 이상하면(±15% 초과) 버린다.
  function applyYahoo(q, doc) {
    const r = doc.chart && doc.chart.result && doc.chart.result[0];
    if (!r || !r.meta) return false;
    const meta = r.meta;
    const quote = (r.indicators && r.indicators.quote && r.indicators.quote[0]) || {};
    const closes = (quote.close || []).filter((v) => typeof v === "number" && isFinite(v));
    let price = Number(meta.regularMarketPrice);
    if (!isFinite(price) || price <= 0) price = closes.length ? Number(closes[closes.length - 1]) : NaN;
    if (!isFinite(price) || price <= 0) return false;
    if (q.price && Math.abs(price / q.price - 1) > 0.15) return false;

    let prev = closes.length >= 2 ? Number(closes[closes.length - 2]) : NaN;
    if (!isFinite(prev) || prev <= 0) {
      const pct = Number(meta.regularMarketChangePercent);
      prev = isFinite(pct) ? price / (1 + pct / 100) : NaN;
    }
    if (!isFinite(prev) || prev <= 0) return false;

    const dec = q.decimals;
    const rnd = (v) => Number(Number(v).toFixed(dec));
    q.prevClose = rnd(prev);
    q.price = rnd(price);
    q.change = rnd(q.price - q.prevClose);
    q.changePct = Number(((q.price / q.prevClose - 1) * 100).toFixed(2));
    q.live = true;
    q.liveKind = "live";
    q.liveAt = Date.now();
    if (isFinite(Number(meta.regularMarketTime))) {
      q.liveTime = Number(meta.regularMarketTime);
      // 시장 현지 날짜로 표기한다 (미국 지수를 한국 시간으로 환산하면 토요일이 되는 것을 막는다)
      q.liveDate = localDate(q.liveTime, Number(meta.gmtoffset));
    }

    // 차트 마지막 지점: 오늘 봉이 새로 생겼으면 덧붙이고, 아니면 마지막 값을 현재가로 갱신
    const series = q.series;
    const last = series[series.length - 1];
    if (Math.abs(q.price / last[1] - 1) > 0.0005) {
      const stamps = (r.timestamp || []).filter((t, i) => {
        const c = (quote.close || [])[i];
        return typeof c === "number" && isFinite(c);
      });
      const t = stamps.length ? stamps[stamps.length - 1] : meta.regularMarketTime;
      const d = t ? kstDate(t) : null;
      const dow = d ? new Date(d + "T00:00:00+09:00").getDay() : null;
      if (d && d > last[0] && dow !== 0 && dow !== 6) series.push([d, q.price]);
      else last[1] = q.price;
    }
    q.asOf = series[series.length - 1][0];
    return true;
  }

  // Yahoo(프록시 경유)로 7종을 병렬 조회. 첫 종목으로 프록시를 먼저 확인하고,
  // 일부만 받아지면 다음 프록시로 빈 종목을 채운다.
  async function loadYahoo(started) {
    const total = state.quotes.length;
    const list = live.proxyId
      ? [PROXIES.find((p) => p.id === live.proxyId), ...PROXIES.filter((p) => p.id !== live.proxyId)]
      : PROXIES.slice();
    let best = 0;
    for (const proxy of list) {
      if (!proxy) continue;
      if ((proxyCool[proxy.id] || 0) > Date.now()) continue;   // 방금 429 를 받은 프록시는 잠시 건너뛴다
      const [first, ...rest] = state.quotes;
      let head = null;
      try {
        head = await fetchChart(first.symbol, proxy);
      } catch (err) {
        // 호출 제한(429)은 3분, 그 밖의 실패는 10분간 이 프록시를 건너뛴다
        proxyCool[proxy.id] = Date.now() + (err && err.status === 429 ? 180000 : 600000);
        console.info(`[markets] Yahoo/${proxy.id} 조회 실패 — ${err && err.message ? err.message : err}`);
        continue;
      }
      const pairs = await pacedMap(rest, async (q) => {
        try {
          return [q, await fetchChart(q.symbol, proxy)];
        } catch (err) {
          return [q, null];
        }
      });
      let applied = 0;
      pairs.forEach(([q, doc]) => {
        if (doc && applyYahoo(q, doc)) applied++;
      });
      if (applyYahoo(first, head)) applied++;
      if (applied === 0) continue;
      best = applied;
      live.proxyId = proxy.id;
      live.source = "Yahoo Finance";
      // 같은 프록시로 못 받은 종목만 한 번 더 시도한다 (다른 프록시로 넘어가기 전에)
      if (best < total) {
        const missing = state.quotes.filter((q) => !(q.liveAt && q.liveAt >= started));
        if (missing.length) {
          const retry = await pacedMap(missing, async (q) => {
            try {
              return [q, await fetchChart(q.symbol, proxy)];
            } catch (err) {
              return [q, null];
            }
          }, 2, 250);
          retry.forEach(([q, doc]) => { if (doc) applyYahoo(q, doc); });
          best = Math.max(best, state.quotes.filter((q) => q.liveAt && q.liveAt >= started).length);
          if (best >= total) break;
          continue;   // 그래도 비면 다음 프록시로
        }
        break;
      }
      break;
    }
    if (best) console.info(`[markets] 실시간 시세 ${best}/${total}종 · Yahoo Finance · 프록시 ${live.proxyId}`);
    return best;
  }

  // 2순위: TradingView 스캐너 (CORS 허용). 하루 종가 이력이 없으므로 카드·현재가만 갱신한다.
  async function loadTradingView(opts) {
    const only = !!(opts && opts.only);
    const targets = only ? state.quotes.filter((q) => !(q.liveAt && q.liveKind === "live")) : state.quotes;
    const tickers = targets.map((q) => TV_SYMBOLS[q.symbol]).filter(Boolean);
    if (!tickers.length) return 0;
    const doc = await withTimeout(async (signal) => {
      const res = await fetch("https://scanner.tradingview.com/global/scan", {
        method: "POST",
        // text/plain 은 프리플라이트를 만들지 않는 단순 요청이라 CORS 허용 헤더 목록과 부딪히지 않는다
        headers: { "Content-Type": "text/plain" },
        body: JSON.stringify({
          symbols: { tickers, query: { types: [] } },
          columns: ["close", "change", "change_abs"]
        }),
        signal, cache: "no-store", credentials: "omit", referrerPolicy: "no-referrer"
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res.json();
    });
    let applied = 0;
    (doc.data || []).forEach((row) => {
      const q = targets.find((x) => TV_SYMBOLS[x.symbol] === row.s);
      const [close, pct, abs] = row.d || [];
      if (!q || !isFinite(close) || close <= 0) return;
      if (q.price && Math.abs(close / q.price - 1) > 0.15) return;
      const rnd = (v) => Number(Number(v).toFixed(q.decimals));
      q.price = rnd(close);
      q.change = rnd(abs);
      q.prevClose = rnd(close - abs);
      q.changePct = Number(Number(pct).toFixed(2));
      q.live = true;
      q.liveKind = "recent";
      q.liveAt = Date.now();
      applied++;
    });
    if (applied) {
      live.source = live.source || "TradingView";
      console.info(`[markets] 실시간 시세 보충 ${applied}종 · TradingView`);
    }
    return applied;
  }

  function setStatus(kind, label, time) {
    const bar = $("#mkLive");
    const stateEl = $("#mkLiveState");
    const timeEl = $("#mkLiveTime");
    if (bar) {
      bar.dataset.state = kind;
      bar.dataset.proxy = live.proxyId || "";
    }
    if (stateEl) stateEl.textContent = label;
    if (timeEl && time !== undefined) timeEl.textContent = time;
  }

  function agoText(sec) {
    if (sec < 15) return "방금 업데이트";
    if (sec < 60) return `${sec}초 전 업데이트`;
    if (sec < 3600) return `${Math.floor(sec / 60)}분 전 업데이트`;
    return `${Math.floor(sec / 3600)}시간 전 업데이트`;
  }

  function paintUpdated() {
    const total = state.quotes.length;
    const n = live.fresh.size;
    const ago = live.at ? Math.max(0, Math.round((Date.now() - live.at) / 1000)) : -1;
    if (n >= total) setStatus("live", "실시간 갱신", agoText(ago));
    else if (n > 0) setStatus("partial", "일부 실시간", `${total}종 중 ${n}종 · ${agoText(ago)}`);
    else if (state.quotes.some((q) => q.live)) setStatus("warn", "실시간 지연", "마지막으로 받은 실시간 값을 표시 중");
    else {
      const base = state.quotes.map((q) => q.baseAsOf || q.asOf).sort().pop();
      setStatus("off", "종가 기준", `실시간 조회가 막혀 ${dateKo(base)} 종가로 표시 중`);
    }
  }

  async function refreshLive(manual) {
    if (live.busy || !state.quotes.length) return;
    // 방금 맞춘 직후의 연타는 네트워크를 다시 치지 않는다 (프록시 호출 제한 보호)
    if (manual && live.at && Date.now() - live.at < 8000) { paintUpdated(); return; }
    live.busy = true;
    live.fresh = new Set();
    setStatus("connecting", live.at ? "실시간 갱신" : "실시간 연결 중",
      manual ? "새로고침 중…" : "시세를 불러오는 중…");
    try {
      let n = 0;
      const started = Date.now();
      try {
        n = await loadYahoo(started);
      } catch (err) {
        console.info(`[markets] Yahoo 조회 중단 — ${err && err.message ? err.message : err}`);
      }
      if (!n) {
        try {
          n = await loadTradingView();
        } catch (err) {
          console.info(`[markets] TradingView 조회 실패 — ${err && err.message ? err.message : err}`);
        }
      } else if (n < state.quotes.length) {
        // Yahoo 로 못 받은 종목만 TradingView(한 번의 요청)로 채운다
        try {
          const filled = await loadTradingView({ only: true });
          if (filled) n = state.quotes.filter((q) => q.liveAt && q.liveAt >= started).length;
        } catch (err) {
          console.info(`[markets] TradingView 보충 실패 — ${err && err.message ? err.message : err}`);
        }
      }
      if (n) {
        live.at = Date.now();
        state.quotes.forEach((q) => {
          if (q.liveAt && q.liveAt >= started) live.fresh.add(q.symbol);
        });
      }
      state.quotes.forEach((q) => patchCard(q));
      if (state.cur) {
        renderHead();
        draw();
      }
      const note = $("#mkBaseDate");
      if (note) {
        const base = state.quotes.map((q) => q.baseAsOf || q.asOf).sort().pop();
        note.textContent = n
          ? `기준 ${dateKo(base)} (${weekday(base)}) 종가 · 실시간 반영 중`
          : `기준 ${dateKo(base)} (${weekday(base)}) 종가 · Yahoo Finance`;
      }
      paintUpdated();
    } finally {
      live.busy = false;
    }
  }

  function startLive() {
    const btn = $("#mkRefresh");
    if (btn) btn.addEventListener("click", () => refreshLive(true));
    state.quotes.forEach((q) => { q.baseAsOf = q.asOf; });
    refreshLive(false);
    clearInterval(live.timer);
    live.timer = setInterval(() => {
      if (document.hidden || live.busy) return;
      if (Date.now() - live.at >= LIVE_MS - 500) refreshLive(false);
      else if (live.at) paintUpdated();
    }, 1000);
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden && Date.now() - live.at >= LIVE_MS) refreshLive(false);
    });
    // 콘솔에서 상태를 확인할 수 있게 최소한만 노출한다
    window.marketsLive = {
      refresh: () => refreshLive(true),
      info: () => ({
        proxy: live.proxyId, source: live.source,
        updatedAt: live.at ? new Date(live.at).toISOString() : null,
        live: state.quotes.filter((q) => q.live).length, total: state.quotes.length
      })
    };
  }

  /* ---------- 호버 툴팁 ---------- */
  function bindHover() {
    const plot = $("#mkPlot");
    const svg = $("#mkSvg");
    const tip = $("#mkTip");
    if (!plot || !svg) return;

    function move(ev) {
      const g = state.geom, sl = state.slice;
      if (!g || !sl) return;
      const rect = svg.getBoundingClientRect();
      const px = ev.clientX - rect.left;
      const rel = Math.min(1, Math.max(0, (px - g.l) / g.iw));
      const i = Math.round(rel * (g.n - 1));
      const p = sl.points[i];
      if (!p) return;
      const x = g.X(i), y = g.Y(p[1]);

      const cross = $("#mkCross"), dot = $("#mkDot");
      if (cross) { cross.setAttribute("x1", x); cross.setAttribute("x2", x); cross.style.opacity = 1; }
      if (dot) { dot.setAttribute("cx", x); dot.setAttribute("cy", y); dot.style.opacity = 1; }

      const gi = sl.startIndex + i;                 // 전체 시계열 인덱스
      const prev = gi > 0 ? state.cur.series[gi - 1][1] : null;
      const chg = prev === null ? 0 : p[1] - prev;
      const pct = prev ? (chg / prev) * 100 : 0;
      const dec = g.dec;
      tip.innerHTML = `
        <div class="t-date">${dateKo(p[0])} (${weekday(p[0])})</div>
        <div class="t-val">${fmtNum(p[1], dec)}${state.cur.unit ? `<span style="font-size:10.5px;font-weight:500;color:rgba(255,255,255,.6)"> ${state.cur.unit}</span>` : ""}</div>
        ${prev === null ? "" : `<div class="t-chg ${dir(chg)}">${arrow(chg)} ${fmtNum(Math.abs(chg), dec)} (${signedPct(pct)})</div>`}`;
      tip.classList.add("show");

      const tw = tip.offsetWidth, th = tip.offsetHeight;
      const svgRect = svg.getBoundingClientRect();
      const plotRect = plot.getBoundingClientRect();
      const baseX = (svgRect.left - plotRect.left) + x;
      const baseY = (svgRect.top - plotRect.top) + y;
      let left = baseX + 14;
      if (left + tw > plotRect.width - 4) left = baseX - tw - 14;
      if (left < 2) left = 2;
      let top = baseY - th - 12;
      if (top < 2) top = baseY + 14;
      tip.style.left = `${left}px`;
      tip.style.top = `${top}px`;
    }

    plot.addEventListener("pointermove", move);
    plot.addEventListener("pointerdown", move);
    const hideTip = () => {
      tip.classList.remove("show");
      const cross = $("#mkCross"), dot = $("#mkDot");
      if (cross) cross.style.opacity = 0;
      if (dot) dot.style.opacity = 0;
    };
    plot.addEventListener("pointerleave", hideTip);
    // 터치 기기: 손을 뗀 뒤 잠시 후 툴팁을 닫는다
    plot.addEventListener("pointerup", (ev) => {
      if (ev.pointerType === "touch") setTimeout(hideTip, 1800);
    });
  }

  /* ---------- 시작 ---------- */
  async function init() {
    const board = $("#mkBoard");
    try {
      const res = await fetch("assets/data/markets.json", { cache: "no-store" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const doc = await res.json();
      if (!doc.quotes || !doc.quotes.length) throw new Error("빈 데이터");
      state.quotes = doc.quotes;

      renderBoard(state.quotes);
      $$("#mkPeriods button").forEach((b) => b.addEventListener("click", () => setRange(b.dataset.range)));
      document.addEventListener("keydown", (e) => {
        if (!["ArrowLeft", "ArrowRight"].includes(e.key)) return;
        if (document.activeElement && document.activeElement.closest("#mkPeriods")) return;
        const idx = RANGES.findIndex((r) => r.id === state.range);
        const next = Math.min(RANGES.length - 1, Math.max(0, idx + (e.key === "ArrowRight" ? 1 : -1)));
        setRange(RANGES[next].id);
      });

      // 기준일 · 갱신 시각 표기
      const lastDate = state.quotes.map((q) => q.asOf).sort().pop();
      const note = $("#mkBaseDate");
      if (note) note.textContent = `${dateKo(lastDate)} (${weekday(lastDate)}) 종가 기준 · Yahoo Finance`;
      const foot = $("#mkFootDate");
      if (foot) foot.textContent = `${dateKo(lastDate)} 종가 · Yahoo Finance 일별 종가`;

      select(state.quotes[0].symbol, { scroll: false });
      setRange(state.range);
      bindHover();

      if (window.ResizeObserver) {
        let raf = 0;
        new ResizeObserver(() => {
          cancelAnimationFrame(raf);
          raf = requestAnimationFrame(draw);
        }).observe($("#mkPlot"));
      } else {
        window.addEventListener("resize", draw);
      }
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => draw());
      startLive();
    } catch (err) {
      board.innerHTML = `<div class="mk-loading">지수 데이터를 불러오지 못했습니다. (${String(err.message || err)})</div>`;
    }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
