/* =========================================================
   부산에코 — 홈 화면 스크립트
   ========================================================= */
(function () {
  "use strict";

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, c => (
    { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]
  ));
  const url = (id) => `articles/${encodeURIComponent(id)}.html`;
  /* 모바일 1줄 가로 스크롤 탭: 선택한 탭이 목록 밖에 있으면 가운데로 부드럽게 옮긴다 (2026-12-02) */
  function centerTab(el) {
    const list = $(".gnb-list");
    if (!el || !list || list.scrollWidth <= list.clientWidth + 2) return;
    const r = el.getBoundingClientRect(), lr = list.getBoundingClientRect();
    list.scrollBy({ left: (r.left - lr.left) - (lr.width - r.width) / 2, behavior: "smooth" });
  }
  const dateKo = (d) => {
    const [y, m, dd] = d.split("-");
    return `${y}.${m}.${dd}`;
  };
  const timeAgo = (d, t) => {
    // 기준: 접속 시점(한국 시간). 날짜가 바뀌어도 'N일 전'이 자동으로 늘어난다.
    const base = new Date();
    const at = new Date(`${d}T${t || "00:00"}:00+09:00`);
    if (!d || Number.isNaN(at.getTime())) return "";
    const min = Math.max(0, Math.round((base - at) / 60000));
    if (min < 1) return "방금 전";
    if (min < 60) return `${min}분 전`;
    if (min < 60 * 24) return `${Math.floor(min / 60)}시간 전`;
    return `${Math.floor(min / (60 * 24))}일 전`;
  };
  const WEEK_EN = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
  const kstToday = () => new Date(Date.now() + 9 * 60 * 60 * 1000);
  const kstIso = () => {
    const d = kstToday();
    const p = (n) => String(n).padStart(2, "0");
    return `${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())}`;
  };

  /* ---------- 날짜 ----------
     상단 바 .util-date 는 weather.js 가 접속 시점 기준으로 채운다.
     '오늘의 부산' 아래 기준 시각은 오늘 날짜 + 가장 최근 기사 작성 시각을 보여준다. */
  const heroDate = $("#hero-date");
  if (heroDate) {
    const now = kstToday();
    const p = (n) => String(n).padStart(2, "0");
    const today = `${now.getUTCFullYear()}.${p(now.getUTCMonth() + 1)}.${p(now.getUTCDate())}`;
    const latest = byDate(ARTICLES)[0];
    const latestText = latest
      ? `최신 기사 ${latest.date.slice(5, 7)}.${latest.date.slice(8, 10)} ${latest.time}`
      : "최신 기사 없음";
    heroDate.textContent = `${today} (${WEEK_EN[now.getUTCDay()]}) · ${latestText}`;
  }

  /* ---------- 1면 톱기사 ---------- */
  const top = ARTICLES.find(a => a.isTop) || ARTICLES[0];
  const heroMain = $("#heroMain");
  if (heroMain) {
    heroMain.innerHTML = `
      <a class="kicker ${top.isBreaking ? "breaking" : ""}" href="${url(top.id)}">
        <span class="bar"></span>${top.isBreaking ? "속보" : "TOP"} · ${esc(top.category)}
      </a>
      <a class="hero-photo" href="${url(top.id)}">
        <img src="assets/img/${top.image}-wide.jpg" alt="${esc(top.title)}" width="1280" height="720">
        <span class="photo-tag">${esc(top.kicker)}</span>
      </a>
      <a href="${url(top.id)}"><h2 class="hero-title ko">${esc(top.title)}</h2></a>
      <p class="hero-lead ko">${esc(top.summary)}</p>
      <div class="meta">
        <span class="author">${esc(authorLabel(top))}</span>
        <span class="sep"></span>
        <span>${dateKo(top.date)} ${top.time}</span>
      </div>
      <div class="hero-mini">
        <div class="hm-head"><span class="dot"></span>지금 부산에서는</div>
        <ul>${byDate(ARTICLES.filter(a => !a.isOpinion && a.id !== top.id)).slice(4, 7).map(a => `
          <li><a href="${url(a.id)}">
            <span class="hm-t ko">${esc(a.title)}</span>
            <span class="hm-time">${esc(a.time)}</span>
          </a></li>`).join("")}</ul>
      </div>`;
  }

  /* ---------- 주요 기사 리스트 (4건) ---------- */
  const heroList = $("#heroList");
  if (heroList) {
    const picks = byDate(ARTICLES.filter(a => a.id !== top.id && !a.isOpinion)).slice(0, 4);
    heroList.innerHTML = `<span class="kicker"><span class="bar"></span>주요 기사</span>` +
      picks.map(a => `
        <a class="list-item" href="${url(a.id)}">
          <div>
            <h3 class="li-title ko">${esc(a.title)}</h3>
            <p class="li-sum ko">${esc(a.summary)}</p>
            <div class="li-meta">${esc(a.category)} · ${timeAgo(a.date, a.time)}</div>
          </div>
          <div class="li-thumb"><img src="assets/img/${a.image}-thumb.jpg" alt="" width="320" height="240" loading="lazy"></div>
        </a>`).join("");
  }

  /* ---------- 최신 주요 뉴스 5건 ---------- */
  const top5 = $("#top5");
  if (top5) {
    top5.innerHTML = latestMajor(5).map((a, i) => `
      <li><a href="${url(a.id)}">
        <span class="rank">${String(i + 1).padStart(2, "0")}</span>
        <span class="t ko">${esc(a.title)}</span>
      </a></li>`).join("");
  }

  /* ---------- 카드 렌더러 ---------- */
  function card(a, opts = {}) {
    return `
      <a class="d-card" href="${url(a.id)}">
        <div class="d-img"><img src="assets/img/${a.image}-4x3.jpg" alt="" width="800" height="600" loading="lazy"></div>
        <div class="d-body">
          <div class="d-tag">${esc(opts.tag || a.category)}<span class="dist">· ${esc(a.district)}</span></div>
          <h3 class="ko">${esc(a.title)}</h3>
          <p class="d-sum ko">${esc(a.summary)}</p>
          <div class="d-meta">${esc(authorLabel(a))} · ${timeAgo(a.date, a.time)}</div>
        </div>
      </a>`;
  }

  /* ---------- 에코 특집 ---------- */
  const ecoGrid = $("#ecoGrid");
  if (ecoGrid) {
    ecoGrid.innerHTML = ARTICLES.filter(a => a.inEcoFeature).slice(0, 4).map(a => `
      <a class="eco-card" href="${url(a.id)}">
        <div class="eco-img">
          <img src="assets/img/${a.image}-4x3.jpg" alt="" width="800" height="600" loading="lazy">
          <span class="tag">${esc(a.kicker)}</span>
        </div>
        <div class="eco-body">
          <span class="eco-kicker">${esc(a.category)}</span>
          <h3 class="ko">${esc(a.title)}</h3>
          <p class="eco-sum ko">${esc(a.summary)}</p>
          <div class="eco-meta">${esc(authorLabel(a))} · ${timeAgo(a.date, a.time)}</div>
        </div>
      </a>`).join("");
  }

  /* ---------- 구·군별 소식 ---------- */
  const districtBar = $("#districtBar");
  const districtGrid = $("#districtGrid");
  let currentDistrict = "전체";

  function renderDistrict(dist) {
    const pool = ARTICLES.filter(a => !a.isOpinion && a.district !== "부산 전역");
    let list;
    if (dist === "전체") {
      // 구·군이 겹치지 않도록 최신순으로 하나씩
      const seen = new Set();
      list = [];
      for (const a of byDate(pool)) {
        if (seen.has(a.district)) continue;
        seen.add(a.district);
        list.push(a);
        if (list.length === 3) break;
      }
    } else {
      list = pool.filter(a => a.district === dist);
    }
    districtGrid.innerHTML = list.length
      ? list.map(a => card(a)).join("")
      : `<div class="empty-state"><b>${esc(dist)} 관련 기사가 아직 없습니다</b><span>다른 구·군을 선택하거나 전체 기사를 확인해 주세요.</span></div>`;
  }

  if (districtBar && districtGrid) {
    districtBar.innerHTML = DISTRICTS.map(d =>
      `<button class="chip ${d === "전체" ? "active" : ""}" type="button" data-dist="${esc(d)}">${esc(d)}</button>`
    ).join("");
    renderDistrict("전체");
    districtBar.addEventListener("click", (e) => {
      const b = e.target.closest("[data-dist]");
      if (!b) return;
      currentDistrict = b.dataset.dist;
      $$(".chip", districtBar).forEach(c => c.classList.toggle("active", c === b));
      renderDistrict(currentDistrict);
    });
  }

  /* ---------- 최신 기사 ---------- */
  const latestList = $("#latestList");
  if (latestList) {
    latestList.innerHTML = byDate(ARTICLES).slice(0, 6).map(a => `
      <a class="latest-row" href="${url(a.id)}">
        <div class="lr-time"><b>${a.time}</b></div>
        <div class="lr-title ko">${esc(a.title)}</div>
        <span class="lr-cat">${esc(a.category)}</span>
      </a>`).join("");
  }

  /* ---------- 오피니언 ---------- */
  const opStack = $("#opinionStack");
  if (opStack) {
    opStack.innerHTML = ARTICLES.filter(a => a.isOpinion).map(a => `
      <a class="op-card" href="${url(a.id)}">
        <span class="op-kicker">${esc(a.kicker)}</span>
        <h3 class="ko">${esc(a.title)}</h3>
        <p class="ko">${esc(a.summary)}</p>
        <div class="op-author">
          <span class="avatar">${esc(a.author.slice(0, 1))}</span>
          <span>
            <span class="name">${esc(a.author)}</span>
            <span class="role"> · ${esc(a.authorRole)}</span>
          </span>
        </div>
      </a>`).join("");
  }

  /* ---------- 지역행사 · 청년정책 (홈) ---------- */
  const md = (d) => d.slice(5, 7) + "." + d.slice(8, 10);
  const dayDiff = (a, b) => Math.round((Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / 86400000);
  function eventStatus(e) {
    const t = kstIso();
    if (t < e.start) {
      const d = dayDiff(t, e.start);
      return { cls: "soon", text: d <= 1 ? "내일 개막" : "개막 D-" + d };
    }
    if (t > e.end) return { cls: "closed", text: "종료" };
    const d = dayDiff(t, e.end);
    return { cls: "on", text: d === 0 ? "오늘까지" : "진행 중 · " + d + "일 남음" };
  }
  function policyBadge(status) {
    const s = String(status || "");
    if (/마감|종료/.test(s)) return { cls: "closed", text: s };
    if (/상시|진행|접수 중/.test(s)) return { cls: "on", text: s };
    return { cls: "soon", text: s };
  }
  function eventTile(e) {
    const st = eventStatus(e);
    const art = e.article && getArticle(e.article);
    return `
      <article class="tile">
        <div class="tile-top">
          <span class="when">${md(e.start)} – ${md(e.end)}</span>
          <span class="badge ${st.cls}"><i class="bdot"></i>${esc(st.text)}</span>
        </div>
        <div class="tile-body">
          <span class="tile-cat">${esc(e.tag)}</span>
          <h3><a href="events.html#ev-${esc(e.id)}">${esc(e.title)}</a></h3>
          <div class="tile-facts">
            <div class="row"><span class="k">장소</span><span class="v">${esc(e.place)}</span></div>
            <div class="row"><span class="k">관람</span><span class="v">${esc(e.use)}</span></div>
          </div>
          <div class="tile-foot">
            <a class="go" href="events.html#ev-${esc(e.id)}">일정·안내 →</a>
            ${art ? `<a class="art" href="${url(art.id)}">관련 기사</a>` : `<span class="art">${esc(e.host.split(" ")[0])}</span>`}
          </div>
        </div>
      </article>`;
  }
  function policyTile(p) {
    const b = policyBadge(p.status);
    return `
      <article class="tile top-light">
        <div class="tile-top">
          <span class="when">${esc(p.cat)}</span>
          <span class="badge ${b.cls}">${esc(b.text)}</span>
        </div>
        <div class="tile-body">
          <span class="tile-cat">청년정책</span>
          <h3><a href="youth.html#pol-${esc(p.id)}">${esc(p.title)}</a></h3>
          <div class="tile-facts">
            <div class="row"><span class="k">대상</span><span class="v">${esc(p.target)}</span></div>
            <div class="row"><span class="k">혜택</span><span class="v">${esc(p.benefit)}</span></div>
          </div>
          <div class="tile-foot">
            <a class="go" href="youth.html#pol-${esc(p.id)}">신청 조건 →</a>
            ${(p.article && getArticle(p.article))
              ? `<a class="art" href="${url(p.article)}">관련 기사</a>`
              : `<span class="art">${esc(p.apply.split(" ")[0])}</span>`}
          </div>
        </div>
      </article>`;
  }
  const eventGrid = $("#eventGrid");
  if (eventGrid && typeof EVENTS !== "undefined") {
    eventGrid.innerHTML = EVENTS.slice(0, 4).map(eventTile).join("");
  }
  const policyGrid = $("#policyGrid");
  if (policyGrid && typeof POLICIES !== "undefined") {
    const picks = ["busan-youth-jeonse-loan", "youth-culture-art-pass", "busan-youth-double-savings", "busan-youth-monthly-rent"];
    const list = picks.map(id => POLICIES.find(p => p.id === id)).filter(Boolean);
    policyGrid.innerHTML = (list.length ? list : POLICIES.slice(0, 4)).map(policyTile).join("");
  }

  /* ---------- 카테고리 필터 ---------- */
  const gnbList = $("#gnbList");
  const catGrid = $("#catGrid");
  const catTitle = $("#catTitle");
  const catCount = $("#catCount");
  const catNote = $("#catNote");
  const gnbShell = $("#gnbShell");
  let activeCat = "all";

  function renderCategory(cat) {
    const list = cat === "all" ? byDate(ARTICLES) : byDate(ARTICLES.filter(a => a.category === cat));
    catTitle.textContent = cat === "all" ? "전체 기사" : cat;
    catCount.textContent = `${list.length}건`;
    catNote.textContent = "기사 제목을 누르면 본문으로 이동합니다";
    catGrid.innerHTML = list.map(a => card(a, { tag: a.category })).join("") ||
      `<div class="empty-state"><b>${esc(cat)} 기사가 아직 없습니다</b><span>다른 카테고리를 선택해 주세요.</span></div>`;
  }

  function setCategory(cat, scroll = true) {
    activeCat = cat;
    let activeEl = null;
    $$(".gnb-item").forEach(a => {
      const on = a.dataset.cat === cat;
      a.classList.toggle("active", on);
      if (on) { a.setAttribute("aria-current", "true"); activeEl = a; }
      else a.removeAttribute("aria-current");
    });
    centerTab(activeEl);
    if (cat === "all") {
      document.body.classList.remove("cat-view");
    } else {
      document.body.classList.add("cat-view");
      renderCategory(cat);
      if (scroll) {
        const y = gnbShell.getBoundingClientRect().top + window.scrollY;
        window.scrollTo({ top: y, behavior: "smooth" });
      }
    }
    gnbShell.classList.remove("menu-open");
    $("#menuBtn")?.setAttribute("aria-expanded", "false");
    history.replaceState(null, "", cat === "all" ? "index.html" : `index.html?cat=${encodeURIComponent(cat)}`);
  }

  document.addEventListener("click", (e) => {
    const link = e.target.closest("[data-cat]");
    if (link) {
      e.preventDefault();
      setCategory(link.dataset.cat);
    }
  });

  // URL 파라미터로 카테고리 진입 (index.html?cat=환경·에코)
  const qp = new URLSearchParams(location.search);
  if (qp.get("cat") && CATEGORIES.some(c => c.id === qp.get("cat"))) {
    setCategory(qp.get("cat"), false);
  }
  /* ---------- 토스트 ---------- */
  let toastTimer;
  function toast(msg) {
    const el = $("#toast");
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("show"), 2600);
  }
  window.ecoToast = toast;

  /* ---------- 모달 ---------- */
  const modals = { report: $("#reportModal") };
  function openModal(key) {
    Object.values(modals).forEach(m => m && m.classList.remove("open"));
    if (modals[key]) {
      modals[key].classList.add("open");
      document.body.style.overflow = "hidden";
      const input = modals[key].querySelector("input, textarea");
      setTimeout(() => input && input.focus(), 60);
    }
  }
  function closeModals() {
    Object.values(modals).forEach(m => m && m.classList.remove("open"));
    document.body.style.overflow = "";
  }
  document.addEventListener("click", (e) => {
    const opener = e.target.closest("[data-open]");
    if (opener) {
      e.preventDefault();
      openModal(opener.dataset.open);
      gnbShell.classList.remove("menu-open");
    }
    if (e.target.closest("[data-close]")) closeModals();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      closeModals();
      closeSearch();
      gnbShell.classList.remove("menu-open");
    }
  });
  /* 제보는 서버로 전송하지 않고 이 브라우저에만 보관한다(수집·전송 고지와 일치) */
  $("#reportForm")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const form = e.target;
    const body = ($("#rpBody")?.value || "").trim();
    if (!body) return;
    const entry = {
      name: ($("#rpName")?.value || "").trim().slice(0, 20),
      body: body.slice(0, 2000),
      at: new Date().toISOString()
    };
    try {
      const key = "eco-reports";
      const prev = JSON.parse(localStorage.getItem(key) || "[]");
      localStorage.setItem(key, JSON.stringify([entry, ...prev].slice(0, 20)));
    } catch (_) { /* 저장 공간을 쓸 수 없어도 화면은 정상 동작 */ }
    form.reset();
    closeModals();
    toast("이 브라우저에 저장했어요. 운영자에게 전송되지는 않아요.");
  });

  /* ---------- 검색 ---------- */
  const searchPanel = $("#searchPanel");
  const searchInput = $("#searchInput");
  const searchResults = $("#searchResults");

  function renderResults(q) {
    const key = q.trim();
    if (!key) {
      searchResults.innerHTML = "";
      return;
    }
    const pool = ARTICLES.filter(a =>
      [a.title, a.summary, a.category, a.district, a.author, ...(a.tags || [])]
        .join(" ").toLowerCase().includes(key.toLowerCase())
    );
    if (!pool.length) {
      searchResults.innerHTML = `<div class="sr-empty">‘${esc(key)}’에 대한 기사가 없습니다. 다른 검색어를 입력해 보세요.</div>`;
      return;
    }
    searchResults.innerHTML = pool.slice(0, 8).map(a => {
      const re = new RegExp(`(${key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})`, "gi");
      return `<a class="sr-row" href="${url(a.id)}">
        <span class="sr-cat">${esc(a.category)}</span>
        <span class="sr-title ko">${esc(a.title).replace(re, "<mark>$1</mark>")}</span>
      </a>`;
    }).join("");
  }

  function openSearch() {
    if (!searchPanel) return;
    searchPanel.classList.add("open");
    document.body.style.overflow = "hidden";
    setTimeout(() => searchInput.focus(), 60);
    renderResults(searchInput.value);
  }
  function closeSearch() {
    if (!searchPanel) return;
    searchPanel.classList.remove("open");
    document.body.style.overflow = "";
  }
  $("#searchOpen")?.addEventListener("click", openSearch);
  $("#searchClose")?.addEventListener("click", closeSearch);
  searchPanel?.addEventListener("click", (e) => { if (e.target === searchPanel) closeSearch(); });
  searchInput?.addEventListener("input", (e) => renderResults(e.target.value));
  $("#searchForm")?.addEventListener("submit", (e) => {
    e.preventDefault();
    renderResults(searchInput.value);
  });

  /* ---------- 모바일 메뉴 ---------- */
  const menuBtn = $("#menuBtn");
  menuBtn?.addEventListener("click", () => {
    const open = gnbShell.classList.toggle("menu-open");
    menuBtn.setAttribute("aria-expanded", String(open));
  });

  /* ---------- 스크롤 상태 ---------- */
  const toTop = $("#toTop");
  let lastY = 0;
  function onScroll() {
    const y = window.scrollY;
    gnbShell.classList.toggle("stuck", y > 220);
    toTop.classList.toggle("show", y > 700);
    lastY = y;
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();
  toTop?.addEventListener("click", () => window.scrollTo({ top: 0, behavior: "smooth" }));

  /* ---------- 고정 바 브랜드(로고·부산에코) 클릭 ----------
     홈(index.html)에서는 새로고침 대신 카테고리·구·군을 '전체'로 되돌리고
     맨 위 첫 화면으로 부드럽게 올린다. 서브페이지는 href="/" 로 그대로 이동한다. */
  $("#gnbBrand[data-home-reset]")?.addEventListener("click", (e) => {
    e.preventDefault();
    setCategory("all", false);
    if (districtBar && districtGrid) {
      currentDistrict = "전체";
      $$(".chip", districtBar).forEach(c => c.classList.toggle("active", c.dataset.dist === "전체"));
      renderDistrict("전체");
    }
    closeSearch();
    history.replaceState(null, "", location.pathname);
    window.scrollTo({ top: 0, behavior: "smooth" });
  });

  /* ---------- 진입 파라미터 (검색·제보) ---------- */
  (function initFromUrl() {
    const q = qp.get("q");
    if (q) {
      searchInput.value = q;
      openSearch();
      renderResults(q);
    } else if (qp.get("search") === "1") {
      openSearch();
    }
    const h = location.hash.replace("#", "");
    if (h === "report") {
      openModal(h);
      history.replaceState(null, "", location.pathname + location.search);
    }
  })();

  /* ---------- 오늘 기사 수 ---------- */
  const todayCount = $("#todayCount");
  if (todayCount) todayCount.textContent = `주요 기사 ${ARTICLES.length}건`;
  const todayLatest = $("#todayLatest");
  if (todayLatest) {
    const todayN = ARTICLES.filter(a => a.date === kstIso()).length;
    todayLatest.textContent = `오늘 ${todayN}건`;
  }
})();
