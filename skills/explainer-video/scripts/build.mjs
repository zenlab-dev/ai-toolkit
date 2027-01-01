// script.json + timing.json + theme -> index.html (a HyperFrames composition).
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
const here = path.dirname(fileURLToPath(import.meta.url));
const proj = path.resolve(process.argv[2]), home = process.env.EXPLAINER_HOME;
const read = f => JSON.parse(fs.readFileSync(path.join(proj, f), "utf8"));
const S = read("script.json"), T = read("timing.json");
const theme = process.argv[3] || S.theme || "tide";
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
// *word* in any on-screen text marks the highlight. A number keeps its unit on the same line.
const rich = s => esc(s).replace(/([A-Za-z\d]) (?=[\u4e00-\u9fff])/g, "$1\u00a0").replace(/\*(.+?)\*/g, "<em>$1</em>");
const die = m => { console.error("build: " + m); process.exit(1); };

const js = [];                       // timeline calls, absolute seconds
const r = n => Math.round(n * 1000) / 1000;
const from = (sel, vars, at, to = {}) => js.push(`tl.fromTo(${JSON.stringify(sel)},${JSON.stringify(vars)},${JSON.stringify({ duration: .6, ease: "power3.out", ...to })},${r(at)});`);
const rise = (sel, at, d = .6) => from(sel, { opacity: 0, y: 36 }, at, { opacity: 1, y: 0, duration: d });
const wipe = (sel, at, d = .9, axis = "scaleX") => from(sel, { [axis]: 0 }, at, { [axis]: 1, duration: d, ease: "power2.inOut" });

// Rolling number. Pure transforms, so any frame can be drawn on its own.
let rollId = 0;
function roll(value, at, d = 1.1) {
  const id = "r" + rollId++;
  const html = [...String(value)].map((c, i) => {
    if (!/\d/.test(c)) return `<span class="ch">${esc(c)}</span>`;
    from(`#${id}-${i}`, { yPercent: 0 }, at + i * .05, { yPercent: -10 * (+c + 10) / 2, duration: d, ease: "power3.inOut" });
    return `<span class="dg"><span class="dc" id="${id}-${i}">${[..."01234567890123456789"].map(n => `<i>${n}</i>`).join("")}</span></span>`;
  }).join("");
  return `<span class="roll" id="${id}" data-value="${esc(value)}" data-layout-ignore>${html}</span>`;
}

const head = (s, id, at) => {
  if (!s.heading) return "";
  rise(`#${id} .heading`, at);
  return `<h2 class="heading">${rich(s.heading)}</h2>`;
};
const note = (s, id, at) => { if (!s.note) return ""; rise(`#${id} .note`, at, .4); return `<p class="note">${rich(s.note)}</p>`; };
// Dashed thresholds across a chart, one or a list: {value, label, beat, x}. x is the label's left edge in percent; right-aligned without it.
const limits = (list, id, at, y) => [list || []].flat().map((x, i) => {
  wipe(`#${id} .limit${i} i`, at(x.beat ?? 0), .7); if (x.label) rise(`#${id} .limit${i} span`, at(x.beat ?? 0) + .4, .4);
  return `<div class="limit limit${i}" style="top:${r(y(x.value))}px"><i></i>${x.label ? `<span style="${x.x == null ? "right:0" : `left:${x.x}%`}">${rich(x.label)}</span>` : ""}</div>`;
}).join("");
// Line icons on a 24 grid, for flow nodes and quotes.
const ICONS = {
  barrel: "M6 3h12M6 21h12M7 3c-1.3 6-1.3 12 0 18M17 3c1.3 6 1.3 12 0 18M6 9h12M6 15h12", drop: "M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11zM9 14a3 3 0 0 0 3 3",
  coins: "M4 7c0-1.700 3.600-3 8-3s8 1.300 8 3-3.600 3-8 3-8-1.300-8-3zM4 7v5c0 1.700 3.600 3 8 3s8-1.300 8-3V7M4 12v5c0 1.700 3.600 3 8 3s8-1.300 8-3v-5", chart: "M4 4v16h16M7 15l4-5 3 3 5-7M15 6h4v4",
  person: "M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM4 21c0-4 3.500-6 8-6s8 2 8 6", search: "M10.500 4a6.500 6.500 0 1 0 0 13 6.500 6.500 0 0 0 0-13zM15.500 15.500L21 21",
  refresh: "M20 11a8 8 0 0 0-14.500-4L4 9M4 4v5h5M4 13a8 8 0 0 0 14.500 4l1.500-2M20 20v-5h-5", cart: "M3 4h3l2.500 11h10L21 7H7M10 20h.01M17 20h.01",
  gauge: "M4 18a9 9 0 1 1 16 0zM12 15l4-5", tag: "M4 4h8l8 8-8 8-8-8zM8.500 8.500h.01", layers: "M12 3l9 5-9 5-9-5zM3 12l9 5 9-5M3 16l9 5 9-5",
};
const icon = (n, c = "icon") => { if (!ICONS[n]) die(`unknown icon "${n}" (have: ${Object.keys(ICONS).join(", ")})`); return `<svg class="${c}" viewBox="0 0 24 24"><path d="${ICONS[n]}"/></svg>`; };
// Frames that point at one column when its sentence starts: [{index, beat}]. Each one leaves when the next arrives.
const spots = (s, id, at, n) => (s.spots || []).map((x, i, a) => {
  rise(`#${id} .spot${i}`, at(x.beat), .35);
  if (a[i + 1]) js.push(`tl.to("#${id} .spot${i}",{opacity:0,duration:.25},${r(at(a[i + 1].beat) - .1)});`);
  return `<div class="spot spot${i}" style="left:${x.index / n * 100}%;width:${(x.span ?? 1) / n * 100}%"></div>`;
}).join("");
const asset = f => { if (!fs.existsSync(path.join(proj, f))) die(`${f} is not in the project folder`); return esc(f); };
const max = a => Math.max(...a.map(i => Math.abs(i.value)));

