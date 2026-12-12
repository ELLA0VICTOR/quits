const J='https://api.jup.ag/swap/v1/quote'; const sleep=ms=>new Promise(r=>setTimeout(r,ms))
const SOL='So11111111111111111111111111111111111111112', USDC='EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v'
async function q(inp,out,amt){const u=`${J}?inputMint=${inp}&outputMint=${out}&amount=${amt}&swapMode=ExactIn&slippageBps=50`; const r=await fetch(u); const j=await r.json(); await sleep(2200); return j}
const pairs=[[SOL,USDC,9,[1e7, 2e13, 2e14]]]
// thin token: BONK-ish? use a pump token from pnl list
pairs.push(['7VertkgF9KLhxxJXHX6uaWuoYZTP9LdGj2bWmVXVpump',USDC,6,[1e9,1e11,1e12]])
for (const [i,o,d,amts] of pairs){ let base
 for (const a of amts){ const j=await q(i,o,a); if(!j.outAmount){console.log(i.slice(0,6),a,JSON.stringify(j).slice(0,160));continue}
  const px=Number(j.outAmount)/a; base??=px; console.log(JSON.stringify({in:i.slice(0,6),amount:a,outAmount:j.outAmount,priceImpactPct:j.priceImpactPct,measuredPriceDropVsSmallest:(1-px/base).toFixed(6)}))}}
