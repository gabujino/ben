/* =========================================================
   부산에코 — 기사 상세 스크립트
   · 정적 페이지: articles/{기사ID}.html  (본문 HTML 이 이미 들어 있음)
   · 예전 주소:   article.html?id=기사ID  (계속 열리며 정적 주소로 정규화된다)
   ========================================================= */
(function () {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, c => (
    { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]
  ));
  /* 모바일 1줄 가로 스크롤 탭: 현재 기사의 카테고리 탭이 보이도록 가운데로 옮긴다 (2026-12-02) */
  function centerTab(el) {
    const list = $(".gnb-list");
    if (!el || !list || list.scrollWidth <= list.clientWidth + 2) return;
    const r = el.getBoundingClientRect(), lr = list.getBoundingClientRect();
    list.scrollLeft = (list.scrollLeft + r.left - lr.left) - (lr.width - r.width) / 2;
  }

  // articles/ 폴더 안에서는 같은 폴더의 기사끼리, 루트 문서에서는 articles/ 아래로 링크한다.
  const IN_ARTICLES = /\/articles\/[^/]+\.html$/.test(location.pathname);
  const url = (id) => `${IN_ARTICLES ? "" : "articles/"}${encodeURIComponent(id)}.html`;
  const STATIC_IN_PAGE = articlesPageId();

  function articlesPageId() {
    const id = document.body.getAttribute("data-article-page") || "";
    return id && getArticle(id) ? id : "";
  }

  const params = new URLSearchParams(location.search);
  const article = getArticle(params.get("id")) || getArticle(STATIC_IN_PAGE) ||
    ARTICLES.find(a => a.isTop) || ARTICLES[0];
  // 정적 HTML 이 이미 이 기사를 담고 있으면 다시 그리지 않는다(검색 색인용 본문 유지).
  const STATIC = STATIC_IN_PAGE === article.id;
  const ordered = byDate(ARTICLES);
  const idx = ordered.findIndex(a => a.id === article.id);

  if (!STATIC) {
    document.title = `${article.title} | 부산에코`;
    document.querySelector('meta[name="description"]').setAttribute("content", article.summary.slice(0, 140));
    document.querySelector('meta[property="og:image"]')?.setAttribute("content", `assets/img/${article.image}-wide.jpg`);

    /* ---------- 검색·공유용 메타 (예전 주소는 정적 기사 주소로 정규화) ---------- */
    (function () {
      const canonicalUrl = `https://busaneco.co.kr/articles/${encodeURIComponent(article.id)}.html`;
      let link = document.querySelector('link[rel="canonical"]');
      if (!link) {
        link = document.createElement("link");
        link.rel = "canonical";
        document.head.appendChild(link);
      }
      link.href = canonicalUrl;
      const meta = (attr, key, content) => {
        let el = document.querySelector(`meta[${attr}="${key}"]`);
        if (!el) {
          el = document.createElement("meta");
          el.setAttribute(attr, key);
          document.head.appendChild(el);
        }
        el.setAttribute("content", content);
      };
      meta("property", "og:url", canonicalUrl);
      meta("property", "og:title", `${article.title} | 부산에코`);
      meta("property", "og:type", "article");
      meta("property", "og:site_name", "부산에코");
      meta("property", "og:locale", "ko_KR");
      meta("property", "og:image", `https://busaneco.co.kr/assets/img/${article.image}-wide.jpg`);
    })();

    /* ---------- 헤더 ---------- */
    const crumbCat = $("#crumbCat");
    crumbCat.textContent = article.category;
    crumbCat.href = `index.html?cat=${encodeURIComponent(article.category)}`;
    $$(".gnb-item").forEach(a => a.classList.toggle("active", a.dataset.cat === article.category));
    centerTab($$(".gnb-item").find(a => a.dataset.cat === article.category));
  }

  if (!STATIC) $("#articleHead").innerHTML = `
    <a class="kicker ${article.isBreaking ? "breaking" : ""}" href="index.html?cat=${encodeURIComponent(article.category)}">
      <span class="bar"></span>${esc(article.kicker)} · ${esc(article.category)}
    </a>
    <h1 class="article-title ko">${esc(article.title)}</h1>
    ${article.subtitle ? `<p class="article-sub ko">${esc(article.subtitle)}</p>` : ""}
    <div class="article-toolbar">
      <div class="byline">
        <span class="avatar">${esc((article.author || "부").slice(0, 1))}</span>
        <span class="who">
          <b>${esc(article.author)}</b>
          ${esc(article.authorRole)}
        </span>
        <span class="date">${esc(article.date.replace(/-/g, "."))} ${esc(article.time)} 입력</span>
      </div>
      <div class="tools">
        <div class="font-tools" role="group" aria-label="글자 크기">
          <span>글자</span>
          <button type="button" data-fs="1" title="작게" aria-label="글자 작게">가</button>
          <button type="button" data-fs="2" class="on" title="보통" aria-label="글자 보통">가</button>
          <button type="button" data-fs="3" title="크게" aria-label="글자 크게">가</button>
        </div>
        <button class="share-btn share-btn-main" type="button" id="shareOpen" aria-haspopup="dialog" aria-expanded="false">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="2.6"/><circle cx="6" cy="12" r="2.6"/><circle cx="18" cy="19" r="2.6"/><path d="m8.4 10.7 7.2-4.2M8.4 13.3l7.2 4.2"/></svg>
          공유하기
        </button>
      </div>
    </div>`;

  /* ---------- 본문 ---------- */
  function block(b) {
    const img = IN_ARTICLES ? "../assets/img/" : "assets/img/";
    switch (b.type) {
      case "h2": return `<h2 class="ko">${esc(b.text)}</h2>`;
      case "quote":
        return `<blockquote class="ko">${esc(b.text)}${b.by ? `<cite>— ${esc(b.by)}</cite>` : ""}</blockquote>`;
      case "list":
      case "ul":
        return `<ul class="body-list">${(b.items || []).map(i => `<li class="ko">${esc(i)}</li>`).join("")}</ul>`;
      case "figure":
        return `<figure class="figure"><img src="${img}${b.image}-wide.jpg" alt="${esc(b.alt || "")}" loading="lazy">
          ${b.caption ? `<figcaption>${esc(b.caption)}</figcaption>` : ""}</figure>`;
      default:
        return `<p class="ko">${esc(b.text)}</p>`;
    }
  }

  const bodyHtml = [
    article.image ? `<figure class="figure">
        <img src="${IN_ARTICLES ? "../assets/img/" : "assets/img/"}${article.image}-wide.jpg" alt="${esc(article.title)}" width="1280" height="720">
        ${article.imageCaption ? `<figcaption>${esc(article.imageCaption)}</figcaption>` : ""}
      </figure>` : "",
    `<p class="lead ko">${esc(article.lead || article.summary)}</p>`
  ].concat(article.body.map(block)).join("");

  if (!STATIC) {
    $("#articleBody").innerHTML = bodyHtml;
    $("#articleTags").innerHTML = (article.tags || []).map(t =>
      `<a class="tag" href="${IN_ARTICLES ? "../" : ""}index.html?q=${encodeURIComponent(t)}">#${esc(t)}</a>`).join("");
  }

  /* ---------- 글자 크기 ---------- */
  const bodyEl = $("#articleBody");
  const savedFs = localStorage.getItem("eco-fontsize") || "2";
  function setFs(n) {
    bodyEl.classList.remove("fs-1", "fs-2", "fs-3");
    bodyEl.classList.add(`fs-${n}`);
    $$("[data-fs]").forEach(b => b.classList.toggle("on", b.dataset.fs === String(n)));
    localStorage.setItem("eco-fontsize", String(n));
  }
  setFs(savedFs);
  $$("[data-fs]").forEach(b => b.addEventListener("click", () => setFs(b.dataset.fs)));

  /* ---------- 공유 ---------- */
  // 모바일·지원 기기에서는 OS 공유 시트를, 그 밖의 환경에서는 공유 메뉴를 연다.
  const shareUrl = location.href;
  const shareTitle = article.title;
  const X_URL = `https://twitter.com/intent/tweet?text=${encodeURIComponent(shareTitle)}&url=${encodeURIComponent(shareUrl)}`;
  const NAVER_URL = `https://share.naver.com/web/shareView?url=${encodeURIComponent(shareUrl)}&title=${encodeURIComponent(shareTitle)}`;
  const MAIL_URL = `mailto:?subject=${encodeURIComponent(shareTitle)}&body=${encodeURIComponent(shareTitle + "\n" + shareUrl)}`;

  const ICON = {
    link: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.1.1l2.6-2.6a5 5 0 0 0-7.1-7.1L11.4 4.6"/><path d="M14 11a5 5 0 0 0-7.1-.1L4.3 13.5a5 5 0 0 0 7.1 7.1l1.2-1.2"/></svg>`,
    x: `<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M17.5 3h3.1l-6.8 7.8L21.9 21h-6.2l-4.9-6.3L5.2 21H2.1l7.3-8.3L2.1 3h6.4l4.4 5.8L17.5 3Zm-1.1 16.1h1.7L7.6 4.8H5.8l10.6 14.3Z"/></svg>`,
    naver: `<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M15.9 12.4 8.7 2.4H2.9v19.2h5.2v-10l7.2 10h5.8V2.4h-5.2v10Z"/></svg>`,
    mail: `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2.5" y="5" width="19" height="14" rx="2"/><path d="m3.2 6.4 8.8 6.4 8.8-6.4"/></svg>`
  };

  let shareSheet = null;
  let lastFocus = null;

  function buildShareSheet() {
    if (shareSheet) return shareSheet;
    const back = document.createElement("div");
    back.className = "share-backdrop";
    back.id = "shareBackdrop";
    back.hidden = true;
    const sheet = document.createElement("div");
    sheet.className = "share-sheet";
    sheet.id = "shareSheet";
    sheet.hidden = true;
    sheet.setAttribute("role", "dialog");
    sheet.setAttribute("aria-modal", "true");
    sheet.setAttribute("aria-labelledby", "shareSheetTitle");
    sheet.innerHTML = `
      <div class="share-sheet-head">
        <b id="shareSheetTitle">기사 공유하기</b>
        <button class="share-close" type="button" data-share-close aria-label="공유 창 닫기">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>
        </button>
      </div>
      <p class="share-sheet-sub ko">${esc(shareTitle)}</p>
      <div class="share-options">
        <button class="share-opt" type="button" data-share="copy">${ICON.link}<span>링크 복사</span></button>
        <a class="share-opt" href="${X_URL}" target="_blank" rel="noopener">${ICON.x}<span>X</span></a>
        <a class="share-opt" href="${NAVER_URL}" target="_blank" rel="noopener">${ICON.naver}<span>네이버 블로그</span></a>
        <a class="share-opt" href="${MAIL_URL}">${ICON.mail}<span>이메일</span></a>
      </div>
      <p class="share-sheet-note">링크를 복사해 원하는 곳에 붙여 넣을 수도 있습니다.</p>`;
    document.body.append(back, sheet);

    back.addEventListener("click", closeShareSheet);
    sheet.querySelector("[data-share-close]").addEventListener("click", closeShareSheet);
    sheet.querySelector('[data-share="copy"]').addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(shareUrl);
        toast("기사 주소를 복사했습니다.");
      } catch (e) {
        // 클립보드 API 가 막힌 환경: 임시 입력창으로 대신 복사
        try {
          const ta = document.createElement("textarea");
          ta.value = shareUrl;
          ta.setAttribute("readonly", "");
          ta.style.cssText = "position:fixed;top:-1000px;left:0;opacity:0";
          document.body.append(ta);
          ta.select();
          const ok = document.execCommand("copy");
          ta.remove();
          toast(ok ? "기사 주소를 복사했습니다." : "주소를 복사하지 못했습니다. 주소창의 링크를 복사해 주세요.");
        } catch (e2) {
          toast("주소를 복사하지 못했습니다. 주소창의 링크를 복사해 주세요.");
        }
      }
      closeShareSheet();
    });
    sheet.querySelectorAll('a.share-opt').forEach((a) => a.addEventListener("click", () => closeShareSheet()));
    shareSheet = sheet;
    return sheet;
  }

  function openShareSheet() {
    const sheet = buildShareSheet();
    lastFocus = document.activeElement;
    document.getElementById("shareBackdrop").hidden = false;
    sheet.hidden = false;
    document.body.classList.add("share-open");
    const opener = $("#shareOpen");
    if (opener) opener.setAttribute("aria-expanded", "true");
    requestAnimationFrame(() => sheet.querySelector("[data-share]")?.focus());
  }

  function closeShareSheet() {
    if (!shareSheet || shareSheet.hidden) return;
    shareSheet.hidden = true;
    document.getElementById("shareBackdrop").hidden = true;
    document.body.classList.remove("share-open");
    const opener = $("#shareOpen");
    if (opener) {
      opener.setAttribute("aria-expanded", "false");
      if (lastFocus && document.contains(lastFocus)) lastFocus.focus();
    }
  }

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeShareSheet();
  });

  $("#shareOpen")?.addEventListener("click", async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title: shareTitle, text: shareTitle, url: shareUrl });
        return;
      } catch (err) {
        if (err && err.name === "AbortError") return;   // 사용자가 공유를 취소함
        // 미지원·권한·실행 오류 등은 공유 메뉴로 넘어간다
      }
    }
    openShareSheet();
  });

  /* ---------- 댓글 ---------- */
  const savedKey = `eco-comments:${article.id}`;
  let saved = [];
  try { saved = JSON.parse(localStorage.getItem(savedKey) || "[]"); } catch (_) { saved = []; }
  // 독자 의견은 이 브라우저에 저장된 것만 보여준다. 기사 데이터에 미리 넣어 둔
  // 의견을 실제 독자가 쓴 것처럼 섞지 않는다.
  const comments = saved.slice();
  const cList = $("#comments");
  const cCount = $("#commentCount");
  $("#commentForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const name = ($("#commentName").value || "부산 시민").trim().slice(0, 12);
    const text = $("#commentText").value.trim();
    if (!text) return;
    comments.unshift({ name, text, when: "방금 전" });
    $("#commentText").value = "";
    try {
      const mine = JSON.parse(localStorage.getItem(savedKey) || "[]");
      localStorage.setItem(savedKey, JSON.stringify([{ name, text, when: "방금 전" }, ...mine].slice(0, 50)));
    } catch (_) { /* 저장 공간을 쓸 수 없어도 화면은 정상 동작 */ }
    renderComments();
    toast("의견이 등록되었습니다.");
  });
  function renderComments() {
    cCount.textContent = `(${comments.length})`;
    cList.innerHTML = comments.map(c => `
      <div class="comment">
        <div class="c-head"><b>${esc(c.name)}</b><time>${esc(c.when || "방금 전")}</time></div>
        <p class="ko">${esc(c.text)}</p>
      </div>`).join("");
  }
  renderComments();

  if (!STATIC) {
    /* ---------- 사이드: 최신 주요 뉴스 ---------- */
    $("#top5").innerHTML = latestMajor(5).map((a, i) => `
      <li><a href="${url(a.id)}">
        <span class="rank">${String(i + 1).padStart(2, "0")}</span>
        <span class="t ko">${esc(a.title)}</span>
      </a></li>`).join("");

    /* ---------- 관련 기사 ---------- */
    const related = ARTICLES
      .filter(a => a.id !== article.id)
      .sort((a, b) => (b.category === article.category) - (a.category === article.category) ||
        (b.date + b.time).localeCompare(a.date + a.time))
      .slice(0, 3);
    $("#relatedGrid").innerHTML = related.map(a => `
      <a class="d-card" href="${url(a.id)}">
        <div class="d-img"><img src="${IN_ARTICLES ? "../assets/img/" : "assets/img/"}${a.image}-4x3.jpg" alt="" loading="lazy"></div>
        <div class="d-body">
          <div class="d-tag">${esc(a.category)}<span class="dist">· ${esc(a.district)}</span></div>
          <h3 class="ko">${esc(a.title)}</h3>
          <div class="d-meta">${esc(authorLabel(a))} · ${esc(a.date.replace(/-/g, "."))}</div>
        </div>
      </a>`).join("");

    /* ---------- 이전·다음 ---------- */
    const nav = $("#articleNav");
    const prev = ordered[idx + 1];
    const next = ordered[idx - 1];
    nav.innerHTML = `
      ${prev ? `<a href="${url(prev.id)}"><span class="lbl">이전 기사</span><span class="ttl ko">${esc(prev.title)}</span></a>` : `<span></span>`}
      ${next ? `<a class="next" href="${url(next.id)}"><span class="lbl">다음 기사</span><span class="ttl ko">${esc(next.title)}</span></a>` : `<span></span>`}`;
  }

  /* ---------- 진행률 · 스크롤 ---------- */
  const bar = $("#readProgress");
  const gnbShell = $("#gnbShell");
  const toTop = $("#toTop");
  function onScroll() {
    const h = document.documentElement;
    const max = h.scrollHeight - h.clientHeight;
    bar.style.width = max > 0 ? `${Math.min(100, (h.scrollTop / max) * 100)}%` : "0%";
    gnbShell.classList.toggle("stuck", h.scrollTop > 220);
    toTop.classList.toggle("show", h.scrollTop > 700);
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();
  toTop.addEventListener("click", () => window.scrollTo({ top: 0, behavior: "smooth" }));

  /* ---------- 모바일 메뉴 ---------- */
  $("#menuBtn")?.addEventListener("click", (e) => {
    const open = gnbShell.classList.toggle("menu-open");
    e.currentTarget.setAttribute("aria-expanded", String(open));
  });

  /* ---------- 토스트 ---------- */
  let t;
  function toast(msg) {
    const el = $("#toast");
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(t);
    t = setTimeout(() => el.classList.remove("show"), 2600);
  }
})();
