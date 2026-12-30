
(() => {
  "use strict";
  const Q = new URLSearchParams(location.search);
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches || Q.has("static");
  const R = Math.random, $ = s => document.querySelector(s);

  const SCHOOL_NAMES = { rodez: "Rodez", telecom: "Telecom", isep: "ISEP" };
  const PUBLIC = document.body.hasAttribute("data-public");
  const SCHOOL = !PUBLIC && SCHOOL_NAMES[(Q.get("school") || "").toLowerCase()] ? Q.get("school").toLowerCase() : "";
  const TEACHER = Q.has("teacher") && !PUBLIC, NO_NOTES = PUBLIC || (!!SCHOOL && !TEACHER);
  const PRESENTER = Q.has("presenter") && !NO_NOTES, PRINT = Q.has("print");
  if (SCHOOL) {
    document.querySelectorAll(".slide").forEach(s => { if (!s.dataset.for.split(" ").includes(SCHOOL)) s.remove(); });
    if (NO_NOTES) { document.querySelectorAll(".notes, .notes-alt").forEach(n => n.remove()); $("#notes").remove(); document.body.classList.add("student"); }
    document.querySelectorAll(".slide").forEach((s, i) => { s.dataset.orig = s.dataset.n; s.dataset.n = i + 1; scrubSchool(s); });
    const fr = $("#foot .fr"); fr.textContent = fr.textContent.replace(/^Telecom Paris.*(\d{4})\s*$/, "$1");
  }
  function scrubSchool(s) {
    const Me = SCHOOL_NAMES[SCHOOL], me = SCHOOL, cap = t => t.charAt(0).toUpperCase() + t.slice(1);
    const fix = t => t
      .replace(/ADVANCED · TELECOM/g, "ADVANCED")   // kicker of decks built before work-65 (now plain "ADVANCED")
      .replace(/^Telecom warm-up/, "Warm-up").replace(/^Telecom, flipped:/, "Flipped:")
      .replace(/\s*\((?:Rodez, ISEP, base of Telecom)\)/, "")
      .replace(/\s*\(Telecom: ([^)]*)\)/, (m, a) => me === "telecom" ? " (" + cap(a) + ")" : "")
      .replace(/^Telecom Paris 04\/01.*(\d{4})\s*$/, "$1");
    const textNodes = el => { const out = [], w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); while (w.nextNode()) out.push(w.currentNode); return out; };
    const setText = (p, t) => { const ns = textNodes(p); if (ns.length) { ns[0].nodeValue = t; ns.slice(1).forEach(n => n.nodeValue = ""); } };
    const stage = s.querySelector(".stage");
    textNodes(stage).forEach(n => { const v = fix(n.nodeValue); if (v !== n.nodeValue) n.nodeValue = v; });
    for (const p of [...stage.querySelectorAll("p, li")]) {
      const t = p.textContent;
      let m;
      if (/^ADVANCED$/.test(t.split(" (")[0].trim()) && me === "rodez") { p.remove(); continue; }          // legend line of an audience without advanced slides
      if ((m = t.match(/^(Rodez|Telecom|ISEP) · (.*)$/s))) { if (m[1] === Me) setText(p, m[2]); else p.remove(); continue; }
      if (/^(Rodez|Telecom|ISEP)\b.*≈/.test(t)) {                           // "Rodez ≈ 15 min · Telecom ≈ 5 min (skim)"
        const seg = t.split(" · ").find(x => x.startsWith(Me + " ≈"));
        if (seg) setText(p, seg.slice(Me.length + 1).trim()); else p.remove();
        continue;
      }
      if (/^Rodez: /.test(t)) { setText(p, t.replace(/^Rodez: /, "")); continue; }
      if (/^Design \(Telecom\)/.test(t)) {                                                                    // learning outcome 5 (box, number, text)
        if (me === "telecom") setText(p, t.replace("(Telecom) ", ""));
        else { const sh = p.closest(".sh"), a = sh.previousElementSibling, b = a && a.previousElementSibling; [sh, a, b].forEach(x => x && x.remove()); }
        continue;
      }
      if (/(^|· )(Rodez afternoon|Telecom 20\/01):/.test(t)) {                                                  // bridge line under the two lab cards
        const seg = t.split(" · ").find(x => x.startsWith(Me)) || "";
        setText(p, seg.replace(/^Rodez afternoon:/, "Afternoon:").replace(/^Telecom (\d\d\/\d\d):/, "$1:")); continue;
      }
    }
    if (/^Next: the system-design lab/.test(s.dataset.title)) {                                                  // two lab cards side by side: keep ours, on the left
      const boxes = [...stage.querySelectorAll(".sh")].filter(b => parseFloat(b.style.top) > 1.9 && parseFloat(b.style.top) < 5);
      const right = boxes.filter(b => parseFloat(b.style.left) > 6);
      (me === "telecom" ? boxes.filter(b => !right.includes(b)) : right).forEach(b => b.remove());
      if (me === "telecom") right.forEach(b => { b.style.left = (parseFloat(b.style.left) - 6.1165) + "in"; });
      stage.querySelectorAll("p").forEach(p => { if (!p.textContent.trim()) p.remove(); });
    }
    s.dataset.title = fix(s.dataset.title || ""); s.setAttribute("aria-label", "Slide " + (s.dataset.label || s.dataset.n) + ": " + s.dataset.title);
  }
  const all = [...document.querySelectorAll(".slide")];
  const lab = s => s.dataset.label || s.dataset.n, LABELS = all.some(s => s.dataset.label);
  const frame = $("#frame"), view = $("#view"), counter = $("#counter"), TOTAL = all.length;
  let showHidden = false, order = [], cur = 0;           // order = indexes into `all` that navigation visits
  const IN = 96;                                        // CSS px per inch (stage = 13.333 x 7.5 in)
  const SW = 13.3333 * IN, SH = 7.5 * IN;

  function buildOrder() {
    order = all.map((_, i) => i).filter(i => !all[i].dataset.hidden);
    if (showHidden) order = order.concat(all.map((_, i) => i).filter(i => all[i].dataset.hidden));
  }
  buildOrder();

  if (!(window.CSS && CSS.registerProperty)) document.documentElement.classList.add("no-prop");

  let scale = 1, offX = 0, offY = 0;
  function fit() {
    const vr = view.getBoundingClientRect(), vw = vr.width, vh = vr.height;   // work-118: fractional px, so the slide never spills under a docked panel
    scale = Math.min(vw / SW, vh / SH); offX = (vw - SW * scale) / 2; offY = (vh - SH * scale) / 2;
    frame.style.transform = `translate(${offX}px, ${offY}px) scale(${scale})`;
  }
  const vx = x => view.getBoundingClientRect().left + offX + x * IN * scale;
  const vy = y => offY + y * IN * scale;

  const lv = $("#lava"), lx = lv.getContext("2d", { alpha: false }), LW = 200, LH = 112;
  lv.width = LW; lv.height = LH;
  const COLS = ["34,197,94", "20,184,166", "56,189,248", "139,92,246", "20,184,166"];
  const L_HERO = [[.80, .25], [.95, .75], [.62, .90], [.70, .45], [1.0, .05]];
  const L_SECTION = [[.75, .15], [.98, .55], [.70, .95], [.88, .35], [1.0, .85]];
  const L_CONTENT = [   // colour stays at the edges, around the sheet, so the text area stays calm
    [[.98, .08], [1.02, .92], [-.02, .98], [.50, -.06], [.02, .04]],
    [[.95, .95], [1.02, .30], [.02, .60], [.30, 1.04], [.70, -.05]],
    [[.04, .10], [.98, .50], [.60, 1.05], [.30, -.05], [1.0, .02]],
  ];
  const layoutFor = s => s.classList.contains("hero") ? (+s.dataset.n === 1 ? L_HERO : L_SECTION) : L_CONTENT[+s.dataset.n % 3];
  const blobs = COLS.map((c, i) => ({ c, x: .5, y: .5, ax: .5, ay: .5, r: .30 + (i % 3) * .07, ph: i * 1.7, fx: .13 + i * .021, fy: .11 + i * .017, k: 1, ak: 1 }));
  let lavaOn = true;
  function drawLava(t) {
    lx.fillStyle = "#F4F8F9"; lx.fillRect(0, 0, LW, LH);
    for (const b of blobs) {
      const x = (b.x + Math.sin(t * b.fx * 1.6 + b.ph) * .20 * b.k + Math.sin(t * .31 + b.ph * 2.1) * .05) * LW,
            y = (b.y + Math.cos(t * b.fy * 1.6 + b.ph * 1.3) * .22 * b.k + Math.cos(t * .27 + b.ph) * .05) * LH,
            breath = Math.sin(t * .9 + b.ph), r = (b.r + breath * .09) * LW * (.6 + .4 * b.k), a = (1 + breath * .22) * (.55 + .45 * b.k);
      const g = lx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(${b.c},${.55 * a})`); g.addColorStop(.55, `rgba(${b.c},${.22 * a})`); g.addColorStop(1, `rgba(${b.c},0)`);
      lx.fillStyle = g; lx.fillRect(0, 0, LW, LH);
    }
  }

  const sv = $("#swarm"), sx = sv.getContext("2d"), DOTC = [[22,163,74], [14,143,130], [2,132,199], [124,58,237]];
  let W = 0, H = 0, dots = [], swarmOn = true, dim = 1, dimT = 1;
  const mouse = { x: -9999, y: -9999 }, PUSH_R = 150;
  function resize() {
    fit();
    const DPR = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight;
    sv.width = W * DPR; sv.height = H * DPR; sx.setTransform(DPR, 0, 0, DPR, 0, 0);
    const n = Math.max(100, Math.min(320, Math.round(W * H / 3400)));
    while (dots.length < n) { const c = DOTC[(R() * 4) | 0]; dots.push({ x: R() * W, y: R() * H, vx: 0, vy: 0, tx: 0, ty: 0, r: 1.5 + R() * 2, col: `rgba(${c},`, a: .5 + R() * .4, ph: R() * 6.283, f: .6 + R() * .8, delay: 0 }); }
    dots.length = n; setTargets(false);
  }
  function region(s) {                                  // where the hero shape is drawn (stage inches -> px)
    const beside = ANIM && ANIM.beside(s);              // work-225: a story card is open on this slide: the swarm moves next to it
    const [x0, y0, x1, y1] = beside ? beside : +s.dataset.n === 1 ? [8.9, 2.75, 12.85, 5.75] : [8.2, 0.9, 12.85, 6.3];
    return { x: vx(x0), y: vy(y0), w: (x1 - x0) * IN * scale, h: (y1 - y0) * IN * scale };
  }
  function fillPts(pts, n) {
    if (!pts.length) pts = [[W / 2, H / 2]];
    for (let i = pts.length - 1; i > 0; i--) { const j = (R() * (i + 1)) | 0; [pts[i], pts[j]] = [pts[j], pts[i]]; }
    return Array.from({ length: n }, (_, i) => { const p = pts[i % pts.length]; return [p[0] + (R() - .5) * 3, p[1] + (R() - .5) * 3]; });
  }
  function shapePoints(s, n) {
    const kind = s.dataset.shape || "frame", out = [];
    if (kind === "frame") {                             // content slide: dots rest along the sheet border, dimmed
      const x0 = vx(.14), y0 = vy(.16), x1 = vx(13.3333 - .14), y1 = vy(7.5 - .5), per = 2 * ((x1 - x0) + (y1 - y0));
      for (let i = 0; i < n; i++) {
        let d = (i / n + R() * .004) * per, x, y, o = (R() - .5) * 14;
        if (d < x1 - x0) { x = x0 + d; y = y0 + o; } else if ((d -= x1 - x0) < y1 - y0) { x = x1 + o; y = y0 + d; }
        else if ((d -= y1 - y0) < x1 - x0) { x = x1 - d; y = y1 + o; } else { d -= x1 - x0; x = x0 + o; y = y1 - d; }
        out.push([x, y]);
      }
      return out;
    }
    const g = region(s);
    if (kind.startsWith("word:")) {
      const word = kind.slice(5), oc = document.createElement("canvas"), sc = .25, o = oc.getContext("2d");
      oc.width = Math.max(4, Math.ceil(g.w * sc)); oc.height = Math.max(4, Math.ceil(g.h * sc));
      let size = oc.height * .62; const font = sz => `800 ${sz}px DeckSans, Calibri, "Segoe UI", Arial, sans-serif`; o.font = font(size);
      const mw = o.measureText(word).width; if (mw > oc.width * .95) { size *= oc.width * .95 / mw; o.font = font(size); }
      o.textAlign = "center"; o.textBaseline = "middle"; o.fillText(word, oc.width / 2, oc.height / 2);
      const d = o.getImageData(0, 0, oc.width, oc.height).data, pts = [];
      for (let y = 0; y < oc.height; y++) for (let x = 0; x < oc.width; x++) if (d[(y * oc.width + x) * 4 + 3] > 128) pts.push([g.x + x / sc, g.y + y / sc]);
      return fillPts(pts, n);
    }
    if (kind === "scatter" || kind === "stream") {      // a flow of dots from left to right, like events in a stream
      for (let i = 0; i < n; i++) { const lane = i % 5, t = R(); out.push([g.x + t * g.w, g.y + g.h * (.18 + lane * .16) + Math.sin(t * 9 + lane) * g.h * .03]); }
    } else if (kind === "grid") {                       // 3 buckets of objects
      const cols = 3, gap = g.w * .06, bw = (g.w - gap * 2) / cols, side = Math.ceil(Math.sqrt(Math.ceil(n / cols))), st = bw / side;
      for (let i = 0; i < n; i++) { const b = i % cols, k = (i / cols) | 0; out.push([g.x + b * (bw + gap) + (k % side + .5) * st, g.y + g.h * .25 + ((k / side) | 0) * st]); }
    } else if (kind === "layers") {                     // stacked zones (raw / clean / curated / serve)
      const L = 4;
      for (let i = 0; i < n; i++) { const l = i % L, t = R(); out.push([g.x + g.w * (.05 + .9 * t), g.y + g.h * (.14 + l * .22) + (R() - .5) * g.h * .07]); }
    } else {                                            // ring
      const cx = g.x + g.w / 2, cy = g.y + g.h / 2, rr = Math.min(g.w, g.h) * .40;
      for (let i = 0; i < n; i++) { const a = i / n * 6.283, inner = i % 5 === 0, m = inner ? 5 : 1, k = inner ? .55 : 1;
        out.push([cx + Math.cos(a * m) * rr * k + (R() - .5) * 8, cy + Math.sin(a * m) * rr * k + (R() - .5) * 8]); }
    }
    return out;
  }
  function setTargets(animate) {
    if (!dots.length) return;
    const s = all[order[cur]], pts = shapePoints(s, dots.length), cx = W * .6, cy = H * .5, ang = (x, y) => Math.atan2(y - cy, x - cx);
    const ds = dots.slice().sort((a, b) => ang(a.x, a.y) - ang(b.x, b.y)); pts.sort((a, b) => ang(a[0], a[1]) - ang(b[0], b[1]));
    ds.forEach((d, k) => { d.tx = pts[k][0]; d.ty = pts[k][1]; d.delay = animate ? (k / ds.length) * 18 + R() * 10 : 0; });
    dimT = s.classList.contains("hero") ? 1 : .35;
    if (!animate || reduced) { for (const d of dots) { d.x = d.tx; d.y = d.ty; d.vx = d.vy = 0; } dim = dimT; }
  }
  function drawSwarm(t) {
    sx.clearRect(0, 0, W, H); if (!swarmOn) return;
    sx.globalAlpha = dim;
    for (const d of dots) { sx.fillStyle = d.col + d.a + ")"; sx.beginPath();
      sx.arc(d.x + (reduced ? 0 : Math.sin(t * .03 * d.f + d.ph) * 1.2), d.y + (reduced ? 0 : Math.cos(t * .027 * d.f + d.ph) * 1.2), d.r, 0, 6.283); sx.fill(); }
    sx.globalAlpha = 1;
  }

  let raf = 0, last = 0, time = 0, lavaT = 0, acc = 0, idle = 0, lastInput = performance.now();
  function loop(now) {
    raf = requestAnimationFrame(loop);
    const ms = last ? Math.min(100, now - last) : 16.7; last = now;
    const budget = idle <= 30 ? 0 : (now - lastInput > 30000 ? 80 : 29);
    if (budget) { acc += ms; if (acc < budget) return; }
    const dtMs = budget ? acc : ms; acc = 0;
    const dt = Math.min(2.5, dtMs / 16.67); time += dt; lavaT += dtMs / 1000;
    let moving = 0;
    for (const d of dots) {
      if (d.delay > 0) d.delay -= dt;
      else { const dx = d.tx - d.x, dy = d.ty - d.y; d.vx += dx * .010 * dt - dy * .0022 * dt; d.vy += dy * .010 * dt + dx * .0022 * dt; }
      d.vx *= Math.pow(.88, dt); d.vy *= Math.pow(.88, dt);
      const mx = d.x - mouse.x, my = d.y - mouse.y, md = Math.hypot(mx, my);
      if (md < PUSH_R && md > .5) { const f = Math.pow(1 - md / PUSH_R, 2) * 2.4 * dt; d.vx += mx / md * f; d.vy += my / md * f; }
      const sp = Math.hypot(d.vx, d.vy); if (sp > 9) { d.vx *= 9 / sp; d.vy *= 9 / sp; }
      d.x += d.vx * dt; d.y += d.vy * dt; if (sp > .12 || d.delay > 0) moving++;   // pushed dots near a still pointer jitter: not "moving"
    }
    dim += (dimT - dim) * Math.min(1, .05 * dt);
    idle = moving ? 0 : idle + 1;
    const k = 1 - Math.pow(.25, dtMs / 1000);
    for (const b of blobs) { b.x += (b.ax - b.x) * k; b.y += (b.ay - b.y) * k; b.k += (b.ak - b.k) * k; }
    if (lavaOn) drawLava(lavaT);
    drawSwarm(time); fpsTick(now);
  }
  const animating = () => !reduced && !PRINT && (lavaOn || swarmOn);
  function start() { if (animating() && !raf && !document.hidden) { last = 0; idle = 0; raf = requestAnimationFrame(loop); } }
  function stop() { cancelAnimationFrame(raf); raf = 0; }
  function staticFrame() { blobs.forEach(b => { b.x = b.ax; b.y = b.ay; b.k = b.ak; }); dim = dimT; for (const d of dots) { d.x = d.tx; d.y = d.ty; } drawLava(0); drawSwarm(0); }
  document.addEventListener("visibilitychange", () => document.hidden ? stop() : start());

  const showFps = Q.has("fps"), fpsEl = $("#fps");
  let frames = 0, fpsT = 0; window.__frames = 0; if (showFps) fpsEl.style.display = "block";
  function fpsTick(now) { window.__frames++; frames++; if (now - fpsT > 1000) { if (showFps) fpsEl.textContent = frames + " fps · " + dots.length + " dots"; frames = 0; fpsT = now; } }

  function loadImg(s) { s.querySelectorAll("img[data-src]").forEach(im => { if (!im.getAttribute("src")) im.src = im.dataset.src; }); }
  function loadAll() { all.forEach(loadImg); }

  const notesEl = $("#notes"), nText = $("#ntext"), nTitle = $("#ntitle"), nMin = $("#nmin"), nPlan = $("#nplan"), nClock = $("#nclock"), nNext = $("#nnext"), nPause = $("#npause");
  let notesOpen = PRESENTER, t0 = 0, pausedAt = 0;   // pausedAt: performance.now() when the timer was paused (0 = running)
  const ALT0 = NO_NOTES ? null : document.querySelector(".slide > .notes-alt");
  const I18N = ALT0 ? { alt: ALT0.dataset.lang, src: ALT0.dataset.src || "" } : null;
  const LANG_KEY = "lh-web-deck-notes-lang:" + location.pathname.replace(/[^/]*$/, "");
  let notesLang = ""; if (I18N) { try { notesLang = localStorage.getItem(LANG_KEY) || ""; } catch (e) {} if (notesLang !== I18N.alt) notesLang = I18N.src; }
  const notesOf = s => (I18N && notesLang === I18N.alt && s.querySelector(".notes-alt")) || s.querySelector(".notes");
  function minOf(s) {
    const d = (SCHOOL === "rodez" && s.dataset.minRodez) || s.dataset.min; if (d) return +d;
    const n = notesOf(s), ck = "_min" + (n && n.classList.contains("notes-alt") ? "A" : "P");
    if (s[ck] !== undefined) return s[ck];
    const m = n && /⏱[^0-9\n]{0,40}?(\d+(?:[.,]\d+)?)\s*(min|s)(?![a-zà-ÿ])/.exec(n.textContent);
    return (s[ck] = m ? parseFloat(m[1].replace(",", ".")) / (m[2] === "s" ? 60 : 1) : 0);
  }
  const planned = new Map();
  function replan() {                                   // planned minutes elapsed when a slide starts (visible slides, section totals excluded)
    let acc2 = 0; all.forEach(s => { planned.set(s, acc2); const mn = minOf(s); if (!s.dataset.hidden && !s.dataset.sectime && mn) acc2 += mn; });
    planned.set("end", acc2);
  }
  replan();
  const mmss = ms => { const s = Math.max(0, Math.round(ms / 1000)); return String(Math.floor(s / 60)).padStart(2, "0") + ":" + String(s % 60).padStart(2, "0"); };
  let slideT0 = 0, planBase = 0;                       // planBase: planned ms at the slide where the timer started (start mid-deck = on time)
  let _x = 0;                                       // performance.now() when the current slide was entered (timer running)
  const fmt = ms => { const neg = ms < 0, s = Math.round(Math.abs(ms) / 1000); return (neg ? "−" : "") + Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); };
  const sClock = $("#sclock"), sPlan = $("#splan"), sBar = $("#sbar"), tAll = $("#tall"), tSl = $("#tsl");
  function tick() {
    if (!notesOpen) return;
    const s = all[order[cur]], mn = minOf(s), whole = !!s.dataset.sectime;
    const budget = whole ? 0 : mn * 60000;
    if (!t0) {
      nClock.textContent = "0:00"; nPlan.textContent = "démarre au prochain changement de slide (ou t)"; nPlan.className = "";
      if (sClock) { sClock.textContent = "0:00"; sPlan.textContent = budget ? "/ " + fmt(budget) : ""; sBar.style.width = "0"; tSl.className = "tbox"; tAll.className = "tbox"; }
      return;
    }
    const now = pausedAt || performance.now(), el = now - t0, sel = now - (slideT0 || t0);
    const plan = (planned.get(s) || 0) * 60000 - planBase, end = planned.get("end") * 60000 - planBase;
    const diff = el - (plan + (budget ? Math.min(sel, budget) : 0));   // staying within the slide's budget never counts as late
    nClock.textContent = fmt(el);
    const state = Math.abs(diff) < 30000 ? "ok" : diff > 0 ? "late" : "early";
    nPlan.textContent = (pausedAt ? "⏸ pause · " : "") + (state === "ok" ? "à l'heure" : state === "late" ? `+${fmt(diff)} en retard` : `${fmt(-diff)} d'avance`) + ` · prévu ${fmt(plan + (budget ? Math.min(sel, budget) : 0))} / ${fmt(end)}`;
    nPlan.className = state === "ok" ? "" : state; tAll.className = "tbox " + state;
    if (sClock) {
      sClock.textContent = fmt(sel);
      sPlan.textContent = budget ? "/ " + fmt(budget) + (sel > budget ? ` · +${fmt(sel - budget)}` : ` · reste ${fmt(budget - sel)}`) : (whole ? "partie entière" : "pas de ⏱");
      const r = budget ? sel / budget : 0; sBar.style.width = Math.min(100, r * 100) + "%";
      tSl.className = "tbox " + (!budget ? "" : r > 1.5 ? "late" : r > 1 ? "warn" : "ok");
    }
    nClock.classList.toggle("paused", !!pausedAt); if (nPause) nPause.textContent = pausedAt ? "reprendre" : "pause";
  }
  function togglePause() {                              // the break does not count: on resume the start times move forward by the pause length
    if (!t0) return; const now = performance.now();
    if (pausedAt) { t0 += now - pausedAt; if (slideT0) slideT0 += now - pausedAt; pausedAt = 0; } else pausedAt = now;
    tick();
  }
  setInterval(tick, 1000);
  let skipped = 0;                                      // simulated seconds on the slide on screen
  const bSkip = NO_NOTES || !nPause ? null : document.createElement("button"), bBack = bSkip && document.createElement("button");
  function skipUi() { if (bSkip) bSkip.textContent = "+10 s" + (skipped ? ` (${skipped} s simulées)` : ""); }
  function skipTime(sec) {
    if (NO_NOTES) return; const now = performance.now();
    if (!t0) { t0 = now; planBase = (planned.get(all[order[cur]]) || 0) * 60000; }
    if (!slideT0) slideT0 = t0;
    if (sec < 0) sec = -Math.min(-sec, Math.floor(((pausedAt || now) - slideT0) / 1000));   // −10 s: never before the start of the slide
    if (!sec) return;
    t0 -= sec * 1000; slideT0 -= sec * 1000; skipped += sec;
    dispatchEvent(new CustomEvent("lh-skip", { detail: sec })); if (RECORD) RECORD.mark("skip", sec);
    skipUi(); tick();
  }
  if (bSkip) { bSkip.id = "nskip"; bSkip.title = "Répétition seul : avance le timer de 10 s (touche +), pour simuler le travail des étudiants";
    bSkip.addEventListener("click", e => { e.stopPropagation(); skipTime(10); bSkip.blur(); });
    bBack.id = "nback"; bBack.textContent = "−10 s"; bBack.title = "Recule le timer de 10 s (touche −), si tu as cliqué une fois de trop";
    bBack.addEventListener("click", e => { e.stopPropagation(); skipTime(-10); bBack.blur(); }); nPause.before(bBack, bSkip); skipUi(); }
  function renderNotes() {
    const s = all[order[cur]];
    nTitle.textContent = lab(s) + ". " + (s.dataset.title || "");
    const mn = minOf(s);
    nMin.textContent = mn ? `⏱ ${mn < 1 ? Math.round(mn * 60) + " s" : +mn.toFixed(1) + " min"}${s.dataset.sectime ? " (partie entière)" : ""}` : "";
    const ne = notesOf(s);
    nText.innerHTML = ne ? ne.innerHTML : "";   // HTML built by build_web.py from the PPTX runs / the json (escaped there)
    nText.lang = I18N ? notesLang : "";
    linkNotes();
    foldPrep(s);
    langUI();
    const nx = all[order[cur + 1]];
    nNext.textContent = nx ? `Next: ${lab(nx)}. ${nx.dataset.title || ""}` : "Last slide";
    tick();
  }
  const URL_RE = /https?:\/\/[^\s<>"'«»]+/g;
  function linkNotes() {
    const w = document.createTreeWalker(nText, NodeFilter.SHOW_TEXT), hits = [];
    for (let t; (t = w.nextNode());) if (!t.parentElement.closest("a") && /https?:\/\//.test(t.nodeValue)) hits.push(t);
    for (const t of hits) {
      const txt = t.nodeValue, frag = document.createDocumentFragment(); let last = 0;
      for (const m of txt.matchAll(URL_RE)) {
        const url = m[0].replace(/[.,;:!?)\]»]+$/, ""); if (!url) continue;
        frag.append(txt.slice(last, m.index));
        const a = document.createElement("a"); a.className = "lnk"; a.href = url; a.target = "_blank"; a.rel = "noopener"; a.textContent = url;
        a.addEventListener("click", e => e.stopPropagation()); frag.append(a); last = m.index + url.length;
      }
      frag.append(txt.slice(last)); t.replaceWith(frag);
    }
  }
  const PREP_OPEN = new Set(), PREP_RE = /^\W*(À LIRE AVANT LE COURS|READ BEFORE CLASS)\W*$/i, CLASS_RE = /^\W*(EN CLASSE|IN CLASS)\W*$/i;
  function foldPrep(s) {
    const ps = [...nText.children], i0 = ps.findIndex(p => p.tagName === "P" && PREP_RE.test(p.textContent.trim()));
    if (i0 < 0) return;
    let i1 = ps.findIndex((p, k) => k > i0 && p.tagName === "P" && CLASS_RE.test(p.textContent.trim()));
    if (i1 < 0) i1 = ps.length;
    const fr = /LIRE/i.test(ps[i0].textContent), key = (s.dataset.n || "") + ":" + (fr ? "fr" : "en");
    const det = document.createElement("details"), sum = document.createElement("summary");
    det.className = "prep"; det.open = PREP_OPEN.has(key);
    sum.textContent = fr ? "À lire avant le cours (cliquer pour ouvrir)" : "Read before class (click to open)";
    det.append(sum);
    ps[i0].before(det);
    for (const p of ps.slice(i0 + 1, i1)) det.append(p);
    ps[i0].remove();
    det.addEventListener("toggle", () => { if (det.open) PREP_OPEN.add(key); else PREP_OPEN.delete(key); });
    sum.addEventListener("click", e => e.stopPropagation());
  }
  function langUI() {                                   // work-163: FR | EN switch of the notes header
    const box = $("#nlang"); if (!box) return;
    if (!I18N) { box.hidden = true; return; }
    box.hidden = false;
    if (!box.childElementCount) {
      for (const l of [I18N.src, I18N.alt]) {
        const b = document.createElement("button"); b.dataset.lang = l; b.textContent = l.toUpperCase();
        b.title = "Speaker notes in " + l.toUpperCase() + " (e switches)"; b.addEventListener("click", e => { e.stopPropagation(); setLang(l); });
        box.append(b);
      }
    }
    const s = all[order[cur]], a = s && s.querySelector(".notes-alt"), st = a ? a.dataset.i18n : "";
    box.querySelectorAll("button").forEach(b => { b.classList.toggle("on", b.dataset.lang === notesLang); b.setAttribute("aria-pressed", String(b.dataset.lang === notesLang)); });
    const ab = box.querySelector(`button[data-lang="${I18N.alt}"]`);
    if (ab) { ab.classList.toggle("stale", st === "stale"); ab.classList.toggle("missing", st === "missing" || !a); }
  }
  function setLang(l, fromStorage) {
    if (!I18N || ![I18N.src, I18N.alt].includes(l) || l === notesLang) return;
    notesLang = l; if (!fromStorage) try { localStorage.setItem(LANG_KEY, l); } catch (e) {}
    const keep = t0 ? (planned.get(all[order[cur]]) || 0) : 0;
    replan(); if (t0) planBase += ((planned.get(all[order[cur]]) || 0) - keep) * 60000;   // a running timer keeps its place
    if (notesOpen) renderNotes(); else langUI();
  }
  addEventListener("storage", e => { if (I18N && e.key === LANG_KEY && e.newValue) setLang(e.newValue, true); });   // presenter window follows
  function setNotes(open) {
    if (NO_NOTES) return;
    notesOpen = open;
    if (open) renderNotes();
    layout();
  }
  function setReview(open) { if (!REV) return; rvOpen = open; layout(); }
  const NW_KEY = "lh-web-deck-notes-w:" + (PRESENTER ? "presenter" : "view"), RW_KEY = "lh-web-deck-review-w", FW_KEY = "lh-web-deck-voice-w";
  const PANEL = { notes: { key: NW_KEY, def: PRESENTER ? 48 : 34, min: 18, max: 75 }, rv: { key: RW_KEY, def: 26, min: 16, max: 50 },
                  fb: { key: FW_KEY, def: 300, min: 220, max: 520, px: true } };
  const SLIDE_MIN = 30, rvEl = $("#rv"), fbEl = $("#fb");
  let rvOpen = false, fbOpen = false, live = { notes: null, rv: null, fb: null }, dragP = "";
  function storedW(p) { const c = PANEL[p]; let v = NaN; try { v = parseFloat(localStorage.getItem(c.key)); } catch (e) {} return v >= c.min && v <= c.max ? v : c.def; }
  function widths() {                                   // effective widths: notes / review in vw, voice notes in px (0 = closed)
    const full = !!document.fullscreenElement;
    const nOn = notesOpen && !NO_NOTES && !!notesEl, rOn = rvOpen && !!REV && !full, fOn = fbOpen && !!FB && !full;
    let nw = nOn ? (live.notes ?? storedW("notes")) : 0, rw = rOn ? (live.rv ?? storedW("rv")) : 0;
    let fw = fOn ? Math.min(live.fb ?? storedW("fb"), Math.max(160, innerWidth * .35)) : 0;   // never more than 35 % of the window
    const room = 100 - SLIDE_MIN - fw / innerWidth * 100;
    if (nw && rw && nw + rw > room) {                   // the panel being dragged wins, the other one gives way
      if (dragP === "rv") { nw = Math.max(PANEL.notes.min, room - rw); rw = room - nw; }
      else { rw = Math.max(PANEL.rv.min, room - nw); nw = room - rw; }
    } else if (nw + rw > room) { if (nw) nw = Math.max(PANEL.notes.min, room); else rw = Math.max(PANEL.rv.min, room); }
    return { nw, rw, fw };
  }
  function layout() {
    const { nw, rw, fw } = widths(), R2 = document.documentElement.style;
    R2.setProperty("--notes-w", nw ? nw.toFixed(1) + "vw" : "0px");
    R2.setProperty("--rv-w", rw ? rw.toFixed(1) + "vw" : "0px");
    R2.setProperty("--fb-w", fw ? Math.round(fw) + "px" : "0px");
    if (notesEl) notesEl.hidden = !nw;
    if (rvEl) rvEl.hidden = !rw;
    if (fbEl && FB) fbEl.hidden = !fw;
    const open = [[fbEl, fw], [notesEl, nw], [rvEl, rw]].filter(([el, w]) => el && w).map(([el]) => el);
    open.forEach((el, i) => el.style.setProperty("--slot", i)); R2.setProperty("--nslots", Math.max(1, open.length));   // < 900 px: stacked
    document.body.classList.toggle("panels", !!open.length); document.body.classList.toggle("both", open.length > 1);
    const bn = $("#bnotes"), br = $("#breview"), bv = $("#bvoice");
    if (bn) { bn.classList.toggle("on", !!nw); bn.setAttribute("aria-pressed", String(!!nw)); }
    if (br) { br.classList.toggle("on", !!rw); br.setAttribute("aria-pressed", String(!!rw)); }
    if (bv) { bv.classList.toggle("on", !!fw); bv.setAttribute("aria-pressed", String(!!fw)); }
    if (fw && FB) FB.render();
    const badge = $("#rvbadge"), slot = $("#rvslot");  // review panel open: the "changed" badge sits in its header, not over the slide
    if (badge && slot) { if (rw && badge.parentNode !== slot) slot.append(badge); else if (!rw && badge.parentNode === slot) document.body.append(badge); }
    if (rw && REV) REV.render();
    resize(); if (reduced) staticFrame(); else idle = 0;
  }
  document.addEventListener("fullscreenchange", layout);
  function grip(el, p) {
    if (!el) return;
    let pend = 0;
    const later = () => { if (!pend) pend = requestAnimationFrame(() => { pend = 0; layout(); }); };
    const open = () => p === "notes" ? notesOpen : p === "rv" ? rvOpen : fbOpen;
    el.addEventListener("pointerdown", e => { if (!open() || innerWidth < 900) return; e.preventDefault(); dragP = p; el.setPointerCapture(e.pointerId);
      el.classList.add("drag"); document.body.classList.add("nresizing"); });
    el.addEventListener("pointermove", e => { if (dragP !== p) return;
      const c = PANEL[p];
      if (p === "fb") {                                 // left panel: its width is the pointer x (widths() keeps the slide >= 30 vw)
        live.fb = Math.max(c.min, Math.min(c.max, e.clientX)); later(); return;
      }
      const right = p === "notes" ? widths().rw / 100 * innerWidth : 0;   // the notes sit left of the review panel
      live[p] = Math.max(c.min, Math.min(c.max, (innerWidth - right - e.clientX) / innerWidth * 100)); later(); });
    const end = e => { if (dragP !== p) return;
      el.classList.remove("drag"); document.body.classList.remove("nresizing");
      try { el.releasePointerCapture(e.pointerId); } catch (x) {}
      const w = widths(); dragP = ""; live = { notes: null, rv: null, fb: null };
      try { if (w.nw) localStorage.setItem(PANEL.notes.key, w.nw.toFixed(1)); if (w.rw) localStorage.setItem(PANEL.rv.key, w.rw.toFixed(1));
            if (w.fw && p === "fb") localStorage.setItem(PANEL.fb.key, String(Math.round(w.fw))); } catch (x) {}
      layout(); };
    el.addEventListener("pointerup", end); el.addEventListener("pointercancel", end);
    el.addEventListener("dblclick", e => { e.preventDefault(); try { localStorage.removeItem(PANEL[p].key); } catch (x) {} layout(); });
    el.addEventListener("click", e => e.stopPropagation());
  }
  grip($("#ngrip"), "notes"); grip($("#rvgrip"), "rv"); grip($("#fbgrip"), "fb");
  function setVoice(open) { if (!FB) return; fbOpen = open; if (!open) FB.stop(); layout(); }

  let bc = null; try { bc = new BroadcastChannel("lh-web-deck"); } catch (e) { bc = null; }
  let fromRemote = false;
  function send(n) {
    const msg = { n, from: PRESENTER ? "presenter" : "audience", at: Date.now() };
    try { if (bc) bc.postMessage(msg); } catch (e) {}
    try { localStorage.setItem("lh-web-deck-nav", JSON.stringify(msg)); } catch (e) {}
  }
  function sendStory(state) {                           // work-225: card opened / folded / closed in one window = the same in the other
    const msg = { n: +all[order[cur]].dataset.n, story: state, deck: location.pathname, at: storyAt = Math.max(Date.now(), storyAt + 1) };
    try { if (bc) bc.postMessage(msg); } catch (e) {}
    try { localStorage.setItem("lh-web-deck-nav", JSON.stringify(msg)); } catch (e) {}
  }
  let storyAt = 0;
  function onRemote(msg) { if (!msg || !msg.n) return;
    if (msg.story) { if (msg.at <= storyAt) return; storyAt = msg.at;   // each message comes twice (channel + storage)
      if (msg.deck === location.pathname && msg.n === +all[order[cur]].dataset.n) ANIM.setStory(msg.story); return; }
    const i = order.indexOf(all.findIndex(s => +s.dataset.n === msg.n)); if (i >= 0 && i !== cur) { fromRemote = true; go(i); fromRemote = false; } }
  const LASER = (() => {
    const KEY = "lh-web-deck-laser", IDLE_MS = 2000;
    const el = document.createElement("div"); el.id = "laser"; el.className = "idle"; el.setAttribute("aria-hidden", "true");
    document.body.append(el);
    if (reduced) document.body.classList.add("laser-plain");
    let pref = null; try { pref = localStorage.getItem(KEY); } catch (e) {}
    let timer = 0, raf3 = 0, pending = null, last = null;   // last = {u, v}: where the dot is, as a share of the slide
    const auto = () => NO_NOTES || PRESENTER || !!document.fullscreenElement;
    const on = () => !PRINT && (pref === "on" || (pref !== "off" && auto()));
    const curN = () => +all[order[cur]].dataset.n;
    function stageRect() { const st = all[order[cur]] && all[order[cur]].querySelector(".stage"); return st ? st.getBoundingClientRect() : null; }
    function sync() { document.body.classList.toggle("laser-on", on()); if (!on()) hide(false); }
    function place(u, v) { const r = stageRect(); if (!r) return; el.style.left = (r.left + u * r.width) + "px"; el.style.top = (r.top + v * r.height) + "px"; }
    function show(u, v, link) {
      if (!on()) return; last = { u, v }; place(u, v); el.classList.remove("idle"); el.classList.toggle("link", !!link);
      clearTimeout(timer); timer = setTimeout(() => hide(true), IDLE_MS);
    }
    function hide(tell) { clearTimeout(timer); el.classList.add("idle"); last = null; if (tell) post({ hide: true }); }
    function post(l) {                                  // at most one message per frame
      if (!bc) return; pending = l;
      if (!raf3) raf3 = requestAnimationFrame(() => { raf3 = 0;
        try { bc.postMessage({ laser: pending, n: curN(), deck: location.pathname, from: PRESENTER ? "presenter" : "audience" }); } catch (e) {} });
    }
    function move(e) {
      if (!on() || e.pointerType === "touch") return;
      const r = stageRect(); if (!r) return;
      const t = e.target, inView = t && t.closest && t.closest("#view") && !t.closest("#bar, #rvbadge, .stfold, .stchip");
      const u = (e.clientX - r.left) / r.width, v = (e.clientY - r.top) / r.height;
      if (!inView || !ov.hidden || !help.hidden || u < 0 || u > 1 || v < 0 || v > 1) { if (last) hide(true); return; }
      const link = !!t.closest("a, .opt, button");
      show(u, v, link); post({ u, v, link });
    }
    function remote(msg) {
      if (msg.deck !== location.pathname || msg.n !== curN()) return;
      if (msg.laser.hide) hide(false); else show(msg.laser.u, msg.laser.v, msg.laser.link);
    }
    function toggle() { pref = on() ? "off" : "on"; try { localStorage.setItem(KEY, pref); } catch (e) {} sync(); }
    addEventListener("pointermove", move, { passive: true });
    document.addEventListener("pointerleave", () => { if (last) hide(true); });
    document.addEventListener("fullscreenchange", sync);
    addEventListener("storage", e => { if (e.key === KEY) { pref = e.newValue; sync(); } });
    addEventListener("resize", () => { if (last) place(last.u, last.v); });
    sync();
    return { remote, toggle, sync, slideChanged: () => { if (last) place(last.u, last.v); },
      state: () => ({ on: on(), pref, visible: !el.classList.contains("idle"), x: parseFloat(el.style.left) || 0, y: parseFloat(el.style.top) || 0 }) };
  })();
  if (bc) bc.onmessage = e => (e.data && e.data.laser ? LASER.remote(e.data) : onRemote(e.data));
  addEventListener("storage", e => { if (e.key === "lh-web-deck-nav") try { onRemote(JSON.parse(e.newValue)); } catch (err) {} });

  function go(i, animate = true) {
    i = Math.max(0, Math.min(order.length - 1, i)); const changed = i !== cur; cur = i;
    const s = all[order[cur]];
    all.forEach(x => x.classList.toggle("active", x === s));
    frame.classList.toggle("on-hero", s.classList.contains("hero"));
    counter.textContent = (s.dataset.label ? s.dataset.label + " · " + (order[cur] + 1) : s.dataset.n) + " / " + TOTAL;
    history.replaceState(null, "", location.pathname + location.search + "#" + encodeURIComponent(lab(s)));
    for (let k = cur - 1; k <= cur + 2; k++) if (order[k] !== undefined) loadImg(all[order[k]]);
    const L = layoutFor(s), hero = s.classList.contains("hero");
    blobs.forEach((b, k) => { b.ax = L[k][0]; b.ay = L[k][1]; b.ak = hero ? 1 : .35; });
    if (changed || !animate) setTargets(animate && changed);
    if (changed && !t0 && animate) { t0 = performance.now(); planBase = (planned.get(s) || 0) * 60000; }
    if (changed && t0) slideT0 = pausedAt || performance.now();   // per-slide timer
    if (changed) { skipped = 0; skipUi(); }
    if (notesOpen) renderNotes();
    if (FB) FB.render();
    if (REV) REV.render();
    if (changed && !fromRemote) send(+s.dataset.n);
    if (reduced) staticFrame(); else { idle = 0; start(); }
    if (ANIM) ANIM.enter(s);
    if (changed && RECORD) RECORD.mark("slide");          // work-158: voice recording timeline
  }
  function goKey(k) {                                   // URL hash -> slide: footer label first (fix-347), else slide number
    k = decodeURIComponent(String(k || "")).trim();
    const idx = LABELS ? all.findIndex(s => s.dataset.label === k) : -1;
    if (idx >= 0) return goN(+all[idx].dataset.n);
    const n = parseInt(k, 10); if (n) goN(n);
  }
  function goN(n) {                                     // PPTX slide number -> position (shows a hidden slide if asked for)
    const idx = all.findIndex(s => +s.dataset.n === n); if (idx < 0) return;
    if (all[idx].dataset.hidden && !showHidden) { showHidden = true; buildOrder(); }
    go(order.indexOf(idx), false);
  }
  function toggleHidden() {
    const keep = order[cur]; showHidden = !showHidden; buildOrder();
    const i = order.indexOf(keep); go(i >= 0 ? i : 0, false);
  }

  const ov = $("#overview"), og = $("#ogrid");
  function openOverview() {
    og.textContent = "";
    order.forEach((idx, pos) => {
      const s = all[idx], t = document.createElement("div"); t.className = "tile" + (pos === cur ? " cur" : ""); t.title = lab(s) + ". " + s.dataset.title;
      const st = s.querySelector(".stage").cloneNode(true);
      st.querySelectorAll("img[data-src]").forEach(im => { im.loading = "lazy"; im.src = im.dataset.src; });
      if (s.classList.contains("hero")) st.style.background = "linear-gradient(115deg, #F4F8F9 55%, #DDF3EF 75%, #E0F2FE 90%, #EEE9FE)";
      t.append(st);
      const num = document.createElement("span"); num.className = "num"; num.textContent = lab(s) + (s.dataset.hidden ? " · hidden" : ""); t.append(num);
      t.addEventListener("click", e => { e.stopPropagation(); closeAll(); go(pos); });
      og.append(t);
    });
    ov.hidden = false; const c = og.querySelector(".cur"); if (c) c.scrollIntoView({ block: "center" });
  }
  const help = $("#help");
  function closeAll() { ov.hidden = true; help.hidden = true; }

  function presenterWindow() {
    if (NO_NOTES) return;
    const url = location.href.split("#")[0].replace(/[?].*$/, "") + (SCHOOL ? "?school=" + SCHOOL + "&teacher&presenter#" : "?presenter#") + encodeURIComponent(lab(all[order[cur]]));
    window.open(url, "lh-presenter", "width=1280,height=800");
  }

  function act(a) {
    if (a === "next") step(1); else if (a === "prev") step(-1);
    else if (a === "review") setReview(!rvOpen);
    else if (a === "replay") ANIM.replay();
    else if (a === "overview") ov.hidden ? openOverview() : closeAll();
    else if (a === "notes") setNotes(!notesOpen);
    else if (a === "voice") { if (FB) { if (fbOpen) setVoice(false); else { setVoice(true); FB.start(); } } }   // 🎙: panel + dictation
    else if (a === "help") help.hidden = !help.hidden;
    else if (a === "rec") { if (RECORD) RECORD.toggle(); }
    else if (a === "timer") { t0 = slideT0 = performance.now(); planBase = (planned.get(all[order[cur]]) || 0) * 60000; pausedAt = 0; tick(); }
    else if (a === "pause") togglePause();
  }
  addEventListener("keydown", e => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.target.closest("input, textarea, [contenteditable]")) { if (e.key === "Escape") e.target.blur(); return; }
    if (e.target.closest("button") && (e.key === " " || e.key === "Enter")) return;
    lastInput = performance.now();
    const k = e.key;
    if (k === "Escape") { closeAll(); if (FB) FB.stop(); return; }   // work-118/119: the docked panels stay, Esc only stops the dictation
    if (!ov.hidden && k !== "o") return;
    if (["ArrowRight", "ArrowDown", "PageDown", " "].includes(k)) { e.preventDefault(); step(1); }
    else if (["ArrowLeft", "ArrowUp", "PageUp"].includes(k)) { e.preventDefault(); step(-1); }
    else if (k === "R") { if (REV) REV.toggleMode(); }
    else if (k === "y") { if (REV) REV.okNext(); }     // work-122: read and OK, then (review mode) next slide to re-read
    else if (k === "Y") { if (REV) REV.unok(); }       // work-122: undo the OK of the slide on screen
    else if (k === "Home") go(0); else if (k === "End") go(order.length - 1);
    else if (k === "o") act("overview");
    else if (k === "r") act("replay");
    else if (k === "n") act("notes");
    else if (k === "e") { if (I18N) setLang(notesLang === I18N.alt ? I18N.src : I18N.alt); }   // work-163: notes FR | EN
    else if (k === "l") act("review");               // work-118: review panel
    else if (k === "?") act("help");
    else if (k === "t") act("timer");
    else if (k === "+" || k === "=") skipTime(10);       // rehearsal: 10 s of student work simulated
    else if (k === "-" || k === "_") skipTime(-10);
    else if (k === "k") { if (!NO_NOTES) act("pause"); }
    else if (k === "h") { if (!SCHOOL) toggleHidden(); }
    else if (k === "v") { if (FB) FB.toggle(); }          // dictate / stop (opens the voice-notes panel)
    else if (k === "V") { if (FB) setVoice(!fbOpen); }    // work-119: show / hide the voice-notes panel
    else if (k === "m") { if (RECORD) RECORD.toggle(); }  // work-158: record the voice, slide changes stamped
    else if (k === "M") { if (RECORD) RECORD.pause(); }   // work-158: pause / resume the recording
    else if (k === "c") ANIM.toggleStory();              // work-225: fold / open the TRUE STORY card
    else if (k === "d") LASER.toggle();                  // work-280: laser pointer on / off
    else if (k === "i") ANIM.toggleHint();               // work-296: click hint on / off (main window)
    else if (k === "p") presenterWindow();
    else if (k === "f") { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(() => {}); }
    else if (k === "s") { swarmOn = !swarmOn; sv.classList.toggle("hide", !swarmOn); reduced ? staticFrame() : (animating() ? start() : stop()); }
    else if (k === "a") { lavaOn = !lavaOn; lv.classList.toggle("hide", !lavaOn); if (!lavaOn) { lx.fillStyle = "#F4F8F9"; lx.fillRect(0, 0, LW, LH); } reduced ? staticFrame() : (animating() ? start() : stop()); }
  });
  document.querySelectorAll("[data-act]").forEach(b => b.addEventListener("click", e => { e.stopPropagation(); act(b.dataset.act); }));
  let press = null;
  const selText = () => { const g = getSelection(); return g && !g.isCollapsed ? g.toString().trim() : ""; };
  view.addEventListener("pointerdown", e => { press = { x: e.clientX, y: e.clientY, t: performance.now(), sel: !!selText() }; }, true);
  view.addEventListener("click", e => {
    if (e.target.closest("a, button, #bar, #rvbadge")) return;
    const p = press; press = null;
    if (selText() || (p && (p.sel || performance.now() - p.t > 350 || Math.hypot(e.clientX - p.x, e.clientY - p.y) > 5))) return;
    lastInput = performance.now();
    const s = all[order[cur]];
    if (s.dataset.quiz) {                               // ConcepTest: a click on an option (box or letter chip) lights it
      const hit = [...s.querySelectorAll(".opt")].find(o => { const r = o.getBoundingClientRect(); return e.clientX >= r.left - 30 && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom; });
      if (hit) { s.querySelectorAll(".opt.picked").forEach(o => o !== hit && o.classList.remove("picked")); hit.classList.toggle("picked"); return; }
    }
    const r = view.getBoundingClientRect();
    if (e.clientX - r.left < r.width / 3) step(-1); else step(1);
  });
  addEventListener("pointermove", e => { mouse.x = e.clientX; mouse.y = e.clientY; idle = 0; lastInput = performance.now(); if (!raf) start(); });
  document.addEventListener("pointerleave", () => { mouse.x = mouse.y = -9999; });
  addEventListener("resize", () => { clearTimeout(window.__rz); window.__rz = setTimeout(() => { resize(); if (reduced) staticFrame(); }, 150); });
  addEventListener("hashchange", () => { const k = decodeURIComponent(location.hash.slice(1)); if (k && String(lab(all[order[cur]])) !== k) goKey(k); });

  addEventListener("beforeprint", () => {
    loadAll();
    const fl = $("#foot .fl").textContent, fr = $("#foot .fr").textContent;
    all.forEach(s => { if (!s.querySelector(".pfoot")) { const f = document.createElement("div"); f.className = "pfoot";
      f.innerHTML = "<span></span><span></span>"; f.firstChild.textContent = fl + (fr ? " · " + fr : ""); f.lastChild.textContent = lab(s); s.querySelector(".stage").append(f); } });
  });

  window.__go = n => goN(n);
  window.__state = () => ({ n: +all[order[cur]].dataset.n, pos: cur, visible: order.length, notesOpen, rvOpen, fbOpen, showHidden, reduced, raf: !!raf, dots: dots.length,
    notesLang, langs: I18N ? [I18N.src, I18N.alt] : [], minNow: minOf(all[order[cur]]), planEnd: planned.get("end"), laser: LASER.state() });

  function step(d) {
    if (REV && REV.on && REV.step(d)) return;
    if (d > 0) { if (ANIM.next()) { if (RECORD) RECORD.mark("step"); } else go(cur + 1); } else go(cur - 1);
  }
  var REV = (() => {
    const D = window.LH_REVIEW;
    if (NO_NOTES || PRESENTER || !D) return null;
    const btn = $("#breview"), box = $("#rv"), list = $("#rvlist"), badge = $("#rvbadge"), mbtn = $("#rvmode");
    if (!btn || !box) return null;
    const KEY = "lh-rv:" + location.pathname, P = D.prefix || "";
    const items = (D.items || []).map(it => ({ ...it, idx: all.findIndex(s => +(s.dataset.orig || s.dataset.n) === it.n) })).filter(it => it.idx >= 0);
    const id = it => it.n + "|" + it.title;
    let ok = new Set(); try { ok = new Set(JSON.parse(localStorage.getItem(KEY) || "[]")); } catch (e) {}
    ok = new Set([...ok].filter(k => items.some(it => id(it) === k)));          // OKs of slides no longer listed are dropped
    const save = () => { try { localStorage.setItem(KEY, JSON.stringify([...ok])); } catch (e) {} };
    const num = it => it.label || String(it.n);
    const left = () => items.filter(it => !ok.has(id(it))).length;
    let on = false;
    let so = false; try { so = localStorage.getItem("lh-rv-slides-only") === "1"; } catch (e) {}
    const vis = () => so ? items.filter(it => !/^notes only/.test(it.change)) : items;   // "Slides only": skip notes-only changes
    const curItem = () => items.find(it => it.idx === order[cur]);
    const tag = c => /^new/.test(c) ? "new" : /^notes only/.test(c) ? "notes" : "";
    function renderList() {
      list.replaceChildren();
      $("#rvtitle").textContent = D.state === "never" ? "📝 Never read" : `📝 To re-read · ${left()} / ${items.length}`;
      const b = D.baseline || {};
      $("#rvsub").textContent = D.state === "never" ? `This deck was never read: all ${D.slides || TOTAL} slides. No per-slide list until a first read is recorded (review_list.py init).`
        : `Changed or new since: ${b.what || "your last read"}. Click a slide to open it; ✓ = read and OK.`;
      if (D.state === "never") return;
      if (!items.length) { const e = document.createElement("div"); e.className = "rempty"; e.textContent = "Nothing to re-read ✓"; list.append(e); }
      const c = curItem();
      for (const it of vis()) {
        const row = document.createElement("div"); row.className = "ri" + (ok.has(id(it)) ? " ok" : "") + (it === c ? " cur" : "");
        const k = document.createElement("button"); k.className = "rk"; k.textContent = ok.has(id(it)) ? "✓" : ""; k.title = "Read and OK";
        k.addEventListener("click", e => { e.stopPropagation(); mark(it); });
        const n = document.createElement("span"); n.className = "rn"; n.textContent = P + "#" + num(it);
        const t = document.createElement("span"); t.className = "rt"; t.textContent = it.title + (it.hidden ? " (hidden)" : "");
        const ch = document.createElement("span"); ch.className = "rc " + tag(it.change); ch.textContent = it.change + (it.was ? ` (was “${it.was}”)` : "");
        row.append(k, n, t, ch);
        if (it.why) { const w = document.createElement("span"); w.className = "rw"; w.textContent = "hint: " + it.why; row.append(w); }
        for (const [op, line] of it.nd || []) {   // #691: first changed speaker-notes lines (+ added / − removed)
          const d = document.createElement("span"); d.className = "rnd " + (op === "-" ? "del" : op === "~" ? "same" : "add");
          d.textContent = (op === "-" ? "− " : op === "~" ? "≈ notes: " : "+ ") + line;
          d.title = "Speaker notes: " + (op === "-" ? "line removed (old text)" : op === "~" ? "only line breaks or bold changed" : "line added or changed (new text)"); row.append(d);
        }
        row.addEventListener("click", () => jump(it));
        list.append(row);
      }
      for (const d of D.deleted || []) { const e = document.createElement("div"); e.className = "rdel"; e.textContent = "Removed: " + d; list.append(e); }
      const cr = list.querySelector(".cur"); if (cr) cr.scrollIntoView({ block: "nearest" });
    }
    function render() {
      const n = left();
      btn.hidden = false;
      btn.textContent = D.state === "never" ? "📝 Never read" : items.length ? `📝 To re-read (${n})` : "📝 ✓";
      btn.classList.toggle("done", D.state !== "never" && !n);
      btn.title = D.state === "never" ? "Never read: all slides" : items.length ? `${n} slide${n > 1 ? "s" : ""} to re-read since your last read (R = review mode)` : "Nothing to re-read ✓";
      const sb = $("#rvso"); if (sb) { sb.classList.toggle("on", so); const nn = items.length - items.filter(it => !/^notes only/.test(it.change)).length; sb.textContent = so ? `Slides only: on (${nn} notes-only hidden)` : `Slides only`; }
      mbtn.classList.toggle("on", on); mbtn.textContent = on ? "Review mode: on (R)" : "Review mode (R)";
      const it = curItem();
      badge.hidden = !it;
      if (it) {
        badge.classList.toggle("ok", ok.has(id(it)));
        badge.replaceChildren();
        const t = document.createElement("span"); t.textContent = !n ? "All read ✓: Copy the OK list or tell Claude 'OK'"   // work-122
          : (ok.has(id(it)) ? "✓ read · " : "📝 changed · ") + it.change + (on ? " · " + (items.indexOf(it) + 1) + "/" + items.length : "");
        const b = document.createElement("button"); b.textContent = ok.has(id(it)) ? "undo" : "✓ OK"; b.title = ok.has(id(it)) ? "Undo the OK of this slide (Y)" : "✓ OK (y): mark this slide read and OK";
        b.addEventListener("click", e => { e.stopPropagation(); mark(it); });
        badge.append(t, b);
        if (on) { const m = document.createElement("span"); m.className = "rm"; m.textContent = "R"; m.title = "review mode on: → / ← visit only the slides to re-read"; badge.append(m); }
      }
      if (!box.hidden) renderList();
    }
    function mark(it) { const k = id(it); ok.has(k) ? ok.delete(k) : ok.add(k); save(); render(); }
    function jump(it) { goN(+all[it.idx].dataset.n); }
    let okT = 0;
    function okNext() {
      if (okT) { clearTimeout(okT); okT = 0; if (on) stepRev(1); return; }   // y pressed again during the flash: move now
      const it = curItem();
      if (!it) { if (on) stepRev(1); return; }
      if (ok.has(id(it))) { if (on) stepRev(1); return; }
      ok.add(id(it)); save(); render();
      badge.classList.add("flash");
      okT = setTimeout(() => { okT = 0; badge.classList.remove("flash"); if (on && left()) stepRev(1); }, 400);
    }
    function unok() { const it = curItem(); if (it && ok.has(id(it))) { ok.delete(id(it)); save(); render(); } }
    function stepRev(d) {
      if (!items.length) return false;
      const here = order[cur], seq = vis().map(it => it.idx).sort((a, b) => a - b);
      const nx = d > 0 ? seq.find(i => i > here) : [...seq].reverse().find(i => i < here);
      if (nx === undefined) return true;                  // first / last slide to re-read: stay
      goN(+all[nx].dataset.n); return true;
    }
    function toggleMode() { if (D.state === "never" || !items.length) return; on = !on; if (on && !curItem()) { const f = items.find(it => !ok.has(id(it))) || items[0]; jump(f); } render(); }
    function okLine() { const l = items.filter(it => ok.has(id(it))).map(it => P + "#" + num(it)); return l.length ? "OK: " + l.join(", ") : ""; }
    $("#rvclose").addEventListener("click", () => setReview(false));
    mbtn.addEventListener("click", toggleMode);
    const sbtn = $("#rvso"); if (sbtn) sbtn.addEventListener("click", () => { so = !so; try { localStorage.setItem("lh-rv-slides-only", so ? "1" : "0"); } catch (e) {} render(); });
    $("#rvok").addEventListener("click", () => { const it = curItem(); if (it && !ok.has(id(it))) mark(it); });
    $("#rvcopy").addEventListener("click", e => { const t = okLine() || "OK: (none yet)"; navigator.clipboard.writeText(t).then(() => { e.target.textContent = "Copied ✓"; setTimeout(() => e.target.textContent = "Copy OK list", 1500); }).catch(() => {}); });
    const api = { render, okLine, toggleMode, okNext, unok, step: stepRev, get on() { return on; },
      state: () => ({ items: items.length, left: left(), on, ok: [...ok], open: rvOpen }) };
    if (Q.has("review")) { rvOpen = true; if (D.state !== "never" && items.length) on = true; }
    return api;
  })();
  window.__review = () => REV ? REV.state() : null;

  var FB = null;
  if (!NO_NOTES && !PRESENTER) FB = (() => {
    const KEY = "lh-fb:" + location.pathname, box = $("#fb"), liveEl = $("#flive"), list = $("#flist"), stx = $("#fstxt"), vbtn = $("#fvoice"), inp = $("#fin"), errEl = $("#ferr");
    if (!box) return null;
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    const PFX = (window.LH_REVIEW && window.LH_REVIEW.prefix) || "";
    let items = []; try { items = JSON.parse(localStorage.getItem(KEY) || "[]"); } catch (e) {}
    let lang = "fr-FR"; try { lang = localStorage.getItem(KEY + ":lang") || "fr-FR"; } catch (e) {}
    let scope = "all"; try { scope = localStorage.getItem("lh-fb-scope") === "slide" ? "slide" : "all"; } catch (e) {}
    let rec = null, on = false, restarts = [], lastErr = ""; const startAt = {};
    const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(items)); } catch (e) {} };
    const slide = () => { const s = all[order[cur]]; return { n: +s.dataset.n, orig: +(s.dataset.orig || s.dataset.n), label: s.dataset.label || "", title: s.dataset.title || "" }; };
    const tagOf = x => PFX + "#" + (x.label || x.n);
    const say = t => { stx.textContent = t; };
    function showErr(t, info) { errEl.textContent = t || ""; errEl.hidden = !t; errEl.classList.toggle("info", !!info); }
    function add(sl, text) {
      text = (text || "").trim(); if (!text) return;
      items.push({ ...sl, text: text.charAt(0).toUpperCase() + text.slice(1), at: Date.now() }); persist(); render(true);
    }
    function remove(x) { const i = items.indexOf(x); if (i >= 0) { items.splice(i, 1); persist(); } render(true); }
    function editing() { const a = document.activeElement; return !!(a && list.contains(a) && a.isContentEditable); }
    function setLive(text, sl) {
      liveEl.replaceChildren();
      if (!text) return;
      const n = document.createElement("span"); n.className = "fn"; n.textContent = tagOf(sl || slide());
      liveEl.append(n, document.createTextNode(text + " …"));
    }
    function render(force) {
      if (!box || box.hidden) return;
      const here = slide().n, mine = items.filter(x => x.n === here).length;
      $("#fcount").textContent = mine + " on this slide · " + items.length + " in total" + (scope === "slide" ? " · this slide only" : "");
      vbtn.textContent = on ? "■ Stop (v)" : "● Dictate (v)"; vbtn.classList.toggle("rec", on);
      $("#flang").textContent = lang === "fr-FR" ? "FR" : "EN";
      const sb = $("#fscope"); sb.textContent = scope === "slide" ? "This slide" : "All slides"; sb.classList.toggle("on", scope === "slide");
      box.classList.toggle("rec", on); const bv = $("#bvoice"); if (bv) bv.classList.toggle("rec", on);
      if (editing() && !force) {                        // never rebuild the list under the caret: only move the "current slide" mark
        list.querySelectorAll(".fi").forEach(r => r.classList.toggle("cur", +r.dataset.n === here)); return;
      }
      list.replaceChildren();
      const shown = items.filter(x => scope === "all" || x.n === here).reverse();   // newest first
      if (!shown.length) {
        const e = document.createElement("div"); e.className = "fempty";
        e.textContent = items.length ? "No note on this slide yet." : "No note yet. Press v (or ● Dictate) and speak: the words appear here, greyed while you speak.";
        list.append(e);
      }
      for (const x of shown) {
        const row = document.createElement("div"); row.className = "fi" + (x.n === here ? " cur" : ""); row.dataset.n = x.n;
        const n = document.createElement("button"); n.className = "fn"; n.textContent = tagOf(x); n.title = "Go to this slide: " + (x.title || "");
        n.addEventListener("click", e => { e.stopPropagation(); goN(x.n); });
        const t = document.createElement("span"); t.className = "ft"; t.textContent = x.text; t.contentEditable = "true"; t.spellcheck = true;
        t.title = "Click to correct; Enter or click elsewhere to finish";
        t.addEventListener("input", () => { x.text = t.textContent.replace(/\s+/g, " ").trim(); persist(); });   // the export always has the edited text
        t.addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); t.blur(); } });
        t.addEventListener("blur", () => { x.text = t.textContent.replace(/\s+/g, " ").trim(); if (!x.text) remove(x); else { persist(); render(true); } });
        const d = document.createElement("button"); d.className = "fx"; d.textContent = "✕"; d.title = "Delete this note"; d.setAttribute("aria-label", "Delete this note");
        d.addEventListener("mousedown", e => e.preventDefault());   // a click on ✕ does not first blur (and re-render) the text
        d.addEventListener("click", e => { e.stopPropagation(); remove(x); });
        row.append(n, t, d); list.append(row);
      }
    }
    function markdown() {
      const by = new Map(); items.filter(x => (x.text || "").trim()).forEach(x => { if (!by.has(x.orig)) by.set(x.orig, []); by.get(x.orig).push(x); });
      const deck = ($("#foot .fl").textContent || "deck").trim(), count = [...by.values()].reduce((a, g) => a + g.length, 0);
      let md = `# Feedback on ${deck}\n\nSource: \`${location.pathname.split("/").slice(-3).join("/")}${location.search}\` · ${new Date().toLocaleString("en-GB")} · ${count} notes · slide numbers = ${LABELS ? "footer numbers of the PPTX (e.g. A# of a cut deck; PPTX position in brackets)" : "PPTX slide numbers (L#)"}\n`;
      for (const o of [...by.keys()].sort((a, b) => a - b)) {
        const g = by.get(o), f = g[0];
        md += f.label ? `\n## Slide ${f.label} [${o}] · ${f.title}\n`
                     : `\n## Slide ${o}${f.n !== o ? ` (shown as ${f.n})` : ""} · ${f.title}\n`;
        g.forEach(x => md += `- ${x.text.trim()}\n`);
      }
      const ok = REV ? REV.okLine() : "";                 // work-115: slides marked read and OK in the "To re-read" list
      if (ok) md += `\n## Re-read and OK\n\n${ok}\n`;
      return md;
    }
    const ERR = {
      "not-allowed": "Microphone blocked: allow it in the address bar (open the deck from http://localhost, see web/README.md), then ● Dictate again.",
      "service-not-allowed": "Speech recognition is not allowed in this browser (or on this page). Use Chrome or Safari on http://localhost.",
      "audio-capture": "No microphone available: another tab or app may be using it, or none is plugged in. Free it, then ● Dictate again.",
      "network": "Dictation stopped: no connection to the browser's speech service (network). Check the Wi-Fi, then ● Dictate again.",
      "language-not-supported": "This language is not supported by the speech service: switch FR / EN.",
      "aborted": "Dictation was cut by the browser (another tab may have taken the microphone). ● Dictate again.",
    };
    function start() {
      if (on) return;
      if (!fbOpen) setVoice(true);
      if (!SR) { showErr("Dictation needs Chrome or Safari. You can still type a note below."); say("no dictation"); render(); return; }
      on = true; restarts = []; showErr(""); launch(); render();
    }
    function launch() {
      const me = rec = new SR(); me.continuous = true; me.interimResults = true; me.lang = lang; lastErr = "";   // handlers of an old session do nothing
      me.onstart = () => { if (me !== rec) return; for (const k in startAt) delete startAt[k]; say("listening… (" + (lang === "fr-FR" ? "FR" : "EN") + ")"); };
      me.onresult = ev => {
        if (me !== rec) return;
        let interim = "", isl = null;
        for (let i = ev.resultIndex; i < ev.results.length; i++) {
          const r = ev.results[i]; if (!(i in startAt)) startAt[i] = slide();
          if (r.isFinal) { add(startAt[i], r[0].transcript); delete startAt[i]; } else { interim += r[0].transcript; isl = isl || startAt[i]; }
        }
        setLive(interim.trim(), isl);
        if (errEl.classList.contains("info")) showErr("");   // the "no speech" line goes once words come back
      };
      me.onerror = e => {
        if (me !== rec) return;
        lastErr = e.error;
        if (!on) return;
        if (e.error === "no-speech") { showErr("No speech heard for a while: dictation restarted by itself.", true); return; }   // timeout only: onend restarts
        on = false; showErr(ERR[e.error] || ("Dictation stopped: " + e.error + ". ● Dictate again.")); say("stopped"); render();
      };
      me.onend = () => {
        if (me !== rec) return;
        setLive("");
        if (!on) { if (!errEl.hidden && !errEl.classList.contains("info")) say("stopped"); else say("ready"); render(); return; }
        const now = Date.now(); restarts = restarts.filter(t => now - t < 10000); restarts.push(now);
        if (restarts.length > 6) { on = false; showErr("Dictation keeps stopping (6 restarts in 10 s): check the microphone, then ● Dictate again."); say("stopped"); render(); return; }
        try { launch(); } catch (e) { on = false; showErr("Dictation could not restart: " + e.message); render(); }
      };
      try { me.start(); } catch (e) { on = false; showErr("Dictation could not start: " + e.message); }
    }
    function stop() {
      if (!on) { render(); return; }
      on = false; if (rec) { try { rec.stop(); } catch (e) {} } setLive(""); say("ready"); render();
    }
    $("#fvoice").addEventListener("click", () => toggle());
    $("#fclose").addEventListener("click", () => setVoice(false));
    $("#flang").addEventListener("click", () => { lang = lang === "fr-FR" ? "en-US" : "fr-FR"; try { localStorage.setItem(KEY + ":lang", lang); } catch (e) {} if (on) { stop(); setTimeout(start, 300); } render(); });
    $("#fscope").addEventListener("click", () => { scope = scope === "all" ? "slide" : "all"; try { localStorage.setItem("lh-fb-scope", scope); } catch (e) {} render(true); });
    $("#fcopy").addEventListener("click", e => { const b = e.currentTarget; navigator.clipboard.writeText(markdown()).then(() => { b.textContent = "Copied ✓"; setTimeout(() => b.textContent = "Copy", 1500); }).catch(() => {}); });
    $("#fsave").addEventListener("click", () => {
      const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([markdown()], { type: "text/markdown" }));
      a.download = "feedback-" + new Date().toISOString().slice(0, 16).replace(/[-:T]/g, "") + ".md"; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    });
    $("#fclear").addEventListener("click", () => { if (items.length && confirm("Delete all " + items.length + " notes of this deck?")) { items = []; persist(); render(true); } });
    inp.addEventListener("keydown", e => { if (e.key === "Enter" && inp.value.trim()) { add(slide(), inp.value); inp.value = ""; } });
    function toggle() { on ? stop() : start(); }
    return { toggle, start, stop, render, markdown, get on() { return on; },
      state: () => ({ open: fbOpen, on, items: items.map(x => ({ n: x.n, text: x.text })), live: liveEl.textContent, error: errEl.hidden ? "" : errEl.textContent, status: stx.textContent }) };
  })();
  window.__fb = () => FB ? FB.state() : null;
  window.__fbMarkdown = () => FB ? FB.markdown() : "";

  var RECORD = null;
  window.__rec = () => RECORD ? RECORD.state() : null;

  var ANIM = (() => {
    const NSV = "http://www.w3.org/2000/svg", PX = IN, OFF = reduced || PRINT || NO_NOTES;
    const COL = { teal: "#0E8F82", green: "#16A34A", red: "#DC2626", violet: "#7C3AED", blue: "#0284C7", amber: "#D97706", ink: "#0F2A3D", slate: "#5B6B79" };
    const col = c => COL[c] || c || COL.teal;
    const mk = (tag, at, parent) => { const e = document.createElementNS(NSV, tag); for (const k in at) e.setAttribute(k, at[k]); if (parent) parent.append(e); return e; };
    const ease = p => p < .5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
    const px = v => v * PX, hex = c => c ? (c[0] === "#" ? c : "#" + c) : "#F4F8F9";
    const pad = .09;
    function poly(route) {                               // route in inches -> {pts px, len, at(d)}
      const p = route.map(([x, y]) => [px(x), px(y)]), hid = route.map(q => !!q[2]), seg = [];   // q[2] = 1: hidden jump across a box
      let L = 0; for (let i = 1; i < p.length; i++) { const l = Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); seg.push(l); L += l; }
      return { p, L, at(d) { d = Math.max(0, Math.min(L, d)); for (let i = 0; i < seg.length; i++) { if (d <= seg[i] || i === seg.length - 1) { const t = seg[i] ? d / seg[i] : 0;
        return [p[i][0] + (p[i + 1][0] - p[i][0]) * t, p[i][1] + (p[i + 1][1] - p[i][1]) * t, hid[i + 1]]; } d -= seg[i]; } return p[0]; },
        d: p.map((q, i) => (i && !hid[i] ? "L" : "M") + q.join(",")).join("") };
    }
    const rect = (b, at, parent, grow = 0) => mk("rect", { x: px(b.x - grow), y: px(b.y - grow), width: px(b.w + 2 * grow), height: px(b.h + 2 * grow), rx: px(Math.max(0, b.r + grow * .6)), ...at }, parent);

    const FX = {
      show(f, g) {                                       // veil(s) in the colour behind the box, lifted at this step
        const v = f.boxes.map(b => rect(b, { fill: hex(b.bg) }, g, b.pad ?? pad));
        return { dur: f.ms || 700, set: s => v.forEach(e => e.style.opacity = s ? 0 : 1), frame: p => v.forEach(e => e.style.opacity = 1 - ease(p)) };
      },
      reveal(f, g) {                                     // the shapes inside the box are really hidden until this step (no veil):
        const stage = g.ownerSVGElement.parentNode, e = .03;   // for slides whose background moves (section slides)
        const v = [...stage.querySelectorAll(":scope > .sh, :scope > svg.ln")].filter(x => { const p = k => parseFloat(x.style[k]) || 0;
          return f.boxes.some(b => p("left") >= b.x - e && p("top") >= b.y - e && p("left") + p("width") <= b.x + b.w + e && p("top") + p("height") <= b.y + b.h + e); });
        const op = (s, o) => { s.style.opacity = o; s.style.visibility = o ? "" : "hidden"; };
        return { dur: f.ms || 500, set: s => v.forEach(x => op(x, s ? 1 : 0)), frame: p => v.forEach(x => op(x, Math.max(.01, ease(p)))) };
      },
      story(f, g, c) {                                   // work-225: reveal + the swarm moves next to the card ("swarm") + the card folds to a chip
        const base = FX.reveal(f, g), stage = g.ownerSVGElement.parentNode, b = f.boxes[0], st = c.story = { state: "closed", swarm: f.swarm || null, dots: f.dots || 1 };
        const inside = x => { const p = k => parseFloat(x.style[k]) || 0, e = .03; return f.boxes.some(q => p("left") >= q.x - e && p("top") >= q.y - e && p("left") + p("width") <= q.x + q.w + e && p("top") + p("height") <= q.y + q.h + e); };
        const card = [...stage.querySelectorAll(":scope > .sh")].filter(inside), big = card.reduce((m, x) => parseFloat(x.style.width) * parseFloat(x.style.height) > parseFloat(m.style.width) * parseFloat(m.style.height) ? x : m, card[0]);
        const head = card.map(x => x.textContent.trim()).find(t => /^true story/i.test(t)) || "TRUE STORY", P = k => parseFloat(big.style[k]);
        const button = (cls, label, title, css) => { const e = document.createElement("button"); e.type = "button"; e.className = cls; e.textContent = label; e.title = title; e.setAttribute("aria-label", title); Object.assign(e.style, css);
          e.addEventListener("click", ev => { ev.stopPropagation(); e.blur(); toggleStory(); }); stage.append(e); return e; };
        const fold = button("stfold", "–", "Fold the story (c)", { left: P("left") + P("width") - .46 + "in", top: P("top") + .12 + "in" });
        const chip = button("stchip", "▸ " + head, "Open the story again (c)", { right: 13.3333 - P("left") - P("width") + "in", top: P("top") + P("height") - .36 + "in" });
        st.put = state => {                              // closed (before its click) | open | folded
          st.state = state; card.forEach(x => x.classList.toggle("stoff", state === "folded"));
          fold.hidden = state !== "open"; chip.hidden = state !== "folded";
          if (all[order[cur]] === c.s) { setTargets(!OFF); if (reduced) staticFrame(); else { idle = 0; start(); } }
        };
        const set = s => { base.set(s); const to = s ? "open" : "closed"; if (st.state !== to) st.put(to); };
        fold.hidden = chip.hidden = true;
        return { story: true, dur: base.dur, set, frame: p => { base.frame(p); if (st.state !== "open") st.put("open"); } };
      },
      fade(f, g) {                                       // the box goes pale (expired, deleted, replaced); still readable
        const to = f.to ?? .72, v = f.boxes.map(b => rect(b, { fill: hex(b.bg) }, g, pad * .6));
        return { dur: f.ms || 900, set: s => v.forEach(e => e.style.opacity = s ? to : 0), frame: p => v.forEach(e => e.style.opacity = to * ease(p)) };
      },
      wipe(f, g) {                                       // reveal left to right (a chart line drawn day by day, a timeline)
        const v = f.boxes.map(b => ({ b, e: rect(b, { fill: hex(f.bg || b.bg), rx: 0 }, g, pad) }));
        const put = q => v.forEach(({ b, e }) => { const w = px(b.w + 2 * pad); e.setAttribute("x", px(b.x - pad) + w * q); e.setAttribute("width", Math.max(0, w * (1 - q))); });
        return { dur: f.ms || 3000, set: s => put(s ? 1 : 0), frame: p => put(p) };
      },
      glow(f, g) {                                       // a calm halo around the box(es); kept at the end with "keep"
        const c = col(f.color), v = f.boxes.map(b => rect(b, { fill: f.tint ? c : "none", "fill-opacity": f.tint ? .12 : 0, stroke: c, "stroke-width": 4, class: "aglow" }, g, .07));
        return { dur: f.ms || 1400, transient: !f.keep, set: s => v.forEach(e => e.style.opacity = s ? 1 : 0),
          frame: p => v.forEach(e => { e.style.opacity = Math.min(1, p * 4); e.setAttribute("stroke-width", 3 + 3 * Math.sin(Math.min(1, p) * Math.PI)); }) };
      },
      dim(f, g) {                                        // spotlight: everything but the boxes goes pale while the step lasts
        const id = "m" + Math.random().toString(36).slice(2, 8), m = mk("mask", { id }, mk("defs", {}, g));
        mk("rect", { x: 0, y: 0, width: SW, height: SH, fill: "#fff" }, m); f.boxes.forEach(b => rect(b, { fill: "#000" }, m, .1));
        const v = mk("rect", { x: 0, y: px(1.75), width: SW, height: px(5.2), fill: "#F4F8F9", mask: `url(#${id})` }, g);
        const to = f.to ?? .62;
        return { dur: f.ms || 700, transient: !f.keep, set: s => v.style.opacity = s ? to : 0, frame: p => v.style.opacity = to * ease(p) };
      },
      text(f, g) {                                       // new text written over a box (a pointer value changes, a status)
        const b = f.boxes[0], grp = mk("g", {}, g), fs = (f.pt || 14) * 96 / 72;
        rect(b, { fill: hex(f.fill || b.fill || b.bg), stroke: f.color ? col(f.color) : "none", "stroke-width": f.color ? 2.5 : 0 }, grp, f.grow ?? .01);
        const lines = String(f.text).split("\n");
        lines.forEach((t, k) => { const e = mk("text", { x: px(b.x + b.w / 2), y: px(b.y + b.h / 2) + (k - (lines.length - 1) / 2) * fs * 1.2, "text-anchor": "middle", "dominant-baseline": "central",
          "font-size": fs, "font-weight": f.bold === false ? 400 : 700, fill: col(f.ink || "ink"), class: "atext" }, grp); e.textContent = t; });
        return { dur: f.ms || 600, set: s => grp.style.opacity = s ? 1 : 0, frame: p => grp.style.opacity = ease(p) };
      },
      mark(f, g) {                                       // ✓ / ✗ / number badge on the top-right corner of the box
        const c = col(f.color || (f.sym === "✗" ? "red" : "green")), r = 13, grp = mk("g", {}, g);
        const v = f.boxes.map(b => { const x = px(b.x + b.w) - (f.inside ? r + 6 : 2), y = px(b.y) + (f.inside ? r + 6 : 2), gg = mk("g", { transform: `translate(${x},${y})` }, grp), inner = mk("g", {}, gg);
          mk("circle", { r, fill: c, stroke: "#fff", "stroke-width": 2.5 }, inner);
          const t = mk("text", { "text-anchor": "middle", "dominant-baseline": "central", "font-size": 15, "font-weight": 700, fill: "#fff", class: "atext" }, inner); t.textContent = f.sym || "✓";
          return inner; });
        return { dur: f.ms || 500, set: s => v.forEach(e => { e.style.opacity = s ? 1 : 0; e.setAttribute("transform", "scale(1)"); }),
          frame: p => v.forEach(e => { e.style.opacity = Math.min(1, p * 3); e.setAttribute("transform", `scale(${.4 + .6 * ease(Math.min(1, p * 1.6)) + .15 * Math.sin(Math.min(1, p) * Math.PI)})`); }) };
      },
      flow(f, g) {                                       // dots travel along the connectors, a few passes, then rest
        const c = col(f.color), speed = px(f.speed || 2.4) / 1000, n = f.dots || 3, gap = f.gap || 260, rep = f.repeat || 2;
        const R = f.routes.map(poly), grp = mk("g", { class: "aflow" }, g);
        const tr = R.map(r => mk("path", { d: r.d, fill: "none", stroke: c, "stroke-width": 7, "stroke-linecap": "round", "stroke-linejoin": "round", opacity: 0 }, grp));
        const ds = R.map(() => Array.from({ length: n }, () => mk("circle", { r: f.r || 6.5, fill: c, stroke: "#fff", "stroke-width": 2, opacity: 0 }, grp)));
        const Lmax = Math.max(...R.map(r => r.L)), one = Lmax / speed + (n - 1) * gap, dur = f.ms || Math.round(one * rep + (rep - 1) * 200);
        return { dur, set: () => { tr.forEach(e => e.setAttribute("opacity", 0)); ds.flat().forEach(e => e.setAttribute("opacity", 0)); },
          frame: p => { const t = p * dur, fadeT = Math.min(1, t / 400, (dur - t) / 400);
            tr.forEach(e => e.setAttribute("opacity", .22 * fadeT));
            R.forEach((r, k) => ds[k].forEach((d, j) => { const local = ((t % (one + 200)) - j * gap) * speed * (r.L / Lmax);
              if (local < 0 || local > r.L || t > dur) { d.setAttribute("opacity", 0); return; }
              const [x, y, h] = r.at(local); d.setAttribute("cx", x); d.setAttribute("cy", y); d.setAttribute("opacity", h ? 0 : Math.min(1, local / 12, (r.L - local) / 12 + .15)); })); } };
      },
      scene(f, g, c) {                                   // work-274: a canvas teaching scene (2D / 3D) of the deck, step "go" = state N
        const inst = sceneOf(f, c), k = f.go || 1;
        if (!inst) return { dur: 0, set() {}, frame() {} };
        return { dur: f.ms || inst.ms(k), set: s => inst.mark(k, s), frame: p => inst.play(k, p) };
      },
      move(f, g) {                                       // a labelled marker (pointer, record, request) goes along the route and stays
        const c = col(f.color), r = poly(f.routes[0]), grp = mk("g", { class: "amove" }, g), fs = (f.pt || 12) * 96 / 72, lab = f.label || "";
        const w = lab ? Math.max(28, lab.length * fs * .56 + 16) : 18, h = lab ? fs + 10 : 18;
        mk("rect", { x: -w / 2, y: -h / 2, width: w, height: h, rx: h / 2, fill: c, stroke: "#fff", "stroke-width": 2 }, grp);
        if (lab) { const t = mk("text", { "text-anchor": "middle", "dominant-baseline": "central", "font-size": fs, "font-weight": 700, fill: "#fff", class: "atext" }, grp); t.textContent = lab; }
        const [ox, oy] = f.offset || [0, 0], put = d => { const [x, y] = r.at(d); grp.setAttribute("transform", `translate(${x + px(ox)},${y + px(oy)})`); };
        const early = f.early !== false;                 // visible at its start point before the step (default)
        return { dur: f.ms || Math.max(700, r.L / (px(f.speed || 1.6) / 1000)),
          set: s => { put(s ? r.L : 0); grp.style.opacity = s || early ? 1 : 0; }, frame: p => { grp.style.opacity = 1; put(ease(p) * r.L); } };
      },
    };

    function sceneOf(f, c) {
      const reg = window.LH_SCENES || {}, S = reg[f.scene];
      if (!S) { console.warn("scene not loaded:", f.scene, "(assets/scenes/" + f.scene + ".js)"); return null; }
      c.scenes = c.scenes || {};
      if (c.scenes[f.scene]) return c.scenes[f.scene];
      const stage = c.s.querySelector(".stage"), at = f.at || [0, 0, 13.3333, 7.5], e = .03;
      const host = document.createElement("div"); host.className = "lhscene"; host.dataset.scene = f.scene;
      Object.assign(host.style, { left: at[0] + "in", top: at[1] + "in", width: at[2] + "in", height: at[3] + "in" });
      const cv = document.createElement("canvas"); cv.setAttribute("role", "img"); cv.setAttribute("aria-label", S.label || f.scene);
      host.append(cv); stage.append(host);
      const hideBoxes = f.hide || [at];
      [...stage.querySelectorAll(":scope > .sh, :scope > svg.ln, :scope > .pic, :scope > .tbl, :scope > .shot")].forEach(x => { const p = k => parseFloat(x.style[k]) || 0;
        if (hideBoxes.some(b => p("left") >= b[0] - e && p("top") >= b[1] - e && p("left") + p("width") <= b[0] + b[2] + e && p("top") + p("height") <= b[1] + b[3] + e)) {
          x.style.visibility = "hidden"; x.classList.add("lhscene-under"); } });
      const ctx = cv.getContext("2d"), w = at[2] * IN, h = at[3] * IN, N = S.steps || 1, done = new Array(N + 1).fill(false);
      const api = { w, h, reduced: OFF, rnd: seed => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; } };
      const sc = S.create(api);
      let from = 0, to = 0, p = 1, playing = 0, raf2 = 0, born = performance.now(), cw = 0;
      const target = () => { let k = 0; for (let i = 1; i <= N; i++) if (done[i]) k = i; return k; };
      function size() {
        const dpr = Math.min(2, devicePixelRatio || 1), k = Math.max(.25, scale) * dpr, W2 = Math.round(w * k), H2 = Math.round(h * k);
        if (W2 !== cw) { cv.width = W2; cv.height = H2; cw = W2; }
        ctx.setTransform(W2 / w, 0, 0, H2 / h, 0, 0);
      }
      function paint(still) {
        size(); ctx.clearRect(0, 0, w, h);
        sc.draw(ctx, { from, to, p, t: still ? (S.still || 4) : (performance.now() - born) / 1000, w, h, still: !!still });
      }
      const here = () => cur >= 0 && all[order[cur]] === c.s;
      function loop2() { raf2 = 0; if (OFF || !here() || document.hidden) return; paint(false); raf2 = requestAnimationFrame(loop2); }
      const inst = {
        ms: k => (S.ms && S.ms[k]) || 1200,
        mark(k, s) { done[k] = !!s; if (playing === k) playing = 0; if (!playing) { from = to = target(); p = 1; } if (OFF) paint(true); },
        play(k, q) { playing = q < 1 ? k : 0; from = k - 1; to = k; p = Math.max(0, Math.min(1, q)); if (!playing) { from = to = k; p = 1; } },
        wake() { if (OFF) { from = to = N; p = 1; paint(true); return; } if (!raf2) raf2 = requestAnimationFrame(loop2); },
        state: () => ({ scene: f.scene, from, to, p, steps: N }),
      };
      if (OFF) { done.fill(true); from = to = N; } else paint(false);
      document.addEventListener("visibilitychange", () => { if (!document.hidden && here()) inst.wake(); });
      addEventListener("resize", () => { if (here() || OFF) setTimeout(() => paint(OFF), 200); });
      c.scenes[f.scene] = inst;
      if (OFF) requestAnimationFrame(() => paint(true));
      return inst;
    }

    const ctl = new Map();                              // slide -> controller
    function build(s) {
      if (ctl.has(s)) return ctl.get(s);
      const tag = s.querySelector("script.anim"); if (!tag) return null;
      let spec; try { spec = JSON.parse(tag.textContent); } catch (e) { console.warn("bad animation spec", s.dataset.n, e); return null; }
      const svg = mk("svg", { class: "anim", viewBox: `0 0 ${SW} ${SH}`, "aria-hidden": "true" });
      s.querySelector(".stage").append(svg);
      const c = { s, steps: [], done: 0, run: null, raf: 0 };
      const steps = c.steps = spec.steps.map(st => ({ key: st.key, ms: st.ms, fx: st.fx.map(f => { const g = mk("g", {}, svg); const fn = FX[f.fx]; return fn ? { ...fn(f, g, c), delay: f.delay || 0 } : null; }).filter(Boolean) }));
      steps.forEach(st => st.dur = st.ms || Math.max(0, ...st.fx.map(x => x.delay + x.dur)));
      ctl.set(s, c); return c;
    }
    function apply(c, k) {                              // state after steps 0..k-1 (transient effects only alive on step k-1 while it is current)
      c.steps.forEach((st, i) => st.fx.forEach(x => x.set(i < k ? (x.transient && i !== k - 1 ? 0 : 1) : 0)));
      if (k >= c.steps.length) c.steps.forEach(st => st.fx.forEach(x => { if (x.transient) x.set(0); }));
      c.done = k;
    }
    function stopRun(c) { cancelAnimationFrame(c.raf); c.raf = 0; c.run = null; }
    function runStep(c, i) {                            // play step i, then the following auto steps
      stopRun(c);
      if (i >= c.steps.length) { apply(c, c.steps.length); ui(); return; }
      apply(c, i); c.steps[i - 1] && c.steps[i - 1].fx.forEach(x => { if (x.transient) x.set(0); });
      const st = c.steps[i], t0s = performance.now(); c.run = i; ui();
      if (c.story && c.story.state !== "open" && st.fx.some(x => x.story)) c.story.put("open");   // at once: c pressed right after the click folds the card
      const tick = now => {
        const t = now - t0s;
        st.fx.forEach(x => { const p = (t - x.delay) / x.dur; if (p >= 0 && p <= 1) x.frame(p); else if (p > 1) x.set(1); });
        if (t >= st.dur + 120) {
          st.fx.forEach(x => x.set(1)); c.done = i + 1; c.run = null; c.raf = 0;
          const nx = c.steps[i + 1];
          if (!nx) { ui(); return; }                      // played to the end: the last highlight stays until the slide is left
          if (nx.key) { ui(); return; }
          c.raf = requestAnimationFrame(() => setTimeout(() => { if (cur >= 0 && all[order[cur]] === c.s) runStep(c, i + 1); }, 250));
          return;
        }
        c.raf = requestAnimationFrame(tick);
      };
      c.raf = requestAnimationFrame(tick);
    }
    let active = null;
    const btn = $("#breplay");
    const HINT_KEY = "lh-web-deck-hint";
    let hintPref = null; try { hintPref = localStorage.getItem(HINT_KEY); } catch (e) {}
    const hint = document.createElement("div"); hint.id = "clickhint"; hint.className = "gone"; hint.setAttribute("aria-hidden", "true");
    hint.innerHTML = '<i></i><b></b>';
    const hintOn = () => !OFF && (PRESENTER || hintPref !== "off");
    const keyLeft = c => c ? c.steps.slice(c.run != null ? c.run + 1 : c.done).filter(st => st.key).length : 0;
    function ui() {
      const left = active && !OFF ? keyLeft(active) : 0;
      if (active) { const st = active.s.querySelector(".stage"); if (hint.parentNode !== st) st.append(hint); }
      hint.classList.toggle("gone", !left || !hintOn());
      hint.querySelector("b").textContent = left > 1 ? String(left) : "";
      hint.dataset.left = left;
      hint.title = left ? `${left} click step${left > 1 ? "s" : ""} left on this slide (i: hide / show this hint)` : "";
      if (!btn) return;
      btn.hidden = !active || OFF;
      if (!active) return;
      btn.dataset.left = left ? "▸" + left : ""; btn.title = "Replay the animation (r)" + (left ? ` · ${left} step${left > 1 ? "s" : ""} left: → shows the next one` : "");
    }
    function toggleHint() { if (PRESENTER) return; hintPref = hintPref === "off" ? "on" : "off"; try { localStorage.setItem(HINT_KEY, hintPref); } catch (e) {} ui(); }
    addEventListener("storage", e => { if (e.key === HINT_KEY) { hintPref = e.newValue; ui(); } });
    function setStory(to, tell) {
      const c = active, st = c && c.story; if (!st || st.state === to) return;
      const i = c.steps.findIndex(x => x.fx.some(y => y.story));
      if (to === "closed") { if (OFF) return; stopRun(c); apply(c, 0); }
      else {
        if (c.run != null ? c.run <= i : c.done <= i) { stopRun(c); if (to === "open" && st.state === "closed") { apply(c, i); runStep(c, i); } else apply(c, i + 1); }
        if (st.state !== to) st.put(to);
      }
      ui(); if (tell) sendStory(to);
    }
    function toggleStory() { const st = active && active.story; if (st) setStory(st.state === "open" ? "folded" : "open", true); }
    function finalAll() { all.forEach(s => { const c = build(s); if (c) { stopRun(c); apply(c, c.steps.length); } }); }
    return {
      enter(s) {
        if (active && active.s !== s) { stopRun(active); apply(active, active.steps.length); }
        active = build(s);
        if (active && active.scenes) Object.values(active.scenes).forEach(x => x.wake());   // work-274: scene loop of this slide
        if (active && active.s === s) { if (OFF) apply(active, active.steps.length); else { apply(active, 0); if (!active.steps[0].key) runStep(active, 0); } }
        ui();
      },
      next() {                                         // true = the key press was used by the animation
        const c = active; if (!c || OFF) return false;
        const from = c.run != null ? c.run + 1 : c.done, k = c.steps.findIndex((st, i) => i >= from && st.key);
        if (k < 0) return false;
        stopRun(c); apply(c, k); runStep(c, k);
        if (c.story && c.steps[k].fx.some(x => x.story)) sendStory("open");
        return true;
      },
      replay() { if (active && !OFF) { stopRun(active); apply(active, 0); if (!active.steps[0].key) runStep(active, 0); ui(); if (active.story) sendStory("closed"); } },
      setStory, toggleStory, toggleHint, hint: () => ({ shown: !hint.classList.contains("gone"), left: +hint.dataset.left || 0, pref: hintPref, rect: hint.parentNode ? hint.getBoundingClientRect().toJSON() : null }), beside: s => { const c = ctl.get(s), st = c && c.story; return st && st.state === "open" && (OFF || (active && active.s === s)) ? st.swarm : null; },   // a slide being entered starts closed
      finalAll,
      state: () => active ? { n: +active.s.dataset.n, scenes: active.scenes ? Object.values(active.scenes).map(x => x.state()) : [], story: active.story ? active.story.state : null, done: active.done, run: active.run, steps: active.steps.length, keyLeft: active.steps.slice(active.done).filter(st => st.key).length } : null,
    };
  })();
  addEventListener("beforeprint", () => ANIM.finalAll());
  window.__anim = () => ANIM.state();

  if (PRINT) loadAll();
  ANIM.finalAll();
  if (PRESENTER) document.body.classList.add("presenter");
  fit();
  cur = -1; goKey(location.hash.slice(1) || "1"); if (cur < 0) go(0, false);
  if (REV && REV.on && !location.hash.slice(1)) REV.step(1);
  if (PRESENTER) setNotes(true); else layout();
  blobs.forEach(b => { b.x = b.ax; b.y = b.ay; b.k = b.ak; });
  if (reduced || PRINT) staticFrame();
  else { for (const d of dots) { d.x = R() * W; d.y = R() * H; } setTargets(true); start(); }
})();
