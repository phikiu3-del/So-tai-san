const UA={"user-agent":"Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15",accept:"application/json"};
const urls=[
"https://api.nasdaq.com/api/screener/stocks?tableonly=true&limit=10&offset=0&download=true",
"https://api-finfo.vndirect.com.vn/v4/ratios/latest?filter=ratioCode:MARKETCAP&where=code:FPT&size=5",
"https://finfo-api.vndirect.com.vn/v4/ratios/latest?filter=itemCode:51003&where=locale:VN~code:FPT",
"https://api-finfo.vndirect.com.vn/v4/stocks?q=type:STOCK~status:LISTED~floor:HOSE&size=3",
"https://iboard-query.ssi.com.vn/v2/stock/exchange/hose",
"https://apipubaws.tcbs.com.vn/tcanalysis/v1/ticker/FPT/overview",
"https://apipubaws.tcbs.com.vn/tcanalysis/v1/rating/detail/council?tickers=FPT&fType=TICKER",
"https://bgapidatafeed.vps.com.vn/getliststockdata/FPT,ACB",
"https://services.entrade.com.vn/dnse-financial-product/securities/FPT",
"https://api.simplize.vn/api/company/summary/fpt",
"https://s.cafef.vn/ajax/pagenew/databusiness/congtyniemyet.ashx?centerid=1&skip=0&take=5&major=0",
"https://restv2.fireant.vn/symbols/FPT/fundamental",
"https://www.hsx.vn/Modules/Listed/Web/SymbolList?pageFieldName1=Code&pageFieldValue1=&pageFieldOperator1=eq&pageFieldName2=Sectors&pageFieldValue2=&pageFieldOperator2=&pageFieldName3=Sector&pageFieldValue3=00000000-0000-0000-0000-000000000000&pageFieldOperator3=&pageFieldName4=StartWith&pageFieldValue4=&pageFieldOperator4=&pageCriteriaLength=4&_search=false&rows=5&page=1&sidx=id&sord=desc",
"https://iboard-api.ssi.com.vn/statistics/company/ssmi/stock-info?symbol=FPT",
"https://api.vietstock.vn/ta/history?symbol=FPT",
];
for(const u of urls){try{const r=await fetch(u,{headers:UA,signal:AbortSignal.timeout(15000)});const t=await r.text();console.log("\n###",r.status,u,"\n",t.slice(0,900));}catch(e){console.log("\n### ERR",u,e.message)}}
