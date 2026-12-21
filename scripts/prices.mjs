// Fetches VN + US stock prices server-side and writes market.json (served from the `data` branch).
import { writeFileSync, readFileSync, mkdirSync } from "node:fs";
// Output layout (data branch): market.json = snapshot (price, change, ~35 daily closes for sparklines)
//   i/<mk>/<sym>.json = intraday of the last ~5 sessions (rewritten every run)
//   h/<mk>/<sym>.json = full daily history (rebuilt once a day, carried over otherwise)
const OUT = process.env.OUT || ".";
const fname = s => s.replace(/\^/g, "_");
function put(rel, obj) { const f = `${OUT}/${rel}`; mkdirSync(f.slice(0, f.lastIndexOf("/")), { recursive: true }); writeFileSync(f, JSON.stringify(obj)); }
const tail = (o, n) => ({ t: o.t.slice(-n), c: o.c.slice(-n) });
const VN_IDX = ["VNINDEX", "VN30", "HNXINDEX"];
// Fallback VN list if the market-cap ranking can't be fetched (top 150 is rebuilt daily from VNDirect).
const VN_FALLBACK = ["ACB","BCM","BID","BVH","CTG","FPT","GAS","GVR","HDB","HPG","LPB","MBB","MSN","MWG","PLX","SAB","SHB","SSB","SSI","STB","TCB","TPB","VCB","VHM","VIB","VIC","VJC","VNM","VPB","VRE",
  "DGC","DXG","DIG","PDR","NVL","KBC","VND","SHS","HCM","VCI","PNJ","FRT","DGW","REE","GEX","VIX","EIB","MSB","OCB","HDG","KDH","NLG","DPM","DCM","PVD","PVS","PC1","HSG","NKG","VHC",
  "ANV","CTD","HHV","VCG","BSR","PVT","GMD","HAH","VTP","CMG","DBC","BAF","KDC","SBT","MCH","ACV","VEA","HUT","CEO","IDC","TCH","SZC","VGC","PHR","NAB","BMP","VSC","POW","NT2"];
const VN_EXTRA = ["E1VFVN30"];
const US_IDX = ["^GSPC","^IXIC","^DJI"];
// Always tracked on top of the top 200 by market cap (ETFs and popular names).
const US_EXTRA = ["SPY","QQQ","VOO","AAPL","MSFT","NVDA","AMZN","GOOGL","META","TSLA","AVGO","BRK-B","JPM","LLY","V","MA","NFLX","COST","WMT","XOM","AMD","ORCL","PLTR","COIN","MSTR",
  "UNH","HD","PG","JNJ","KO","PEP","DIS","INTC","QCOM","CRM","ADBE","BAC","BABA","TSM","ASML","UBER","SMCI","ARM","MU","SHOP","PYPL","NKE"];
const VN_TOP = 150, US_TOP = 200;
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
// Time budget: one run must finish well inside the loop interval. Symbols not reached keep their previous entry.
const T0 = Date.now(), BUDGET = Number(process.env.BUDGET_MS || 6 * 60e3);
setTimeout(() => { console.log("hard timeout, exiting"); process.exit(2); }, BUDGET + 3 * 60e3).unref();
const late = () => Date.now() - T0 > BUDGET;
async function pool(items, n, fn) { const out = {}; let i = 0, skipped = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) { const k = items[i++]; if (late()) { skipped++; continue; } try { const r = await fn(k); if (r) out[k] = r; } catch (e) {} } })); if (skipped) console.log("out of time, skipped", skipped); return out; }
// keep the last good entry for symbols that failed this run, so lists and prices never go blank
const carry = (mk, cur, syms) => { const old = (prev && prev[mk]) || {}; let n = 0; for (const s of syms) if (!cur[s] && old[s]) { cur[s] = { ...old[s], stale: 1 }; n++; } if (n) console.log(mk, "carried over", n); return cur; };
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function text(url, ms = 15000) { const c = new AbortController(); const t = setTimeout(() => c.abort(), ms); try { const r = await fetch(url, { headers: UA, signal: c.signal }); if (!r.ok) throw new Error(r.status); return await r.text(); } finally { clearTimeout(t); } }

