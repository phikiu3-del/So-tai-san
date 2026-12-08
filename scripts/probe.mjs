import { readFileSync, readdirSync, statSync } from "node:fs";
const m = JSON.parse(readFileSync("out/market.json", "utf8"));
console.log("hAt", m.hAt, "vn", Object.keys(m.vn).length, "us", Object.keys(m.us).length);
for (const k of ["AAPL", "NVDA", "BRK-B", "^GSPC", "SPY"]) { const e = m.us[k]; console.log(k, e && JSON.stringify({ p: e.p, ch: e.ch, src: e.src, n: e.d.t.length })); }
for (const k of ["FPT", "VNINDEX"]) { const e = m.vn[k]; console.log(k, e && JSON.stringify({ p: e.p, ch: e.ch, src: e.src, n: e.d.t.length })); }
for (const d of ["out/h/us", "out/h/vn", "out/i/us", "out/i/vn"]) { const f = readdirSync(d); const sz = f.reduce((s, x) => s + statSync(d + "/" + x).size, 0); console.log(d, f.length, "files", sz, "bytes"); }
const i = JSON.parse(readFileSync("out/i/us/AAPL.json", "utf8")); console.log("AAPL i", i.w.t.length, new Date(i.w.t[0] * 1000).toISOString(), new Date(i.w.t.at(-1) * 1000).toISOString());
const h = JSON.parse(readFileSync("out/h/us/AAPL.json", "utf8")); console.log("AAPL h", h.d.t.length, new Date(h.d.t[0] * 1000).toISOString());
const iv = JSON.parse(readFileSync("out/i/vn/FPT.json", "utf8")); console.log("FPT i", iv.w.t.length);
const hv = JSON.parse(readFileSync("out/h/vn/FPT.json", "utf8")); console.log("FPT h", hv.d.t.length, new Date(hv.d.t[0] * 1000).toISOString());
console.log("market.json size", statSync("out/market.json").size);
