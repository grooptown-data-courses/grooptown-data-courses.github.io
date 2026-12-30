
(() => {
  "use strict";
  const C = {
    ink: "#0F2A3D", slate: "#475B6A", paper: "#FFFFFF", canvas: "#F4F8F9", line: "#C9D6DE",
    teal: "#0F766E", tealSoft: "#CCFBF1", green: "#15803D", greenSoft: "#DCFCE7", violet: "#6D28D9", violetSoft: "#EDE9FE",
    blue: "#0369A1", blueSoft: "#E0F2FE", amber: "#B45309", amberSoft: "#FEF3C7", red: "#B91C1C", redSoft: "#FEE2E2",
    link: "#6246EA",
  };
  const FONT = 'DeckSans, Calibri, "Segoe UI", Arial, sans-serif', MONO = 'Consolas, Menlo, "DejaVu Sans Mono", monospace';
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const ease = t => (t = clamp(t), t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const easeOut = t => 1 - Math.pow(1 - clamp(t), 3);
  const reach = (st, k, raw) => { const a = st.from >= k ? 1 : 0, b = st.to >= k ? 1 : 0; return a + (b - a) * (raw ? st.p : ease(st.p)); };
  const sub = (v, a, b) => clamp((v - a) / (b - a));      // part [a, b] of a 0..1 progress
  function rr(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2); ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function box(ctx, x, y, w, h, o = {}) {
    ctx.save(); ctx.globalAlpha *= o.alpha ?? 1;
    if (o.shadow) { ctx.shadowColor = "rgba(15,42,61,.18)"; ctx.shadowBlur = 14; ctx.shadowOffsetY = 4; }
    rr(ctx, x, y, w, h, o.r ?? 10); ctx.fillStyle = o.fill || C.paper; ctx.fill(); ctx.shadowColor = "transparent";
    if (o.stroke !== null) { ctx.lineWidth = o.lw || 2.5; ctx.strokeStyle = o.stroke || C.line; ctx.stroke(); }
    ctx.restore();
  }
  function text(ctx, s, x, y, o = {}) {                     // o: size (stage px), bold, color, align, base, mono, halo, alpha, max
    ctx.save(); ctx.globalAlpha *= o.alpha ?? 1;
    ctx.font = `${o.bold === false ? 400 : 700} ${o.size || 22}px ${o.mono ? MONO : FONT}`;
    ctx.textAlign = o.align || "left"; ctx.textBaseline = o.base || "middle";
    if (o.max) { const m = ctx.measureText(s).width; if (m > o.max) ctx.font = `${o.bold === false ? 400 : 700} ${(o.size || 22) * o.max / m}px ${o.mono ? MONO : FONT}`; }
    if (o.halo) { ctx.lineJoin = "round"; ctx.lineWidth = o.halo; ctx.strokeStyle = o.haloColor || "rgba(255,255,255,.92)"; ctx.strokeText(s, x, y); }
    ctx.fillStyle = o.color || C.ink; ctx.fillText(s, x, y); ctx.restore();
  }
  function pill(ctx, s, x, y, o = {}) {                     // a label in a rounded pill centred on (x, y)
    ctx.save(); ctx.font = `700 ${o.size || 20}px ${FONT}`; const w = ctx.measureText(s).width + 26, h = (o.size || 20) + 16;
    ctx.restore(); box(ctx, x - w / 2, y - h / 2, w, h, { r: h / 2, fill: o.fill || C.ink, stroke: o.stroke ?? null, alpha: o.alpha, shadow: o.shadow });
    text(ctx, s, x, y + 1, { size: o.size || 20, color: o.color || "#fff", align: "center", alpha: o.alpha });
    return { w, h };
  }
  function arrow(ctx, x1, y1, x2, y2, o = {}) {
    ctx.save(); ctx.globalAlpha *= o.alpha ?? 1; ctx.strokeStyle = ctx.fillStyle = o.color || C.slate; ctx.lineWidth = o.lw || 3;
    if (o.dash) ctx.setLineDash(o.dash);
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); ctx.setLineDash([]);
    if (o.head !== false) { const a = Math.atan2(y2 - y1, x2 - x1), s = o.hs || 12; ctx.beginPath(); ctx.moveTo(x2, y2);
      ctx.lineTo(x2 - s * Math.cos(a - .45), y2 - s * Math.sin(a - .45)); ctx.lineTo(x2 - s * Math.cos(a + .45), y2 - s * Math.sin(a + .45)); ctx.fill(); }
    ctx.restore();
  }
  function dot(ctx, x, y, r, color, o = {}) {
    ctx.save(); ctx.globalAlpha *= o.alpha ?? 1; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.2832); ctx.fillStyle = color; ctx.fill();
    if (o.ring) { ctx.lineWidth = o.ring; ctx.strokeStyle = o.ringColor || "#fff"; ctx.stroke(); } ctx.restore();
  }
  function proj(p, cam) {
    const cy = Math.cos(cam.ry), sy = Math.sin(cam.ry), cx = Math.cos(cam.rx), sx = Math.sin(cam.rx);
    let x = p[0] * cy + p[2] * sy, z = -p[0] * sy + p[2] * cy, y = p[1];
    const y2 = y * cx - z * sx, z2 = y * sx + z * cx;
    const k = cam.f / (cam.f + z2 + (cam.d || 0));
    return { x: cam.cx + x * k * cam.s, y: cam.cy + y2 * k * cam.s, k, z: z2 };
  }
  function curve(a, b, bend, t) {
    const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1;
    const qx = mx - dy / L * bend, qy = my + dx / L * bend, u = 1 - t;
    return { x: u * u * a.x + 2 * u * t * qx + t * t * b.x, y: u * u * a.y + 2 * u * t * qy + t * t * b.y };
  }

  function cross(ctx, x, y, r, color, o = {}) {
    ctx.save(); ctx.globalAlpha *= o.alpha ?? 1; ctx.strokeStyle = color; ctx.lineWidth = o.lw || Math.max(2, r / 3); ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(x - r, y - r); ctx.lineTo(x + r, y + r); ctx.moveTo(x + r, y - r); ctx.lineTo(x - r, y + r); ctx.stroke(); ctx.restore();
  }
  function model(ctx, s, W, o = {}) {
    text(ctx, s, o.x ?? W - 6, o.y ?? 14, { size: o.size || 15, color: C.slate, align: o.align || "right", bold: false, max: o.max, alpha: o.alpha });
  }
  function caption(ctx, st, caps, W, H, o = {}) {
    const x = o.x ?? 20, w = o.w ?? W - 40, h = o.h ?? 50, y = o.y ?? H - h - 12, two = caps.some(c => Array.isArray(c));
    const tone = k => (o.tone ? o.tone(k) : "amber"), fill = { red: C.redSoft, amber: C.amberSoft, plain: "#fff", teal: C.tealSoft },
      line = { red: C.red, amber: C.amber, plain: C.line, teal: C.teal };
    const cur = st.to, was = st.from, a = was === cur ? 1 : ease(st.p);
    const tk = a < .5 ? tone(was) : tone(cur);
    box(ctx, x, y, w, h, { r: 12, fill: fill[tk], stroke: line[tk], lw: 2 });
    for (const [k, al] of was === cur ? [[cur, 1]] : [[was, 1 - a], [cur, a]]) {
      if (al <= .01) continue; const c = caps[Math.max(0, Math.min(caps.length - 1, k))];
      if (Array.isArray(c)) {
        text(ctx, c[0], x + (o.align === "left" ? 16 : w / 2), y + h * .34, { size: o.size || 20, color: C.ink, align: o.align || "center", alpha: al, max: w - 32 });
        text(ctx, c[1], x + (o.align === "left" ? 16 : w / 2), y + h * .72, { size: (o.size || 20) - 3, color: C.slate, bold: false, align: o.align || "center", alpha: al, max: w - 32 });
      } else text(ctx, c, x + (o.align === "left" ? 16 : w / 2), y + h / 2 + 1, { size: o.size || (two ? 20 : 21), color: C.ink, align: o.align || "center", alpha: al, max: w - 32 });
    }
  }
  function legend(ctx, items, x, y, o = {}) {
    let cx = x; const size = o.size || 16;
    for (const [col, s, kind] of items) {
      if (kind === "line" || kind === "dash") { ctx.save(); ctx.strokeStyle = col; ctx.lineWidth = 3; if (kind === "dash") ctx.setLineDash([7, 5]);
        ctx.beginPath(); ctx.moveTo(cx, y); ctx.lineTo(cx + 26, y); ctx.stroke(); ctx.restore(); cx += 34; }
      else if (kind === "box") { box(ctx, cx, y - 8, 18, 16, { r: 4, fill: col, stroke: null }); cx += 26; }
      else { dot(ctx, cx + 7, y, 6, col); cx += 20; }
      ctx.save(); ctx.font = `400 ${size}px ${FONT}`; const tw = ctx.measureText(s).width; ctx.restore();
      text(ctx, s, cx, y + 1, { size, color: o.color || C.ink, bold: false }); cx += tw + (o.gap || 22);
    }
    return cx - x;
  }
  const num = v => String(v).replace(/\B(?=(\d{3})+(?!\d))/g, "\u202F");
  window.LH_SCENE_KIT = { C, FONT, MONO, clamp, lerp, ease, easeOut, reach, sub, rr, box, text, pill, arrow, dot, proj, curve, cross, model, caption, legend, num };
  window.LH_SCENES = window.LH_SCENES || {};
})();
