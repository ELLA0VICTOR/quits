// Mirrors app/src/features/bills/ranking.ts thresholds against live data. Read-only.
const P='https://quits-proxy.deadletter.workers.dev', RPC='https://api.mainnet-beta.solana.com'
const owner=process.argv[2], shareUsd=Number(process.argv[3]||1), maxPools=Number(process.argv[4]||15)
const sleep=ms=>new Promise(r=>setTimeout(r,ms))
const rpc=async(method,params)=>(await (await fetch(RPC,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:1,method,params})})).json()).result
const px=async p=>{const r=await fetch(P+p); const j=await r.json(); await sleep(2100); return {status:r.status,...j}}
const progs=['TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA','TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb']
const sol=await rpc('getBalance',[owner,{commitment:'confirmed'}])
let h=[]; if(sol.value>0) h.push({mint:'So11111111111111111111111111111111111111112',ui:sol.value/1e9,native:true})
for(const p of progs){const r=await rpc('getTokenAccountsByOwner',[owner,{programId:p},{encoding:'jsonParsed',commitment:'confirmed'}]); for(const a of r.value){const i=a.account.data.parsed.info; if(i.state!=='initialized'||i.tokenAmount.amount==='0')continue; h.push({mint:i.mint,ui:Number(i.tokenAmount.amount)/10**i.tokenAmount.decimals})}}
const pnl=await px('/wallet-pnl?owner='+owner); const stats=pnl.data?.data?.attributes?.token_stats??[]
const mints=[...new Set(h.map(x=>x.mint))].sort().slice(0,100)
const pr=await px('/token-prices?mints='+mints.join(',')); const prices=pr.data.data.attributes.token_prices
const out=[]; let pools=0
for(const x of h.filter(x=>mints.includes(x.mint))){const price=Number(prices[x.mint]); const st=x.native?undefined:stats.find(s=>s.address===x.mint); const r={mint:x.mint,symbol:x.native?'SOL':st?.symbol??x.mint.slice(0,6),valueUsd:Number.isFinite(price)?+(x.ui*price).toFixed(4):null,unrealized_pnl_usd:st?.unrealized_pnl_usd??null,average_buy_price_usd:st?.average_buy_price_usd??null,priceUsd:Number.isFinite(price)?price:null}
 if(!(price>0)) r.excluded='CoinGecko price unavailable'
 else if(x.ui*price<shareUsd*1.05) r.excluded='Balance is below the share plus 5%'
 else if(pools<maxPools){pools++; const pl=await px('/token-pools?mint='+x.mint); const res=Number(pl.data?.data?.[0]?.attributes?.reserve_in_usd); r.topPoolReserveUsd=Number.isFinite(res)?res:null; if(!Number.isFinite(res)) r.excluded='Pool liquidity unavailable'; else if(res<shareUsd*20) r.excluded='Pool too thin for this payment'; else r.eligible=true}
 else r.notChecked='pool check skipped (rate budget)'
 out.push(r)}
console.log(JSON.stringify({owner,shareUsd,holdings:h.length,priceFetchedAt:pr.upstreamFetchedAt,pnlFetchedAt:pnl.upstreamFetchedAt,pnlRows:stats.length,cards:out},null,1))
