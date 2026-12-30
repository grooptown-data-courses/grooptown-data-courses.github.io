

(() => {
  "use strict";
  const K = window.LH_SCENE_KIT, { C } = K;
  window.LH_SCENES["parquet-pruning"] = {
    label: "SELECT avg(age): the JSON file is read and parsed whole; the Parquet file is read through its footer, then only the age column chunk of each row group, dictionary-encoded in 7 bits",
    steps: 3, ms: [0, 2600, 3000, 2800], still: 3,
    create(api) {
      const S0 = Math.min(api.w / 1164, api.h / 518), o = this.create0({ ...api, w: api.w / S0, h: api.h / S0 });
      return { ...o, draw(ctx, st) { ctx.save(); ctx.scale(S0, S0);
        try { return o.draw(ctx, { ...st, w: st.w / S0, h: st.h / S0 }); } finally { ctx.restore(); } } };
    },
    create0(api) {
      const W = api.w, H = api.h;
      const JX = 24, JY = 78, JW = 390, JH = 300, PX = 530, PY = 78, PW = 360, PH = 260, NG = 8, NC = 50, AGE = 28;
      const CAP = [["SELECT avg(age) FROM customers: 1 billion rows, 50 columns, 1 TB as JSON", "write your two numbers (1 min): how many GB does each file make the engine read? Then compare with your neighbour"],
        ["JSON: every row is text; to find age the engine reads and parses all 50 fields of every row", "1 billion rows × 1 000 bytes = 1 TB read"],
        ["Parquet: footer first (schema, chunk offsets, statistics), then only the age chunk of each row group", "1 billion ages × 4 bytes (INTEGER) = 4 GB raw; the 49 other columns are never read"],
        ["Inside the age chunk: a dictionary of the 100 ages, then one 7-bit index per row", "4 GB × 7 / 32 ≈ 0.9 GB read; measured 0.88 GB per billion rows (DuckDB 2.0.1, PyArrow 26.0.1): ≈ 1 000× less"]];
      const lines = ['{"id":1,"name":"Ana","age":37,"country":"FR", …}', '{"id":2,"name":"Bo","age":52,"country":"DE", …}', '{"id":3,"name":"Chen","age":37,"country":"FR", …}'];
      return {
        draw(ctx, st) {
          const r1 = K.reach(st, 1, true), r2 = K.reach(st, 2, true), r3 = K.reach(st, 3);
          K.text(ctx, "SELECT avg(age) FROM customers;", 30, 40, { size: 18, mono: true });
          K.text(ctx, "customers.json · 1 TB", JX, JY - 14, { size: 16, color: C.ink });
          K.box(ctx, JX, JY, JW, JH, { r: 10, fill: "#fff", stroke: C.line, lw: 2 });
          for (let i = 0; i < 18; i++) {
            const y = JY + 16 + i * 16;
            if (i < 3) K.text(ctx, lines[i], JX + 10, y, { size: 12.5, mono: true, bold: false, color: C.slate, max: JW - 20 });
            else { ctx.save(); ctx.fillStyle = "#E2E8F0"; ctx.fillRect(JX + 10, y - 4, (JW - 20) * (.78 + .2 * Math.sin(i * 1.7)), 8); ctx.restore(); }
          }
          if (r1 > 0) {                                   // the scan sweeps the whole file
            const s = K.ease(r1), y = JY + s * JH;
            ctx.save(); ctx.globalAlpha = .22; ctx.fillStyle = C.red; ctx.fillRect(JX + 2, JY + 2, JW - 4, Math.max(0, y - JY - 2)); ctx.restore();
            if (r1 < 1) { ctx.save(); ctx.strokeStyle = C.red; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(JX, y); ctx.lineTo(JX + JW, y); ctx.stroke(); ctx.restore(); }
            K.text(ctx, "read + parsed: 1 TB", JX + JW / 2, JY + JH + 26, { size: 20, color: C.red, align: "center", alpha: K.sub(r1, .6, 1) });
          }
          K.text(ctx, "customers.parquet", PX, PY - 14, { size: 16, color: C.ink });
          const gh = PH / NG, cw = PW / NC;
          for (let g = 0; g < NG; g++) for (let c = 0; c < NC; c++) {
            const lit = c === AGE && K.sub(r2, .3 + g * .06, .42 + g * .06) > 0;
            ctx.save(); ctx.fillStyle = lit ? C.teal : (c % 2 ? "#E8EEF3" : "#DCE5EC"); ctx.globalAlpha = lit ? 1 : 1 - .35 * K.sub(r2, .2, .5);
            ctx.fillRect(PX + c * cw + .5, PY + g * gh + 1.5, cw - 1, gh - 3); ctx.restore();
          }
          for (let g = 0; g < NG; g++) K.text(ctx, `row group ${g}`, PX - 8, PY + g * gh + gh / 2, { size: 13, color: C.slate, bold: false, align: "right" });
          const FY = PY + PH + 8;
          const fl = K.sub(r2, 0, .25);
          K.box(ctx, PX, FY, PW, 34, { r: 6, fill: fl > 0 ? C.violetSoft : "#fff", stroke: fl > 0 ? C.violet : C.line, lw: 2 });
          K.text(ctx, "footer · schema · chunk offsets · min / max per chunk", PX + 10, FY + 17, { size: 14, color: fl > 0 ? C.violet : C.slate, max: PW - 20 });
          K.text(ctx, "age", PX + AGE * cw + cw / 2, PY - 30 + 0, { size: 14, color: C.teal, align: "center", alpha: Math.max(.5, K.sub(r2, .2, .4)) });
          K.arrow(ctx, PX + AGE * cw + cw / 2, PY - 22, PX + AGE * cw + cw / 2, PY - 3, { color: C.teal, lw: 2, hs: 7, alpha: Math.max(.5, K.sub(r2, .2, .4)) });
          K.text(ctx, "50 columns →", PX + PW, PY - 14, { size: 13, color: C.slate, bold: false, align: "right" });
          if (r2 > 0) K.text(ctx, "read: 4 GB raw", PX + PW / 2, FY + 66, { size: 20, color: C.teal, align: "center", alpha: K.sub(r2, .7, 1) * (1 - r3) });
          if (r3 > 0) {
            const ZX = 965, a = r3;
            K.text(ctx, "age chunk", ZX, PY - 14, { size: 16, color: C.teal, alpha: a });
            K.box(ctx, ZX, PY, W - ZX - 16, 116, { r: 8, fill: "#fff", stroke: C.teal, lw: 2, alpha: a });
            K.text(ctx, "dictionary, 100 ages", ZX + 10, PY + 18, { size: 14, color: C.slate, alpha: a });
            K.text(ctx, "37 · 52 · 8 · …", ZX + 10, PY + 40, { size: 14, mono: true, alpha: a });
            K.text(ctx, "indexes, 7 bits", ZX + 10, PY + 70, { size: 14, color: C.slate, alpha: a });
            K.text(ctx, "0 1 0 2 …", ZX + 10, PY + 92, { size: 14, mono: true, alpha: a });
            K.text(ctx, "32 bits per age", ZX, PY + 150, { size: 14, color: C.slate, bold: false, alpha: a });
            K.box(ctx, ZX, PY + 162, (W - ZX - 16), 16, { r: 4, fill: "#CBD5E1", stroke: null, alpha: a });
            K.text(ctx, "7 bits per age", ZX, PY + 198, { size: 14, color: C.teal, alpha: a });
            K.box(ctx, ZX, PY + 210, (W - ZX - 16) * 7 / 32 * Math.max(.2, a), 16, { r: 4, fill: C.teal, stroke: null, alpha: a });
            ctx.save(); ctx.globalAlpha = a; ctx.setLineDash([5, 4]); ctx.strokeStyle = C.teal; ctx.lineWidth = 1.5; ctx.beginPath();
            ctx.moveTo(PX + AGE * cw + cw, PY); ctx.lineTo(ZX - 4, PY + 8); ctx.moveTo(PX + AGE * cw + cw, PY + PH); ctx.lineTo(ZX - 4, PY + 110); ctx.stroke(); ctx.restore();
            K.text(ctx, "read: ≈ 0.9 GB", PX + PW / 2, FY + 66, { size: 20, color: C.teal, align: "center", alpha: a });
          }
          K.model(ctx, "8 row groups and 50 columns drawn (schematic); sizes measured on DuckDB", W, { y: 14 });
          K.caption(ctx, st, CAP, W, H, { h: 56, y: H - 62, tone: k => (k === 3 ? "teal" : "amber") });
        },
      };
    },
  };
})();
