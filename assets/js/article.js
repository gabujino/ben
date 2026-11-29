/* =========================================================
   부산에코 — 기사 상세 스크립트 (시안)
   article.html?id=기사ID
   ========================================================= */
(function () {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, c => (
    { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]
  ));
  const url = (id) => `article.html?id=${encodeURIComponent(id)}`;

  const params = new URLSearchParams(location.search);
  const article = getArticle(params.get("id")) || ARTICLES.find(a => a.isTop) || ARTICLES[0];
  const ordered = byDate(ARTICLES);
  const idx = ordered.findIndex(a => a.id === article.id);

  document.title = `${article.title} | 부산에코`;
  document.querySelector('meta[name="description"]').setAttribute("content", article.summary.slice(0, 140));
  document.querySelector('meta[property="og:image"]')?.setAttribute("content", `assets/img/${article.image}-wide.jpg`);

  /* ---------- 검색·공유용 메타 (article.html?id= 기준 자기 URL) ---------- */
  (function () {
    const canonicalUrl = `https://busaneco.co.kr/article.html?id=${encodeURIComponent(article.id)}`;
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
  })();

  /* ---------- 헤더 ---------- */
  const crumbCat = $("#crumbCat");
  crumbCat.textContent = article.category;
  crumbCat.href = `index.html?cat=${encodeURIComponent(article.category)}`;
  $$(".gnb-item").forEach(a => a.classList.toggle("active", a.dataset.cat === article.category));

  $("#articleHead").innerHTML = `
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
        <span class="date">${esc(article.date.replace(/-/g, "."))} ${esc(article.time)} 입력 · 조회 ${article.views.toLocaleString()}</span>
      </div>
      <div class="tools">
        <div class="font-tools" role="group" aria-label="글자 크기">
          <span>글자</span>
          <button type="button" data-fs="1" title="작게" aria-label="글자 작게">가</button>
          <button type="button" data-fs="2" class="on" title="보통" aria-label="글자 보통">가</button>
          <button type="button" data-fs="3" title="크게" aria-label="글자 크게">가</button>
        </div>
        <button class="share-btn" type="button" id="shareCopy">링크 복사</button>
        <a class="share-btn" id="shareX" target="_blank" rel="noopener">X</a>
        <a class="share-btn" id="shareFb" target="_blank" rel="noopener">페이스북</a>
      </div>
    </div>`;

  /* ---------- 본문 ---------- */
  function block(b) {
    switch (b.type) {
      case "h2": return `<h2 class="ko">${esc(b.text)}</h2>`;
      case "quote":
        return `<blockquote class="ko">${esc(b.text)}${b.by ? `<cite>— ${esc(b.by)}</cite>` : ""}</blockquote>`;
      case "list":
        return `<ul class="body-list">${b.items.map(i => `<li class="ko">${esc(i)}</li>`).join("")}</ul>`;
      case "figure":
        return `<figure class="figure"><img src="assets/img/${b.image}-wide.jpg" alt="${esc(b.alt || "")}" loading="lazy">
          ${b.caption ? `<figcaption>${esc(b.caption)}</figcaption>` : ""}</figure>`;
      default:
        return `<p class="ko">${esc(b.text)}</p>`;
    }
  }

  const bodyHtml = [
    article.image ? `<figure class="figure">
        <img src="assets/img/${article.image}-wide.jpg" alt="${esc(article.title)}" width="1280" height="720">
        ${article.imageCaption ? `<figcaption>${esc(article.imageCaption)}</figcaption>` : ""}
      </figure>` : "",
    `<p class="lead ko">${esc(article.lead || article.summary)}</p>`
  ].concat(article.body.map(block)).join("");

  $("#articleBody").innerHTML = bodyHtml;
  $("#articleTags").innerHTML = (article.tags || []).map(t =>
    `<a class="tag" href="index.html?q=${encodeURIComponent(t)}">#${esc(t)}</a>`).join("");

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
  const shareUrl = location.href;
  const shareText = article.title;
  $("#shareX").href = `https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText)}&url=${encodeURIComponent(shareUrl)}`;
  $("#shareFb").href = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`;
  $("#shareCopy").addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      toast("기사 주소를 복사했습니다.");
    } catch (e) {
      toast("주소를 복사하지 못했습니다. 주소창의 링크를 복사해 주세요.");
    }
  });

  /* ---------- 댓글 ---------- */
  const comments = [];
  const cList = $("#comments");
  const cCount = $("#commentCount");
  $("#commentForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const name = ($("#commentName").value || "부산 시민").trim().slice(0, 12);
    const text = $("#commentText").value.trim();
    if (!text) return;
    comments.unshift({ name, text, at: new Date() });
    $("#commentText").value = "";
    renderComments();
    toast("의견이 등록되었습니다.");
  });
  function renderComments() {
    cCount.textContent = `(${comments.length})`;
    cList.innerHTML = comments.map(c => `
      <div class="comment">
        <div class="c-head"><b>${esc(c.name)}</b><time>방금 전</time></div>
        <p class="ko">${esc(c.text)}</p>
      </div>`).join("");
  }
  renderComments();

  /* ---------- 사이드: 많이 본 뉴스 ---------- */
  $("#top5").innerHTML = byViews(5).map((a, i) => `
    <li><a href="${url(a.id)}">
      <span class="rank">${String(i + 1).padStart(2, "0")}</span>
      <span class="t ko">${esc(a.title)}</span>
    </a></li>`).join("");

  /* ---------- 관련 기사 ---------- */
  const related = ARTICLES
    .filter(a => a.id !== article.id)
    .sort((a, b) => (b.category === article.category) - (a.category === article.category) || b.views - a.views)
    .slice(0, 3);
  $("#relatedGrid").innerHTML = related.map(a => `
    <a class="d-card" href="${url(a.id)}">
      <div class="d-img"><img src="assets/img/${a.image}-4x3.jpg" alt="" loading="lazy"></div>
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