const L = {
  cover(s, id, at, sc) {
    wipe(`#${id} .rule`, at(0) - .2, 1);
    s.title.forEach((_, i) => from(`#${id} .t${i}`, { yPercent: 110 }, at(0) - .25 + i * .18, { yPercent: 0, duration: .8 }));
    rise(`#${id} .sub`, at(s.subBeat ?? 0) + .7);
    if (s.art) js.push(`tl.fromTo("#${id} .art",{scale:1},{scale:1.05,duration:${r(sc.end - sc.start)},ease:"none"},${r(sc.start)});`);
    return `<div class="cover${S.logo ? " with-logo" : ""}">${s.art ? `<img class="art" src="${asset(s.art)}" alt="">` : ""}${S.logo ? `<img class="logo" src="${asset(S.logo)}" alt="">` : ""}<p class="kicker">${rich(s.kicker)}</p><div class="rule"></div>
      <h1>${s.title.map((t, i) => `<span class="mask"><span class="t${i} ln">${rich(t)}</span></span>`).join("")}</h1>
      <p class="sub">${rich(s.sub)}</p></div>`;
  },
  number(s, id, at) {
    const b = at(s.beat ?? 0); rise(`#${id} .big`, b, .4);
    (s.facts || []).forEach((f, i) => rise(`#${id} .f${i}`, at(f.beat ?? 0) + .2 + i * .1));
    return head(s, id, at(0) - .3) + `<div class="number"><div class="big">${roll(s.value, b)}<span class="unit">${esc(s.unit)}</span></div>
      <div class="facts">${(s.facts || []).map((f, i) => `<div class="fact f${i} ${f.tone || ""}"><b>${esc(f.value)}</b><span>${rich(f.label)}</span></div>`).join("")}</div></div>` + note(s, id, at(0) + .6);
  },
  bars(s, id, at) {
    const m = s.max ?? max(s.items);
    const rows = s.items.map((it, i) => {
      const b = at(it.beat ?? 0) + (it.delay ?? 0);
      from(`#${id} .b${i}`, { opacity: 0 }, b - .1, { opacity: 1, duration: .3 }); wipe(`#${id} .b${i} .fill`, b + .1); rise(`#${id} .b${i} .val`, b + .5, .4);
      return `<div class="bar b${i} ${it.tone || ""}"><span class="lab">${rich(it.label)}</span><div class="track"><div class="fill" style="width:${Math.abs(it.value) / m * 100}%"></div></div><span class="val"><b>${esc(it.display ?? it.value)}</b>${esc(s.unit)}</span></div>`;
    }).join("");
    return head(s, id, at(0) - .3) + `<div class="bars">${rows}</div>` + note(s, id, at(0) + .6);
  },
  columns(s, id, at) {
    const m = s.max ?? max(s.items);
    const many = s.items.length > 7, h = 400;
    const cols = s.items.map((it, i) => {
      const b = at(it.beat ?? 0) + (it.delay ?? i * (many ? .06 : .12));
      wipe(`#${id} .c${i} .fill`, b, .8, "scaleY"); rise(`#${id} .c${i} .val`, b + .4, .4);
      return `<div class="col c${i} ${it.tone || ""}"><span class="val">${esc(it.display ?? it.value)}</span><div class="fill" style="height:${Math.abs(it.value) / m * 400}px"></div><span class="lab">${esc(it.label)}</span></div>`;
    }).join("");
    return head(s, id, at(0) - .3) + `<div class="columns${many ? " many" : ""}">${cols}${spots(s, id, at, s.items.length)}${s.limit ? `<div class="over">${limits(s.limit, id, at, v => h - v / m * h)}</div>` : ""}</div>` + note(s, id, at(0) + .6);
  },
  line(s, id, at) {
    const v = s.points.map(p => p.value), all = [...v, ...(s.also || []).flatMap(a => a.values)], hi = s.max ?? Math.max(...all), lo = s.min ?? Math.min(0, ...all), W = 1540, H = s.also ? 400 : 440;
    const extra = (s.also || []).map((a, k) => {
      js.push(`tl.fromTo("#${id} .p${k}",{strokeDashoffset:1},{strokeDashoffset:0,duration:${s.draw ?? 1.8},ease:"power1.inOut"},${r(at(a.beat ?? s.beat ?? 0))});`);
      return `<polyline class="path p${k} second" pathLength="1" points="${a.values.map((x, i) => [r(i * W / (v.length - 1)), r(H - (x - lo) / (hi - lo) * H)].join()).join(" ")}"/>`;
    }).join("");
    const key = s.also ? `<p class="key"><span>${rich(s.label)}</span>${s.also.map(a => `<span class="second">${rich(a.label)}</span>`).join("")}</p>` : "";
    const xy = s.points.map((p, i) => [r(i * W / (v.length - 1)), r(H - (p.value - lo) / (hi - lo) * H)]), b = at(s.beat ?? 0);
    js.push(`tl.fromTo("#${id} .main",{strokeDashoffset:1},{strokeDashoffset:0,duration:${s.draw ?? 1.8},ease:"power1.inOut"},${r(b)});`);
    // place: above (default), left, right or below the dot. pins sit between points: {at: 4.65, value, label, beat}.
    const dots = [...s.points.map((p, i) => ({ ...p, x: xy[i][0], y: xy[i][1] })).filter(p => p.mark), ...(s.pins || []).map(p => ({ ...p, mark: p.label, x: r(p.at * W / (v.length - 1)), y: r(H - (p.value - lo) / (hi - lo) * H) }))];
    const marks = dots.map((p, i) => {
      rise(`#${id} .m${i}`, at(p.beat ?? s.beat ?? 0) + (p.beat == null ? (s.draw ?? 1.8) : .1), .4);
      return `<div class="mark m${i}" style="left:${p.x}px;top:${p.y}px"><i></i><span class="${p.place || "above"}">${rich(p.mark)}</span></div>`;
    }).join("");
    const ticks = s.points.map((p, i) => p.label ? `<span class="tick" style="left:${xy[i][0]}px;top:${H + 14}px">${esc(p.label)}</span>` : "").join("");
    return head(s, id, at(0) - .3) + key + `<div class="chart" style="width:${W}px;height:${H + 60}px"><svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}"><path class="base" d="M0 ${H}H${W}"/>${extra}<polyline class="path main" pathLength="1" points="${xy.map(p => p.join()).join(" ")}"/></svg>${limits(s.limit, id, at, v => H - (v - lo) / (hi - lo) * H)}${marks}${ticks}</div>` + note(s, id, at(0) + .6);
  },
  // Start, what was added and taken away, and the result. {total:true} starts from zero; {from:0} starts a new stack there.
  bridge(s, id, at) {
    let run = 0; const H = 400, n = s.items.length;
    const seg = s.items.map(it => { const a = it.total ? 0 : it.from ?? run, b = it.total ? it.value : a + it.value; run = b; return { lo: Math.min(a, b), hi: Math.max(a, b), end: b }; });
    const m = Math.max(...seg.map(g => g.hi));
    const cols = s.items.map((it, i) => {
      const b = at(it.beat ?? 0) + (it.delay ?? 0), g = seg[i], top = H - g.hi / m * H;
      wipe(`#${id} .c${i} .fill`, b, .8, "scaleY"); rise(`#${id} .c${i} .val`, b + .4, .4); rise(`#${id} .c${i} .lab`, b, .4);
      const join = i < n - 1 && s.items[i + 1].from == null;
      if (join) from(`#${id} .c${i} .join`, { opacity: 0 }, b + .7, { opacity: 1, duration: .3 });
      const tone = it.tone || (it.total ? "" : it.value < 0 ? "hot" : "accent2");
      return `<div class="step c${i} ${tone}" style="left:${i / n * 100}%;width:${100 / n}%"><span class="val" style="bottom:${r(H - top + 74)}px">${esc(it.display ?? it.value)}</span><div class="fill" style="top:${r(top)}px;height:${r((g.hi - g.lo) / m * H)}px;transform-origin:50% ${it.value < 0 ? 0 : 100}%"></div>${join ? `<div class="join" style="top:${r(H - g.end / m * H)}px"></div>` : ""}<span class="lab">${rich(it.label)}</span></div>`;
    }).join("");
    return head(s, id, at(0) - .3) + `<div class="bridge">${cols}</div>` + note(s, id, at(0) + .6);
  },
  // Two measures over the same years, one above the other, so neither needs a second axis.
  pair(s, id, at) {
    const row = (k, label, tone) => {
      const m = Math.max(...s.items.map(i => i[k])), b = at(s[k + "Beat"] ?? 0);
      const cells = s.items.map((it, i) => { wipe(`#${id} .${k}${i}`, b + i * .06, .7, "scaleY"); return `<div><b>${esc(it[k + "Show"] ?? it[k])}</b><div class="fill ${k}${i}" style="height:${r(it[k] / m * 134)}px"></div></div>`; }).join("");
      rise(`#${id} .row-${k}`, b - .1, .4);
      return `<div class="row row-${k} ${tone}"><p>${rich(label)}</p><div class="cells">${cells}</div></div>`;
    };
    return head(s, id, at(0) - .3) + `<div class="pair">${row("top", s.topLabel, "warm")}${row("bottom", s.bottomLabel, "")}<div class="cells years">${s.items.map(i => `<span>${esc(i.label)}</span>`).join("")}</div>${spots(s, id, at, s.items.length)}</div>` + note(s, id, at(0) + .6);
  },
  // Shares of a whole. center: {value, label} for the total in the middle.
  donut(s, id, at) {
    const sum = s.items.reduce((a, i) => a + i.value, 0); let off = 0;
    const arcs = s.items.map((it, i) => {
      const len = it.value / sum * 100, d = `M200 200 m0 -150 a150 150 0 1 1 -0.01 0`, b = at(it.beat ?? 0) + (it.delay ?? i * .5);
      from(`#${id} .d${i}`, { strokeDasharray: "0 100" }, b, { strokeDasharray: `${r(Math.max(0, len - .8))} 100`, duration: .9, ease: "power2.inOut" }); rise(`#${id} .l${i}`, b + .3);
      const el = `<path class="arc d${i} ${it.tone || ""}" pathLength="100" d="${d}" stroke-dashoffset="${r(-off)}"/>`; off += len; return el;
    }).join("");
    return head(s, id, at(0) - .3) + `<div class="donut"><div class="ring"><svg viewBox="0 0 400 400" width="560" height="560">${arcs}</svg>${s.center ? `<p><b>${esc(s.center.value)}</b><span>${rich(s.center.label)}</span></p>` : ""}</div><ul>${s.items.map((it, i) => `<li class="l${i} ${it.tone || ""}"><b>${esc(it.display ?? it.value)}</b><span>${rich(it.label)}</span></li>`).join("")}</ul></div>` + note(s, id, at(0) + .6);
  },
  // A grid of outcomes. Cells at or above `limit` light up at `limitBeat`.
  heat(s, id, at) {
    const rows = s.cells.map((c, i) => {
      rise(`#${id} .h${i}`, at(s.beat ?? 0) + i * .12, .4);
      return `<div class="hr h${i}"><span class="rl">${esc(s.rows[i])}</span>${c.map((x, j) => {
        const ok = x >= s.limit; if (ok) { from(`#${id} .x${i}-${j} i`, { opacity: 0 }, at(s.limitBeat ?? 0), { opacity: 1, duration: .5 }); js.push(`tl.to("#${id} .x${i}-${j} b",{color:getComputedStyle(document.documentElement).getPropertyValue("--bg").trim()||"#000",duration:.5},${r(at(s.limitBeat ?? 0))});`); }
        return `<span class="cell x${i}-${j}" style="--a:${r(Math.min(1, x / s.limit) * 46)}%">${ok ? "<i></i>" : ""}<b>${x.toFixed(s.digits ?? 1)}</b></span>`;
      }).join("")}</div>`;
    }).join("");
    return head(s, id, at(0) - .3) + `<div class="heat"><div class="hr top"><span class="rl">${rich(s.corner)}</span>${s.cols.map(c => `<span class="cl">${esc(c)}</span>`).join("")}</div>${rows}</div>` + note(s, id, at(0) + .6);
  },
  // Facts side by side: one row per measure, one column per thing compared.
  table(s, id, at) {
    const row = (x, i) => { rise(`#${id} .tr${i}`, at(x.beat ?? 0) + (x.delay ?? 0), .45); return `<div class="tr tr${i} ${x.tone || ""}"><span>${rich(x.label)}</span>${x.cells.map(c => `<b>${rich(c)}</b>`).join("")}</div>`; };
    rise(`#${id} .th`, at(0));
    return head(s, id, at(0) - .3) + `<div class="table"><div class="tr th"><span></span>${s.cols.map(c => `<b>${rich(c)}</b>`).join("")}</div>${s.rows.map(row).join("")}</div>` + note(s, id, at(0) + .6);
  },
  flow(s, id, at) {
    const n = s.nodes.map((x, i) => {
      const b = at(x.beat ?? 0) + (x.delay ?? 0);
      if (i && s.arrows !== false) wipe(`#${id} .a${i}`, b, .45); rise(`#${id} .n${i}`, b + (i ? .3 : 0));
      return (i ? s.arrows === false ? `<div class="gap"></div>` : `<div class="arrow a${i}"></div>` : "") + `<div class="node n${i} ${x.tone || ""}">${x.icon ? icon(x.icon) : ""}<b>${rich(x.title)}</b><span>${rich(x.text)}</span></div>`;
    }).join("");
    return head(s, id, at(0) - .3) + `<div class="flow">${n}</div>` + note(s, id, at(0) + .6);
  },
  list(s, id, at) {
    const n = s.items.map((x, i) => {
      rise(`#${id} .i${i}`, at(x.beat ?? i) + (x.delay ?? 0)); wipe(`#${id} .i${i} .rule`, at(x.beat ?? i) + (x.delay ?? 0), .7);
      return `<li class="i${i}"><div class="rule"></div><b>${rich(x.title)}</b><span>${rich(x.text)}</span></li>`;
    }).join("");
    return head(s, id, at(0) - .3) + `<ul class="list">${n}</ul>` + note(s, id, at(0) + .6);
  },
  quote(s, id, at) {
    s.lines.forEach((l, i) => rise(`#${id} .q${i}`, at(l.beat ?? 0) + (l.delay ?? i * .25) - .1, .7));
    if (s.icon || s.picture) rise(`#${id} .side`, at(0), .8);
    const side = s.picture ? `<img class="side" src="${asset(s.picture)}" alt="">` : s.icon ? icon(s.icon, "side") : "";
    return `${side}<blockquote>${s.lines.map((l, i) => `<p class="q${i}">${rich(l.text ?? l)}</p>`).join("")}</blockquote>` + note(s, id, at(0) + .6);
  },
  // Your own footage: a photo or a clip, full frame, with a label and its source.
  media(s, id, at, sc) {
    if (!fs.existsSync(path.join(proj, s.src))) die(`scene ${s.id}: ${s.src} is not in the project folder`);
    const d = r(sc.end - sc.start), video = /\.(mp4|mov|webm|m4v)$/i.test(s.src);
    js.push(`tl.fromTo("#${id} .shot",{scale:${s.zoomFrom ?? 1}},{scale:${s.zoomTo ?? 1.07},duration:${d},ease:"none"},${r(sc.start)});`);
    if (s.label) rise(`#${id} .plate`, at(s.beat ?? 0));
    const el = video
      ? `<video id="${id}-v" src="${esc(s.src)}" muted playsinline data-start="${r(sc.start)}" data-duration="${d}" data-media-start="${s.trim ?? 0}"></video>`
      : `<img src="${esc(s.src)}" alt="">`;
    return `<div class="media"><div class="shot" style="transform-origin:${esc(s.focus || "50% 50%")}">${el}</div><div class="shade"></div>${s.label ? `<div class="plate"><b>${rich(s.label)}</b>${s.source ? `<span>${rich("图源：" + s.source)}</span>` : ""}</div>` : ""}</div>`;
  },
};

