/* 저장탱크 퍼지 (불활성화) — FE · 화재·폭발
 * Four purge methods on one stage: sweep-through, siphon, pressure, vacuum.
 * Left: P&ID-style vessel with gas particles. Right: methane flammability diagram + readouts.
 * Composition models (perfect mixing):
 *   sweep   C = C0·e^(-n)               (n = purge volumes)
 *   siphon  C = C0·(gas left after fill) / (gas now)
 *   press.  y_j = y0·(P_L/P_H)^j        (P_L 1.0, P_H 4.0 bar a)
 *   vacuum  y_j = y0·(P_L/P_H)^j        (P_L 0.2, P_H 1.0 bar a)
 */
(() => {
  "use strict";
  const V = window.Viz;
  if (!V) return;

  const AIR = 21;
  const LFL = 5;
  const Z = 2;
  /* Methane flammable zone, approximate, as (O2 vol%, CH4 vol%), clipped at O2 25 %.
     LFL/UFL in air 5/15 %, LOC 12 % O2 (nose), UFL rises toward pure-O2 value. */
  const ZONE = [[12, 6], [19.95, 5], [25, 5.01], [25, 30.66], [17.85, 15]];
  const OSFC_DIAGRAM = 14; // tangent from the air point through the nose
  const OSFC_EST = LFL / (1 - (Z * LFL) / AIR); // ≈ 9.5

  const ease = (p) => (p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2);
  const n2Of = (st) => Math.max(0, 100 - st.fuel - st.o2);
  function pct(v) {
    if (v >= 99.95) return "100";
    if (v < 0.0005) return "0";
    if (v >= 10) return v.toFixed(1);
    if (v >= 0.1) return v.toFixed(2);
    return v.toFixed(3);
  }
  function inZone(o2, fuel) {
    let inside = false;
    for (let a = 0, b = ZONE.length - 1; a < ZONE.length; b = a++) {
      const xa = ZONE[a][0], ya = ZONE[a][1], xb = ZONE[b][0], yb = ZONE[b][1];
      if ((ya > fuel) !== (yb > fuel) && o2 < ((xb - xa) * (fuel - ya)) / (yb - ya) + xa) inside = !inside;
    }
    return inside;
  }
  const with_ = (s, patch) => Object.assign({}, s, patch);

  const PROC = {
    hold: () => (s) => with_(s, {}),
    sweepN2: (dn) => (s, p) => { const k = Math.exp(-dn * p); return with_(s, { fuel: s.fuel * k, o2: s.o2 * k }); },
    sweepAir: (dn) => (s, p) => { const k = Math.exp(-dn * p); return with_(s, { fuel: s.fuel * k, o2: AIR + (s.o2 - AIR) * k }); },
    pressN2: (to) => (s, p) => { const P = s.P + (to - s.P) * ease(p); const r = s.P / P; return with_(s, { P, fuel: s.fuel * r, o2: s.o2 * r }); },
    depress: (to) => (s, p) => with_(s, { P: s.P + (to - s.P) * ease(p) }),
    fill: (to) => (s, p) => with_(s, { liq: s.liq + (to - s.liq) * ease(p) }),
    drainN2: () => (s, p) => { const liq = s.liq * (1 - ease(p)); const r = (1 - s.liq) / (1 - liq); return with_(s, { liq, fuel: s.fuel * r, o2: s.o2 * r }); },
  };

  /* ---------- Step scripts ---------- */
  function build(mkey) {
    const steps = [];
    let st = { P: 1, fuel: 100, o2: 0, liq: 0 };
    const atm = METHODS[mkey].vessel === "atm";
    const word = atm ? "탱크" : "용기";
    const topVent = atm ? "지붕 벤트" : "상부 벤트";
    function add(title, dur, open, model, body) {
      const start = with_(st, {});
      const end = model(start, 1);
      steps.push({ title, dur, open, model, start, end, body: typeof body === "function" ? body(start, end) : body });
      st = end;
    }
    add("초기 상태", 4, {}, PROC.hold(),
      `내용물을 비운 ${word} 안에 가연성 가스가 가득 남아 있습니다(예시 물질: 메탄 100%, 대기압). 산소가 없어서 지금은 타지 않습니다. 하지만 여기에 바로 공기를 넣으면 혼합물이 연소범위(메탄 5~15%)를 지나가게 됩니다. 오른쪽 선도의 '바로 공기를 넣으면?'을 눌러 보세요.`);

    if (mkey === "sweep") {
      add("질소 스위프 1", 4.5, { n2: true, vent: true }, PROC.sweepN2(1), (s, e) =>
        `질소를 아래쪽 노즐로 넣고 반대편 ${topVent}로 내보냅니다. 탱크는 대기압 근처를 유지합니다. 탱크 체적만큼 질소를 흘리면 메탄이 ${pct(e.fuel)}%로 줄어듭니다(완전혼합 가정).`);
      add("질소 스위프 2", 4.5, { n2: true, vent: true }, PROC.sweepN2(1), (s, e) =>
        `누적 체적 2배: 메탄 ${pct(e.fuel)}%. OSFC(약 ${OSFC_DIAGRAM}%) 근처라 아직 공기를 넣기에는 이릅니다.`);
      add("질소 스위프 3", 4.5, { n2: true, vent: true }, PROC.sweepN2(1), (s, e) =>
        `누적 체적 3배: 메탄 ${pct(e.fuel)}%. OSFC 아래로 내려왔지만, 혼합이 잘 안 되는 구석(사각지대)을 생각해 여유를 둡니다.`);
      add("질소 스위프 4", 4.5, { n2: true, vent: true }, PROC.sweepN2(1), (s, e) =>
        `누적 체적 4배: 메탄 ${pct(e.fuel)}%. 같은 양의 질소를 흘릴 때마다 농도가 같은 비율(1/e)로 줄어듭니다.`);
    } else if (mkey === "siphon") {
      add("물 채우기", 5, { water: true, vent: true }, PROC.fill(0.98), (s, e) =>
        `급수 밸브와 ${topVent}를 열고 탱크를 물로 채웁니다. 차오르는 물이 가연성 가스를 벤트로 밀어냅니다. 물을 ${Math.round(e.liq * 100)}%까지 채우면 남은 가스는 체적의 ${Math.round((1 - e.liq) * 100)}%뿐입니다.`);
      add("물 빼며 질소 주입", 5, { drain: true, n2: true }, PROC.drainN2(), (s, e) =>
        `벤트를 닫고 배수 밸브를 엽니다. 물이 빠지는 만큼 지붕의 질소 노즐로 질소가 들어와 빈 공간을 채웁니다. 필요한 질소량은 대략 탱크 체적과 같습니다. 메탄은 ${pct(e.fuel)}%가 됩니다.`);
    } else if (mkey === "pressure") {
      for (let k = 1; k <= 3; k++) {
        add(`${k}회 가압`, 4, { n2: true }, PROC.pressN2(4), (s, e) =>
          k === 1
            ? `벤트를 닫고 질소로 ${s.P.toFixed(1)} → ${e.P.toFixed(1)} bar(a)까지 가압합니다. 메탄의 양은 그대로인데 전체 기체가 4배가 되므로 농도는 1/4인 ${pct(e.fuel)}%가 됩니다.`
            : `다시 ${e.P.toFixed(1)} bar(a)까지 가압합니다. 메탄 ${pct(e.fuel)}%.${k === 3 ? " 사이클마다 P_L/P_H = 1/4이 곱해집니다." : ""}`);
        add(`${k}회 배기`, 3.5, { vent: true }, PROC.depress(1), (s, e) =>
          `벤트를 열어 대기압까지 내보냅니다. 기체가 빠져나가도 조성은 그대로(메탄 ${pct(e.fuel)}%)입니다.`);
      }
    } else if (mkey === "vacuum") {
      for (let k = 1; k <= 3; k++) {
        add(`${k}회 감압`, 4, { vac: true }, PROC.depress(0.2), (s, e) =>
          k === 1
            ? `진공펌프로 ${s.P.toFixed(1)} → ${e.P.toFixed(1)} bar(a)까지 뽑아냅니다. 조성은 그대로이고 기체의 양만 1/5로 줄어듭니다.`
            : `다시 ${e.P.toFixed(1)} bar(a)까지 감압합니다. 조성은 그대로 메탄 ${pct(e.fuel)}%입니다.`);
        add(`${k}회 질소 복압`, 3.5, { n2: true }, PROC.pressN2(1), (s, e) =>
          `질소로 대기압까지 다시 채웁니다. 메탄은 ${pct(e.fuel)}%가 됩니다.${k === 3 ? " 사이클마다 P_L/P_H = 0.2가 곱해집니다." : ""}`);
      }
    }

    add("질소 차단 · 농도 확인", 4, {}, PROC.hold(), (s) =>
      `질소를 차단했습니다. 메탄 ${pct(s.fuel)}%로, 공기를 넣어도 연소범위에 들어가지 않는 한계(OSFC, 메탄 약 ${OSFC_DIAGRAM}%)보다 충분히 낮습니다. 가연성 가스 검지기(AT-102)로 실제 농도를 확인한 뒤 공기를 넣습니다. 지금 ${word} 안은 산소 0%라 사람이 들어가면 곧바로 질식합니다.`);
    add("공기 치환 1", 4.5, { air: true, vent: true }, PROC.sweepAir(2), (s, e) =>
      `송풍기로 공기를 아래쪽 노즐에 넣고 ${topVent}로 내보냅니다. ${word} 체적의 2배를 흘리면 산소 ${pct(e.o2)}%, 메탄 ${pct(e.fuel)}%가 됩니다. 선도의 점은 공기 쪽으로 움직이지만 연소범위 아래로 지나갑니다.`);
    add("공기 치환 2", 4.5, { air: true, vent: true }, PROC.sweepAir(2), (s, e) =>
      `누적 체적 4배를 흘려 산소 ${pct(e.o2)}%, 메탄 ${pct(e.fuel)}%가 됐습니다. 공기 치환도 질소 스위프와 같은 e^(−n) 곡선을 따릅니다.`);
    add("출입 전 측정", 5, {}, PROC.hold(),
      `출입 전에 산소 농도가 18% 이상 23.5% 미만(적정공기)인지, 가연성 가스가 남아 있지 않은지 측정합니다. 결과를 기록하고 밀폐공간 작업허가를 받은 뒤 출입하며, 작업 중에도 환기와 연속 측정을 유지합니다.`);
    return steps;
  }

  const METHODS = {
    sweep: {
      label: "스위프 퍼지", sub: "상압 저장탱크", vessel: "atm",
      formula: ["C = C₀ · e^(−n)", "n = 흘려보낸 질소량 ÷ 탱크 체적"],
      example: "필요 질소량 Q·t = V · ln(C₁ / C₂). 예) 100% → 2%: ln 50 ≈ 3.9배 체적",
      note: "완전혼합을 가정한 값입니다. 실제 탱크는 사각지대가 있어 더 흘리고, 농도를 측정해 확인합니다. 압력이나 진공을 견디지 못하는 상압 저장탱크에 씁니다.",
    },
    siphon: {
      label: "사이펀 퍼지", sub: "대형 저장탱크", vessel: "atm",
      formula: ["필요 질소량 ≈ 탱크 체적 V", "잔류 가연성 가스 ≈ 물을 채우지 못한 공간의 비율"],
      example: "예) 98% 채움 → 메탄 100% × 0.02 = 2%",
      note: "질소를 가장 적게 씁니다. 물과 반응하지 않는 물질이고 탱크 기초가 물 하중을 견딜 때만 가능하며, 배출수 처리가 필요합니다.",
    },
    pressure: {
      label: "압력 퍼지", sub: "압력용기", vessel: "pv",
      formula: ["y_j = y₀ · (P_L / P_H)^j", "j = 사이클 수, P_L = 1.0, P_H = 4.0 bar(a)"],
      example: "예) 3사이클: 100% × (1/4)³ = 1.6%",
      note: "압력 차가 커서 사이클이 빠르지만 질소를 많이 씁니다. 가압 설계된 압력용기에만 씁니다. 상압 저장탱크는 가압하면 파손됩니다.",
    },
    vacuum: {
      label: "진공 퍼지", sub: "진공 설계 용기", vessel: "pv",
      formula: ["y_j = y₀ · (P_L / P_H)^j", "j = 사이클 수, P_L = 0.2, P_H = 1.0 bar(a)"],
      example: "예) 3사이클: 100% × 0.2³ = 0.8%",
      note: "질소 사용량이 적습니다. 진공 설계된 용기에만 씁니다. 상압 탱크는 진공에서 찌그러집니다(좌굴).",
    },
  };
  const ORDER = ["sweep", "siphon", "pressure", "vacuum"];
  const COMPARE = [
    ["진공 퍼지", "진공 설계 용기", "감압한 뒤 질소로 대기압까지 채우기를 반복", "질소 사용량이 적음", "상압 탱크는 좌굴 위험, 감압에 시간이 걸림", "vacuum"],
    ["압력 퍼지", "압력용기", "질소로 가압한 뒤 대기로 방출하기를 반복", "사이클이 빠름", "질소 사용량이 많음, 압력용기에만 가능", "pressure"],
    ["스위프 퍼지", "상압 저장탱크, 배관", "한쪽으로 질소를 넣고 반대쪽으로 계속 배출", "가압·감압이 필요 없음", "질소가 많이 들고, 사각지대가 생기기 쉬움", "sweep"],
    ["사이펀 퍼지", "대형 저장탱크", "액체로 채운 뒤 빼면서 그 공간에 질소 주입", "질소가 탱크 체적만큼만 필요", "물 하중과 배출수 처리, 물과 반응하는 물질은 불가", "siphon"],
  ];

  /* ---------- Vessel geometry (logical 640 × 420) ---------- */
  const W = 640, H = 420;
  function makeGeom(vessel) {
    if (vessel === "atm") {
      const L = 232, R = 408, cx = 320, top = 150, bot = 372, apex = 116, half = (R - L) / 2;
      const topY = (x) => top - (1 - Math.min(1, Math.abs(x - cx) / half)) * (top - apex);
      return {
        L, R, cx, top, bot, yTop: apex, yBot: bot, topY, botY: () => bot,
        outline(c) { c.beginPath(); c.moveTo(L, bot); c.lineTo(L, top); c.lineTo(cx, apex); c.lineTo(R, top); c.lineTo(R, bot); c.closePath(); },
        inlet: { x: L, y: bot - 40 }, topInlet: { x: cx - 50, y: topY(cx - 50) },
        vent: { x: cx + 40, y: topY(cx + 40) }, pi: { x: cx - 14, y: topY(cx - 14) },
        vac: { x: R, y: top + 22 }, water: { x: L, y: bot - 10 }, drain: { x: cx + 50, y: bot },
        tag: "TK-101", kind: "상압 저장탱크", legs: false,
      };
    }
    const L = 258, R = 382, cx = 320, top = 140, bot = 318, hd = 31, a = (R - L) / 2;
    const head = (x) => hd * Math.sqrt(Math.max(0, 1 - Math.pow((x - cx) / a, 2)));
    return {
      L, R, cx, top, bot, yTop: top - hd, yBot: bot + hd,
      topY: (x) => top - head(x), botY: (x) => bot + head(x),
      outline(c) { c.beginPath(); c.moveTo(L, bot); c.lineTo(L, top); c.ellipse(cx, top, a, hd, 0, Math.PI, Math.PI * 2); c.lineTo(R, bot); c.ellipse(cx, bot, a, hd, 0, 0, Math.PI); c.closePath(); },
      inlet: { x: L, y: bot - 22 }, topInlet: { x: cx - 40, y: top - head(cx - 40) },
      vent: { x: cx + 36, y: top - head(cx + 36) }, pi: { x: cx - 14, y: top - head(cx - 14) },
      vac: { x: R, y: top + 22 }, water: { x: L, y: bot }, drain: { x: cx, y: bot + hd },
      tag: "V-101", kind: "압력용기", legs: true,
    };
  }
  function layout(mkey, g) {
    const pipes = [], valves = [], boxes = [], ends = [];
    if (mkey !== "siphon") {
      pipes.push({ key: "n2", color: "gas-n2", pts: [[96, 262], [170, 262], [170, g.inlet.y], [g.L, g.inlet.y]] });
      valves.push({ key: "n2", x: 132, y: 262, tag: "XV-101" });
      boxes.push({ x: 14, y: 246, w: 82, h: 32, t: "N₂ 공급", sub: "질소 헤더" });
      pipes.push({ key: "air", color: "gas-o2", pts: [[96, 396], [170, 396], [170, g.inlet.y], [g.L, g.inlet.y]] });
      valves.push({ key: "air", x: 132, y: 396, tag: "XV-102" });
      boxes.push({ x: 14, y: 380, w: 82, h: 32, t: "공기", sub: "송풍기" });
    } else {
      pipes.push({ key: "n2", color: "gas-n2", pts: [[96, 92], [g.topInlet.x, 92], [g.topInlet.x, g.topInlet.y]] });
      valves.push({ key: "n2", x: 150, y: 92, tag: "XV-101" });
      boxes.push({ x: 14, y: 76, w: 82, h: 32, t: "N₂ 공급", sub: "질소 헤더" });
      pipes.push({ key: "air", color: "gas-o2", pts: [[96, g.inlet.y], [g.L, g.inlet.y]] });
      valves.push({ key: "air", x: 150, y: g.inlet.y, tag: "XV-102" });
      boxes.push({ x: 14, y: g.inlet.y - 16, w: 82, h: 32, t: "공기", sub: "송풍기" });
      pipes.push({ key: "water", color: "water", pts: [[96, 400], [190, 400], [190, g.water.y], [g.L, g.water.y]] });
      valves.push({ key: "water", x: 140, y: 400, tag: "XV-105" });
      boxes.push({ x: 14, y: 384, w: 82, h: 32, t: "급수", sub: "공업용수" });
      pipes.push({ key: "drain", color: "water", pts: [[g.drain.x, g.drain.y], [g.drain.x, 404], [540, 404]] });
      valves.push({ key: "drain", x: 470, y: 404, tag: "XV-106" });
      ends.push({ x: 540, y: 404, t: "배수", side: "right" });
    }
    pipes.push({ key: "vent", color: "mix", pts: [[g.vent.x, g.vent.y], [g.vent.x, 56], [596, 56]] });
    valves.push({ key: "vent", x: 470, y: 56, tag: "XV-103" });
    ends.push({ x: 596, y: 56, t: "대기 방출", side: "above" });
    if (mkey === "vacuum") {
      pipes.push({ key: "vac", color: "mix", pts: [[g.R, g.vac.y], [566, g.vac.y]] });
      valves.push({ key: "vac", x: 500, y: g.vac.y, tag: "XV-104" });
    }
    return { pipes, valves, boxes, ends, fa: { x: 526, y: 56 }, pump: mkey === "vacuum" ? { x: 582, y: g.vac.y } : null };
  }

  /* ---------- Module CSS ---------- */
  const CSS = `
.tp-methods { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 6px; margin-bottom: 14px; }
.tp-methods button { text-align: left; border: 1px solid var(--line-2); background: var(--paper); border-radius: 8px; padding: 8px 10px; cursor: pointer; display: flex; flex-direction: column; gap: 1px; min-width: 0; }
.tp-methods button:hover { border-color: var(--ink-2); }
.tp-methods .l { font-weight: 700; font-size: 14px; }
.tp-methods .s { font-size: 12px; color: var(--muted); }
.tp-methods button[aria-pressed="true"] { background: var(--btn); color: var(--btn-ink); border-color: transparent; }
.tp-methods button[aria-pressed="true"] .s { color: inherit; opacity: 0.75; }
@media (max-width: 640px) { .tp-methods { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
.tp-grid { display: grid; grid-template-columns: minmax(0, 1.55fr) minmax(0, 1fr); gap: 16px; align-items: start; }
@media (max-width: 960px) { .tp-grid { grid-template-columns: minmax(0, 1fr); } }
.tp-col { display: flex; flex-direction: column; gap: 12px; min-width: 0; }
.tp-stage { border: 1px solid var(--line); border-radius: 10px; background: var(--paper); overflow: hidden; }
.tp-canvas { display: block; width: 100%; }
.tp-legend { display: flex; flex-wrap: wrap; gap: 4px 14px; padding: 8px 12px; border-top: 1px solid var(--line); font-size: 12px; color: var(--ink-2); }
.tp-legend span { display: inline-flex; align-items: center; gap: 6px; }
.tp-dot { width: 9px; height: 9px; border-radius: 50%; display: inline-block; flex: none; }
.tp-vlv { width: 18px; height: 10px; flex: none; }
.tp-panel { border: 1px solid var(--line); border-radius: 10px; background: var(--paper); padding: 12px 14px; }
.tp-panel h3 { margin: 0; font-size: 14px; font-weight: 700; }
.tp-hd { display: flex; justify-content: space-between; align-items: center; gap: 8px; flex-wrap: wrap; margin-bottom: 6px; }
.tp-sub { margin: 2px 0 6px; font-size: 12px; color: var(--muted); }
.tp-svg { display: block; width: 100%; height: auto; }
.tp-svg .grid { stroke: var(--line); stroke-width: 1; }
.tp-svg .axis { stroke: var(--line-2); stroke-width: 1; }
.tp-svg .tick { fill: var(--muted); font-family: var(--mono); font-size: 10px; }
.tp-svg .lab { fill: var(--ink-2); font-family: var(--font); font-size: 11px; }
.tp-svg .zone { fill: var(--danger-fill); stroke: var(--danger); stroke-width: 1.2; }
.tp-svg .zone-l { fill: var(--danger); font-family: var(--font); font-size: 11px; font-weight: 700; }
.tp-svg .airline { stroke: var(--muted); stroke-width: 1.2; stroke-dasharray: 5 4; fill: none; }
.tp-svg .airline.bad { stroke: var(--danger); stroke-width: 2.4; stroke-dasharray: 7 4; }
.tp-svg .bad-l { fill: var(--danger); font-family: var(--font); font-size: 11px; font-weight: 700; }
.tp-svg .osfc { stroke: var(--ink-2); stroke-width: 1.2; stroke-dasharray: 2 3; fill: none; }
.tp-svg .trail { stroke: var(--ink); stroke-width: 2; fill: none; stroke-linejoin: round; stroke-linecap: round; }
.tp-svg .dot { fill: var(--ink); stroke: var(--paper); stroke-width: 2; }
.tp-svg .airpt { fill: var(--gas-o2); }
.tp-toggle { height: 28px; padding: 0 10px; border: 1px solid var(--line-2); border-radius: 7px; background: var(--paper); cursor: pointer; font-size: 12px; font-weight: 600; }
.tp-toggle:hover { background: var(--wash); }
.tp-toggle[aria-pressed="true"] { border-color: var(--danger); color: var(--danger); }
.tp-read { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; gap: 7px 10px; align-items: center; font-size: 13px; margin-top: 6px; }
.tp-read .k { color: var(--ink-2); }
.tp-read .bar { height: 6px; background: var(--wash); border-radius: 3px; overflow: hidden; }
.tp-read .bar i { display: block; height: 100%; border-radius: 3px; }
.tp-read .v { font-family: var(--mono); font-variant-numeric: tabular-nums; text-align: right; min-width: 6.8em; }
.tp-chips { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 12px; }
.tp-chip { display: inline-flex; align-items: center; gap: 6px; font-size: 12px; font-weight: 600; padding: 3px 10px 3px 6px; border-radius: 999px; background: var(--wash); }
.tp-chip b { display: inline-grid; place-items: center; width: 15px; height: 15px; border-radius: 50%; font-size: 10px; color: #ffffff; }
.tp-chip.ok b { background: var(--ok); }
.tp-chip.bad b { background: var(--danger); }
.tp-below { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; margin-top: 16px; }
@media (max-width: 760px) { .tp-below { grid-template-columns: minmax(0, 1fr); } }
.tp-card .f { font-family: var(--mono); font-size: 14px; margin: 8px 0 2px; }
.tp-card .x { font-size: 13px; color: var(--ink-2); margin: 8px 0 0; }
.tp-card .n { font-size: 12.5px; color: var(--muted); margin: 8px 0 0; }
.tp-table-wrap { overflow-x: auto; margin-top: 16px; border: 1px solid var(--line); border-radius: 10px; background: var(--paper); }
.tp-table { width: 100%; border-collapse: collapse; font-size: 13px; min-width: 680px; }
.tp-table caption { text-align: left; padding: 12px 14px 6px; font-weight: 700; font-size: 14px; }
.tp-table th, .tp-table td { text-align: left; padding: 8px 14px; border-top: 1px solid var(--line); vertical-align: top; }
.tp-table th { font-size: 12px; color: var(--muted); font-weight: 600; }
.tp-table tr.cur td { background: var(--hover); }
.tp-table td:first-child { font-weight: 700; white-space: nowrap; }
`;

  /* ---------- Poster for the library card ---------- */
  function poster(c, w, h, T) {
    let seed = 11;
    const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    c.fillStyle = T.paper; c.fillRect(0, 0, w, h);
    c.strokeStyle = T.grid; c.lineWidth = 1;
    for (let x = 0; x <= w; x += 20) { c.beginPath(); c.moveTo(x + 0.5, 0); c.lineTo(x + 0.5, h); c.stroke(); }
    for (let y = 0; y <= h; y += 20) { c.beginPath(); c.moveTo(0, y + 0.5); c.lineTo(w, y + 0.5); c.stroke(); }
    const L = 250, R = 400, cx = 325, top = 120, bot = 320, apex = 88;
    c.beginPath(); c.moveTo(L, bot); c.lineTo(L, top); c.lineTo(cx, apex); c.lineTo(R, top); c.lineTo(R, bot); c.closePath();
    c.fillStyle = T.paper; c.fill();
    c.save(); c.clip();
    for (let k = 0; k < 120; k++) {
      const x = L + 6 + r() * (R - L - 12), y = apex + 10 + r() * (bot - apex - 16);
      const fuelShare = (x - L) / (R - L);
      c.fillStyle = r() < fuelShare * 0.9 ? T["gas-fuel"] : T["gas-n2"];
      c.beginPath(); c.arc(x, y, 3.2, 0, Math.PI * 2); c.fill();
    }
    c.restore();
    c.strokeStyle = T["ink-2"]; c.lineWidth = 3;
    c.beginPath(); c.moveTo(L, bot); c.lineTo(L, top); c.lineTo(cx, apex); c.lineTo(R, top); c.lineTo(R, bot); c.closePath(); c.stroke();
    c.lineWidth = 3; c.strokeStyle = T.pipe;
    c.beginPath(); c.moveTo(80, bot - 40); c.lineTo(L, bot - 40); c.stroke();
    c.beginPath(); c.moveTo(cx + 40, apex + 14); c.lineTo(cx + 40, 50); c.lineTo(560, 50); c.stroke();
    c.setLineDash([8, 10]); c.lineWidth = 4;
    c.strokeStyle = T["gas-n2"]; c.beginPath(); c.moveTo(80, bot - 40); c.lineTo(L, bot - 40); c.stroke();
    c.strokeStyle = T["gas-fuel"]; c.beginPath(); c.moveTo(cx + 40, apex + 14); c.lineTo(cx + 40, 50); c.lineTo(560, 50); c.stroke();
    c.setLineDash([]);
    c.fillStyle = T.ink; c.font = `600 22px ${T.mono}`; c.textAlign = "left"; c.textBaseline = "middle";
    c.fillText("N₂", 84, bot - 62);
  }

  /* ---------- Mount ---------- */
  function mount(root, kit) {
    const { h, s } = kit;
    let T = kit.tokens();
    let mkey = "sweep";
    let g = makeGeom(METHODS[mkey].vessel);
    let lay = layout(mkey, g);
    let steps = build(mkey);
    let parts = [];
    let flowPhase = 0;
    let showBad = false;
    let lastKey = "";
    let lastStepIdx = -1;
    const rnd = Math.random;

    /* DOM */
    const seg = h("div", { class: "tp-methods", role: "group", "aria-label": "퍼지 방법" });
    for (const k of ORDER) {
      seg.append(h("button", { type: "button", "data-m": k, "aria-pressed": String(k === mkey), onclick: () => setMethod(k) },
        h("span", { class: "l" }, METHODS[k].label), h("span", { class: "s" }, METHODS[k].sub)));
    }
    const canvas = h("canvas", { class: "tp-canvas", role: "img", "aria-label": "퍼지 장면" });
    const vlv = (filled) => {
      const svg = s("svg", { viewBox: "0 0 18 10", class: "tp-vlv", "aria-hidden": "true" });
      svg.append(s("path", { d: "M1 1 L9 5 L1 9 Z M17 1 L9 5 L17 9 Z", fill: filled ? "var(--pipe)" : "var(--paper)", stroke: "var(--pipe)", "stroke-width": "1.2" }));
      return svg;
    };
    const legend = h("div", { class: "tp-legend" },
      h("span", null, h("i", { class: "tp-dot", style: "background:var(--gas-fuel)" }), "메탄(가연성)"),
      h("span", null, h("i", { class: "tp-dot", style: "background:var(--gas-o2)" }), "산소"),
      h("span", null, h("i", { class: "tp-dot", style: "background:var(--gas-n2)" }), "질소"),
      h("span", null, vlv(false), "밸브 열림"),
      h("span", null, vlv(true), "밸브 닫힘"));
    const stage = h("div", { class: "tp-stage" }, canvas, legend);
    const playerHost = h("div");

    /* Diagram */
    const DW = 340, DH = 300, dm = { l: 42, r: 14, t: 14, b: 40 };
    const dx = (o2) => dm.l + (o2 / 25) * (DW - dm.l - dm.r);
    const dy = (f) => DH - dm.b - (f / 100) * (DH - dm.t - dm.b);
    const svg = s("svg", { viewBox: `0 0 ${DW} ${DH}`, class: "tp-svg", role: "img", "aria-label": "메탄 연소범위 선도: 가로축 산소, 세로축 메탄 농도" });
    for (const o of [0, 5, 10, 15, 20, 25]) {
      svg.append(s("line", { x1: dx(o), x2: dx(o), y1: dy(0), y2: dy(100), class: o === 0 ? "axis" : "grid" }));
      svg.append(s("text", { x: dx(o), y: dy(0) + 14, class: "tick", "text-anchor": "middle" }, String(o)));
    }
    for (const f of [0, 20, 40, 60, 80, 100]) {
      svg.append(s("line", { x1: dx(0), x2: dx(25), y1: dy(f), y2: dy(f), class: f === 0 ? "axis" : "grid" }));
      svg.append(s("text", { x: dx(0) - 6, y: dy(f) + 3.5, class: "tick", "text-anchor": "end" }, String(f)));
    }
    svg.append(s("text", { x: (dx(0) + dx(25)) / 2, y: DH - 6, class: "lab", "text-anchor": "middle" }, "산소 농도 (vol%)"));
    svg.append(s("text", { x: 11, y: (dy(0) + dy(100)) / 2, class: "lab", "text-anchor": "middle", transform: `rotate(-90 11 ${(dy(0) + dy(100)) / 2})` }, "메탄 농도 (vol%)"));
    svg.append(s("polygon", { points: ZONE.map((p) => `${dx(p[0]).toFixed(1)},${dy(p[1]).toFixed(1)}`).join(" "), class: "zone" }));
    svg.append(s("text", { x: dx(21.6), y: dy(16.5), class: "zone-l", "text-anchor": "middle" }, "연소범위"));
    const airLine = s("line", { x1: dx(AIR), y1: dy(0), x2: dx(0), y2: dy(100), class: "airline" });
    svg.append(airLine);
    svg.append(s("text", { x: dx(3.8) + 4, y: dy(84), class: "lab" }, "공기 혼합선"));
    svg.append(s("line", { x1: dx(AIR), y1: dy(0), x2: dx(0), y2: dy(OSFC_DIAGRAM), class: "osfc" }));
    svg.append(s("text", { x: dx(0) + 5, y: dy(OSFC_DIAGRAM) - 6, class: "lab" }, `OSFC ≈ ${OSFC_DIAGRAM}%`));
    const badLabel = s("text", { x: dx(9.8) + 6, y: dy(53), class: "bad-l", visibility: "hidden" }, "바로 공기를 넣으면 연소범위 통과");
    svg.append(badLabel);
    svg.append(s("circle", { cx: dx(AIR), cy: dy(0), r: 4, class: "airpt" }));
    svg.append(s("text", { x: dx(AIR), y: dy(0) - 8, class: "lab", "text-anchor": "middle" }, "공기"));
    const trail = s("polyline", { class: "trail", points: "" });
    const dot = s("circle", { r: 5.5, class: "dot", cx: dx(0), cy: dy(100) });
    svg.append(trail, dot);
    const toggle = h("button", { type: "button", class: "tp-toggle", "aria-pressed": "false", onclick: () => {
      showBad = !showBad;
      toggle.setAttribute("aria-pressed", String(showBad));
      airLine.setAttribute("class", showBad ? "airline bad" : "airline");
      badLabel.setAttribute("visibility", showBad ? "visible" : "hidden");
    } }, "바로 공기를 넣으면?");
    const diagram = h("section", { class: "tp-panel", "aria-label": "연소범위 선도" },
      h("div", { class: "tp-hd" }, h("h3", null, "연소범위 선도 (메탄)"), toggle),
      h("p", { class: "tp-sub" }, "검은 선이 탱크 안 조성이 지나온 경로입니다. 붉은 영역에 들어가면 점화원이 있을 때 연소합니다."),
      svg);

    /* Readouts */
    const rows = {};
    const read = h("div", { class: "tp-read" });
    for (const [key, label, color] of [["P", "압력", "var(--ink-2)"], ["fuel", "메탄", "var(--gas-fuel)"], ["o2", "산소", "var(--gas-o2)"], ["n2", "질소", "var(--gas-n2)"]]) {
      const bar = h("i", { style: `background:${color};width:0%` });
      const v = h("span", { class: "v" });
      read.append(h("span", { class: "k" }, label), h("span", { class: "bar" }, bar), v);
      rows[key] = { bar, v };
    }
    const chipFlame = h("span", { class: "tp-chip" });
    const chipEntry = h("span", { class: "tp-chip" });
    const readPanel = h("section", { class: "tp-panel", "aria-label": "내부 상태" },
      h("h3", null, "내부 상태"),
      h("p", { class: "tp-sub" }, "산소 측정기(AT-101)와 가연성 가스 검지기(AT-102)가 읽는 값입니다."),
      read, h("div", { class: "tp-chips" }, chipFlame, chipEntry));

    /* Formula + comparison */
    const fCard = h("section", { class: "tp-panel tp-card" });
    const osfcCard = h("section", { class: "tp-panel tp-card" },
      h("h3", null, "OSFC: 공기를 넣어도 되는 연료 농도"),
      h("div", { class: "f" }, "OSFC ≈ LFL / (1 − z · LFL / 21)"),
      h("div", { class: "f" }, `메탄: z = 2, LFL 5% → 약 ${OSFC_EST.toFixed(1)}%`),
      h("p", { class: "x" }, `선도에서 공기 점과 연소범위 꼭짓점을 잇는 접선으로 읽으면 약 ${OSFC_DIAGRAM}%입니다. 추정식은 이보다 낮게 나오는 보수적인 값입니다.`),
      h("p", { class: "n" }, "z는 연료 1몰이 완전연소할 때 필요한 산소 몰수입니다(메탄 CH₄ + 2O₂ → CO₂ + 2H₂O)."));
    const tbody = h("tbody");
    for (const row of COMPARE) {
      tbody.append(h("tr", { "data-m": row[5] }, row.slice(0, 5).map((c) => h("td", null, c))));
    }
    const table = h("div", { class: "tp-table-wrap" },
      h("table", { class: "tp-table" },
        h("caption", null, "퍼지 방법 비교"),
        h("thead", null, h("tr", null, ["방법", "쓰는 곳", "원리", "장점", "주의"].map((c) => h("th", { scope: "col" }, c)))),
        tbody));

    root.append(
      h("style", null, CSS),
      seg,
      h("div", { class: "tp-grid" },
        h("div", { class: "tp-col" }, stage, playerHost),
        h("div", { class: "tp-col" }, diagram, readPanel)),
      h("div", { class: "tp-below" }, fCard, osfcCard),
      table);

    /* ---------- Canvas sizing ---------- */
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

    /* ---------- Particles ---------- */
    const N0 = 150;
    function targetCounts(st) {
      const total = Math.max(0, Math.round(N0 * st.P * (1 - st.liq)));
      const fuel = Math.round((total * st.fuel) / 100);
      const o2 = Math.round((total * st.o2) / 100);
      return { fuel, o2, n2: Math.max(0, total - fuel - o2) };
    }
    const liqY = (st) => g.yBot - st.liq * (g.yBot - g.yTop);
    function bounds(x, ly) {
      const y0 = g.topY(x) + 5;
      const y1 = Math.min(g.botY(x), ly) - 5;
      return y1 > y0 ? [y0, y1] : [(y0 + y1) / 2, (y0 + y1) / 2];
    }
    function randInside(ly) {
      let x = g.cx, b = bounds(x, ly);
      for (let k = 0; k < 12; k++) {
        x = g.L + 6 + rnd() * (g.R - g.L - 12);
        b = bounds(x, ly);
        if (b[1] - b[0] > 1) break;
      }
      return [x, b[0] + rnd() * (b[1] - b[0])];
    }
    function resetParts(st) {
      parts = [];
      const c = targetCounts(st), ly = liqY(st);
      for (const type of ["fuel", "o2", "n2"]) {
        for (let k = 0; k < c[type]; k++) {
          const p = randInside(ly);
          parts.push({ type, x: p[0], y: p[1], vx: (rnd() - 0.5) * 40, vy: (rnd() - 0.5) * 40, mode: "live" });
        }
      }
    }
    function exitPoint(open) {
      if (open.vac) return { x: g.vac.x - 3, y: g.vac.y };
      return { x: g.vent.x, y: g.vent.y + 3 };
    }
    function sourcePoint(type, open) {
      if (open.air && (type === "o2" || type === "n2")) return { x: g.inlet.x + 3, y: g.inlet.y };
      if (open.n2 && type === "n2") return mkey === "siphon" ? { x: g.topInlet.x, y: g.topInlet.y + 3 } : { x: g.inlet.x + 3, y: g.inlet.y };
      return null;
    }
    function reconcile(st, open, budget) {
      const want = targetCounts(st);
      const have = { fuel: 0, o2: 0, n2: 0 };
      for (const p of parts) if (p.mode !== "out") have[p.type]++;
      const ly = liqY(st);
      let n = budget;
      for (const type of ["fuel", "o2", "n2"]) {
        let d = want[type] - have[type];
        if (d < 0) {
          const cand = parts.filter((p) => p.type === type && p.mode !== "out");
          while (d < 0 && n > 0 && cand.length) {
            const idx = (rnd() * cand.length) | 0;
            const p = cand.splice(idx, 1)[0];
            const ex = exitPoint(open);
            p.mode = "out"; p.tx = ex.x; p.ty = ex.y;
            d++; n--;
          }
        }
        while (d > 0 && n > 0) {
          const src = sourcePoint(type, open);
          const tgt = randInside(ly);
          if (src) parts.push({ type, x: src.x, y: src.y, vx: 0, vy: 0, mode: "in", tx: tgt[0], ty: tgt[1] });
          else parts.push({ type, x: tgt[0], y: tgt[1], vx: 0, vy: 0, mode: "live" });
          d--; n--;
        }
      }
    }
    function moveParts(dt, st) {
      const ly = liqY(st);
      const keep = [];
      for (const p of parts) {
        if (p.mode === "out" || p.mode === "in") {
          const ddx = p.tx - p.x, ddy = p.ty - p.y, d = Math.hypot(ddx, ddy);
          if (d < 6) {
            if (p.mode === "out") continue;
            p.mode = "live";
          } else {
            const k = Math.min(1, ((p.mode === "out" ? 150 : 115) * dt) / d);
            p.x += ddx * k; p.y += ddy * k;
          }
        } else {
          p.vx += (rnd() - 0.5) * 520 * dt;
          p.vy += (rnd() - 0.5) * 520 * dt;
          const sp = Math.hypot(p.vx, p.vy);
          if (sp > 55) { p.vx *= 55 / sp; p.vy *= 55 / sp; }
          p.x += p.vx * dt; p.y += p.vy * dt;
          if (p.x < g.L + 5) { p.x = g.L + 5; p.vx = Math.abs(p.vx); }
          if (p.x > g.R - 5) { p.x = g.R - 5; p.vx = -Math.abs(p.vx); }
          const b = bounds(p.x, ly);
          if (p.y < b[0]) { p.y = b[0]; p.vy = Math.abs(p.vy); }
          if (p.y > b[1]) { p.y = b[1]; p.vy = -Math.abs(p.vy); }
        }
        keep.push(p);
      }
      parts = keep;
    }

    /* ---------- Drawing ---------- */
    function mixColor(st) {
      const n2 = n2Of(st);
      if (st.fuel >= n2 && st.fuel >= st.o2) return T["gas-fuel"];
      if (st.o2 > 12) return T["gas-o2"];
      return T["gas-n2"];
    }
    function polyline(pts) {
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let k = 1; k < pts.length; k++) ctx.lineTo(pts[k][0], pts[k][1]);
    }
    function drawValve(v, open) {
      ctx.save();
      ctx.translate(v.x, v.y);
      if (v.vertical) ctx.rotate(Math.PI / 2);
      ctx.beginPath();
      ctx.moveTo(-9, -6); ctx.lineTo(0, 0); ctx.lineTo(-9, 6); ctx.closePath();
      ctx.moveTo(9, -6); ctx.lineTo(0, 0); ctx.lineTo(9, 6); ctx.closePath();
      ctx.fillStyle = open ? T.paper : T.pipe;
      ctx.fill();
      ctx.lineWidth = 1.3; ctx.strokeStyle = T.pipe; ctx.stroke();
      ctx.restore();
      ctx.fillStyle = T.muted; ctx.font = font(9, 500, true); ctx.textAlign = "center"; ctx.textBaseline = "alphabetic";
      ctx.fillText(v.tag, v.x, v.y - 10);
    }
    function balloon(x, y, top, bottom) {
      ctx.beginPath(); ctx.arc(x, y, 12, 0, Math.PI * 2);
      ctx.fillStyle = T.paper; ctx.fill();
      ctx.lineWidth = 1.3; ctx.strokeStyle = T["ink-2"]; ctx.stroke();
      ctx.fillStyle = T.ink; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.font = `600 8.5px ${T.mono}`; ctx.fillText(top, x, y - 4);
      ctx.font = `500 7.5px ${T.mono}`; ctx.fillText(bottom, x, y + 5);
    }
    function draw(st, step) {
      const open = step.open;
      ctx.setTransform(dpr * scale, 0, 0, dpr * scale, 0, 0);
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = T.paper; ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = T.grid; ctx.lineWidth = 1;
      for (let x = 0; x <= W; x += 20) { ctx.beginPath(); ctx.moveTo(x + 0.5, 0); ctx.lineTo(x + 0.5, H); ctx.stroke(); }
      for (let y = 0; y <= H; y += 20) { ctx.beginPath(); ctx.moveTo(0, y + 0.5); ctx.lineTo(W, y + 0.5); ctx.stroke(); }

      /* pipes, then live flow on open lines */
      ctx.lineCap = "round"; ctx.lineJoin = "round";
      for (const p of lay.pipes) { polyline(p.pts); ctx.lineWidth = 2.2; ctx.strokeStyle = T.pipe; ctx.stroke(); }
      for (const p of lay.pipes) {
        if (!open[p.key]) continue;
        polyline(p.pts);
        ctx.setLineDash([5, 7]);
        ctx.lineDashOffset = -flowPhase * 34;
        ctx.lineWidth = 3.6;
        ctx.strokeStyle = p.color === "mix" ? mixColor(st) : T[p.color];
        ctx.stroke();
        ctx.setLineDash([]);
      }

      /* vessel body, gas tint, liquid, particles */
      g.outline(ctx);
      ctx.fillStyle = T.steel; ctx.fill();
      ctx.save();
      g.outline(ctx); ctx.clip();
      ctx.globalAlpha = 0.16 * (st.fuel / 100) * Math.min(1, st.P);
      ctx.fillStyle = T["gas-fuel"]; ctx.fillRect(0, 0, W, H);
      ctx.globalAlpha = 0.14 * (st.o2 / AIR);
      ctx.fillStyle = T["gas-o2"]; ctx.fillRect(0, 0, W, H);
      ctx.globalAlpha = 1;
      if (st.liq > 0.001) {
        const ly = liqY(st);
        ctx.fillStyle = T.water; ctx.globalAlpha = 0.5;
        ctx.beginPath();
        ctx.moveTo(g.L - 2, H);
        for (let x = g.L - 2; x <= g.R + 2; x += 6) ctx.lineTo(x, ly + Math.sin(x / 14 + flowPhase * 3) * 1.6);
        ctx.lineTo(g.R + 2, H); ctx.closePath(); ctx.fill();
        ctx.globalAlpha = 1;
      }
      for (const p of parts) {
        ctx.fillStyle = p.type === "fuel" ? T["gas-fuel"] : p.type === "o2" ? T["gas-o2"] : T["gas-n2"];
        ctx.beginPath(); ctx.arc(p.x, p.y, 2.7, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
      g.outline(ctx);
      ctx.lineWidth = 2.6; ctx.strokeStyle = T["ink-2"]; ctx.stroke();
      if (g.legs) {
        ctx.lineWidth = 2.2;
        for (const x of [g.L + 16, g.R - 16]) { ctx.beginPath(); ctx.moveTo(x, g.botY(x)); ctx.lineTo(x, g.yBot + 12); ctx.stroke(); }
      }
      ctx.fillStyle = T.ink; ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
      ctx.font = font(10.5, 600, true);
      ctx.fillText(g.tag, g.L, g.yBot + (g.legs ? 30 : 20));
      const tagW = ctx.measureText(g.tag + " ").width;
      ctx.font = font(10.5, 500); ctx.fillStyle = T["ink-2"];
      ctx.fillText(g.kind, g.L + tagW, g.yBot + (g.legs ? 30 : 20));

      /* flame arrester, pump, valves, boxes, ends */
      const fa = lay.fa;
      ctx.fillStyle = T.paper; ctx.strokeStyle = T.pipe; ctx.lineWidth = 1.3;
      ctx.fillRect(fa.x - 9, fa.y - 7, 18, 14); ctx.strokeRect(fa.x - 9, fa.y - 7, 18, 14);
      for (let k = -5; k <= 5; k += 2.5) { ctx.beginPath(); ctx.moveTo(fa.x + k, fa.y - 7); ctx.lineTo(fa.x + k, fa.y + 7); ctx.stroke(); }
      ctx.fillStyle = T.muted; ctx.font = font(9, 500, true); ctx.textAlign = "center";
      ctx.fillText("화염방지기", fa.x, fa.y + 19);
      if (lay.pump) {
        const pu = lay.pump;
        ctx.beginPath(); ctx.arc(pu.x, pu.y, 13, 0, Math.PI * 2);
        ctx.fillStyle = open.vac ? T.wash : T.paper; ctx.fill(); ctx.lineWidth = 1.4; ctx.strokeStyle = T.pipe; ctx.stroke();
        ctx.beginPath(); ctx.moveTo(pu.x - 7, pu.y - 9); ctx.lineTo(pu.x + 11, pu.y); ctx.lineTo(pu.x - 7, pu.y + 9); ctx.stroke();
        ctx.fillStyle = T["ink-2"]; ctx.font = font(10, 600); ctx.textAlign = "center";
        ctx.fillText("진공펌프", pu.x, pu.y + 28);
      }
      for (const v of lay.valves) drawValve(v, !!open[v.key]);
      for (const b of lay.boxes) {
        ctx.fillStyle = T.paper; ctx.strokeStyle = T["line-2"]; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.rect(b.x, b.y, b.w, b.h); ctx.fill(); ctx.stroke();
        ctx.fillStyle = T.ink; ctx.textAlign = "center"; ctx.font = font(10.5, 700);
        ctx.fillText(b.t, b.x + b.w / 2, b.y + 14);
        ctx.fillStyle = T.muted; ctx.font = font(9, 500);
        ctx.fillText(b.sub, b.x + b.w / 2, b.y + 26);
      }
      for (const e of lay.ends) {
        ctx.fillStyle = T.pipe;
        ctx.beginPath(); ctx.moveTo(e.x + 8, e.y); ctx.lineTo(e.x, e.y - 5); ctx.lineTo(e.x, e.y + 5); ctx.closePath(); ctx.fill();
        ctx.fillStyle = T["ink-2"]; ctx.font = font(10, 600);
        if (e.side === "above") { ctx.textAlign = "right"; ctx.fillText(e.t, 634, e.y - 10); }
        else { ctx.textAlign = "left"; ctx.fillText(e.t, e.x + 14, e.y + 4); }
      }

      /* instruments */
      ctx.strokeStyle = T["ink-2"]; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(g.pi.x, g.pi.y); ctx.lineTo(g.pi.x, 84); ctx.stroke();
      balloon(g.pi.x, 72, "PI", "101");
      ctx.fillStyle = T.ink; ctx.font = font(10.5, 600, true); ctx.textAlign = "right"; ctx.textBaseline = "middle";
      ctx.fillText(`${st.P.toFixed(2)} bar(a)`, g.pi.x - 18, 72);
      const ax = g.R + 52;
      ctx.setLineDash([3, 3]);
      for (const y of [214, 262]) { ctx.beginPath(); ctx.moveTo(g.R, y); ctx.lineTo(ax - 12, y); ctx.stroke(); }
      ctx.setLineDash([]);
      balloon(ax, 214, "AT", "101");
      balloon(ax, 262, "AT", "102");
      ctx.textAlign = "left"; ctx.textBaseline = "middle";
      ctx.fillStyle = T["ink-2"]; ctx.font = font(9.5, 500);
      ctx.fillText("산소", ax + 18, 207);
      ctx.fillText("메탄", ax + 18, 255);
      ctx.fillStyle = T.ink; ctx.font = font(11, 600, true);
      ctx.fillText(`${pct(st.o2)}%`, ax + 18, 221);
      ctx.fillText(`${pct(st.fuel)}%`, ax + 18, 269);
      ctx.textBaseline = "alphabetic";
    }

    /* ---------- Diagram + readouts ---------- */
    function trailPoints(i, p) {
      const pts = [];
      for (let k = 0; k <= i; k++) {
        const st = steps[k];
        const end = k < i ? 1 : p;
        const n = 10;
        for (let q = 0; q <= n; q++) {
          const u = (q / n) * end;
          const v = st.model(st.start, u);
          pts.push(`${dx(v.o2).toFixed(1)},${dy(v.fuel).toFixed(1)}`);
          if (u >= end) break;
        }
      }
      return pts.join(" ");
    }
    let lastRead = "";
    function updateSide(i, p, st) {
      const key = i + ":" + p.toFixed(3);
      if (key !== lastKey) {
        lastKey = key;
        trail.setAttribute("points", trailPoints(i, p));
        dot.setAttribute("cx", dx(st.o2).toFixed(1));
        dot.setAttribute("cy", dy(st.fuel).toFixed(1));
      }
      const n2 = n2Of(st);
      const sig = [st.P.toFixed(2), pct(st.fuel), pct(st.o2), pct(n2)].join("|");
      if (sig === lastRead) return;
      lastRead = sig;
      rows.P.v.textContent = `${st.P.toFixed(2)} bar(a)`;
      rows.P.bar.style.width = Math.min(100, (st.P / 4) * 100).toFixed(1) + "%";
      rows.fuel.v.textContent = `${pct(st.fuel)} %`;
      rows.fuel.bar.style.width = st.fuel.toFixed(1) + "%";
      rows.o2.v.textContent = `${pct(st.o2)} %`;
      rows.o2.bar.style.width = st.o2.toFixed(1) + "%";
      rows.n2.v.textContent = `${pct(n2)} %`;
      rows.n2.bar.style.width = n2.toFixed(1) + "%";
      const flame = inZone(st.o2, st.fuel);
      chipFlame.className = "tp-chip " + (flame ? "bad" : "ok");
      chipFlame.replaceChildren(h("b", { "aria-hidden": "true" }, flame ? "!" : "✓"), flame ? "연소범위 안" : "연소범위 밖");
      let entry, ok = false;
      if (st.o2 < 18) entry = "산소 결핍 · 출입 금지";
      else if (st.o2 >= 23.5) entry = "산소 과잉 · 출입 금지";
      else if (st.fuel >= 0.5) entry = "가연성 가스 잔류 · 출입 금지";
      else { entry = "적정공기 · 측정 후 출입"; ok = true; }
      chipEntry.className = "tp-chip " + (ok ? "ok" : "bad");
      chipEntry.replaceChildren(h("b", { "aria-hidden": "true" }, ok ? "✓" : "!"), entry);
    }

    function renderMethodInfo() {
      for (const b of seg.children) b.setAttribute("aria-pressed", String(b.dataset.m === mkey));
      const M = METHODS[mkey];
      fCard.replaceChildren(h("h3", null, `${M.label} 계산`), ...M.formula.map((f) => h("div", { class: "f" }, f)), h("p", { class: "x" }, M.example), h("p", { class: "n" }, M.note));
      for (const tr of tbody.children) tr.className = tr.dataset.m === mkey ? "cur" : "";
    }

    /* ---------- Player ---------- */
    function onJump(i) {
      resetParts(steps[i].start);
      lastKey = "";
    }
    function onFrame(i, p, sim) {
      const step = steps[i];
      const st = step.model(step.start, p);
      if (sim > 0) {
        reconcile(st, step.open, Math.max(1, Math.ceil(sim * 95)));
        moveParts(sim, st);
        flowPhase += sim;
      }
      if (i !== lastStepIdx) {
        lastStepIdx = i;
        canvas.setAttribute("aria-label", `${METHODS[mkey].label} ${i + 1}단계 ${step.title}: 메탄 ${pct(step.end.fuel)}%, 산소 ${pct(step.end.o2)}%`);
      }
      draw(st, step);
      updateSide(i, p, st);
    }
    size();
    resetParts(steps[0].start);
    const player = kit.createPlayer(playerHost, { steps, onFrame, onJump });

    function setMethod(k) {
      if (k === mkey) return;
      mkey = k;
      g = makeGeom(METHODS[k].vessel);
      lay = layout(k, g);
      steps = build(k);
      lastStepIdx = -1;
      renderMethodInfo();
      player.setSteps(steps);
    }
    renderMethodInfo();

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
    id: "tank-purge",
    title: "저장탱크 퍼지 (불활성화)",
    category: "FE",
    summary: "정비 전 탱크 안 가연성 가스를 질소로 몰아낸 뒤 공기로 바꾸는 과정입니다. 스위프·사이펀·압력·진공 퍼지를 연소범위 선도와 함께 봅니다.",
    tags: ["퍼지", "불활성화", "OSFC", "연소범위 선도", "밀폐공간"],
    added: "2026-12-02",
    poster,
    mount,
  });
})();
