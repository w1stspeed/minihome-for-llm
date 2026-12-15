/* minihome.js — config.json을 읽어 미니홈을 그린다.
   ⚠ 틀 파일 (frame v1.3). 미니홈을 만들거나 고칠 때 이 파일은 수정하지 않는다.
     바꾸고 싶은 것은 config.json과 images/에서 바꾼다 (AGENTS.md "완성 후 수정 요청").
   빌드 과정 없음. 남이 쓴 글(댓글 등)이 들어오므로 글자는 전부 textContent로 넣는다. */
(function () {
  "use strict";

  var cfg = null;
  var $ = function (id) { return document.getElementById(id); };

  /* ───────── 작은 도구 ───────── */

  // 요소 만들기: h("div", {class: "x"}, ["글자", 자식요소])
  function h(tag, attrs, children) {
    var el = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        var v = attrs[k];
        if (v == null || v === false) return;
        if (k === "class") el.className = v;
        else if (k === "text") el.textContent = v;
        else if (k.slice(0, 2) === "on") el.addEventListener(k.slice(2), v);
        else el.setAttribute(k, v);
      });
    }
    [].concat(children || []).forEach(function (c) {
      if (c == null || c === false) return;
      el.appendChild(typeof c === "string" ? document.createTextNode(c) : c);
    });
    return el;
  }

  // 링크는 http(s)나 상대 경로만 허용한다 (javascript: 등 차단)
  function safeUrl(u) {
    if (!u || typeof u !== "string") return null;
    var s = u.trim();
    if (/^https?:\/\//i.test(s)) return s;
    if (/^[a-z][a-z0-9+.-]*:/i.test(s)) return null;
    return s;
  }

  function fmtDate(d) { return (d || "").replace(/-/g, "."); }
  function byDateDesc(a, b) { return (b.date || "").localeCompare(a.date || ""); }
  function list(x) { return Array.isArray(x) ? x : []; }

  function link(url, label) {
    var u = safeUrl(url);
    return u ? h("a", { href: u, target: "_blank", rel: "noopener", text: label }) : null;
  }

  /* ───────── 불러오기 ───────── */

  async function loadConfig(first) {
    var q = new URLSearchParams(location.search).get("config");
    var tries = q ? [q] : first ? [first] : ["config.json", "sample/config.json"];
    for (var i = 0; i < tries.length; i++) {
      var res = null;
      try { res = await fetch(tries[i], { cache: "no-store" }); } catch (e) { /* 다음 후보 */ }
      if (!res || !res.ok) continue;
      // 파일은 있는데 글자 형식(JSON)이 깨졌으면 샘플로 넘어가지 않고 알려 준다
      var text = await res.text();
      try { return JSON.parse(text); }
      catch (e) { throw new Error(tries[i] + "의 형식이 깨졌어요 (" + e.message + "). 쉼표·따옴표·괄호를 확인해 주세요."); }
    }
    var nf = new Error("config.json을 찾지 못했어요.");
    nf.notFound = true;
    throw nf;
  }

  /* config 점검: 형식이 틀린 항목은 버리고 페이지는 계속 그린다.
     버린 항목은 warnings에 모아 페이지 아래에 작게 알린다. */
  var warnings = [];

  function checkConfig(raw) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new Error("config.json은 { }로 감싼 설정 묶음이어야 해요.");
    function warn(msg) { warnings.push(msg); }
    function isObj(x) { return x && typeof x === "object" && !Array.isArray(x); }
    function obj(parent, key, path) {
      if (parent[key] == null) return (parent[key] = {});
      if (!isObj(parent[key])) { warn(path + "는 { } 묶음이어야 해요"); parent[key] = {}; }
      return parent[key];
    }
    function strs(o, keys, path) {
      keys.forEach(function (k) {
        if (o[k] == null || typeof o[k] === "string") return;
        if (typeof o[k] === "number") { o[k] = String(o[k]); return; }
        warn(path + "." + k + "는 글자여야 해요"); delete o[k];
      });
    }
    function date(o, path) {
      if (o.date != null && !/^\d{4}-\d{2}-\d{2}$/.test(o.date)) { warn(path + ".date는 2026-01-31 형식이어야 해요"); delete o.date; }
    }
    function arr(parent, key, path, each) {
      if (parent[key] == null) return (parent[key] = []);
      if (!Array.isArray(parent[key])) { warn(path + "는 [ ] 목록이어야 해요"); return (parent[key] = []); }
      parent[key] = parent[key].filter(function (it, i) {
        var ok = each(it, path + "[" + i + "]");
        if (!ok) warn(path + "[" + i + "] 항목의 형식이 틀려서 뺐어요");
        return ok;
      });
      return parent[key];
    }
    function text(it) { return typeof it === "string"; }
    function item(keys, needDate) {
      return function (it, p) {
        if (!isObj(it)) return false;
        strs(it, keys, p);
        if (needDate) date(it, p);
        return true;
      };
    }

    var c = raw;
    // 틀이 모르는 최상위 항목은 쓰이지 않으므로 알린다 (_로 시작하는 메모는 제외)
    var KNOWN = ["owner", "home", "skin", "mood", "dotmi", "room", "rooms", "interests", "photos", "diary", "guestbook", "jukebox"];
    Object.keys(c).forEach(function (k) {
      if (k.charAt(0) === "_" || KNOWN.indexOf(k) >= 0) return;
      warn(k + "는 틀이 모르는 항목이라 쓰이지 않아요" + (/^room/i.test(k) ? ". 방을 여러 개 넣으려면 rooms 목록을 써요" : ""));
    });
    strs(obj(c, "owner", "owner"), ["name", "handle", "location", "intro", "since", "link", "photo"], "owner");
    var home = obj(c, "home", "home");
    strs(home, ["title", "todayNote", "totalNote"], "home");
    ["today", "total"].forEach(function (k) {
      if (home[k] != null && !isFinite(Number(home[k]))) { warn("home." + k + "는 숫자여야 해요"); delete home[k]; }
    });
    if (c.skin != null && ["blue", "pink", "green", "orange"].indexOf(c.skin) < 0) { warn("skin은 blue, pink, green, orange 중 하나여야 해요"); delete c.skin; }
    var mood = obj(c, "mood", "mood");
    strs(mood, ["current"], "mood");
    arr(mood, "options", "mood.options", text);
    strs(obj(c, "dotmi", "dotmi"), ["image"], "dotmi");
    // 방 하나는 room, 여러 개는 rooms 목록 (방 상자 안에서 넘겨 본다)
    function checkRoom(room, path) {
      strs(room, ["name", "image", "speech"], path);
      var spot = obj(room, "dotmi", path + ".dotmi");
      ["x", "y", "height"].forEach(function (k) {
        if (spot[k] == null) return;
        var v = Number(spot[k]);
        if (!(v >= 0 && v <= 1)) { warn(path + ".dotmi." + k + "는 0~1 사이 숫자여야 해요"); delete spot[k]; }
        else spot[k] = v;
      });
    }
    checkRoom(obj(c, "room", "room"), "room");
    if (c.rooms != null) {
      arr(c, "rooms", "rooms", function (it, p) {
        if (!isObj(it)) return false;
        checkRoom(it, p);
        return !!it.image;
      });
      // room과 rooms가 같이 있으면 room의 방을 버리지 않고 rooms 맨 앞에 넣는다
      var rs = c.rooms;
      if (rs.length && c.room.image && !rs.some(function (r) { return r.image === c.room.image; })) {
        rs.unshift(c.room);
        warn("room과 rooms가 같이 있어서 room의 방을 rooms 맨 앞에 넣었어요. room을 rooms 첫 항목으로 옮기고 room은 지워 주세요");
      }
    }
    arr(c, "interests", "interests", text);
    arr(c, "photos", "photos", function (it, p) { return item(["src", "caption", "date", "folder", "link"], true)(it, p) && !!it.src; });
    arr(c, "diary", "diary", item(["date", "text", "link"], true));
    // 방명록은 AI가 게시물을 보고 쓴 한 줄 감상이다. 남의 아이디는 넣지 않는다
    arr(c, "guestbook", "guestbook", function (it, p) {
      if (!item(["text", "date", "link"], true)(it, p)) return false;
      if (it.author != null) { warn(p + ".author는 쓰지 않아요 (남의 아이디를 넣지 않아요)"); delete it.author; }
      return !!it.text;
    });
    var j = obj(c, "jukebox", "jukebox");
    arr(j, "tasteList", "jukebox.tasteList", item(["title", "artist", "source"]));
    arr(j, "chiptunes", "jukebox.chiptunes", function (it, p) {
      return item(["title", "mood", "wave", "notes", "bass"])(it, p) && !!it.notes;
    });
    return c;
  }

  /* 미니홈 여러 개: homes.json에 적힌 미니홈들을 칩으로 오간다.
     파일이 없거나 미니홈이 하나면 아무것도 하지 않는다.
     config는 같은 폴더의 .json 파일만 허용한다 (다른 사이트, 상위 폴더 차단) */
  async function loadHomes() {
    var res = null;
    try { res = await fetch("homes.json", { cache: "no-store" }); } catch (e) { return []; }
    if (!res || !res.ok) return [];
    var raw;
    try { raw = JSON.parse(await res.text()); }
    catch (e) { warnings.push("homes.json의 형식이 깨졌어요 (" + e.message + ")"); return []; }
    if (!raw || !Array.isArray(raw.homes)) { warnings.push("homes.json은 { \"homes\": [ ] } 형식이어야 해요"); return []; }
    return raw.homes.filter(function (it, i) {
      var ok = it && typeof it === "object" && typeof it.name === "string" && it.name.trim() &&
        typeof it.config === "string" && /^[A-Za-z0-9][A-Za-z0-9._-]*\.json$/.test(it.config);
      if (!ok) warnings.push("homes[" + i + "] 항목의 형식이 틀려서 뺐어요 (name과, 같은 폴더의 .json 파일 이름 config가 필요해요)");
      return ok;
    });
  }

  function renderHomes(homes) {
    if (homes.length < 2) return;
    var q = new URLSearchParams(location.search).get("config");
    var here = q || homes[0].config;
    var nav = $("homes");
    homes.forEach(function (it, i) {
      var on = it.config === here;
      var a = h("a", {
        class: "home-chip" + (on ? " on" : ""),
        // 첫 미니홈은 기본 주소, 나머지는 ?config= 주소로 연다
        href: i === 0 ? location.pathname : "?config=" + encodeURIComponent(it.config),
        text: it.name
      });
      if (on) a.setAttribute("aria-current", "page");
      nav.appendChild(a);
    });
    nav.hidden = false;
  }

  function showWarnings() {
    if (!warnings.length) return;
    warnings.forEach(function (w) { console.warn("[config] " + w); });
    var box = $("config-warn");
    box.hidden = false;
    box.appendChild(h("summary", { text: "⚠ 설정 확인 필요 (" + warnings.length + ")" }));
    box.appendChild(h("ul", null, warnings.map(function (w) { return h("li", { text: w }); })));
  }

  function showLoadError(err) {
    var box = h("div", { class: "load-error" }, [
      h("b", { text: "미니홈을 불러오지 못했어요." }), h("br"),
      String(err.message || err), h("br"),
      err.notFound ? "index.html을 파일로 바로 열면 브라우저가 config.json 읽기를 막아요. " +
        "웹에 올리거나 로컬 서버(예: python3 -m http.server)로 열어 주세요." : null
    ]);
    document.body.innerHTML = "";
    document.body.appendChild(box);
  }

  /* ───────── 바깥 틀 ───────── */

  function renderFrame() {
    var o = cfg.owner || {}, home = cfg.home || {};
    document.title = home.title || "미니홈";
    $("hp-title").textContent = home.title || "미니홈";
    $("today").textContent = home.today != null ? home.today : 0;
    $("total").textContent = home.total != null ? home.total : 0;
    // 숫자의 의미 (방문자 수가 아니라 주인이 고른 값). 마우스를 올리면 보이고, 프로필 탭에도 적는다
    var counter = document.querySelector(".counter");
    var notes = [home.todayNote && "TODAY: " + home.todayNote, home.totalNote && "TOTAL: " + home.totalNote].filter(Boolean);
    if (notes.length) { counter.title = notes.join("\n"); counter.classList.add("has-note"); }
    var u = safeUrl(o.link);
    if (u) { $("hp-url").href = u; $("hp-url").textContent = u.replace(/^https?:\/\//, ""); }

    // 프로필 사진: owner.photo, 없으면 사진첩 첫 장. 도트미는 방에만 둔다
    var pic = safeUrl(o.photo) || safeUrl((list(cfg.photos)[0] || {}).src);
    if (pic) { $("profile-photo").src = pic; $("profile-photo").hidden = false; }

    $("intro").textContent = o.intro || "";
    $("owner-name").textContent = o.name || "";
    $("since").textContent = o.since ? "(" + fmtDate(o.since) + ")" : "";
    $("handle").textContent = [o.handle, o.location].filter(Boolean).join(" · ");

    // 오늘의 기분
    var mood = cfg.mood || {};
    var opts = list(mood.options);
    if (mood.current && opts.indexOf(mood.current) < 0) opts.unshift(mood.current);
    var sel = $("mood");
    opts.forEach(function (m) { sel.appendChild(h("option", { value: m, text: m })); });
    sel.value = mood.current || opts[0] || "";

    // 스킨은 주인이 config에서 정한다
    var skins = ["blue", "pink", "green", "orange"];
    document.body.dataset.skin = skins.indexOf(cfg.skin) >= 0 ? cfg.skin : "blue";
  }

  /* ───────── 도트미 ───────── */

  var dotmiReady = null; // { url, width, height }

  async function prepareDotmi() {
    var d = cfg.dotmi || {};
    var src = safeUrl(d.image);
    if (!src) return null;
    try {
      dotmiReady = await window.Dotmi.prepare(src, d.magenta !== false);
    } catch (e) {
      console.warn(e);
      dotmiReady = null;
    }
    return dotmiReady;
  }

  /* ───────── 탭 ───────── */

  var views = {};
  var current = "home";

  function show(tab, opts) {
    if (!views[tab]) tab = "home";
    current = tab;
    [].forEach.call($("tabs").children, function (b) {
      b.classList.toggle("on", b.dataset.tab === tab);
    });
    var c = $("content");
    var keep = (opts || {}).keepScroll ? c.scrollTop : 0;
    c.innerHTML = "";
    try {
      views[tab](c, opts || {});
    } catch (e) {
      console.error(e);
      c.innerHTML = "";
      c.appendChild(h("p", { class: "empty", text: "이 탭을 그리지 못했어요. config.json의 이 탭 내용을 확인해 주세요." }));
    }
    c.scrollTop = keep;
    if (location.hash !== "#" + tab) history.pushState(null, "", "#" + tab);
  }

  function secTitle(title, sub, right) {
    return h("div", { class: "sec-title" }, [title, sub ? h("small", { text: sub }) : null,
      right ? h("span", { class: "right" }, [right]) : null]);
  }

  /* 홈 */
  views.home = function (c) {
    var photos = list(cfg.photos), diary = list(cfg.diary), gb = list(cfg.guestbook);

    var news = []
      .concat(photos.map(function (p, i) { return { kind: "photos", label: "사진첩", text: p.caption, date: p.date, i: i }; }))
      .concat(diary.map(function (d) { return { kind: "diary", label: "다이어리", text: d.text, date: d.date }; }))
      .sort(byDateDesc).slice(0, 4);

    var newsList = h("ul", { class: "news" }, news.map(function (n) {
      return h("li", null, [
        h("span", { class: "chip " + n.kind, text: n.label }),
        h("span", {
          class: "text", text: n.text || "",
          onclick: function () {
            if (n.kind === "photos") openLightbox(n.i);
            else show("diary", { date: n.date });
          }
        })
      ]);
    }));
    if (!news.length) newsList = h("p", { class: "empty", text: "아직 새 글이 없어요." });

    function cnt(label, arr, tab) {
      var recent = arr.filter(function (x) { return isRecent(x.date); }).length;
      return [h("td", { class: "link", text: label, onclick: function () { show(tab); } }),
              h("td", { text: recent + "/" + arr.length })];
    }
    var counts = h("table", { class: "counts" }, [
      h("tr", null, cnt("다이어리", diary, "diary")),
      h("tr", null, cnt("사진첩", photos, "photos")),
      h("tr", null, cnt("방명록", gb, "guestbook")),
      h("tr", null, cnt("쥬크박스", jukebox().taste.concat(jukebox().tunes), "jukebox"))
    ]);

    function newsSection() {
      c.appendChild(secTitle("Updated news", "TODAY STORY"));
      c.appendChild(h("div", { class: "home-top" }, [newsList, counts]));
    }
    function roomSection() {
      c.appendChild(secTitle("내 방", "MY ROOM", (cfg.owner && cfg.owner.name) ? cfg.owner.name + "의 방" : null));
      c.appendChild(renderRoom());
      c.appendChild(h("div", { class: "room-bar" }, [
        h("span", { text: "도트미에게 말 걸기", onclick: toggleSpeech }),
        h("span", { text: "사진첩 구경하기", onclick: function () { show("photos"); } })
      ]));
    }
    // 폰 세로 화면에서는 방이 첫 화면에 보이도록 탭 바로 아래에 둔다
    if (document.body.classList.contains("mobile")) { roomSection(); newsSection(); }
    else { newsSection(); roomSection(); }

    c.appendChild(secTitle("한 줄 감상", "AI NOTES", "AI가 쓴 감상"));
    var say = gb.slice().sort(byDateDesc).slice(0, 3);
    c.appendChild(say.length
      ? h("ul", { class: "say" }, say.map(function (g) {
          return h("li", null, [g.text || "", h("span", { class: "who", text: "(" + fmtDate(g.date) + ")" })]);
        }))
      : h("p", { class: "empty", text: "아직 감상이 없어요." }));
  };

  // 최근 30일 안의 글인지 (개수표의 "새 글")
  function isRecent(date) {
    if (!date) return false;
    var t = Date.parse(date);
    return !isNaN(t) && Date.now() - t < 30 * 24 * 3600 * 1000;
  }

  var speechEl = null;
  function toggleSpeech() { if (speechEl) speechEl.hidden = !speechEl.hidden; }

  // 방 목록: rooms가 있으면 그것, 없으면 room 하나
  var roomIdx = 0;
  function roomList() {
    var rs = list(cfg.rooms);
    return rs.length ? rs : [cfg.room || {}];
  }

  function renderRoom() {
    var rs = roomList();
    if (roomIdx >= rs.length) roomIdx = 0;
    var room = rs[roomIdx];
    var box = h("div", { class: "room" });
    speechEl = null;
    var bg = safeUrl(room.image);
    if (bg) box.appendChild(h("img", { class: "room-bg", src: bg, alt: "내 방" }));
    else box.appendChild(h("p", { class: "empty", text: "방 이미지가 아직 없어요." }));

    if (dotmiReady && bg) {
      // 상자가 화면에 붙고 방 이미지 크기를 알게 된 뒤에 놓는다
      var imgEl = box.firstChild;
      var place = function () { requestAnimationFrame(function () { placeDotmi(box, imgEl, room); }); };
      if (imgEl.complete && imgEl.naturalWidth) place();
      else imgEl.addEventListener("load", place);
    }

    // 방이 여러 개면 상자 안에서 ◀ ▶ (폰은 옆으로 밀어서도) 넘긴다
    if (rs.length > 1) {
      var go = function (step) {
        roomIdx = (roomIdx + step + rs.length) % rs.length;
        box.replaceWith(renderRoom());
      };
      box.appendChild(h("button", { class: "room-nav prev", "aria-label": "이전 방", text: "◀", onclick: function () { go(-1); } }));
      box.appendChild(h("button", { class: "room-nav next", "aria-label": "다음 방", text: "▶", onclick: function () { go(1); } }));
      box.appendChild(h("span", { class: "room-page", text: (roomIdx + 1) + " / " + rs.length + (room.name ? " · " + room.name : "") }));
      var sx = null;
      box.addEventListener("touchstart", function (e) { sx = e.touches[0].clientX; }, { passive: true });
      box.addEventListener("touchend", function (e) {
        if (sx == null) return;
        var dx = e.changedTouches[0].clientX - sx;
        sx = null;
        if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1);
      });
    }
    return box;
  }

  // room.dotmi의 x, y, height는 방 이미지 기준 비율이다 (rooms의 각 방도 같다) (x·y: 발 위치, height: 이미지 높이 대비 키).
  // 방 이미지는 상자를 꽉 채우도록 잘려 보이므로(cover) 잘린 만큼 보정한다.
  function placeDotmi(box, imgEl, room) {
    var W = box.clientWidth, H = box.clientHeight;
    var iw = imgEl.naturalWidth, ih = imgEl.naturalHeight;
    var s = Math.max(W / iw, H / ih);
    var ox = (W - iw * s) / 2, oy = (H - ih * s) / 2;
    var pos = room.dotmi || {};
    var hgt = Math.round(ih * s * (pos.height || 0.17));
    var wid = Math.round(hgt * dotmiReady.width / dotmiReady.height);
    var cx = ox + iw * s * (pos.x != null ? pos.x : 0.5);
    var foot = oy + ih * s * (pos.y != null ? pos.y : 0.65);
    var left = Math.round(cx - wid / 2), top = Math.round(foot - hgt);
    box.appendChild(h("img", {
      class: "room-dotmi", src: dotmiReady.url, alt: "도트미",
      style: "left:" + left + "px;top:" + top + "px;width:" + wid + "px;height:" + hgt + "px",
      onclick: toggleSpeech
    }));
    if (room.speech) {
      speechEl = h("div", { class: "speech", text: room.speech });
      box.appendChild(speechEl);
      // 말풍선은 머리 위 가운데. 크기를 재야 해서 그린 뒤에 맞춘다
      requestAnimationFrame(function () {
        var sw = speechEl.offsetWidth, sh = speechEl.offsetHeight;
        var l = Math.max(4, Math.min(W - sw - 4, cx - sw / 2));
        speechEl.style.left = l + "px";
        speechEl.style.top = Math.max(4, top - sh - 10) + "px";
      });
    }
  }

  /* 프로필 */
  views.profile = function (c) {
    var o = cfg.owner || {};
    c.appendChild(secTitle("프로필", "PROFILE"));
    var home = cfg.home || {};
    var rows = [["이름", o.name], ["아이디", o.handle], ["사는 곳", o.location], ["시작한 날", fmtDate(o.since)],
      ["TODAY", home.todayNote ? (home.today || 0) + " (" + home.todayNote + ")" : null],
      ["TOTAL", home.totalNote ? (home.total || 0) + " (" + home.totalNote + ")" : null]];
    var dl = h("dl", { class: "profile-card" });
    rows.forEach(function (r) {
      if (!r[1]) return;
      dl.appendChild(h("dt", { text: r[0] }));
      dl.appendChild(h("dd", { text: r[1] }));
    });
    if (o.link) {
      dl.appendChild(h("dt", { text: "인스타그램" }));
      dl.appendChild(h("dd", null, [link(o.link, "바로가기")]));
    }
    c.appendChild(dl);
    if (o.intro) {
      c.appendChild(secTitle("소개", "ABOUT"));
      c.appendChild(h("p", { class: "entry", style: "white-space:pre-line;line-height:1.7", text: o.intro }));
    }
    var ints = list(cfg.interests);
    if (ints.length) {
      c.appendChild(secTitle("관심사", "INTERESTS"));
      c.appendChild(h("div", { class: "interests" }, ints.map(function (t) { return h("span", { text: t }); })));
    }
  };

  /* 다이어리 */
  views.diary = function (c, opts) {
    var entries = list(cfg.diary).slice().sort(byDateDesc);
    c.appendChild(secTitle("다이어리", "DIARY", entries.length + "개"));
    if (!entries.length) { c.appendChild(h("p", { class: "empty", text: "아직 다이어리가 없어요." })); return; }

    var sel = opts.date || null;
    var base = (sel || entries[0].date).slice(0, 7); // YYYY-MM
    var state = { y: +base.slice(0, 4), m: +base.slice(5, 7), sel: sel };

    var wrap = h("div", { class: "diary" });
    var cal = h("div", { class: "calendar" });
    var list_ = h("div", { class: "entries" });
    wrap.appendChild(cal); wrap.appendChild(list_);
    c.appendChild(wrap);

    function key(y, m, d) {
      return y + "-" + String(m).padStart(2, "0") + (d ? "-" + String(d).padStart(2, "0") : "");
    }

    function draw() {
      var ym = key(state.y, state.m);
      var days = {};
      entries.forEach(function (e) { if ((e.date || "").slice(0, 7) === ym) days[+e.date.slice(8, 10)] = true; });

      cal.innerHTML = "";
      cal.appendChild(h("div", { class: "cal-head" }, [
        h("button", { text: "◀", "aria-label": "이전 달", onclick: function () { move(-1); } }),
        h("b", { text: state.y + "." + String(state.m).padStart(2, "0") }),
        h("button", { text: "▶", "aria-label": "다음 달", onclick: function () { move(1); } })
      ]));
      var grid = h("div", { class: "cal-grid" });
      "일월화수목금토".split("").forEach(function (d) { grid.appendChild(h("span", { class: "wd", text: d })); });
      var first = new Date(state.y, state.m - 1, 1).getDay();
      var last = new Date(state.y, state.m, 0).getDate();
      for (var i = 0; i < first; i++) grid.appendChild(h("span"));
      for (var d = 1; d <= last; d++) {
        (function (d) {
          var k = key(state.y, state.m, d);
          grid.appendChild(h("span", {
            text: String(d),
            class: [days[d] ? "has" : "", state.sel === k ? "sel" : ""].join(" ").trim() || null,
            onclick: days[d] ? function () { state.sel = state.sel === k ? null : k; draw(); } : null
          }));
        })(d);
      }
      cal.appendChild(grid);
      cal.appendChild(h("p", { class: "note", text: "색칠된 날을 누르면 그날 글만 보여요." }));

      list_.innerHTML = "";
      var shown = entries.filter(function (e) {
        return state.sel ? e.date === state.sel : (e.date || "").slice(0, 7) === ym;
      });
      if (!shown.length) list_.appendChild(h("p", { class: "empty", text: "이 달에는 글이 없어요." }));
      shown.forEach(function (e) {
        list_.appendChild(h("div", { class: "entry" }, [
          h("div", { class: "date", text: fmtDate(e.date) }),
          h("p", { text: e.text || "" }),
          link(e.link, "원글 보기")
        ]));
      });
    }

    function move(n) {
      state.m += n;
      if (state.m < 1) { state.m = 12; state.y--; }
      if (state.m > 12) { state.m = 1; state.y++; }
      state.sel = null;
      draw();
    }
    draw();
  };

  /* 사진첩 */
  var photoFilter = "전체";
  views.photos = function (c) {
    var photos = list(cfg.photos);
    c.appendChild(secTitle("사진첩", "PHOTO", photos.length + "장"));
    if (!photos.length) { c.appendChild(h("p", { class: "empty", text: "아직 사진이 없어요." })); return; }

    var folders = ["전체"];
    photos.forEach(function (p) { if (p.folder && folders.indexOf(p.folder) < 0) folders.push(p.folder); });
    if (folders.indexOf(photoFilter) < 0) photoFilter = "전체";

    c.appendChild(h("div", { class: "folders" }, folders.map(function (f) {
      return h("button", { class: f === photoFilter ? "on" : null, text: f,
        onclick: function () { photoFilter = f; show("photos"); } });
    })));

    var grid = h("div", { class: "grid" });
    photos.forEach(function (p, i) {
      if (photoFilter !== "전체" && p.folder !== photoFilter) return;
      var src = safeUrl(p.src);
      grid.appendChild(h("div", { class: "thumb", onclick: function () { openLightbox(i); } }, [
        src ? h("img", { src: src, alt: p.caption || "사진", loading: "lazy" }) : null,
        h("div", { class: "cap", text: p.caption || "" }),
        h("div", { class: "d", text: fmtDate(p.date) })
      ]));
    });
    c.appendChild(grid);
  };

  /* 방명록: AI가 게시물을 보고 쓴 한 줄 감상 (실제 방문자 글이 아님을 밝힌다) */
  var FACE = "data:image/svg+xml," + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 11 11" shape-rendering="crispEdges">' +
    '<rect x="5" y="0" width="1" height="2" fill="#555"/><rect x="2" y="2" width="7" height="6" fill="#cfd8de"/>' +
    '<rect x="3" y="4" width="2" height="2" fill="#2a8fbd"/><rect x="6" y="4" width="2" height="2" fill="#2a8fbd"/>' +
    '<rect x="4" y="7" width="3" height="1" fill="#555"/><rect x="3" y="8" width="5" height="2" fill="#9aa6ad"/></svg>');

  views.guestbook = function (c) {
    var gb = list(cfg.guestbook).slice().sort(byDateDesc);
    c.appendChild(secTitle("방명록", "GUESTBOOK", gb.length + "개"));
    c.appendChild(h("p", { class: "note", text: "AI가 게시물을 보고 쓴 한 줄 감상이에요. 실제 방문자가 남긴 글이 아니에요." }));
    if (!gb.length) { c.appendChild(h("p", { class: "empty", text: "아직 감상이 없어요." })); return; }
    gb.forEach(function (g, i) {
      c.appendChild(h("div", { class: "gb" }, [
        h("div", { class: "gb-head" }, [
          h("span", { class: "no", text: "No." + (gb.length - i) }),
          h("span", { class: "ai", text: "AI 감상" }),
          h("span", { class: "date", text: fmtDate(g.date) }),
          link(g.link, "원글 보기")
        ]),
        h("div", { class: "gb-body" }, [
          h("img", { class: "gb-face", src: FACE, alt: "" }),
          h("p", { text: g.text || "" })
        ])
      ]));
    });
    c.appendChild(h("p", { class: "note", text: "하고 싶은 말은 인스타그램 원글에 댓글로 남겨 주세요." }));
  };

  /* 쥬크박스
     jukebox.tasteList: 인스타 릴스 음악·캡션·스레드에서 모은 취향 목록 (재생 없음)
     jukebox.chiptunes: 코드로 연주하는 칩튠 (취향 목록이 없거나 적을 때 쓰는 마지막 수단) */
  function jukebox() {
    var j = cfg.jukebox && !Array.isArray(cfg.jukebox) ? cfg.jukebox : {};
    return { taste: list(j.tasteList), tunes: list(j.chiptunes) };
  }
  var SOURCE = { reel: "릴스", caption: "캡션", threads: "스레드" };

  views.jukebox = function (c) {
    var jb = jukebox();
    c.appendChild(secTitle("쥬크박스", "JUKEBOX"));
    if (!jb.taste.length && !jb.tunes.length) {
      c.appendChild(h("p", { class: "empty", text: "아직 쥬크박스가 비어 있어요." }));
      return;
    }

    if (jb.taste.length) {
      c.appendChild(h("div", { class: "sub-title", text: "요즘 듣는 노래 (" + jb.taste.length + "곡)" }));
      var table = h("table", { class: "tracks" }, [
        h("tr", null, [h("th", { text: "번호" }), h("th", { text: "곡명" }), h("th", { text: "아티스트" }), h("th", { text: "출처" })])
      ]);
      jb.taste.forEach(function (t, i) {
        table.appendChild(h("tr", null, [
          h("td", { text: String(i + 1) }),
          h("td", { text: t.title || "" }),
          h("td", { text: t.artist || "" }),
          h("td", null, [h("span", { class: "src", text: SOURCE[t.source] || t.source || "" })])
        ]));
      });
      c.appendChild(table);
    }

    if (jb.tunes.length) {
      c.appendChild(h("div", { class: "sub-title", text: "이 방의 칩튠 (" + jb.tunes.length + "곡)" }));
      var tl = h("table", { class: "tracks" }, [
        h("tr", null, [h("th", { text: "번호" }), h("th", { text: "곡명" }), h("th", { text: "분위기" }), h("th", { text: "듣기" })])
      ]);
      jb.tunes.forEach(function (t, i) {
        var on = bgm.isPlaying() && bgm.index === i;
        tl.appendChild(h("tr", { class: on ? "on" : null }, [
          h("td", { text: on ? "♪" : String(i + 1) }),
          h("td", { text: t.title || "" }),
          h("td", { text: t.mood || "" }),
          h("td", null, [h("button", { text: on ? "❚❚" : "▶", "aria-label": on ? "멈춤" : "재생",
            onclick: function () { if (on) bgm.stop(); else bgm.play(i); } })])
        ]));
      });
      c.appendChild(tl);
      c.appendChild(h("p", { class: "note", text: "칩튠은 음원 파일 없이 브라우저가 직접 연주해요." }));
    }
  };

  /* ───────── BGM 한 줄 (칩튠 재생) ───────── */

  var bgm = {
    index: 0,
    init: function () {
      if (!jukebox().tunes.length) return;
      $("bgm").hidden = false;
      document.body.classList.add("has-bgm");
      this.label();
      var self = this;
      $("bgm-play").onclick = function () { if (self.isPlaying()) self.stop(); else self.play(self.index); };
      $("bgm-prev").onclick = function () { self.step(-1); };
      $("bgm-next").onclick = function () { self.step(1); };
    },
    isPlaying: function () { return !!window.Chiptune.current(); },
    label: function () {
      var t = jukebox().tunes[this.index] || {};
      $("bgm-title").textContent = t.title || "";
      $("bgm-play").textContent = this.isPlaying() ? "❚❚" : "▶";
      $("bgm-play").setAttribute("aria-label", this.isPlaying() ? "멈춤" : "재생");
    },
    refresh: function () {
      this.label();
      if (current === "jukebox") show("jukebox", { keepScroll: true });
    },
    step: function (n) {
      var len = jukebox().tunes.length;
      this.index = (this.index + n + len) % len;
      if (this.isPlaying()) this.play(this.index); else this.refresh();
    },
    play: function (i) {
      this.index = i;
      window.Chiptune.play(jukebox().tunes[i]);
      this.refresh();
    },
    stop: function () {
      window.Chiptune.stop();
      this.refresh();
    }
  };

  /* ───────── 사진 크게 보기 ───────── */

  var lbIndex = 0;
  function openLightbox(i) {
    var photos = list(cfg.photos);
    if (!photos.length) return;
    lbIndex = (i + photos.length) % photos.length;
    var p = photos[lbIndex];
    $("lb-img").src = safeUrl(p.src) || "";
    $("lb-img").alt = p.caption || "사진";
    $("lb-caption").textContent = fmtDate(p.date) + "  " + (p.caption || "");
    var u = safeUrl(p.link);
    $("lb-link").hidden = !u;
    if (u) $("lb-link").href = u;
    $("lightbox").hidden = false;
  }
  function closeLightbox() { $("lightbox").hidden = true; }

  function bindLightbox() {
    $("lb-prev").onclick = function () { openLightbox(lbIndex - 1); };
    $("lb-next").onclick = function () { openLightbox(lbIndex + 1); };
    $("lb-close").onclick = closeLightbox;
    $("lightbox").addEventListener("click", function (e) { if (e.target === $("lightbox")) closeLightbox(); });
    document.addEventListener("keydown", function (e) {
      if ($("lightbox").hidden) return;
      if (e.key === "Escape") closeLightbox();
      if (e.key === "ArrowLeft") openLightbox(lbIndex - 1);
      if (e.key === "ArrowRight") openLightbox(lbIndex + 1);
    });
  }

  /* ───────── 화면 크기 맞추기 ───────── */

  // 폰 세로 화면: 왼쪽 프로필을 위로 올린 한 줄 배치 (CSS의 body.mobile)
  // 그 밖의 화면: 840×600 무대를 화면 폭에 맞춰 통째로 축소
  var STAGE_W = 840, STAGE_H = 600;
  var mobileQuery = window.matchMedia("(max-width: 699px) and (orientation: portrait)");

  function fit() {
    var stage = $("stage"), vp = $("viewport");
    var mobile = mobileQuery.matches;
    var changed = document.body.classList.contains("mobile") !== mobile;
    document.body.classList.toggle("mobile", mobile);
    if (mobile) {
      stage.style.transform = "";
      stage.style.marginLeft = "";
      vp.style.height = "";
    } else {
      var s = Math.min(1, window.innerWidth / STAGE_W);
      stage.style.transform = s < 1 ? "scale(" + s + ")" : "";
      stage.style.marginLeft = s < 1 ? "0" : "auto";
      vp.style.height = Math.ceil(STAGE_H * s) + "px";
    }
    // 배치가 바뀌면 방 크기도 바뀌므로 지금 탭을 다시 그린다
    if (changed && cfg) show(current, { keepScroll: true });
  }


  /* ───────── 나도 만들기 ───────── */

  var MAKE_OWN_TEXT = "내 미니홈 만들어줘\nhttps://github.com/w1stspeed/minihome-for-llm";

  function bindMakeOwn() {
    var btn = $("make-own"), help = $("make-own-help");
    btn.addEventListener("click", function () {
      function done(ok) {
        help.hidden = false;
        help.textContent = ok
          ? "복사했어요. 쓰고 있는 AI(Muse 등)에게 붙여넣어 보세요."
          : "아래 두 줄을 복사해서 쓰고 있는 AI(Muse 등)에게 붙여넣어 보세요.\n\n" + MAKE_OWN_TEXT;
      }
      if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(MAKE_OWN_TEXT).then(function () { done(true); }, function () { done(false); });
      } else {
        done(false);
      }
    });
  }


  /* ───────── 시작 ───────── */

  async function start() {
    fit();
    window.addEventListener("resize", fit);
    var homes = await loadHomes();
    try {
      // homes.json이 있으면 목록 첫 미니홈이 기본 주소에서 열린다
      cfg = checkConfig(await loadConfig(homes.length ? homes[0].config : null));
    } catch (e) {
      showLoadError(e);
      return;
    }
    renderFrame();
    renderHomes(homes);
    showWarnings();
    bindLightbox();
    bgm.init();
    [].forEach.call($("tabs").children, function (b) {
      b.addEventListener("click", function () { show(b.dataset.tab); });
    });
    bindMakeOwn();
    await prepareDotmi();
    show((location.hash || "#home").slice(1));
    // 주소의 #탭이름이 바뀌면 (뒤로 가기, 링크 공유) 그 탭을 보여준다
    window.addEventListener("hashchange", function () {
      var tab = (location.hash || "#home").slice(1);
      if (tab !== current) show(tab);
    });
  }

  start();
})();
