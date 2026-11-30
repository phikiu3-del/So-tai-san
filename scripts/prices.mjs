// Fetches VN + US stock prices server-side and writes market.json (served from the `data` branch).
import { writeFileSync } from "node:fs";
const VN_IDX = ["VNINDEX", "VN30", "HNXINDEX"];
const VN = ["ACB","BCM","BID","BVH","CTG","FPT","GAS","GVR","HDB","HPG","LPB","MBB","MSN","MWG","PLX","SAB","SHB","SSB","SSI","STB","TCB","TPB","VCB","VHM","VIB","VIC","VJC","VNM","VPB","VRE",
  "DGC","DXG","DIG","PDR","NVL","KBC","VND","SHS","HCM","VCI","PNJ","FRT","DGW","REE","GEX","VIX","EIB","MSB","OCB","HDG","KDH","NLG","DPM","DCM","PVD","PVS","PC1","HSG","NKG","VHC",
  "ANV","CTD","HHV","VCG","BSR","PVT","GMD","HAH","VTP","CMG","DBC","BAF","KDC","SBT","MCH","ACV","VEA","HUT","CEO","IDC","TCH","SZC","VGC","PHR","NAB","BMP","VSC","POW","NT2","E1VFVN30"];
const US = ["^GSPC","^IXIC","^DJI","AAPL","MSFT","NVDA","AMZN","GOOGL","META","TSLA","AVGO","BRK-B","JPM","LLY","V","MA","NFLX","COST","WMT","XOM","AMD","ORCL","PLTR","COIN","MSTR",
  "UNH","HD","PG","JNJ","KO","PEP","DIS","INTC","QCOM","CRM","ADBE","BAC","BABA","TSM","ASML","UBER","SPY","QQQ","VOO","SMCI","ARM","MU","SHOP","PYPL","NKE"];