// ---------- universes (rebuilt at most once a day, otherwise reused from the last market.json) ----------
let prev = null;
try { prev = JSON.parse(readFileSync(`${OUT}/market.json`, "utf8")); } catch (e) {}
if (!prev) try { prev = await j(`https://raw.githubusercontent.com/${process.env.GITHUB_REPOSITORY || "phikiu3-del/So-tai-san"}/data/market.json?t=${now}`, 30000); } catch (e) {}
// Full daily histories are rebuilt once a day (or when a file is missing).
const HIST = !prev || !prev.hAt || Date.now() - prev.hAt > 20 * 3600e3 || process.env.HIST === "1";
const hasH = (mk, s) => { try { readFileSync(`${OUT}/h/${mk}/${fname(s)}.json`); return true; } catch (e) { return false; } };
console.log("full history rebuild:", HIST);
const fresh = u => u && u.list && u.list.length && Date.now() - u.at < 20 * 3600e3;
async function vnUniverse() {
  const B = "https://api-finfo.vndirect.com.vn/v4/";
  const L = await j(B + "stocks?q=type:STOCK~status:LISTED&size=9999&fields=code,floor,shortName", 40000);
  const all = (L.data || []).filter(x => /^[A-Z0-9]{3}$/.test(x.code));
  const names = Object.fromEntries(all.map(x => [x.code, String(x.shortName || "").trim()]));
  const caps = {}, chunks = [];
  for (let k = 0; k < all.length; k += 100) chunks.push(all.slice(k, k + 100).map(x => x.code));
  await pool(chunks.map((_, k) => k), 3, async k => {
    for (let t = 0; t < 2; t++) { try {
      const r = await j(B + `ratios/latest?filter=ratioCode:MARKETCAP&where=code:${chunks[k].join(",")}&order=reportDate&fields=value,code&size=200`, 40000);
      (r.data || []).forEach(x => { if (x.value > 0) caps[x.code] = x.value; }); return 1;
    } catch (e) { await sleep(2000); } }
  });
  if (Object.keys(caps).length < 300) throw new Error("vn caps " + Object.keys(caps).length);
  return { at: Date.now(), src: "VNDirect", list: Object.keys(caps).sort((a, b) => caps[b] - caps[a]).slice(0, VN_TOP).map(s => ({ s, n: names[s], m: Math.round(caps[s]) })) };
}
const NOT_COMMON = /Depositary Shares representing|Preferred|Notes due|\bZONES\b|Warrants?\b|\bUnits?\b|\bRights?\b|Debentures|Senior Notes|Trust Preferred/i;
const usName = n => {
  let s = String(n || "").replace(/\s+/g, " ").trim();
  s = s.replace(/\s+(Common Stock|Common Shares|Ordinary Shares?|American Depositary|American Depository|Class [A-C]\b|Sponsored|Unsponsored|Sponosred|New York Registry|Registered|Subordinate|Limited Voting|Pfd\b|Capital Stock|ADS\b|ADR\b|each representing|\().*$/i, "");
  for (let k = 0; k < 4; k++) s = s.replace(/,?\s+(Inc\.?|Corporation|Corp\.?|Incorporated|Holdings?|Holding N\.V\.|& Co\.?|and Company|Company|Co\.|Ltd\.?|Limited|plc|p\.l\.c\.?|N\.V\.|S\.A\.B\. de C\.V\.?|S\.A\.|SA|SE|AG|ASA|A\/S)\s*$/i, "").replace(/[,.&\s]+$/, "").trim();
  return s;
};
async function usUniverse() {
  const r = await j("https://api.nasdaq.com/api/screener/stocks?tableonly=true&limit=10000&offset=0&download=true", 40000);
  const rows = (r.data && r.data.rows) || [];
  const seen = new Set(), list = [];
  rows.map(x => ({ s: String(x.symbol).trim().replace("/", "-"), n: usName(x.name), m: Number(x.marketCap) || 0 }))
    .filter((x, k) => /^[A-Z]{1,5}(-[A-Z])?$/.test(x.s) && x.m > 0 && !["GOOG", "BRK-A"].includes(x.s) && !NOT_COMMON.test(rows[k].name))
    .sort((a, b) => b.m - a.m).forEach(x => { if (list.length < US_TOP && !seen.has(x.n)) { seen.add(x.n); list.push({ ...x, m: Math.round(x.m) }); } });
  if (list.length < 150) throw new Error("us screener " + list.length);
  return { at: Date.now(), src: "Nasdaq", list };
}
async function universe(key, build) {
  const old = prev && prev.uni && prev.uni[key];
  if (fresh(old)) return old;
  try { return await build(); } catch (e) { console.log(key, "universe failed:", e.message); return old || null; }
}
const uni = { vn: await universe("vn", vnUniverse), us: await universe("us", usUniverse) };
console.log("universe vn", uni.vn ? uni.vn.list.length + " (" + new Date(uni.vn.at).toISOString() + ")" : "fallback", "us", uni.us ? uni.us.list.length + " (" + new Date(uni.us.at).toISOString() + ")" : "fallback");
const VN = [...new Set([...(uni.vn ? uni.vn.list.map(x => x.s) : VN_FALLBACK), ...VN_EXTRA])];
const US_STOCKS = [...new Set([...(uni.us ? uni.us.list.map(x => x.s) : []), ...US_EXTRA])];
const meta = {}; for (const k of ["vn", "us"]) (uni[k] ? uni[k].list : []).forEach((x, i) => { meta[k + ":" + x.s] = { n: x.n, r: i + 1, m: x.m }; });

// ---------- VN prices (DNSE first) ----------
const vn = carry("vn", await pool([...VN_IDX, ...VN], 6, async sym => {
  const full = HIST || !hasH("vn", sym);
  const d = await vnSeries(sym, "1D", full ? 946684800 : now - 60 * 86400); if (!d) return null;
  const i = await vnSeries(sym, "15", now - 9 * 86400);
  const c = d.s.c, p = i && i.s.c.length ? i.s.c.at(-1) : c.at(-1);
  // previous close = last daily close before the latest session day
  const day = s => new Date((s + 7 * 3600) * 1000).toISOString().slice(0, 10);
  const lastDay = day((i && i.s.t.at(-1)) || d.s.t.at(-1));
  let pc = 0; for (let k = d.s.t.length - 1; k >= 0; k--) if (day(d.s.t[k]) < lastDay) { pc = c[k]; break; }
  if (full) put(`h/vn/${fname(sym)}.json`, { at: Date.now(), src: d.src, d: d.s });
  if (i && i.s.t.length > 1) put(`i/vn/${fname(sym)}.json`, { at: Date.now(), src: i.src, w: i.s });
  return { p, ch: pc ? +((p - pc) / pc * 100).toFixed(2) : 0, src: d.src, ...(meta["vn:" + sym] || {}), d: tail(d.s, 35) };
}), [...VN_IDX, ...VN]);

// ---------- US prices: daily closes from Nasdaq (CNBC fallback), intraday + live price from CNBC 5D ----------
const NASDAQ_IDX = { "^GSPC": "SPX", "^IXIC": "COMP", "^DJI": "INDU" };
const ETF = new Set(["SPY", "QQQ", "VOO"]);
const etDay = s => new Date((s - 5 * 3600) * 1000).toISOString().slice(0, 10).replace(/-/g, "");
async function nasdaq(sym, full) {
  const idx = NASDAQ_IDX[sym], s = idx || sym.replace("-", ".");
  const cls = idx ? "index" : ETF.has(sym) ? "etf" : "stocks";
  const f = new Date((now - (full ? 3700 : 60) * 86400) * 1000).toISOString().slice(0, 10), t = new Date(now * 1000).toISOString().slice(0, 10);
  const r = await j(`https://api.nasdaq.com/api/quote/${encodeURIComponent(s)}/historical?assetclass=${cls}&fromdate=${f}&todate=${t}&limit=${full ? 9999 : 60}`, full ? 25000 : 12000);
  const rows = ((r.data && r.data.tradesTable && r.data.tradesTable.rows) || []).slice().reverse();
  const num = x => Number(String(x).replace(/[$,]/g, ""));
  const d = clean(rows.map(x => { const [m, dd, y] = x.date.split("/"); return Math.floor(Date.parse(`${y}-${m}-${dd}T21:00:00Z`) / 1000); }), rows.map(x => num(x.close)));
  if (d.t.length < 2) throw new Error("nasdaq empty");
  return d;
}
const CNBC = { "^GSPC": ".SPX", "^IXIC": ".IXIC", "^DJI": ".DJI" };
const cnbcSym = sym => CNBC[sym] || sym.replace("-", ".");
async function cnbcDaily(sym) {
  const r = await j(`https://ts-api.cnbc.com/harmony/app/charts/1Y.json?symbol=${encodeURIComponent(cnbcSym(sym))}`);
  const bars = (r.barData && r.barData.priceBars) || [];
  const d = clean(bars.map(b => Math.floor(Number(b.tradeTimeinMills) / 1000)), bars.map(b => b.close));
  if (d.t.length < 2) throw new Error("cnbc empty");
  return d;
}
// Regular session only (09:30-16:00 ET; tradeTime is ET wall clock). Last session at full resolution, earlier ones every 15 min.
async function cnbcIntraday(sym) {
  const r = await j(`https://ts-api.cnbc.com/harmony/app/charts/5D.json?symbol=${encodeURIComponent(cnbcSym(sym))}`);
  const bars = ((r.barData && r.barData.priceBars) || []).filter(b => { const hm = +String(b.tradeTime).slice(8, 12); return hm >= 930 && hm <= 1600 && Number(b.close) > 0; });
  if (bars.length < 2) throw new Error("cnbc 5d empty");
  const lastDay = String(bars.at(-1).tradeTime).slice(0, 8);
  let lastKept = 0; // bars come every ~5 min at odd minutes, so thin earlier sessions by elapsed time
  const keep = bars.filter((b, k) => { const t = Number(b.tradeTimeinMills), sameDay = String(b.tradeTime).slice(0, 8) === lastDay;
    const nextDay = k + 1 < bars.length && String(bars[k + 1].tradeTime).slice(0, 8) !== String(b.tradeTime).slice(0, 8);
    if (sameDay || nextDay || t - lastKept >= 14 * 60e3) { lastKept = t; return true; } return false; });
  return { w: clean(keep.map(b => Math.floor(Number(b.tradeTimeinMills) / 1000)), keep.map(b => b.close)), day: lastDay };
}
const usSrc = {};
let nasdaqFails = 0; // Nasdaq sometimes stalls every request from a runner: stop asking after a few failures in a row
const nasdaqT = async (sym, full) => { if (nasdaqFails >= 4) throw new Error("nasdaq off"); try { const d = await nasdaq(sym, full); nasdaqFails = 0; return d; } catch (e) { nasdaqFails++; throw e; } };
const us = carry("us", await pool([...US_IDX, ...US_STOCKS], 4, async sym => {
  const full = HIST || !hasH("us", sym);
  const tries = sym.startsWith("^")
    ? (full ? [["Nasdaq", () => nasdaq(sym, true)], ["CNBC", () => cnbcDaily(sym)]] : [["CNBC", () => cnbcDaily(sym)], ["Nasdaq", () => nasdaq(sym, false)]])
    : [["Nasdaq", () => nasdaqT(sym, full)], ["CNBC", () => cnbcDaily(sym)], ["Nasdaq", async () => { await sleep(1500); return nasdaqT(sym, full); }]];
  let d = null, src = "";
  for (const [s, f] of tries) { try { d = await f(); src = s; break; } catch (e) {} }
  if (!d) return null;
  usSrc[src] = (usSrc[src] || 0) + 1;
  let w = null; try { w = await cnbcIntraday(sym); usSrc.intraday = (usSrc.intraday || 0) + 1; } catch (e) {}
  // live price: last regular-session bar while that session has no daily close yet (once it closes, the official close wins)
  const lastDaily = etDay(d.t.at(-1));
  const live = w && w.day > lastDaily;
  const p = live ? w.w.c.at(-1) : d.c.at(-1), sessDay = live ? w.day : lastDaily;
  let pc = 0; for (let k = d.t.length - 1; k >= 0; k--) if (etDay(d.t[k]) < sessDay) { pc = d.c[k]; break; }
  if (full) put(`h/us/${fname(sym)}.json`, { at: Date.now(), src, d });
  if (w) put(`i/us/${fname(sym)}.json`, { at: Date.now(), src: "CNBC", w: w.w });
  return { p, ch: pc ? +((p - pc) / pc * 100).toFixed(2) : 0, src: live ? src + "+CNBC" : src, ...(meta["us:" + sym] || {}), d: tail(d, 35) };
}), [...US_IDX, ...US_STOCKS]);

// ---------- live quotes: VPS (VN, realtime, % vs reference price like every VN board) and CNBC (US, regular session) ----------
// Charts still come from DNSE / Nasdaq / CNBC bars; these only correct the headline price and daily change.
const VPS_OK = [], CNBC_OK = [];
for (let k = 0; k < VN.length; k += 50) { if (late()) break;
  try { const q = await j(`https://bgapidatafeed.vps.com.vn/getliststockdata/${VN.slice(k, k + 50).join(",")}`, 12000);
    for (const x of q || []) { const e = vn[x.sym], last = Number(x.lastPrice) * 1000, ref = Number(x.r) * 1000;
      if (!e || !(last > 0) || !(ref > 0) || Math.abs(last / e.p - 1) > 0.3) continue;
      e.p = last; e.ch = +((last - ref) / ref * 100).toFixed(2); e.ref = ref; e.src = "VPS"; delete e.stale; VPS_OK.push(x.sym); } } catch (e) { console.log("vps", e.message); } }
const usQ = US_STOCKS.filter(s => us[s]);
for (let k = 0; k < usQ.length; k += 40) { if (late()) break;
  const syms = usQ.slice(k, k + 40);
  try { const q = await j(`https://quote.cnbc.com/quote-html-webservice/restQuote/symbolType/symbol?symbols=${syms.map(s => s.replace("-", ".")).join("|")}&requestMethod=itv&noform=1&partnerId=2&fund=1&exthrs=0&output=json`, 15000);
    for (const x of (q.FormattedQuoteResult && q.FormattedQuoteResult.FormattedQuote) || []) {
      const sym = String(x.symbol).replace(".", "-"), e = us[sym], last = Number(String(x.last).replace(/,/g, "")), prev = Number(String(x.previous_day_closing || "").replace(/,/g, ""));
      if (!e || !(last > 0) || Math.abs(last / e.p - 1) > 0.3) continue;
      const ch = prev > 0 && prev !== last ? (last - prev) / prev * 100 : parseFloat(String(x.change_pct).replace(/[+%,]/g, ""));
      e.p = last; if (isFinite(ch)) e.ch = +ch.toFixed(2); e.src = (e.src || "").replace(/\+CNBC$/, "") + "+CNBC"; delete e.stale; CNBC_OK.push(sym); } } catch (e) { console.log("cnbc quote", e.message); } }
console.log("live quotes: VPS", VPS_OK.length, "/", VN.length, "CNBC", CNBC_OK.length, "/", usQ.length);

// ---------- USD/VND: Vietcombank sell rate, open.er-api as fallback ----------
let fxr = null;
try {
  const x = await text("https://portal.vietcombank.com.vn/Usercontrols/TVPortal.TyGia/pXML.aspx", 20000);
  const m = x.match(/<Exrate[^>]*CurrencyCode="USD"[^>]*>/); const a = k => m && Number((m[0].match(new RegExp(k + '="([\\d,.]+)"')) || [])[1]?.replace(/,/g, ""));
  if (m && a("Sell") > 1000) fxr = { USD: a("Sell"), buy: a("Buy"), transfer: a("Transfer"), src: "Vietcombank", at: Date.now() };
} catch (e) {}
try { const r = await j("https://open.er-api.com/v6/latest/USD"); const v = Number(r.rates && r.rates.VND);
  if (v > 1000) { if (!fxr) fxr = { USD: Math.round(v), src: "open.er-api", at: Date.now() }; fxr.mid = Math.round(v); fxr.KRW = r.rates.KRW > 100 ? Math.round(fxr.USD / r.rates.KRW * 1000) / 1000 : undefined; } } catch (e) {}

console.log("us sources", JSON.stringify(usSrc), "fx", JSON.stringify(fxr));
console.log("vn", Object.keys(vn).length, "/", VN_IDX.length + VN.length, "us", Object.keys(us).length, "/", US_IDX.length + US_STOCKS.length);
if (Object.keys(vn).length + Object.keys(us).length === 0) process.exit(1);
const out = JSON.stringify({ at: Date.now(), v: 2, hAt: HIST ? Date.now() : prev.hAt, fx: fxr || (prev && prev.fx) || null, uni, vn, us });
console.log("market.json bytes", out.length);
writeFileSync(`${OUT}/market.json`, out);