const scenes = S.scenes.map((s, i) => {
  const sc = T.scenes[i];
  if (!sc || sc.id !== s.id || sc.beats.length !== s.narration.length) die("timing.json is older than script.json; run the voice step first");
  s.narration.forEach((n, j) => { const say = n.say ?? n, b = sc.beats[j]; if (b.say !== say || b.caption !== (n.show ?? say)) die(`scene ${s.id}: sentence ${j} changed after the voice was recorded; run the voice step first`); });
  if (!L[s.layout]) die(`scene ${s.id}: unknown layout "${s.layout}" (have: ${Object.keys(L).join(", ")})`);
  const at = b => { if (!sc.beats[b]) die(`scene ${s.id}: beat ${b} does not exist (it has ${sc.beats.length})`); return sc.beats[b].start; };
  const id = "s-" + s.id, body = L[s.layout](s, id, at, sc);
  if (i < S.scenes.length - 1) js.push(`tl.to("#${id} .body",{opacity:0,y:-28,duration:.3,ease:"power2.in"},${r(sc.end - .32)});`);
  const full = ["cover", "media"].includes(s.layout) ? " full" : "";
  return `<section id="${id}" class="clip scene ${s.layout}-scene${full}" data-start="${sc.start}" data-duration="${r(sc.end - sc.start)}" data-track-index="0"><div class="body">${body}</div></section>`;
}).join("\n");

