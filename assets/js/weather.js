/* =========================================================
   부산에코 — 상단 실시간 부산 날씨 (Open-Meteo)
   · 현재 기온 + WMO 날씨 코드 기반 한국어 상태
   · sessionStorage 12분 캐시로 페이지 이동 시 깜빡임 최소화
   · API 실패 시 아무 문구 없이 조용히 숨김 (날짜만 남김)
   ========================================================= */
(function () {
  "use strict";

  var LAT = 35.1796;
  var LON = 129.0756;
  var API = "https://api.open-meteo.com/v1/forecast?latitude=" + LAT +
    "&longitude=" + LON +
    "&current=temperature_2m,weather_code&timezone=Asia%2FSeoul";
  var STORE_KEY = "eco-wx-v1";
  var TTL = 12 * 60 * 1000; // 12분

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

  function readCache() {
    try {
      var raw = window.sessionStorage.getItem(STORE_KEY);
      if (!raw) return null;
      var c = JSON.parse(raw);
      if (!c || typeof c.t !== "number" || typeof c.c !== "number") return null;
      if (Date.now() - c.at > TTL) return null;
      return c;
    } catch (_) {
      return null;
    }
  }

  function writeCache(t, c) {
    try {
      window.sessionStorage.setItem(STORE_KEY, JSON.stringify({ at: Date.now(), t: t, c: c }));
    } catch (_) { /* 저장 공간을 쓸 수 없어도 화면은 정상 동작 */ }
  }

  function render(temp, code) {
    var ko = WMO[code] || ["맑음", "🌤️"];
    var label = ko[0];
    var icon = ko[1];
    var t = Math.round(temp);
    var text = icon + " 부산 " + label;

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

    document.documentElement.setAttribute("data-wx", text + " " + t + "℃");
  }

  function fail() {
    var box = document.getElementById("utilWeather");
    if (box) box.setAttribute("hidden", "");
  }

  /* 1) 캐시가 있으면 즉시 그린다 */
  var cached = readCache();
  if (cached) render(cached.t, cached.c);

  /* 2) 최신값을 받아 갱신한다 */
  if (!("fetch" in window)) {
    if (!cached) fail();
    return;
  }

  var ctrl = "AbortController" in window ? new AbortController() : null;
  var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, 6000) : null;

  window.fetch(API, ctrl ? { signal: ctrl.signal } : undefined)
    .then(function (res) {
      if (!res.ok) throw new Error("HTTP " + res.status);
      return res.json();
    })
    .then(function (data) {
      var cur = data && data.current;
      if (!cur || typeof cur.temperature_2m !== "number" || typeof cur.weather_code !== "number") {
        throw new Error("bad payload");
      }
      render(cur.temperature_2m, cur.weather_code);
      writeCache(cur.temperature_2m, cur.weather_code);
    })
    .catch(function () {
      if (!cached) fail();
    })
    .then(function () {
      if (timer) clearTimeout(timer);
    });
})();
