/* 탱크로리 하역 중 정전기 폭발 — EX · 방폭·정전기
 * Two runs on one stage: the accident (paint-side clamp, open-hatch splash filling)
 * and the correct procedure (bonded, closed bottom filling, slow start, relaxation wait).
 * Numbers are illustrative: tank truck C = 1000 pF, spark energy E = ½CV²,
 * hydrocarbon vapour MIE ≈ 0.2 mJ, gasoline flammable range ≈ 1.4–7.6 vol%.
 */
(() => {
  "use strict";
  const V = window.Viz;
  if (!V) return;

  const C_TRUCK = 1000e-12;
  const MIE = 0.2;
  const energy = (kV) => 0.5 * C_TRUCK * Math.pow(kV * 1000, 2) * 1000; // mJ
  const ease = (p) => (p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2);
  const lerp = (a, b, p) => a + (b - a) * p;
  const c01 = (p) => Math.max(0, Math.min(1, p));
  const with_ = (s, patch) => Object.assign({}, s, patch);
  function fmtE(e) {
    if (e < 0.005) return "0 mJ";
    if (e < 1) return e.toFixed(2) + " mJ";
    if (e < 100) return e.toFixed(1) + " mJ";
    return Math.round(e) + " mJ";
  }

  /* ---------- Scripts ---------- */
  const BAD0 = { mode: "bad", v: 0, vt: 0, vl: 0, level: 0.03, bonded: false, hatchOpen: true, hose: "top", hoseOn: true, spark: 0, boom: 0, monitor: "none" };
  const GOOD0 = { mode: "good", v: 0, vt: 0, vl: 0, level: 0.02, bonded: true, hatchOpen: false, hose: "bottom", hoseOn: true, spark: 0, boom: 0, monitor: "green" };

  function stepsFor(mode) {
    if (mode === "bad") {
      return [
        { title: "하역 준비", dur: 5, model: () => with_(BAD0, {}),
          body: "탱크로리가 휘발유를 하역하려고 합니다. 접지 클립을 물렸지만 도장(페인트)된 면에 물려 전기적으로는 끊긴 상태입니다. 고무 타이어 때문에 차체는 대지와 절연돼 있습니다. 저장탱크는 거의 비어 있어 상부 공간의 휘발유 증기가 연소범위(약 1.4~7.6%) 안에 있습니다." },
        { title: "맨홀 개방 · 고속 낙하 주입", dur: 5.5, model: (p) => with_(BAD0, { v: lerp(0, 5, ease(c01(p * 2))), vt: lerp(0, 8, p), vl: lerp(0, 5, p), level: lerp(0.03, 0.1, p) }),
          body: "지붕 맨홀을 열고 호스 노즐을 넣어 빠른 유속(약 5 m/s)으로 주입합니다. 휘발유가 호스 안을 빠르게 흐르며 마찰로 전하가 분리됩니다(유동대전). 액체는 (+)전하를 싣고 탱크로 들어가고, 절연된 호스와 차체에는 (−)전하가 남습니다. 노즐 끝이 액면 위에 있어 휘발유가 떨어지며 튀고, 대전과 증기 발생이 더 커집니다." },
        { title: "전하 축적", dur: 5, model: (p) => with_(BAD0, { v: 5, vt: lerp(8, 18, p), vl: lerp(5, 12, p), level: lerp(0.1, 0.17, p) }),
          body: "접지가 안 된 차체에는 전하가 빠져나갈 길이 없어 전위가 계속 올라갑니다. 휘발유는 전도도가 낮은 액체라 탱크 안 액면의 전하도 잘 빠지지 않습니다. 탱크로리 전위가 18 kV에 이르렀습니다(예시값)." },
        { title: "불꽃 방전", dur: 4.5, model: (p) => with_(BAD0, {
            v: 5, vl: 12, level: lerp(0.17, 0.19, p),
            vt: p < 0.45 ? 18 : lerp(18, 1, ease(c01((p - 0.45) / 0.3))),
            spark: p > 0.32 && p < 0.58 ? 1 : 0,
            boom: p > 0.55 ? lerp(0, 0.12, (p - 0.55) / 0.45) : 0 }),
          body: `대전된 노즐이 맨홀 테두리(접지된 탱크)에 닿을 듯 가까워지는 순간, 틈에서 불꽃 방전이 일어납니다. 방전 에너지 E = ½CV² = ½ × 1000 pF × (18 kV)² ≈ ${Math.round(energy(18))} mJ로, 휘발유 증기 최소착화에너지(약 0.2 mJ)의 수백 배입니다.` },
        { title: "착화 · 폭발", dur: 5, model: (p) => with_(BAD0, { v: lerp(5, 0, c01(p * 3)), vt: lerp(1, 0, p), vl: lerp(12, 0, p), level: 0.19, boom: lerp(0.12, 1, ease(p)) }),
          body: "불꽃이 맨홀 주변의 증기-공기 혼합물에 착화하고, 화염이 탱크 상부 공간으로 퍼지며 압력이 올라갑니다. 지붕과 측판의 이음부가 찢어지며 지붕이 날아가고 화염이 분출합니다. 저장탱크는 이 이음부를 일부러 약하게 만들어, 폭발 때 바닥 쪽이 아니라 지붕이 먼저 터지게 합니다." },
        { title: "사고 원인 정리", dur: 6, model: () => with_(BAD0, { level: 0.19, boom: 1 }),
          body: "정전기 화재·폭발은 네 조건이 동시에 맞을 때 일어납니다. ① 전하 발생(고유속, 낙하 주입) ② 전하 축적(접지 불량, 저전도성 액체) ③ 방전 에너지가 최소착화에너지 이상 ④ 방전 장소에 연소범위의 혼합기. 하나만 끊어도 사고는 나지 않습니다. 위쪽 '올바른 하역'에서 어떻게 끊는지 보세요." },
      ];
    }
    return [
      { title: "접지·본딩 연결", dur: 5.5, model: () => with_(GOOD0, {}),
        body: "하역 전에 접지 클립을 탱크로리의 도장되지 않은 전용 접지 단자에 연결하고, 접지 감시장치의 녹색 등으로 연결을 확인합니다. 연결이 안 되면 펌프가 돌지 않도록 연동(인터록)합니다. 호스는 맨홀이 아니라 저장탱크 하부의 고정 주입 배관에 밀폐 결합합니다." },
      { title: "초기 저속 주입", dur: 5, model: (p) => with_(GOOD0, { v: lerp(0, 1, ease(c01(p * 2))), vl: lerp(0, 0.3, p), level: lerp(0.02, 0.07, p) }),
        body: "주입구가 액체에 잠길 때까지 유속을 1 m/s 이하로 낮춥니다. 유속이 빠를수록 대전량이 크게 늘기 때문입니다. 차체에 생긴 (−)전하는 접지선을 따라 곧바로 대지로 빠져나가 차체 전위가 0에 머뭅니다." },
      { title: "정상 유속 주입", dur: 5.5, model: (p) => with_(GOOD0, { v: lerp(1, 4, ease(c01(p * 1.5))), vl: lerp(0.3, 0.8, p), level: lerp(0.07, 0.3, p) }),
        body: "주입구가 잠긴 뒤 정해진 유속까지 올립니다. 아래에서 잠긴 채 들어가므로 튀김이나 분무가 없습니다. 액체에 실린 전하는 접지된 탱크 벽을 통해 서서히 빠져나갑니다." },
      { title: "완화시간 대기", dur: 5, model: (p) => with_(GOOD0, { v: lerp(4, 0, ease(c01(p * 2))), vl: 0.8 * Math.exp(-4 * p), level: 0.3 }),
        body: "하역을 마친 뒤 곧바로 검척봉이나 샘플러를 넣지 않습니다. 액면의 전하가 빠질 때까지 기다립니다. 완화시간 τ = ε/σ로, 휘발유처럼 전도도가 낮은 액체는 수 초에서 수십 초가 걸립니다." },
      { title: "분리 순서", dur: 5, model: (p) => with_(GOOD0, { vl: 0.8 * Math.exp(-4), level: 0.3, hoseOn: p < 0.4, bonded: p < 0.75, monitor: p < 0.75 ? "green" : "off" }),
        body: "호스를 먼저 분리하고 접지는 맨 마지막에 해제합니다. 접지는 '가장 먼저 연결하고, 가장 나중에 해제'가 원칙입니다." },
      { title: "대책 정리", dur: 6, model: () => with_(GOOD0, { level: 0.3, hoseOn: false, bonded: false, monitor: "off" }),
        body: "접지·본딩으로 ② 축적을, 저속·잠긴 주입으로 ① 발생을, 완화시간 대기로 ③ 방전을, 밀폐 하역으로 ④ 혼합기 노출을 끊었습니다. 아래 표에 대책별로 어떤 조건을 끊는지 정리했습니다." },
    ];
  }
  const MODES = {
    bad: { label: "사고 재현", sub: "접지 불량 · 맨홀 낙하 주입" },
    good: { label: "올바른 하역", sub: "접지·본딩 · 하부 밀폐 주입" },
  };

  const MEASURES = [
    ["접지·본딩 (정전기용 접지 10⁶ Ω 이하), 접지 감시·인터록", "② 축적", "차체·호스·배관에 쌓이는 전하를 대지로 흘려보냅니다."],
    ["주입 초기 유속 1 m/s 이하, 이후에도 정해진 유속 이하", "① 발생", "유속이 빠를수록 유동대전으로 생기는 전하가 크게 늘어납니다."],
    ["하부 주입 또는 바닥까지 내린 주입관 (낙하 주입 금지)", "① 발생 · ④ 혼합기", "튀김과 분무로 생기는 전하와 증기 발생을 줄입니다."],
    ["필터 하류에 완화시간(약 30초) 확보", "① 발생", "필터에서 크게 생긴 전하가 탱크에 들어가기 전에 빠지게 합니다."],
    ["하역 후 완화시간이 지난 뒤 검척·샘플링", "③ 방전", "액면에 남은 전하가 금속 기구로 방전하지 않게 합니다."],
    ["대전방지 작업복·정전화, 작업 전 인체 제전", "③ 방전", "사람 몸(약 100~200 pF)에서 일어나는 방전을 막습니다."],
    ["밀폐 하역, 증기 회수, 필요하면 불활성화", "④ 혼합기", "방전이 일어날 수 있는 곳에 연소범위 혼합기가 생기지 않게 합니다."],
    ["대전방지제(전도성 첨가제)", "② 축적", "액체 전도도를 높여 완화시간을 줄입니다."],
  ];

  /* ---------- Scene geometry (logical 640 × 420) ---------- */
  const W = 640, H = 420, GY = 362;
  const TK = { L: 400, R: 600, top: 150, bot: 360, apex: 118, cx: 500 };
  const roofY = (x) => TK.top - (1 - Math.min(1, Math.abs(x - TK.cx) / ((TK.R - TK.L) / 2))) * (TK.top - TK.apex);
  const HATCH_X = 440;
  const HOSE_TOP = [[300, 318], [336, 334], [366, 326], [378, 296], [378, 126], [390, 106], [420, 98], [440, 104], [440, 192]];
  const HOSE_BOT = [[300, 318], [328, 336], [356, 342], [384, 342], [400, 342]];
  const INLET = [[400, 342], [418, 342], [418, 352]];
  const POST = { x: 332, top: 288 };
  const CLAMP_BAD = { x: 272, y: 334 };
  const CLAMP_GOOD = { x: 292, y: 300 };
  const liqY = (level) => TK.bot - level * (TK.bot - TK.apex);

  function measure(pts) {
    const seg = [];
    let total = 0;
    for (let k = 1; k < pts.length; k++) {
      const d = Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]);
      seg.push(d);
      total += d;
    }
    return { pts, seg, total };
  }
  function pointAt(m, s) {
    let d = c01(s) * m.total;
    for (let k = 0; k < m.seg.length; k++) {
      if (d <= m.seg[k] || k === m.seg.length - 1) {
        const u = m.seg[k] ? Math.min(1, d / m.seg[k]) : 0;
        return [lerp(m.pts[k][0], m.pts[k + 1][0], u), lerp(m.pts[k][1], m.pts[k + 1][1], u)];
      }
      d -= m.seg[k];
    }
    return m.pts[m.pts.length - 1];
  }
  const HOSE_TOP_M = measure(HOSE_TOP);
  const HOSE_BOT_M = measure(HOSE_BOT.concat(INLET.slice(1)));

  function seeded(n, seed, fn) {
    let s = seed;
    const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    const out = [];
    for (let k = 0; k < n; k++) out.push(fn(r));
    return out;
  }
  const TRUCK_MINUS = seeded(40, 5, (r) => [96 + r() * 184, 258 + r() * 56]);
  const LIQ_PLUS = seeded(30, 9, (r) => [410 + r() * 180, r()]);

  /* ---------- CSS ---------- */
  const CSS = `
.se-modes { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px; margin-bottom: 14px; max-width: 560px; }
.se-modes button { text-align: left; border: 1px solid var(--line-2); background: var(--paper); border-radius: 8px; padding: 8px 10px; cursor: pointer; display: flex; flex-direction: column; gap: 1px; min-width: 0; }
.se-modes button:hover { border-color: var(--ink-2); }
.se-modes .l { font-weight: 700; font-size: 14px; }
.se-modes .s { font-size: 12px; color: var(--muted); }
.se-modes button[aria-pressed="true"] { background: var(--btn); color: var(--btn-ink); border-color: transparent; }
.se-modes button[aria-pressed="true"] .s { color: inherit; opacity: 0.75; }
.se-grid { display: grid; grid-template-columns: minmax(0, 1.55fr) minmax(0, 1fr); gap: 16px; align-items: start; }
@media (max-width: 960px) { .se-grid { grid-template-columns: minmax(0, 1fr); } }
.se-col { display: flex; flex-direction: column; gap: 12px; min-width: 0; }
.se-stage { border: 1px solid var(--line); border-radius: 10px; background: var(--paper); overflow: hidden; }
.se-canvas { display: block; width: 100%; }
.se-legend { display: flex; flex-wrap: wrap; gap: 4px 14px; padding: 8px 12px; border-top: 1px solid var(--line); font-size: 12px; color: var(--ink-2); }
.se-legend span { display: inline-flex; align-items: center; gap: 6px; }
.se-glyph { font-family: var(--mono); font-weight: 700; font-size: 14px; width: 12px; text-align: center; }
.se-panel { border: 1px solid var(--line); border-radius: 10px; background: var(--paper); padding: 12px 14px; }
.se-panel h3 { margin: 0; font-size: 14px; font-weight: 700; }
.se-sub { margin: 2px 0 8px; font-size: 12px; color: var(--muted); }
.se-conds { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 6px; }
.se-conds li { display: grid; grid-template-columns: 22px minmax(0, 1fr) auto; gap: 8px; align-items: center; font-size: 13px; }
.se-conds .no { font-family: var(--mono); font-weight: 600; color: var(--muted); }
.se-state { display: inline-flex; align-items: center; gap: 5px; font-size: 11.5px; font-weight: 600; padding: 2px 9px 2px 6px; border-radius: 999px; background: var(--wash); white-space: nowrap; }
.se-state b { display: inline-grid; place-items: center; width: 14px; height: 14px; border-radius: 50%; font-size: 9.5px; color: #ffffff; background: var(--muted); }
.se-state.bad b { background: var(--danger); }
.se-state.ok b { background: var(--ok); }
.se-state.warn b { background: var(--warn); color: #0b0b0b; }
.se-read { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; gap: 7px 10px; align-items: center; font-size: 13px; }
.se-read .k { color: var(--ink-2); }
.se-read .bar { position: relative; height: 6px; background: var(--wash); border-radius: 3px; }
.se-read .bar i { display: block; height: 100%; border-radius: 3px; }
.se-read .bar .mie { position: absolute; top: -4px; bottom: -4px; width: 2px; background: var(--ink); }
.se-read .v { font-family: var(--mono); font-variant-numeric: tabular-nums; text-align: right; min-width: 7.5em; }
.se-note { font-size: 12px; color: var(--muted); margin: 8px 0 0; }
.se-svg { display: block; width: 100%; height: auto; }
.se-svg .grid { stroke: var(--line); stroke-width: 1; }
.se-svg .axis { stroke: var(--line-2); stroke-width: 1; }
.se-svg .tick { fill: var(--muted); font-family: var(--mono); font-size: 10px; }
.se-svg .lab { fill: var(--ink-2); font-family: var(--font); font-size: 11px; }
.se-svg .area { fill: var(--danger-fill); }
.se-svg .line { stroke: var(--danger); stroke-width: 2; fill: none; stroke-linejoin: round; }
.se-svg .line.ok { stroke: var(--ok); }
.se-svg .dot { fill: var(--ink); stroke: var(--paper); stroke-width: 2; }
.se-svg .mark { stroke: var(--ink-2); stroke-dasharray: 3 3; }
.se-below { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; margin-top: 16px; }
@media (max-width: 760px) { .se-below { grid-template-columns: minmax(0, 1fr); } }
.se-card .f { font-family: var(--mono); font-size: 14px; margin: 8px 0 2px; }
.se-card .x { font-size: 13px; color: var(--ink-2); margin: 8px 0 0; }
.se-card .n { font-size: 12.5px; color: var(--muted); margin: 8px 0 0; }
.se-table-wrap { overflow-x: auto; margin-top: 16px; border: 1px solid var(--line); border-radius: 10px; background: var(--paper); }
.se-table { width: 100%; border-collapse: collapse; font-size: 13px; min-width: 640px; }
.se-table caption { text-align: left; padding: 12px 14px 6px; font-weight: 700; font-size: 14px; }
.se-table th, .se-table td { text-align: left; padding: 8px 14px; border-top: 1px solid var(--line); vertical-align: top; }
.se-table th { font-size: 12px; color: var(--muted); font-weight: 600; }
.se-table td:nth-child(2) { white-space: nowrap; font-family: var(--mono); font-size: 12px; }
`;

  /* ---------- Poster ---------- */
  function poster(c, w, h, T) {
    c.fillStyle = T.paper; c.fillRect(0, 0, w, h);
    c.strokeStyle = T.grid; c.lineWidth = 1;
    for (let x = 0; x <= w; x += 20) { c.beginPath(); c.moveTo(x + 0.5, 0); c.lineTo(x + 0.5, h); c.stroke(); }
    for (let y = 0; y <= h; y += 20) { c.beginPath(); c.moveTo(0, y + 0.5); c.lineTo(w, y + 0.5); c.stroke(); }
    c.fillStyle = T.wash; c.fillRect(0, 300, w, 60);
    c.fillStyle = T.steel; c.strokeStyle = T["ink-2"]; c.lineWidth = 3;
    c.beginPath(); c.moveTo(380, 300); c.lineTo(380, 140); c.lineTo(470, 110); c.lineTo(560, 140); c.lineTo(560, 300); c.closePath(); c.fill(); c.stroke();
    c.beginPath(); c.rect(60, 200, 200, 70); c.fill(); c.stroke();
    c.fillStyle = T["ink-2"];
    for (const x of [90, 170, 230]) { c.beginPath(); c.arc(x, 286, 14, 0, Math.PI * 2); c.fill(); }
    c.strokeStyle = T.pipe; c.lineWidth = 6; c.lineCap = "round";
    c.beginPath(); c.moveTo(262, 260); c.lineTo(350, 260); c.lineTo(350, 100); c.lineTo(410, 100); c.lineTo(410, 170); c.stroke();
    c.font = `700 22px ${T.mono}`; c.textAlign = "center"; c.textBaseline = "middle";
    c.fillStyle = T["gas-o2"];
    for (const [x, y] of [[100, 225], [140, 245], [190, 222], [230, 248], [120, 255]]) c.fillText("−", x, y);
    c.fillStyle = T.danger;
    for (const [x, y] of [[420, 270], [460, 262], [500, 274], [540, 266]]) c.fillText("+", x, y);
    c.save(); c.shadowColor = "rgba(255,220,120,0.9)"; c.shadowBlur = 16;
    c.strokeStyle = "#ffe27a"; c.lineWidth = 3;
    c.beginPath(); c.moveTo(414, 118); c.lineTo(424, 126); c.lineTo(418, 132); c.lineTo(432, 142); c.stroke();
    c.restore();
  }

  /* ---------- Mount ---------- */
  function mount(root, kit) {
    const { h, s } = kit;
    let T = kit.tokens();
    let mode = "bad";
    let steps = stepsFor(mode);
    let phase = 0;
    let hoseQ = [], cableQ = [], spawnAcc = 0, cableAcc = 0;
    let lastStep = -1, lastSig = "", lastKey = "";

    const seg = h("div", { class: "se-modes", role: "group", "aria-label": "장면 선택" });
    for (const k of ["bad", "good"]) {
      seg.append(h("button", { type: "button", "data-m": k, "aria-pressed": String(k === mode), onclick: () => setMode(k) },
        h("span", { class: "l" }, MODES[k].label), h("span", { class: "s" }, MODES[k].sub)));
    }
    const canvas = h("canvas", { class: "se-canvas", role: "img", "aria-label": "하역 장면" });
    const legend = h("div", { class: "se-legend" },
      h("span", null, h("span", { class: "se-glyph", style: "color:var(--danger)" }, "+"), "액체에 실린 전하"),
      h("span", null, h("span", { class: "se-glyph", style: "color:var(--gas-o2)" }, "−"), "차체·호스에 남은 전하"),
      h("span", null, h("i", { style: "width:12px;height:9px;border-radius:2px;display:inline-block;background:var(--gas-fuel);opacity:.5" }), "휘발유 · 증기"));
    const stage = h("div", { class: "se-stage" }, canvas, legend);
    const playerHost = h("div");

    /* Four conditions */
    const CONDS = ["전하 발생", "전하 축적", "방전 에너지 ≥ 최소착화에너지", "방전 장소에 연소범위 혼합기"];
    const condEls = [];
    const condList = h("ol", { class: "se-conds" });
    CONDS.forEach((name, k) => {
      const st = h("span", { class: "se-state" });
      condEls.push(st);
      condList.append(h("li", null, h("span", { class: "no" }, "①②③④"[k]), h("span", null, name), st));
    });
    const condPanel = h("section", { class: "se-panel", "aria-label": "정전기 화재·폭발 4조건" },
      h("h3", null, "정전기 화재·폭발 4조건"),
      h("p", { class: "se-sub" }, "네 조건이 모두 맞으면 착화합니다. 하나라도 차단하면 사고가 나지 않습니다."),
      condList);

    /* Readouts */
    const rows = {};
    const read = h("div", { class: "se-read" });
    function addRow(key, label, color, withMie) {
      const fill = h("i", { style: `background:${color};width:0%` });
      const bar = h("span", { class: "bar" }, fill);
      if (withMie) bar.append(h("span", { class: "mie", title: "최소착화에너지 0.2 mJ", style: `left:${(((Math.log10(MIE) + 2) / 5) * 100).toFixed(1)}%` }));
      const v = h("span", { class: "v" });
      read.append(h("span", { class: "k" }, label), bar, v);
      rows[key] = { fill, v };
    }
    addRow("v", "유속", "var(--ink-2)");
    addRow("vt", "차체 전위", "var(--gas-o2)");
    addRow("vl", "액면 전위", "var(--danger)");
    addRow("e", "방전 에너지", "var(--warn)", true);
    const groundChip = h("span", { class: "se-state" });
    const readPanel = h("section", { class: "se-panel", "aria-label": "측정값" },
      h("div", { style: "display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap" }, h("h3", null, "측정값"), groundChip),
      h("p", { class: "se-sub" }, "방전 에너지는 지금 차체가 방전한다면 낼 에너지입니다(C = 1000 pF). 막대의 검은 눈금이 최소착화에너지 0.2 mJ, 눈금은 로그 단위입니다."),
      read);

    /* Potential chart */
    const CW = 340, CH = 170, cm = { l: 34, r: 10, t: 10, b: 26 };
    const chart = s("svg", { viewBox: `0 0 ${CW} ${CH}`, class: "se-svg", role: "img", "aria-label": "탱크로리 차체 전위 변화" });
    const totalT = () => steps.reduce((n, st) => n + st.dur, 0);
    const cx = (t) => cm.l + (t / totalT()) * (CW - cm.l - cm.r);
    const cy = (kv) => CH - cm.b - (kv / 20) * (CH - cm.t - cm.b);
    const chartBase = s("g");
    const chartArea = s("polygon", { class: "area" });
    const chartLine = s("polyline", { class: "line" });
    const chartMark = s("g");
    const chartDot = s("circle", { r: 4.5, class: "dot" });
    chart.append(chartBase, chartArea, chartLine, chartMark, chartDot);
    function drawChartBase() {
      chartBase.replaceChildren();
      for (const kv of [0, 5, 10, 15, 20]) {
        chartBase.append(s("line", { x1: cm.l, x2: CW - cm.r, y1: cy(kv), y2: cy(kv), class: kv === 0 ? "axis" : "grid" }));
        chartBase.append(s("text", { x: cm.l - 6, y: cy(kv) + 3.5, class: "tick", "text-anchor": "end" }, String(kv)));
      }
      chartBase.append(s("text", { x: cm.l - 6, y: cm.t - 1 + 0, class: "tick", "text-anchor": "end", dy: "-1" }, ""));
      let t0 = 0;
      steps.forEach((st, k) => {
        const mid = t0 + st.dur / 2;
        chartBase.append(s("text", { x: cx(mid), y: CH - 9, class: "tick", "text-anchor": "middle" }, String(k + 1)));
        if (k > 0) chartBase.append(s("line", { x1: cx(t0), x2: cx(t0), y1: cy(0), y2: cy(0) + 4, class: "axis" }));
        t0 += st.dur;
      });
      chartBase.append(s("text", { x: CW - cm.r, y: cm.t + 9, class: "lab", "text-anchor": "end" }, "kV"));
      chartMark.replaceChildren();
      if (mode === "bad") {
        const tS = steps[0].dur + steps[1].dur + steps[2].dur + steps[3].dur * 0.4;
        chartMark.append(s("line", { x1: cx(tS), x2: cx(tS), y1: cy(20), y2: cy(0), class: "mark" }));
        chartMark.append(s("text", { x: cx(tS) - 4, y: cy(19) + 4, class: "lab", "text-anchor": "end" }, "방전"));
      }
      chartLine.setAttribute("class", mode === "bad" ? "line" : "line ok");
    }
    function updateChart(i, p) {
      const key = mode + i + ":" + p.toFixed(3);
      if (key === lastKey) return;
      lastKey = key;
      const pts = [];
      let t0 = 0;
      for (let k = 0; k <= i; k++) {
        const st = steps[k];
        const end = k < i ? 1 : p;
        for (let q = 0; q <= 16; q++) {
          const u = (q / 16) * end;
          pts.push([cx(t0 + u * st.dur), cy(st.model(u).vt)]);
          if (u >= end) break;
        }
        t0 += st.dur;
      }
      const str = pts.map((pt) => pt[0].toFixed(1) + "," + pt[1].toFixed(1)).join(" ");
      chartLine.setAttribute("points", str);
      const last = pts[pts.length - 1];
      chartArea.setAttribute("points", `${cm.l},${cy(0)} ${str} ${last[0].toFixed(1)},${cy(0)}`);
      chartDot.setAttribute("cx", last[0].toFixed(1));
      chartDot.setAttribute("cy", last[1].toFixed(1));
    }
    const chartPanel = h("section", { class: "se-panel", "aria-label": "차체 전위 변화" },
      h("h3", null, "탱크로리 차체 전위"),
      h("p", { class: "se-sub" }, "가로축 숫자는 단계 번호입니다."),
      chart);

    /* Below: formulas + measures */
    const formula = h("section", { class: "se-panel se-card" },
      h("h3", null, "핵심 식"),
      h("div", { class: "f" }, "E = ½ C V² = ½ Q V = Q² / 2C"),
      h("div", { class: "f" }, "τ = ε / σ = ε₀ · εᵣ / σ"),
      h("p", { class: "x" }, `예) C = 1000 pF, V = 18 kV → E ≈ ${Math.round(energy(18))} mJ. 휘발유 증기 최소착화에너지 약 0.2 mJ의 수백 배입니다. 차체가 약 0.63 kV만 대전돼도 0.2 mJ에 이릅니다.`),
      h("p", { class: "n" }, "τ는 전하가 처음의 1/e(약 37%)로 줄어드는 시간입니다. 대표 정전용량: 사람 약 100~200 pF, 탱크로리 약 1000 pF."));
    const law = h("section", { class: "se-panel se-card" },
      h("h3", null, "관련 기준"),
      h("p", { class: "x" }, "산업안전보건기준에 관한 규칙 제325조(정전기로 인한 화재 폭발 등 방지): 탱크로리 등 위험물 설비에서 정전기 위험이 있으면 확실한 접지, 도전성 재료 사용, 가습, 점화원이 되지 않는 제전장치 사용 등으로 정전기 발생을 억제하거나 제거해야 합니다."),
      h("p", { class: "n" }, "정전기 대책용 접지는 접지저항 10⁶ Ω 이하면 충분하다고 봅니다. 실제 기준값과 절차는 사업장 기준과 KOSHA 가이드에서 확인하세요."));
    const tbody = h("tbody");
    for (const r of MEASURES) tbody.append(h("tr", null, r.map((c) => h("td", null, c))));
    const table = h("div", { class: "se-table-wrap" },
      h("table", { class: "se-table" },
        h("caption", null, "대책과 끊는 조건"),
        h("thead", null, h("tr", null, ["대책", "끊는 조건", "이유"].map((c) => h("th", { scope: "col" }, c)))),
        tbody));

    root.append(h("style", null, CSS), seg,
      h("div", { class: "se-grid" },
        h("div", { class: "se-col" }, stage, playerHost),
        h("div", { class: "se-col" }, condPanel, readPanel, chartPanel)),
      h("div", { class: "se-below" }, formula, law),
      table);

    /* ---------- Canvas ---------- */
    const ctx = canvas.getContext("2d");
    let scale = 1, dpr = 1;
    function size() {
      const cssW = Math.max(240, stage.clientWidth || 640);
      dpr = Math.min(2, window.devicePixelRatio || 1);
      scale = cssW / W;
      canvas.width = Math.round(cssW * dpr);
      canvas.height = Math.round(H * scale * dpr);
      canvas.style.height = (H * scale).toFixed(1) + "px";
    }
    const fpx = (base) => Math.min(base * 1.7, Math.max(base, (base * 0.8) / scale));
    const font = (base, weight, mono) => `${weight || 400} ${fpx(base).toFixed(1)}px ${mono ? T.mono : T.font}`;
    function rrect(x, y, w, hh, r) {
      ctx.beginPath();
      ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
      ctx.lineTo(x + w, y + hh - r); ctx.quadraticCurveTo(x + w, y + hh, x + w - r, y + hh);
      ctx.lineTo(x + r, y + hh); ctx.quadraticCurveTo(x, y + hh, x, y + hh - r);
      ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.closePath();
    }
    function poly(pts) {
      ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
      for (let k = 1; k < pts.length; k++) ctx.lineTo(pts[k][0], pts[k][1]);
    }
    function glyph(ch, x, y, color, size) {
      ctx.fillStyle = color; ctx.font = `700 ${size || 12}px ${T.mono}`;
      ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(ch, x, y);
    }
    function label(text, x, y, opts) {
      const o = opts || {};
      ctx.font = font(o.size || 10, o.weight || 500, o.mono);
      ctx.textAlign = o.align || "left"; ctx.textBaseline = "middle";
      ctx.fillStyle = o.color || T["ink-2"];
      ctx.fillText(text, x, y);
    }
    function groundSymbol(x, y) {
      ctx.strokeStyle = T["ink-2"]; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(x, y - 8); ctx.lineTo(x, y);
      ctx.moveTo(x - 9, y); ctx.lineTo(x + 9, y);
      ctx.moveTo(x - 6, y + 4); ctx.lineTo(x + 6, y + 4);
      ctx.moveTo(x - 3, y + 8); ctx.lineTo(x + 3, y + 8); ctx.stroke();
    }
    function tankShell() {
      ctx.beginPath(); ctx.moveTo(TK.L, TK.bot); ctx.lineTo(TK.L, TK.top); ctx.lineTo(TK.cx, TK.apex); ctx.lineTo(TK.R, TK.top); ctx.lineTo(TK.R, TK.bot); ctx.closePath();
    }

    function draw(st, dt) {
      const ly = liqY(st.level);
      ctx.setTransform(dpr * scale, 0, 0, dpr * scale, 0, 0);
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = T.paper; ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = T.grid; ctx.lineWidth = 1;
      for (let x = 0; x <= W; x += 20) { ctx.beginPath(); ctx.moveTo(x + 0.5, 0); ctx.lineTo(x + 0.5, GY); ctx.stroke(); }
      for (let y = 0; y <= GY; y += 20) { ctx.beginPath(); ctx.moveTo(0, y + 0.5); ctx.lineTo(W, y + 0.5); ctx.stroke(); }
      ctx.fillStyle = T.wash; ctx.fillRect(0, GY, W, H - GY);
      ctx.strokeStyle = T["line-2"]; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(0, GY); ctx.lineTo(W, GY); ctx.stroke();

      /* storage tank: interior, liquid, vapour */
      const roofOff = c01((st.boom - 0.35) / 0.65);
      ctx.save();
      tankShell(); ctx.fillStyle = T.steel; ctx.fill();
      tankShell(); ctx.clip();
      ctx.globalAlpha = 0.16; ctx.fillStyle = T["gas-fuel"]; ctx.fillRect(TK.L, 0, TK.R - TK.L, ly);
      ctx.globalAlpha = 0.42; ctx.fillStyle = T["gas-fuel"];
      ctx.beginPath(); ctx.moveTo(TK.L - 2, H);
      for (let x = TK.L - 2; x <= TK.R + 2; x += 6) ctx.lineTo(x, ly + Math.sin(x / 13 + phase * 3) * (st.v > 0 && st.hose === "top" ? 2.4 : 1.2));
      ctx.lineTo(TK.R + 2, H); ctx.closePath(); ctx.fill();
      ctx.globalAlpha = 1;
      if (st.boom > 0) {
        const r = Math.max(1, st.boom * 300);
        const grd = ctx.createRadialGradient(HATCH_X, 150, 0, HATCH_X, 150, r);
        grd.addColorStop(0, "rgba(255,244,190,0.98)");
        grd.addColorStop(0.45, "rgba(255,160,50,0.9)");
        grd.addColorStop(1, "rgba(215,60,25,0.15)");
        ctx.fillStyle = grd; ctx.fillRect(TK.L, 0, TK.R - TK.L, ly);
      }
      /* (+) charges riding in the liquid near the surface */
      const nPlus = Math.round((st.vl / 12) * LIQ_PLUS.length);
      for (let k = 0; k < Math.min(nPlus, LIQ_PLUS.length); k++) {
        const pt = LIQ_PLUS[k];
        glyph("+", pt[0], ly + 6 + pt[1] * Math.min(18, TK.bot - ly - 6), T.danger, 11);
      }
      ctx.restore();

      /* shell outline (open top once the roof tears away) */
      ctx.strokeStyle = T["ink-2"]; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(TK.L, TK.top); ctx.lineTo(TK.L, TK.bot); ctx.lineTo(TK.R, TK.bot); ctx.lineTo(TK.R, TK.top); ctx.stroke();
      /* roof (lifts and rotates when it tears off) */
      ctx.save();
      if (roofOff > 0) {
        ctx.translate(TK.cx, TK.top);
        ctx.translate(roofOff * 26, -roofOff * 170);
        ctx.rotate(-roofOff * 0.55);
        ctx.translate(-TK.cx, -TK.top);
      }
      ctx.beginPath(); ctx.moveTo(TK.L, TK.top); ctx.lineTo(TK.cx, TK.apex); ctx.lineTo(TK.R, TK.top);
      ctx.stroke();
      /* hatch */
      const hy = roofY(HATCH_X);
      ctx.fillStyle = T.paper; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.rect(HATCH_X - 10, hy - 7, 20, 7); ctx.fill(); ctx.stroke();
      ctx.beginPath();
      if (st.hatchOpen) { ctx.moveTo(HATCH_X + 10, hy - 7); ctx.lineTo(HATCH_X + 22, hy - 24); }
      else { ctx.moveTo(HATCH_X - 11, hy - 8); ctx.lineTo(HATCH_X + 11, hy - 8); }
      ctx.stroke();
      /* roof vent */
      const vx = 560, vy = roofY(vx);
      ctx.beginPath(); ctx.moveTo(vx, vy); ctx.lineTo(vx, vy - 20); ctx.stroke();
      ctx.beginPath(); ctx.rect(vx - 7, vy - 28, 14, 8); ctx.fillStyle = T.paper; ctx.fill(); ctx.stroke();
      ctx.restore();
      groundSymbol(608, TK.bot + 10);
      ctx.strokeStyle = T["ink-2"]; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(TK.R, TK.bot - 6); ctx.lineTo(608, TK.bot - 6); ctx.lineTo(608, TK.bot + 2); ctx.stroke();
      label("저장탱크 (휘발유)", TK.cx, GY + 22, { align: "center", weight: 700, size: 10.5, color: T.ink });

      /* vapour plume from an open hatch */
      if (st.hatchOpen && st.boom < 0.3) {
        ctx.fillStyle = T["gas-fuel"];
        for (let k = 0; k < 6; k++) {
          const u = (phase * 0.35 + k / 6) % 1;
          ctx.globalAlpha = 0.18 * (1 - u);
          ctx.beginPath(); ctx.arc(HATCH_X + 6 + Math.sin(u * 6 + k) * 6 + u * 18, hy - 12 - u * 46, 6 + u * 12, 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = 1;
        label("증기", HATCH_X + 44, hy - 40, { size: 10, color: T.muted });
      }

      /* truck */
      ctx.lineWidth = 2; ctx.strokeStyle = T["ink-2"]; ctx.fillStyle = T.steel;
      rrect(18, 266, 62, 64, 8); ctx.fill(); ctx.stroke();
      ctx.fillStyle = T.paper; rrect(26, 274, 36, 22, 3); ctx.fill(); ctx.stroke();
      ctx.fillStyle = T.steel; rrect(86, 250, 206, 76, 30); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(18, 330); ctx.lineTo(300, 330); ctx.stroke();
      for (const x of [48, 150, 188, 262]) {
        ctx.fillStyle = T["ink-2"]; ctx.beginPath(); ctx.arc(x, 347, 15, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = T.paper; ctx.beginPath(); ctx.arc(x, 347, 5, 0, Math.PI * 2); ctx.fill();
      }
      ctx.lineWidth = 3; ctx.strokeStyle = T.pipe;
      ctx.beginPath(); ctx.moveTo(286, 318); ctx.lineTo(300, 318); ctx.stroke();
      label("탱크로리", 188, 288, { align: "center", weight: 700, size: 11, color: T.ink });
      /* (−) charges stuck on the isolated truck */
      const nMinus = Math.round((st.vt / 18) * TRUCK_MINUS.length);
      for (let k = 0; k < Math.min(nMinus, TRUCK_MINUS.length); k++) glyph("−", TRUCK_MINUS[k][0], TRUCK_MINUS[k][1], T["gas-o2"], 13);
      const vtText = st.bonded ? `차체 전위 ${st.vt.toFixed(1)} kV (접지됨)` : `차체 전위 ${st.vt.toFixed(1)} kV`;
      label(vtText, 188, 236, { align: "center", weight: 700, size: 10.5, mono: true, color: st.vt > 1 ? T.danger : T.ink });
      if (st.mode === "bad") label("고무 타이어 → 차체가 대지와 절연", 150, GY + 22, { align: "center", size: 9.5, color: T.muted });

      /* grounding post, monitor, cable, clamp */
      ctx.fillStyle = T.paper; ctx.strokeStyle = T["ink-2"]; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.rect(POST.x - 5, POST.top, 10, GY - POST.top); ctx.fill(); ctx.stroke();
      groundSymbol(POST.x, GY + 12);
      if (st.monitor !== "none") {
        ctx.fillStyle = T.paper; ctx.beginPath(); ctx.rect(POST.x - 16, POST.top - 24, 32, 22); ctx.fill(); ctx.stroke();
        const lamp = st.monitor === "green" ? T.ok : T.muted;
        ctx.fillStyle = lamp; ctx.beginPath(); ctx.arc(POST.x, POST.top - 13, 5, 0, Math.PI * 2); ctx.fill();
        label("접지 감시", POST.x, POST.top - 34, { align: "center", size: 9.5, weight: 600 });
      } else {
        label("접지 단자", POST.x - 9, POST.top - 6, { align: "right", size: 9.5, weight: 600 });
      }
      const clamp = st.mode === "bad" ? CLAMP_BAD : CLAMP_GOOD;
      const attached = st.mode === "bad" || st.bonded;
      const cEnd = attached ? clamp : { x: POST.x - 10, y: GY - 4 };
      ctx.strokeStyle = st.mode === "good" && st.bonded ? T.ok : T.pipe; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(POST.x - 4, POST.top + 8);
      ctx.quadraticCurveTo((POST.x + cEnd.x) / 2 - 6, Math.max(POST.top + 8, cEnd.y) + 26, cEnd.x, cEnd.y); ctx.stroke();
      ctx.fillStyle = T["ink-2"]; ctx.beginPath(); ctx.rect(cEnd.x - 4, cEnd.y - 4, 8, 8); ctx.fill();
      if (st.mode === "bad") {
        ctx.strokeStyle = T.danger; ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.moveTo(cEnd.x - 7, cEnd.y - 15); ctx.lineTo(cEnd.x + 5, cEnd.y - 3); ctx.moveTo(cEnd.x + 5, cEnd.y - 15); ctx.lineTo(cEnd.x - 7, cEnd.y - 3); ctx.stroke();
        label("접지 클립이 도장면에 물림 · 통전 안 됨", 296, GY + 42, { align: "right", size: 9.5, weight: 700, color: T.danger });
      }
      /* (−) charges draining through the bond in the good run */
      if (st.mode === "good" && st.bonded) {
        for (const q of cableQ) {
          const t = q.s;
          const x = (1 - t) * (1 - t) * cEnd.x + 2 * (1 - t) * t * ((POST.x + cEnd.x) / 2 - 6) + t * t * (POST.x - 4);
          const y = (1 - t) * (1 - t) * cEnd.y + 2 * (1 - t) * t * (Math.max(POST.top + 8, cEnd.y) + 26) + t * t * (POST.top + 8);
          glyph("−", x, y, T["gas-o2"], 12);
        }
      }

      /* hose */
      if (st.hoseOn) {
        const m = st.hose === "top" ? HOSE_TOP_M : HOSE_BOT_M;
        ctx.lineCap = "round"; ctx.lineJoin = "round";
        poly(m.pts); ctx.strokeStyle = T["ink-2"]; ctx.lineWidth = 7; ctx.stroke();
        poly(m.pts); ctx.strokeStyle = T.paper; ctx.lineWidth = 3; ctx.stroke();
        if (st.v > 0.05) {
          poly(m.pts); ctx.setLineDash([5, 8]); ctx.lineDashOffset = -phase * 12 * st.v;
          ctx.strokeStyle = T["gas-fuel"]; ctx.lineWidth = 3; ctx.stroke(); ctx.setLineDash([]);
        }
        for (const q of hoseQ) { const pt = pointAt(m, q.s); glyph("+", pt[0], pt[1] - 8, T.danger, 11); }
        if (st.hose === "top" && st.v > 0.05) {
          ctx.strokeStyle = T["gas-fuel"]; ctx.lineWidth = 3; ctx.globalAlpha = 0.75;
          ctx.beginPath(); ctx.moveTo(HATCH_X, 192); ctx.lineTo(HATCH_X + Math.sin(phase * 9) * 1.5, ly); ctx.stroke();
          ctx.fillStyle = T["gas-fuel"];
          for (let k = 0; k < 10; k++) {
            const a = (k * 2.4 + phase * 7) % (Math.PI * 2);
            const rr = 6 + ((k * 37 + phase * 60) % 18);
            ctx.beginPath(); ctx.arc(HATCH_X + Math.cos(a) * rr, ly - Math.abs(Math.sin(a)) * rr * 0.8, 1.8, 0, Math.PI * 2); ctx.fill();
          }
          ctx.globalAlpha = 1;
          label("낙하 주입", HATCH_X + 12, 214, { size: 9.5, weight: 600, color: T.danger });
        }
        if (st.hose === "bottom") {
          ctx.lineWidth = 3; ctx.strokeStyle = T.pipe;
          poly(INLET); ctx.stroke();
          if (st.v > 0.05) {
            ctx.strokeStyle = T["gas-fuel"]; ctx.lineWidth = 1.6; ctx.globalAlpha = 0.8;
            for (let k = 0; k < 3; k++) {
              const u = (phase * 0.8 + k / 3) % 1;
              ctx.beginPath(); ctx.arc(INLET[2][0] + 6 + u * 16, INLET[2][1] - u * 10, 4 + u * 4, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
            }
            ctx.globalAlpha = 1;
          }
          label(ly < 346 ? "주입구 잠김" : "주입구 노출 · 저속", 430, 316, { size: 9.5, weight: 600, color: ly < 346 ? T.ok : T.danger });
        }
      } else {
        label("호스 분리됨", 340, 312, { size: 9.5, weight: 600, color: T.muted });
      }

      /* spark */
      if (st.spark > 0) {
        const sx = HATCH_X + 3, sy = hy - 3;
        ctx.save();
        ctx.shadowColor = "rgba(255,226,120,0.95)"; ctx.shadowBlur = 22;
        ctx.strokeStyle = "#fff1a8"; ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.moveTo(sx - 2, sy - 12);
        const jit = Math.sin(phase * 60) * 2;
        ctx.lineTo(sx + 5 + jit, sy - 6); ctx.lineTo(sx + 1, sy - 2); ctx.lineTo(sx + 9, sy + 4 + jit); ctx.lineTo(sx + 6, sy + 8);
        ctx.stroke();
        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * Math.PI * 2;
          ctx.beginPath(); ctx.moveTo(sx + 4 + Math.cos(a) * 8, sy + Math.sin(a) * 8); ctx.lineTo(sx + 4 + Math.cos(a) * 16, sy + Math.sin(a) * 16); ctx.stroke();
        }
        ctx.restore();
        label(`불꽃 방전 · E ≈ ${Math.round(energy(18))} mJ`, HATCH_X + 30, hy - 34, { size: 10.5, weight: 700, color: T.danger });
      }

      /* fireball and smoke */
      if (st.boom > 0.3) {
        const k = c01((st.boom - 0.3) / 0.7);
        const flick = 1 + Math.sin(phase * 11) * 0.05 + Math.sin(phase * 17) * 0.03;
        ctx.fillStyle = T.muted;
        for (let j = 0; j < 5; j++) {
          ctx.globalAlpha = 0.22 * k;
          ctx.beginPath(); ctx.arc(TK.cx - 50 + j * 26, 70 - k * 30 - (j % 2) * 14, (18 + k * 24) * flick, 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = 1;
        const fy = TK.top - 10 - k * 40;
        const fr = (24 + k * 70) * flick;
        const grd = ctx.createRadialGradient(TK.cx, fy, 0, TK.cx, fy, fr);
        grd.addColorStop(0, "rgba(255,246,200,0.98)");
        grd.addColorStop(0.4, "rgba(255,170,60,0.92)");
        grd.addColorStop(0.8, "rgba(220,70,30,0.6)");
        grd.addColorStop(1, "rgba(200,50,20,0)");
        ctx.fillStyle = grd; ctx.beginPath(); ctx.arc(TK.cx, fy, fr, 0, Math.PI * 2); ctx.fill();
      }

      /* flow speed tag */
      label(`유속 ${st.v.toFixed(1)} m/s`, 342, 372 + 22, { size: 10, weight: 600, mono: true, color: T.ink, align: "center" });
    }

    /* ---------- Charge flow particles ---------- */
    function stepCharges(st, dt) {
      if (dt <= 0) return;
      const m = st.hose === "top" ? HOSE_TOP_M : HOSE_BOT_M;
      const speed = (st.v * 70) / m.total;
      for (const q of hoseQ) q.s += speed * dt;
      hoseQ = hoseQ.filter((q) => q.s < 1);
      if (st.hoseOn && st.v > 0.05) {
        spawnAcc += st.v * st.v * 0.9 * dt;
        while (spawnAcc >= 1 && hoseQ.length < 40) { hoseQ.push({ s: 0 }); spawnAcc -= 1; }
        if (hoseQ.length >= 40) spawnAcc = 0;
      } else spawnAcc = 0;
      for (const q of cableQ) q.s += 0.6 * dt;
      cableQ = cableQ.filter((q) => q.s < 1);
      if (st.mode === "good" && st.bonded && st.v > 0.05) {
        cableAcc += st.v * st.v * 0.7 * dt + 0.4 * dt;
        while (cableAcc >= 1 && cableQ.length < 14) { cableQ.push({ s: 0 }); cableAcc -= 1; }
      } else cableAcc = 0;
      if (!st.hoseOn) hoseQ = [];
    }

    /* ---------- Side panels ---------- */
    function setState(el, cls, icon, text) {
      el.className = "se-state " + cls;
      el.replaceChildren(h("b", { "aria-hidden": "true" }, icon), text);
    }
    function updateSide(st) {
      const e = energy(st.vt);
      const sig = [mode, st.v.toFixed(1), st.vt.toFixed(1), st.vl.toFixed(2), st.bonded, st.boom > 0, st.spark].join("|");
      if (sig === lastSig) return;
      lastSig = sig;
      rows.v.v.textContent = `${st.v.toFixed(1)} m/s`;
      rows.v.fill.style.width = Math.min(100, (st.v / 6) * 100).toFixed(1) + "%";
      rows.vt.v.textContent = `${st.vt.toFixed(1)} kV`;
      rows.vt.fill.style.width = Math.min(100, (st.vt / 20) * 100).toFixed(1) + "%";
      rows.vl.v.textContent = `${st.vl.toFixed(st.vl < 1 ? 2 : 1)} kV`;
      rows.vl.fill.style.width = Math.min(100, (st.vl / 20) * 100).toFixed(1) + "%";
      const ratio = e / MIE;
      rows.e.v.textContent = e < 0.005 ? "0 mJ" : `${fmtE(e)}${ratio >= 2 ? ` (×${Math.round(ratio)})` : ""}`;
      rows.e.fill.style.width = (e <= 0.01 ? 0 : c01((Math.log10(e) + 2) / 5) * 100).toFixed(1) + "%";
      if (st.mode === "bad") setState(groundChip, "bad", "!", "접지 불량");
      else if (st.bonded) setState(groundChip, "ok", "✓", "접지 정상");
      else setState(groundChip, "", "–", "접지 해제");

      const exploded = st.boom > 0;
      if (st.mode === "bad") {
        setState(condEls[0], st.v > 0.05 || exploded ? "bad" : "", st.v > 0.05 || exploded ? "!" : "–", st.v > 0.05 || exploded ? "충족 · 고유속·낙하" : "아직");
        setState(condEls[1], st.vt > 0.5 || exploded ? "bad" : "", st.vt > 0.5 || exploded ? "!" : "–", st.vt > 0.5 || exploded ? "충족 · 접지 불량" : "아직");
        const dis = e >= MIE || st.spark > 0 || exploded;
        setState(condEls[2], dis ? "bad" : "", dis ? "!" : "–", st.spark > 0 || exploded ? "충족 · 방전 발생" : dis ? "충족 · 방전 가능" : "아직");
        setState(condEls[3], "bad", "!", "충족 · 맨홀 개방");
      } else {
        setState(condEls[0], st.v > 0.05 ? "warn" : "", st.v > 0.05 ? "!" : "–", st.v > 0.05 ? "있음 · 저속으로 억제" : "없음");
        setState(condEls[1], st.bonded ? "ok" : "", st.bonded ? "✓" : "–", st.bonded ? "차단 · 접지·본딩" : "하역 끝 · 해당 없음");
        setState(condEls[2], "ok", "✓", st.vl > 0.1 ? "차단 · 완화 대기" : "차단 · 전위 없음");
        setState(condEls[3], "warn", "!", "있음 · 밀폐 하역으로 억제");
      }
    }

    /* ---------- Player ---------- */
    function onJump() { hoseQ = []; cableQ = []; spawnAcc = 0; cableAcc = 0; lastKey = ""; lastSig = ""; }
    function onFrame(i, p, sim) {
      const step = steps[i];
      const st = step.model(p);
      if (sim > 0) { phase += sim; stepCharges(st, sim); }
      if (i !== lastStep) {
        lastStep = i;
        canvas.setAttribute("aria-label", `${MODES[mode].label} ${i + 1}단계 ${step.title}`);
      }
      draw(st, sim);
      updateSide(st);
      updateChart(i, p);
    }
    size();
    drawChartBase();
    const player = kit.createPlayer(playerHost, { steps, onFrame, onJump });
    function setMode(k) {
      if (k === mode) return;
      mode = k;
      steps = stepsFor(k);
      for (const b of seg.children) b.setAttribute("aria-pressed", String(b.dataset.m === mode));
      lastStep = -1;
      drawChartBase();
      player.setSteps(steps);
    }
    const ro = "ResizeObserver" in window ? new ResizeObserver(() => size()) : null;
    if (ro) ro.observe(stage);
    const onTheme = () => { T = kit.tokens(); };
    window.addEventListener("viz-theme", onTheme);
    let autoplay = 0;
    if (!kit.reduceMotion()) autoplay = setTimeout(() => player.play(), 700);
    return {
      destroy() {
        clearTimeout(autoplay);
        player.destroy();
        if (ro) ro.disconnect();
        window.removeEventListener("viz-theme", onTheme);
      },
    };
  }

  V.register({
    id: "static-unloading",
    title: "탱크로리 하역 중 정전기 폭발",
    category: "EX",
    summary: "접지 불량 상태로 휘발유를 낙하 주입하다 정전기 불꽃으로 저장탱크가 폭발하는 과정과, 접지·본딩·저속 하부 주입으로 막는 올바른 하역을 나란히 봅니다.",
    tags: ["정전기", "접지·본딩", "유동대전", "최소착화에너지", "하역"],
    added: "2026-12-02",
    poster,
    mount,
  });
})();
