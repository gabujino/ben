/* =========================================================
   부산에코 — 실시간 부산 날씨·대기질 (Open-Meteo)
   · 상단 유틸리티 바: 현재 기온 + WMO 날씨 코드 기반 한국어 상태
   · 우측 '부산 에코 브리프': PM2.5·PM10·오존 + 기온·습도·풍속 (실측값만)
   · 값이 오기 전이나 실패 시에는 가짜 숫자 대신 '-' 를 그대로 둔다
   · sessionStorage 12분 캐시로 페이지 이동 시 깜빡임 최소화
   ========================================================= */
(function () {
  "use strict";

  /* ---------- 접속 시점의 한국 시간(Asia/Seoul) 기준 오늘 날짜 ----------
     · 전 페이지 상단 .util-date 를 'YYYY년 M월 D일 X요일' 로 채운다
     · 브라우저 시간대·서머타임과 무관하게 UTC+9 로 계산한다(한국은 서머타임 없음) */
  var WEEKDAY_KO = ["일요일", "월요일", "화요일", "수요일", "목요일", "금요일", "토요일"];
  function kstNow() {
    return new Date(Date.now() + 9 * 60 * 60 * 1000);
  }
  function kstDateText() {
    var d = kstNow();
    return d.getUTCFullYear() + "년 " + (d.getUTCMonth() + 1) + "월 " + d.getUTCDate() + "일 " +
      WEEKDAY_KO[d.getUTCDay()];
  }
  function renderUtilDate() {
    var text = kstDateText();
    var nodes = document.querySelectorAll(".util-date");
    for (var i = 0; i < nodes.length; i++) {
      if (nodes[i].textContent !== text) nodes[i].textContent = text;
      nodes[i].setAttribute("datetime", kstIsoDate());
    }
  }
  function kstIsoDate() {
    var d = kstNow();
    var p = function (n) { return (n < 10 ? "0" : "") + n; };
    return d.getUTCFullYear() + "-" + p(d.getUTCMonth() + 1) + "-" + p(d.getUTCDate());
  }
  renderUtilDate();

  var LAT = 35.1796;
  var LON = 129.0756;
  var WX_API = "https://api.open-meteo.com/v1/forecast?latitude=" + LAT +
    "&longitude=" + LON +
    "&current=temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code" +
    "&wind_speed_unit=ms&timezone=Asia%2FSeoul";
  // Open-Meteo 대기질 API (PM2.5·PM10·오존)
  var AIR_API = "https://air-quality-api.open-meteo.com/v1/air-quality?latitude=" + LAT +
    "&longitude=" + LON +
    "&current=pm2_5,pm10,ozone&timezone=Asia%2FSeoul";
  var STORE_KEY = "eco-wx-v2";
  var TTL = 12 * 60 * 1000;      // 12분
  var REFRESH = 10 * 60 * 1000;  // 열어 둔 화면은 10분마다 갱신

  /* WMO 날씨 코드 → 한국어 상태 + 이모지 */
  var WMO = {
    0:  ["맑음", "☀️"],
    1:  ["대체로 맑음", "🌤️"],
    2:  ["구름조금", "⛅"],
    3:  ["흐림", "☁️"],
    45: ["안개", "🌫️"],
    48: ["안개", "🌫️"],
    51: ["이슬비", "🌦️"],
    53: ["이슬비", "🌦️"],
    55: ["이슬비", "🌦️"],
    56: ["어는 이슬비", "🌧️"],
    57: ["어는 이슬비", "🌧️"],
    61: ["비", "🌧️"],
    63: ["비", "🌧️"],
    65: ["비", "🌧️"],
    66: ["어는 비", "🌧️"],
    67: ["어는 비", "🌧️"],
    71: ["눈", "🌨️"],
    73: ["눈", "🌨️"],
    75: ["눈", "🌨️"],
    77: ["눈", "🌨️"],
    80: ["소나기", "🌦️"],
    81: ["소나기", "🌦️"],
    82: ["소나기", "🌦️"],
    85: ["소낙눈", "🌨️"],
    86: ["소낙눈", "🌨️"],
    95: ["뇌우", "⛈️"],
    96: ["뇌우", "⛈️"],
    99: ["뇌우", "⛈️"]
  };

  var wxData = null;   // {t, c, h, w}
  var airData = null;  // {pm25, pm10, oz, at}
  var inflight = false;

  var num = function (v) { return typeof v === "number" && isFinite(v); };

  /* ---------- 캐시 ---------- */
  function readCache() {
    try {
      var raw = window.sessionStorage.getItem(STORE_KEY);
      if (!raw) return null;
      var c = JSON.parse(raw);
      if (!c || typeof c.at !== "number" || Date.now() - c.at > TTL) return null;
      return c;
    } catch (_) {
      return null;
    }
  }

  function writeCache() {
    try {
      window.sessionStorage.setItem(STORE_KEY, JSON.stringify({
        at: Date.now(),
        wx: wxData,
        air: airData
      }));
    } catch (_) { /* 저장 공간을 쓸 수 없어도 화면은 정상 동작 */ }
  }

  /* ---------- 상단 유틸리티 바 · 마스트헤드 ---------- */
  function renderTop(wx) {
    if (!wx || !num(wx.t)) return;
    var ko = WMO[wx.c] || ["맑음", "🌤️"];
    var label = ko[0];
    var icon = ko[1];
    var t = Math.round(wx.t);

    var box = document.getElementById("utilWeather");
    if (box) {
      box.innerHTML =
        '<span class="wx">' +
          '<span class="wx-ico" aria-hidden="true">' + icon + "</span>" +
          '<span class="wx-city">부산</span>' +
          '<span class="wx-state">' + label + "</span>" +
          '<b class="wx-temp">' + t + "℃</b>" +
        "</span>";
      box.removeAttribute("hidden");
    }

    var mast = document.querySelector(".mast-weather");
    if (mast) {
      var mt = mast.querySelector(".temp");
      var md = mast.querySelector(".desc");
      if (mt) mt.textContent = t + "°";
      if (md) md.textContent = "부산 " + label;
    }
  }

  /* ---------- 우측 에코 브리프 ---------- */
  function pm25Grade(v) {
    if (v <= 15) return ["좋음", "good"];
    if (v <= 35) return ["보통", "fair"];
    if (v <= 75) return ["나쁨", "bad"];
    return ["매우나쁨", "worst"];
  }

  function setText(id, value) {
    var el = document.getElementById(id);
    if (el) el.textContent = value;
  }

  function hourLabel(iso) {
    var m = /T(\d{2}:\d{2})/.exec(String(iso || ""));
    return m ? m[1] : "";
  }

  function renderBrief() {
    var body = document.getElementById("briefBody");
    if (!body) return;

    var air = airData || {};
    var wx = wxData || {};

    if (num(air.pm25)) {
      setText("briefPm25", air.pm25.toFixed(1));
      var g = pm25Grade(air.pm25);
      var badge = document.getElementById("briefGrade");
      if (badge) {
        badge.textContent = g[0];
        badge.className = "grade " + g[1];
      }
    }
    setText("briefPm10", num(air.pm10) ? air.pm10.toFixed(1) : "-");
    setText("briefOzone", num(air.oz) ? air.oz.toFixed(1) : "-");
    setText("briefTemp", num(wx.t) ? Math.round(wx.t) + "" : "-");
    setText("briefHum", num(wx.h) ? Math.round(wx.h) + "" : "-");
    setText("briefWind", num(wx.w) ? wx.w.toFixed(1) : "-");

    var stamp = hourLabel(air.at) || hourLabel(wx.at) || "";
    setText("briefStamp", stamp ? stamp + " 기준" : "-");

    body.setAttribute("aria-busy", (num(air.pm25) || num(wx.t)) ? "false" : "true");
  }

  function briefFail() {
    var body = document.getElementById("briefBody");
    if (!body) return;
    if (!num((airData || {}).pm25) && !num((wxData || {}).t)) {
      setText("briefStamp", "실시간 자료를 불러오지 못했습니다");
      body.setAttribute("aria-busy", "false");
    }
  }

  /* ---------- 요청 ---------- */
  function getJSON(url) {
    if (!("fetch" in window)) return Promise.reject(new Error("no fetch"));
    var ctrl = "AbortController" in window ? new AbortController() : null;
    var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, 7000) : null;
    return window.fetch(url, ctrl ? { signal: ctrl.signal, cache: "no-store" } : undefined)
      .then(function (res) {
        if (!res.ok) throw new Error("HTTP " + res.status);
        return res.json();
      })
      .then(function (data) {
        if (timer) clearTimeout(timer);
        return data;
      }, function (err) {
        if (timer) clearTimeout(timer);
        throw err;
      });
  }

  function loadAll() {
    if (inflight) return;
    inflight = true;
    var wxReq = getJSON(WX_API).then(function (data) {
      var cur = data && data.current;
      if (!cur || !num(cur.temperature_2m)) throw new Error("bad weather payload");
      wxData = { t: cur.temperature_2m, c: cur.weather_code, h: cur.relative_humidity_2m, w: cur.wind_speed_10m, at: cur.time };
      renderTop(wxData);
      renderBrief();
    }).catch(function () { /* 날씨 실패는 조용히 넘어간다 */ });

    var airReq = getJSON(AIR_API).then(function (data) {
      var cur = data && data.current;
      if (!cur || (!num(cur.pm2_5) && !num(cur.pm10) && !num(cur.ozone))) throw new Error("bad air payload");
      airData = { pm25: cur.pm2_5, pm10: cur.pm10, oz: cur.ozone, at: cur.time };
      renderBrief();
    }).catch(function () { /* 대기질 실패도 조용히 넘어간다 */ });

    Promise.all([wxReq, airReq]).then(function () {
      if (wxData || airData) writeCache();
      if (!num((airData || {}).pm25) && !num((wxData || {}).t)) briefFail();
      inflight = false;
    });
  }

  /* ---------- 시작 ---------- */
  var cached = readCache();
  if (cached) {
    if (cached.wx && num(cached.wx.t)) { wxData = cached.wx; renderTop(wxData); }
    if (cached.air) airData = cached.air;
    renderBrief();
  } else {
    renderBrief();  // '불러오는 중' 상태를 그대로 보여준다(가짜 수치 없음)
  }
  loadAll();

  /* 열어 둔 화면도 주기적으로 갱신 (탭이 보일 때만) — 자정을 넘겨도 날짜가 바뀐다 */
  setInterval(function () {
    if (document.hidden) return;
    renderUtilDate();
    loadAll();
  }, REFRESH);
})();