const caps = T.scenes.flatMap((s, i) => s.beats.map((b, j) => {
  const next = s.beats[j + 1]?.start ?? s.end - .3, full = ["cover", "media"].includes(S.scenes[i].layout) ? " on-cover" : "";
  return `<p class="clip cap${full}" id="cap-${i}-${j}" data-start="${b.start}" data-duration="${r(Math.min(next, b.end + .5) - b.start)}" data-track-index="1" data-track-kind="captions">${esc(b.caption)}</p>`;
})).join("\n");

// Header on body scenes: series, chapter, and a progress rail with one tick per scene.
js.push(`tl.fromTo("#rail-fill",{scaleX:0},{scaleX:1,duration:${T.total},ease:"none"},0);`);
// Scenes with a `chapter` turn the rail into named parts, and `mascot` (an inline SVG) walks along it.
const chapters = S.scenes.flatMap((s, i) => s.chapter ? [{ name: s.chapter, start: i ? T.scenes[i].start : 0 }] : []);
if (chapters.length && chapters[0].start) die("the first scene needs a chapter too");
const pct = t => r(t / T.total * 100);
const ticks = (chapters.length ? chapters : T.scenes).slice(1).map(s => `<i style="left:${pct(s.start)}%"></i>`).join("");
let names = "", walker = "";
if (chapters.length) {
  const step = .24, steps = Math.floor(T.total / step) - 1;
  names = chapters.map((c, i) => {
    const end = chapters[i + 1]?.start ?? T.total;
    js.push(`tl.set("#ch${i}",{color:css("--bg")},${r(c.start)});tl.fromTo("#ch${i} i",{opacity:0},{opacity:1,duration:.01},${r(c.start)});`);
    if (i < chapters.length - 1) js.push(`tl.set("#ch${i}",{color:css("--accent")},${r(end)});tl.to("#ch${i} i",{opacity:0,duration:.01},${r(end)});`);
    if (i) js.push(`tl.to("#walker .hop",{y:-12,duration:.2,repeat:1,yoyo:true,ease:"power2.out"},${r(c.start - .2)});`);
    return `<span class="ch-name" id="ch${i}" style="left:${pct(c.start)}%;width:${pct(end - c.start)}%"><i></i><b>${esc(c.name)}</b></span>`;
  }).join("");
  const who = S.mascot ? fs.readFileSync(path.join(proj, asset(S.mascot)), "utf8") : `<u></u>`;
  walker = `<div id="walker"><div class="hop"><div class="sway">${who}</div></div></div>`;
  js.push(`tl.fromTo("#walker",{x:0},{x:1800,duration:${T.total},ease:"none"},0);`);
  if (S.mascot) js.push(`tl.fromTo("#walker .sway",{rotation:-4},{rotation:4,duration:${step * 2},repeat:${Math.floor(steps / 2) - 1},yoyo:true,ease:"sine.inOut"},0);`,
    ...["l", "r"].filter(f => who.includes(`foot-${f}`)).map(f => `tl.fromTo("#walker .foot-${f}",{y:${f === "l" ? 0 : -5}},{y:${f === "l" ? -5 : 0},duration:${step},repeat:${steps},yoyo:true,ease:"sine.inOut"},0);`));
}
const heads = S.scenes.map((s, i) => ["cover", "media"].includes(s.layout) ? "" :
  `<div class="clip head" id="h-${s.id}" data-start="${T.scenes[i].start}" data-duration="${r(T.scenes[i].end - T.scenes[i].start)}" data-track-index="2"><span>${S.logo ? `<img src="${asset(S.logo)}" alt="">` : ""}${esc(S.series)}</span><span>${esc(S.disclaimer)}</span></div>`).join("\n");

