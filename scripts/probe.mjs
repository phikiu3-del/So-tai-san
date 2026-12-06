const UA={"user-agent":"Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15",accept:"application/json"};
const B="https://api-finfo.vndirect.com.vn/v4/";
const urls=[
B+"ratios/latest?filter=ratioCode:MARKETCAP&where=code:FPT,ACB,VCB&order=reportDate&fields=ratioCode,value,code",
B+"ratios/latest?filter=ratioCode:MARKETCAP&where=code:FPT~code:ACB&order=reportDate&fields=ratioCode,value,code",
B+"ratios/latest?filter=ratioCode:MARKETCAP&where=floor:HOSE&order=reportDate&fields=ratioCode,value,code&size=5",
B+"ratios/latest?filter=ratioCode:MARKETCAP&order=value:desc&where=code:FPT&fields=ratioCode,value,code&size=5",
B+"stocks?q=type:STOCK~status:LISTED&size=9999&fields=code,floor,shortName",
];
for(const u of urls){try{const r=await fetch(u,{headers:UA,signal:AbortSignal.timeout(20000)});let t=await r.text();if(u.includes("stocks?")){const j=JSON.parse(t);const f={};j.data.forEach(x=>f[x.floor]=(f[x.floor]||0)+1);t=j.data.length+" "+JSON.stringify(f)+" "+JSON.stringify(j.data.slice(0,3))}console.log("\n###",r.status,u,"\n",t.slice(0,1500));}catch(e){console.log("\n### ERR",u,e.message)}}
// timing for 30 single calls
const codes="ACB BCM BID BVH CTG FPT GAS GVR HDB HPG LPB MBB MSN MWG PLX SAB SHB SSB SSI STB TCB TPB VCB VHM VIB VIC VJC VNM VPB VRE".split(" ");
let t0=Date.now(),ok=0;await Promise.all(codes.map(async c=>{try{const r=await fetch(B+`ratios/latest?filter=ratioCode:MARKETCAP&where=code:${c}&order=reportDate&fields=value,code`,{headers:UA});const j=await r.json();if(j.data&&j.data[0])ok++}catch(e){}}));console.log("\n### parallel30",ok,Date.now()-t0,"ms");
