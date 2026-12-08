const j=async u=>{ const r=await fetch(u,{headers:{"user-agent":"Mozilla/5.0",accept:"application/json"}}); if(!r.ok) throw new Error(r.status); return r.json(); };
const cg=await j("https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=250&page=1");
console.log("cg coins",cg.length);
const now=Date.now(); const bad=[]; let ok=0, missing=[];
for(const c of cg){ const s=c.symbol.toUpperCase(); if(["USDT","USDC","DAI","FDUSD"].includes(s)) continue;
  try{ const k=await j(`https://data-api.binance.vision/api/v3/klines?symbol=${s}USDT&interval=1h&limit=2`); const last=k[k.length-1]; const age=(now-last[6])/36e5, px=+last[4], r=px/c.current_price;
    if(age>2||r>1.15||r<0.87) bad.push(`${s}(${c.id}) age=${age.toFixed(0)}h binance=${px} cg=${c.current_price}`); else ok++;
  }catch(e){ missing.push(s); } }
console.log("ok",ok); console.log("BAD\n"+bad.join("\n")); console.log("not on binance",missing.length,missing.join(" "));
try{ const m=await j("https://api.coingecko.com/api/v3/coins/monero/market_chart?vs_currency=usd&days=365"); console.log("cg xmr 365",m.prices.length,JSON.stringify(m.prices.at(-1))); }catch(e){ console.log("cg chart",e.message); }
try{ const m=await j("https://min-api.cryptocompare.com/data/v2/histohour?fsym=XMR&tsym=USD&limit=5"); console.log("cc",JSON.stringify(m.Data.Data.at(-1))); }catch(e){ console.log("cc",e.message); }
try{ const m=await j("https://www.okx.com/api/v5/market/candles?instId=XMR-USDT&bar=1H&limit=2"); console.log("okx",JSON.stringify(m).slice(0,200)); }catch(e){ console.log("okx",e.message); }
