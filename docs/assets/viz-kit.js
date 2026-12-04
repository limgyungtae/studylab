/* 공정안전 스터디랩 — shared kit for animation modules.
 * Modules in assets/anims/*.js call Viz.register({...}) and receive Viz.kit in mount().
 * The same modules also run inside the claude.ai library artifact, which provides an identical kit.
 */
(() => {
  "use strict";

  const CATS = [
    { code: "PSM", name: "공정안전관리" },
    { code: "RA", name: "위험성평가" },
    { code: "FE", name: "화재·폭발" },
    { code: "EX", name: "방폭·정전기" },
    { code: "RX", name: "반응·물질 위험" },
    { code: "EQ", name: "화학설비·안전장치" },
    { code: "DS", name: "누출·확산·피해예측" },
    { code: "SM", name: "안전관리·인간공학" },
    { code: "LAW", name: "안전 법령" },
    { code: "CASE", name: "사고사례" },
    { code: "BIZ", name: "기업진단·지도" },
  ];
  const catName = (code) => (CATS.find((c) => c.code === code) || { name: "기타" }).name;

  function h(tag, props, ...kids) {
    const el = document.createElement(tag);
    if (props) {
      for (const [k, v] of Object.entries(props)) {
        if (v == null || v === false) continue;
        if (k === "class") el.className = v;
        else if (k === "style") el.style.cssText = v;
        else if (k.startsWith("on") && typeof v === "function") el.addEventListener(k.slice(2), v);
        else el.setAttribute(k, v === true ? "" : String(v));
      }
    }
    for (const kid of kids.flat()) {
      if (kid == null || kid === false) continue;
      el.append(kid instanceof Node ? kid : String(kid));
    }
    return el;
  }
  const SVGNS = "http://www.w3.org/2000/svg";
  function s(tag, attrs, text) {
    const el = document.createElementNS(SVGNS, tag);
    if (attrs) for (const [k, v] of Object.entries(attrs)) if (v != null) el.setAttribute(k, String(v));
    if (text != null) el.textContent = text;
    return el;
  }
  const TOKEN_NAMES = ["paper", "grid", "wash", "ink", "ink-2", "muted", "line", "line-2", "gas-fuel", "gas-o2", "gas-n2", "water", "danger", "danger-fill", "ok", "warn", "pipe", "steel", "steel-2", "focus"];
  function tokens() {
    const cs = getComputedStyle(document.documentElement);
    const out = {};
    for (const n of TOKEN_NAMES) out[n] = cs.getPropertyValue("--" + n).trim();
    out.font = cs.getPropertyValue("--font").trim();
    out.mono = cs.getPropertyValue("--mono").trim();
    return out;
  }
  const reduceMotion = () => { try { return matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (_) { return false; } };

  const ICON = {
    play: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2.5v11l9-5.5z"/></svg>',
    pause: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 2.5h3v11h-3zM9.5 2.5h3v11h-3z"/></svg>',
    prev: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 2.5h2v11H3zM14 2.5v11L6 8z"/></svg>',
    next: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M11 2.5h2v11h-2zM2 2.5v11L10 8z"/></svg>',
    restart: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 2.5a5.5 5.5 0 1 1-5.2 3.7l1.9.6A3.5 3.5 0 1 0 8 4.5V7L4 3.5 8 0z"/></svg>',
  };
  function iconBtn(name, label, cls) {
    const b = h("button", { type: "button", class: "ib" + (cls ? " " + cls : ""), "aria-label": label, title: label });
    b.innerHTML = ICON[name];
    return b;
  }

  /* Player: steps [{title, body, dur}] + onFrame(stepIndex, progress 0..1, simDt). */
  function createPlayer(host, opts) {
    let steps = opts.steps;
    let i = 0, t = 0, playing = false, speed = 1, raf = 0, last = 0, dead = false;
    const bRestart = iconBtn("restart", "처음부터");
    const bPrev = iconBtn("prev", "이전 단계");
    const bPlay = iconBtn("play", "재생", "play");
    const bNext = iconBtn("next", "다음 단계");
    const pos = h("span", { class: "pos" });
    const spd = h("div", { class: "spd", role: "group", "aria-label": "재생 속도" });
    for (const v of [0.5, 1, 2]) {
      spd.append(h("button", { type: "button", "data-v": v, "aria-pressed": String(v === 1), onclick: () => { speed = v; for (const b of spd.children) b.setAttribute("aria-pressed", String(Number(b.dataset.v) === v)); } }, v + "×"));
    }
    const track = h("div", { class: "track", role: "group", "aria-label": "단계" });
    const k = h("div", { class: "narr-k" });
    const title = h("h3", { class: "narr-t" });
    const body = h("p", { class: "narr-b" });
    const box = h("div", { class: "player" },
      h("div", { class: "ctrl" }, bRestart, bPrev, bPlay, bNext, pos, spd),
      track,
      h("div", { "aria-live": "polite" }, k, title, body));
    host.append(box);

    function buildTrack() {
      track.replaceChildren();
      steps.forEach((st, idx) => {
        track.append(h("button", { type: "button", "aria-label": `${idx + 1}단계: ${st.title}`, title: `${idx + 1}. ${st.title}`, onclick: () => goto(idx) }, h("i")));
      });
    }
    function paintTrack() {
      const kids = track.children;
      for (let n = 0; n < kids.length; n++) {
        const fill = n < i ? 1 : n > i ? 0 : Math.min(1, t / steps[i].dur);
        kids[n].firstChild.style.width = (fill * 100).toFixed(1) + "%";
        kids[n].setAttribute("aria-current", n === i ? "step" : "false");
      }
    }
    function paintText() {
      const st = steps[i];
      k.textContent = `단계 ${i + 1} / ${steps.length}`;
      title.textContent = st.title;
      body.textContent = typeof st.body === "function" ? st.body() : st.body;
      pos.textContent = `${i + 1}/${steps.length}`;
    }
    function setPlaying(v) {
      playing = v;
      bPlay.innerHTML = playing ? ICON.pause : ICON.play;
      bPlay.setAttribute("aria-label", playing ? "일시정지" : "재생");
      bPlay.title = playing ? "일시정지" : "재생";
      if (playing && i === steps.length - 1 && t >= steps[i].dur) { i = 0; t = 0; paintText(); if (opts.onJump) opts.onJump(i); }
    }
    function goto(idx) {
      i = Math.max(0, Math.min(steps.length - 1, idx));
      t = 0;
      paintText();
      paintTrack();
      if (opts.onJump) opts.onJump(i);
    }
    function frame(ts) {
      if (dead) return;
      const dt = last ? Math.min(0.05, (ts - last) / 1000) : 0;
      last = ts;
      let sim = 0;
      if (playing && !document.hidden) {
        sim = dt * speed;
        t += sim;
        if (t >= steps[i].dur) {
          if (i < steps.length - 1) { i++; t = 0; paintText(); }
          else { t = steps[i].dur; setPlaying(false); }
        }
      }
      paintTrack();
      opts.onFrame(i, Math.min(1, t / steps[i].dur), sim);
      raf = requestAnimationFrame(frame);
    }
    bPlay.addEventListener("click", () => setPlaying(!playing));
    bPrev.addEventListener("click", () => goto(t > 0.6 ? i : i - 1));
    bNext.addEventListener("click", () => goto(i + 1));
    bRestart.addEventListener("click", () => { goto(0); setPlaying(true); });

    buildTrack();
    paintText();
    raf = requestAnimationFrame(frame);
    return {
      setSteps(next) { steps = next; i = 0; t = 0; buildTrack(); paintText(); if (opts.onJump) opts.onJump(0); },
      play() { setPlaying(true); },
      pause() { setPlaying(false); },
      goto,
      get index() { return i; },
      destroy() { dead = true; cancelAnimationFrame(raf); box.remove(); },
    };
  }

  const registry = new Map();
  window.Viz = {
    register(def) {
      if (!def || !def.id || typeof def.mount !== "function") return;
      registry.set(def.id, def);
    },
    list() {
      return [...registry.values()].sort((a, b) => String(b.added || "").localeCompare(String(a.added || "")) || a.title.localeCompare(b.title, "ko"));
    },
    get(id) { return registry.get(id) || null; },
    CATS,
    kit: { h, s, tokens, createPlayer, reduceMotion, catName },
  };

  /* Card used on the home page and the visualization index. */
  window.Viz.card = function card(d, href) {
    const poster = h("span", { class: "poster", "aria-hidden": "true" });
    if (typeof d.poster === "function") {
      const cv = h("canvas", { width: "640", height: "360" });
      poster.append(cv);
      try { d.poster(cv.getContext("2d"), 640, 360, tokens()); } catch (_) { /* decorative */ }
    }
    return h("a", { class: "card", href },
      poster,
      h("span", { class: "body" },
        h("span", { class: "meta" }, h("span", { class: "tag" }, d.category), catName(d.category),
          d.reviewed === false ? h("span", { class: "chip-review", title: "자동으로 만들어져 아직 내용 검토 전입니다" }, "검토 전") : null,
          d.added ? h("span", { class: "mono", style: "margin-left:auto" }, d.added) : null),
        h("span", { class: "card-t" }, d.title),
        h("span", { class: "card-p" }, d.summary || ""),
        d.tags && d.tags.length ? h("span", { class: "tags" }, d.tags.map((t) => "#" + t).join("  ")) : null));
  };

  const fireTheme = () => window.dispatchEvent(new Event("viz-theme"));
  try { matchMedia("(prefers-color-scheme: dark)").addEventListener("change", fireTheme); } catch (_) { /* ignore */ }
})();
