const UA={"user-agent":"Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15",accept:"application/json"};
const urls=[
"https://api-finfo.vndirect.com.vn/v4/ratios/latest?filter=ratioCode:MARKETCAP&where=code:FPT&order=reportDate&fields=ratioCode,value,code",
"https://api-finfo.vndirect.com.vn/v4/ratios/latest?filter=ratioCode:MARKETCAP&where=locale:VN&order=reportDate&fields=ratioCode,value,code&size=3",
"https://api-finfo.vndirect.com.vn/v4/ratios/latest?order=reportDate&where=code:FPT&filter=ratioCode:MARKETCAP,ratioCode:OUTSTANDING_SHARES&fields=ratioCode,value,code",
"https://api-finfo.vndirect.com.vn/v4/ratios/latest?q=ratioCode:MARKETCAP~code:FPT,ACB&order=reportDate&size=5",
"https://api.simplize.vn/api/company/summary/fpt",
"https://api.simplize.vn/api/company/screener/filter?page=0&size=5",
"https://open.er-api.com/v6/latest/USD",
"https://api.exchangerate.host/latest?base=USD&symbols=VND",
"https://portal.vietcombank.com.vn/Usercontrols/TVPortal.TyGia/pXML.aspx",
];
for(const u of urls){try{const r=await fetch(u,{headers:UA,signal:AbortSignal.timeout(15000)});let t=await r.text();if(u.includes("summary"))t=t.replace(/"mainService":".*?",/,"");if(u.includes("er-api"))t=t.slice(0,300)+" VND="+(t.match(/"VND":[\d.]+/)||[""])[0];if(u.includes("vietcombank"))t=(t.match(/<Exrate[^>]*USD[^>]*>/)||[t.slice(0,300)])[0];console.log("\n###",r.status,u,"\n",t.slice(0,2500));}catch(e){console.log("\n### ERR",u,e.message)}}
