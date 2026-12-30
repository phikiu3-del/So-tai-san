// Fetches the top-100 coin list server-side and writes coins.json (served from the `data` branch).
// CoinGecko's keyless API allows only a few calls a minute per IP, so phones often get 429; the app reads this file first.
// If CoinGecko refuses here too, the previous coins.json stays in place (its `at` tells the app how old it is).
import { writeFileSync } from "node:fs";
const OUT = process.env.OUT || ".";
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function j(url) { const r = await fetch(url, { headers: { accept: "application/json" }, signal: AbortSignal.timeout(15000) }); if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); }
async function retry(url, waits) { for (let i = 0; ; i++) { try { return await j(url); } catch (e) { console.log("coins:", new URL(url).pathname, e.message); if (i >= waits.length) return null; await sleep(waits[i]); } } }
const pick = (a, n) => !Array.isArray(a) || a.length <= n ? a || [] : Array.from({ length: n }, (_, i) => a[Math.round(i * (a.length - 1) / (n - 1))]);
const CG = "https://api.coingecko.com/api/v3";
const list = await retry(`${CG}/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=100&page=1&sparkline=true&price_change_percentage=24h`, [15000, 30000, 45000]);
if (!Array.isArray(list) || list.length < 50) { console.log("coins: no list, keeping the previous file"); process.exit(0); }
const rows = list.filter(c => c.current_price > 0).map(c => ({ sym: String(c.symbol).toUpperCase(), id: c.id, name: c.name, img: /^https:\/\//.test(c.image || "") ? c.image : "", rank: c.market_cap_rank, mcap: c.market_cap,
  price: c.current_price, cg: c.current_price, ch: c.price_change_percentage_24h, sp: pick(c.sparkline_in_7d && c.sparkline_in_7d.price, 48).map(v => Number(Number(v).toPrecision(6))) }));
const g = await retry(`${CG}/global`, [15000]), f = await retry("https://api.alternative.me/fng/?limit=1", []);
const d = g && g.data, x = f && f.data && f.data[0];
const global = d ? { mcap: d.total_market_cap.usd, mch: d.market_cap_change_percentage_24h_usd, btc: d.market_cap_percentage.btc, fng: x ? { v: Number(x.value), l: x.value_classification } : null } : null;
writeFileSync(`${OUT}/coins.json`, JSON.stringify({ at: Date.now(), rows, global }));
console.log("coins:", rows.length, "rows, global", !!global);