fs.mkdirSync(path.join(proj, "lib"), { recursive: true });
fs.copyFileSync(path.join(home, "node_modules/gsap/dist/gsap.min.js"), path.join(proj, "lib/gsap.min.js"));
for (const f of ["NotoSansSC.ttf", "Archivo.ttf"]) fs.copyFileSync(path.join(home, "fonts", f), path.join(proj, "lib", f));
const css = fs.readFileSync(path.join(here, `../themes/${theme}.css`), "utf8") + fs.readFileSync(path.join(here, "base.css"), "utf8");
fs.writeFileSync(path.join(proj, "index.html"), `<!DOCTYPE html>
<html lang="zh-CN"><head><meta charset="utf-8"><title>${esc(S.title)}</title><style>
${css}</style></head><body>
<div id="root" data-composition-id="root" data-width="1920" data-height="1080" data-start="0" data-duration="${T.total}" data-fps="30"${chapters.length ? ` class="chaptered"` : ""}>
${scenes}
${heads}
<div id="rail"><div id="rail-fill"></div>${ticks}${walker}</div>${names && `<div id="names">${names}</div>`}
${caps}
<audio id="voice" src="audio/mix.wav" data-start="0" data-duration="${T.total}" data-track-index="3"></audio>
</div>
<script src="lib/gsap.min.js"></script><script>
const tl=gsap.timeline({paused:true}),css=n=>getComputedStyle(document.documentElement).getPropertyValue(n).trim();
${js.join("\n")}
window.__timelines=window.__timelines||{};window.__timelines["root"]=tl;
</script></body></html>
`);
console.log(`index.html: ${S.scenes.length} scenes, ${T.total}s, theme ${theme}`);

// Upload covers, drawn on their own pages: no caption, no progress rail.
const c0 = S.scenes.find(s => s.layout === "cover");
for (const [name, w] of [["cover", 1920], ["cover-4x3", 1440]]) if (c0) fs.writeFileSync(path.join(proj, name + ".html"), `<!DOCTYPE html><html lang="zh-CN"><head><meta charset="utf-8"><style>${css}body{width:${w}px;height:1080px;overflow:hidden}#root{width:${w}px}</style></head><body><div id="root" class="still ${name === "cover" ? "" : name}">${L.cover(c0, "still", () => 0, { start: 0, end: 1 })}</div></body></html>`);