const UA = { "user-agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15", accept: "application/json" };
async function j(url, ms = 15000) {
  const c = new AbortController(); const t = setTimeout(() => c.abort(), ms);
  try { const r = await fetch(url, { headers: UA, signal: c.signal }); if (!r.ok) throw new Error(r.status); return await r.json(); } finally { clearTimeout(t); }
}
const now = Math.floor(Date.now() / 1000);
const clean = (t, c) => { const o = { t: [], c: [] }; t.forEach((x, i) => { const v = Number(c[i]); if (v > 0 && isFinite(v)) { o.t.push(x); o.c.push(+v.toFixed(4)); } }); return o; };
function lastSession(o) { if (!o.t.length) return o; const day = s => new Date((s + 7 * 3600) * 1000).toISOString().slice(0, 10); const d = day(o.t.at(-1)); const r = { t: [], c: [] }; o.t.forEach((x, i) => { if (day(x) === d) { r.t.push(x); r.c.push(o.c[i]); } }); return r; }
async function vnSeries(sym, res, from) {
  const idx = VN_IDX.includes(sym), mul = idx ? 1 : 1000;
  const tries = [
    async () => { const r = await j(`https://services.entrade.com.vn/chart-api/v2/ohlcs/${idx ? "index" : "stock"}?resolution=${res}&symbol=${sym}&from=${from}&to=${now}`); return ["DNSE", clean(r.t || [], (r.c || []).map(v => v * mul))]; },
    async () => { const r = await j(`https://dchart-api.vndirect.com.vn/dchart/history?resolution=${res === "1D" ? "D" : res}&symbol=${sym}&from=${from}&to=${now}`); return ["VNDirect", clean(r.t || [], (r.c || []).map(v => v * mul))]; },
    ...(res === "1D" ? [async () => { const r = await j(`https://apipubaws.tcbs.com.vn/stock-insight/v1/stock/bars-long-term?ticker=${sym}&type=${idx ? "index" : "stock"}&resolution=D&to=${now}&countBack=260`); const d = r.data || []; return ["TCBS", clean(d.map(x => Math.floor(Date.parse(x.tradingDate) / 1000)), d.map(x => x.close))]; }] : []),
    ...(idx ? [] : [async () => { const y = await yahoo(sym + ".VN", res === "1D" ? "1y" : "5d", res === "1D" ? "1d" : "15m"); return ["Yahoo", y.s]; }]),
  ];
  for (const f of tries) { try { const [src, s] = await f(); if (s.t.length > 1) return { src, s }; } catch (e) {} }
  return null;
}
async function yahoo(sym, range, interval) {
  let last;
  for (const h of ["query1", "query2"]) {
    try { const r = await j(`https://${h}.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sym)}?range=${range}&interval=${interval}`);
      const x = r.chart.result[0]; const s = clean(x.timestamp || [], x.indicators.quote[0].close || []);
      return { s, p: Number(x.meta.regularMarketPrice) || s.c.at(-1), prev: Number(x.meta.chartPreviousClose || x.meta.previousClose) || 0 };
    } catch (e) { last = e; }
  }
  throw last;
}
async function pool(items, n, fn) { const out = {}; let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) { const k = items[i++]; try { const r = await fn(k); if (r) out[k] = r; } catch (e) {} } })); return out; }
const vn = await pool([...VN_IDX, ...VN], 6, async sym => {
  const d = await vnSeries(sym, "1D", now - 400 * 86400); if (!d) return null;
  const i = await vnSeries(sym, "15", now - 6 * 86400);
  const c = d.s.c, p = i && i.s.c.length ? i.s.c.at(-1) : c.at(-1);
  // previous close = last daily close before the latest session day
  const day = s => new Date((s + 7 * 3600) * 1000).toISOString().slice(0, 10);
  const lastDay = day((i && i.s.t.at(-1)) || d.s.t.at(-1));
  let prev = 0; for (let k = d.s.t.length - 1; k >= 0; k--) if (day(d.s.t[k]) < lastDay) { prev = c[k]; break; }
  return { p, ch: prev ? +((p - prev) / prev * 100).toFixed(2) : 0, src: d.src, d: d.s, i: i ? lastSession(i.s) : null };
});
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function text(url, ms = 15000) { const c = new AbortController(); const t = setTimeout(() => c.abort(), ms); try { const r = await fetch(url, { headers: UA, signal: c.signal }); if (!r.ok) throw new Error(r.status); return await r.text(); } finally { clearTimeout(t); } }
const STOOQ = { "^GSPC": "^spx", "^IXIC": "^ndq", "^DJI": "^dji" };
async function stooq(sym) {
  const s = STOOQ[sym] || sym.toLowerCase() + ".us";
  const csv = await text(`https://stooq.com/q/d/l/?s=${encodeURIComponent(s)}&i=d&d1=${new Date((now - 400 * 86400) * 1000).toISOString().slice(0, 10).replace(/-/g, "")}`);
  const rows = csv.trim().split("\n").slice(1).map(l => l.split(",")).filter(r => r.length >= 5);
  const d = clean(rows.map(r => Math.floor(Date.parse(r[0] + "T21:00:00Z") / 1000)), rows.map(r => r[4]));
  if (d.t.length < 2) throw new Error("stooq empty");
  return { s: d, p: d.c.at(-1), prev: d.c.at(-2) };
}
const NASDAQ_IDX = { "^GSPC": "SPX", "^IXIC": "COMP", "^DJI": "INDU" };
async function nasdaq(sym) {
  const idx = NASDAQ_IDX[sym], s = idx || sym.replace("-", ".");
  const cls = idx ? "index" : /^(SPY|QQQ|VOO)$/.test(sym) ? "etf" : "stocks";
  const f = new Date((now - 370 * 86400) * 1000).toISOString().slice(0, 10), t = new Date(now * 1000).toISOString().slice(0, 10);
  const r = await j(`https://api.nasdaq.com/api/quote/${encodeURIComponent(s)}/historical?assetclass=${cls}&fromdate=${f}&todate=${t}&limit=400`);
  const rows = ((r.data && r.data.tradesTable && r.data.tradesTable.rows) || []).slice().reverse();
  const num = x => Number(String(x).replace(/[$,]/g, ""));
  const d = clean(rows.map(x => { const [m, dd, y] = x.date.split("/"); return Math.floor(Date.parse(`${y}-${m}-${dd}T21:00:00Z`) / 1000); }), rows.map(x => num(x.close)));
  if (d.t.length < 2) throw new Error("nasdaq empty");
  return { s: d, p: d.c.at(-1), prev: d.c.at(-2) };
}
async function yahooRetry(sym, range, interval) {
  for (let k = 0; k < 3; k++) { try { return await yahoo(sym, range, interval); } catch (e) { if (!/429/.test(String(e && e.message))) throw e; await sleep(1500 * (k + 1)); } }
  throw new Error("yahoo 429");
}
const CNBC = { "^GSPC": ".SPX", "^IXIC": ".IXIC", "^DJI": ".DJI" };
async function cnbc(sym) {
  const r = await j(`https://ts-api.cnbc.com/harmony/app/charts/1Y.json?symbol=${encodeURIComponent(CNBC[sym] || sym)}`);
  const bars = (r.barData && r.barData.priceBars) || [];
  const d = clean(bars.map(b => Math.floor(Number(b.tradeTimeinMills) / 1000)), bars.map(b => b.close));
  if (d.t.length < 2) throw new Error("cnbc empty");
  return { s: d, p: d.c.at(-1), prev: d.c.at(-2) };
}
let yahooFails = 0;
const usSrc = {};
const us = await pool(US, 2, async sym => {
  let d = null, src = "Yahoo", i = null;
  if (yahooFails < 4) { try { d = await yahooRetry(sym, "1y", "1d"); yahooFails = 0; } catch (e) { yahooFails++; } }
  if (d) { try { i = await yahooRetry(sym, "1d", "5m"); } catch (e) {} }
  if (!d) { try { d = await stooq(sym); src = "Stooq"; } catch (e) {} }
  if (!d) { try { d = await nasdaq(sym); src = "Nasdaq"; } catch (e) {} }
  if (!d) { try { d = await cnbc(sym); src = "CNBC"; } catch (e) {} }
  if (!d) return null;
  usSrc[src] = (usSrc[src] || 0) + 1;
  const p = (i && i.p) || d.p, prev = (i && i.prev) || d.prev;
  return { p, ch: prev ? +((p - prev) / prev * 100).toFixed(2) : 0, src, d: d.s, i: i ? i.s : null };
});
console.log("us sources", JSON.stringify(usSrc));
console.log("vn", Object.keys(vn).length, "us", Object.keys(us).length);
if (Object.keys(vn).length + Object.keys(us).length === 0) process.exit(1);
writeFileSync("market.json", JSON.stringify({ at: Date.now(), vn, us }));
