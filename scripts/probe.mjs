import { readFileSync } from "node:fs";
const m = JSON.parse(readFileSync("out/market.json", "utf8"));
const UA = { "user-agent": "Mozilla/5.0 (Macintosh) Safari/605", accept: "application/json" };
const j = async u => { const r = await fetch(u, { headers: UA }); if (!r.ok) throw new Error(r.status); return r.json(); };
console.log("age s", (Date.now() - m.at) / 1000);
// US vs CNBC quote
const us = Object.keys(m.us).filter(s => !s.startsWith("^"));
let bad = [], n = 0;
for (let k = 0; k < us.length; k += 40) { const syms = us.slice(k, k + 40);
  try { const q = await j(`https://quote.cnbc.com/quote-html-webservice/restQuote/symbolType/symbol?symbols=${syms.map(s => s.replace("-", ".")).join("|")}&requestMethod=itv&noform=1&partnerId=2&fund=1&exthrs=0&output=json`);
    for (const x of q.FormattedQuoteResult.FormattedQuote) { const s = x.symbol.replace(".", "-"); const e = m.us[s]; if (!e) continue; const last = Number(String(x.last).replace(/,/g, "")), chp = parseFloat(x.change_pct); n++;
      if (Math.abs(e.p / last - 1) > 0.003 || Math.abs(e.ch - chp) > 0.15) bad.push(`${s} relay ${e.p} ${e.ch}% cnbc ${last} ${chp}% src=${e.src}`); } } catch (e) { console.log("cnbc err", e.message); } }
console.log("US compared", n, "mismatch", bad.length); console.log(bad.slice(0, 40).join("\n"));
// VN vs VPS
const vn = Object.keys(m.vn).filter(s => !/INDEX|VN30/.test(s)); bad = []; n = 0;
for (let k = 0; k < vn.length; k += 50) { try { const q = await j(`https://bgapidatafeed.vps.com.vn/getliststockdata/${vn.slice(k, k + 50).join(",")}`);
  for (const x of q) { const e = m.vn[x.sym]; if (!e) continue; const last = Number(x.lastPrice) * 1000, ref = Number(x.r) * 1000; const ch = ref ? (last - ref) / ref * 100 : 0; n++;
    if (last > 0 && (Math.abs(e.p / last - 1) > 0.002 || Math.abs(e.ch - ch) > 0.15)) bad.push(`${x.sym} relay ${e.p} ${e.ch}% vps ${last} ref ${ref} ${ch.toFixed(2)}% src=${e.src}`); } } catch (e) { console.log("vps err", e.message); } }
console.log("VN compared", n, "mismatch", bad.length); console.log(bad.slice(0, 40).join("\n"));
// h vs d continuity for a few
for (const [mk, s] of [["us", "AAPL"], ["us", "NVDA"], ["vn", "FPT"], ["vn", "HPG"], ["us", "^GSPC"]]) { try { const h = JSON.parse(readFileSync(`out/h/${mk}/${s.replace("^", "_")}.json`, "utf8")).d; const d = m[mk][s].d;
  const ix = h.t.indexOf(d.t[0]); console.log(mk, s, "h", h.t.length, "last h", new Date(h.t.at(-1) * 1000).toISOString().slice(0, 10), h.c.at(-1), "d0", new Date(d.t[0] * 1000).toISOString().slice(0, 10), d.c[0], "h@d0", ix >= 0 ? h.c[ix] : "none"); } catch (e) { console.log(s, e.message); } }
