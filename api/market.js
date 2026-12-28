const feeds = {
  markets: 'https://feeds.bloomberg.com/markets/news.rss',
  tech: 'https://feeds.bloomberg.com/technology/news.rss',
  fool: 'https://www.fool.com/feeds/index.aspx'
}
const ranges = {'1d':['1d','5m'],'1m':['1mo','1d'],'6m':['6mo','1d'],ytd:['ytd','1d'],'1y':['1y','1d'],'5y':['5y','1wk']}
export default async function handler(req,res){
  const {feed,symbol,period}=req.query
  if(req.method!=='GET')return res.status(405).end()
  const rss=typeof feed==='string'&&Object.hasOwn(feeds,feed)
  if(!rss&&!(typeof symbol==='string'&&/^[A-Z0-9][A-Z0-9.-]{0,13}$/.test(symbol)&&typeof period==='string'&&Object.hasOwn(ranges,period)))return res.status(400).end()
  const url=rss?feeds[feed]:`https://query1.finance.yahoo.com/v8/finance/chart/${symbol}?range=${ranges[period][0]}&interval=${ranges[period][1]}`
  try{
    const r=await fetch(url,{headers:{'User-Agent':'Mozilla/5.0'},signal:AbortSignal.timeout(10000)})
    if(!r.ok)throw Error()
    const cache=()=>res.setHeader('Cache-Control',`public, s-maxage=${rss?600:60}, stale-while-revalidate=180`)
    if(rss){
      const xml=await r.text()
      if(!xml.includes('<item>')&&!xml.includes('<item '))throw Error()
      cache()
      return res.json({xml})
    }
    const {meta:m,timestamp,indicators}= (await r.json()).chart.result[0]
    const q=indicators.quote[0], i=q.close.findLastIndex(Number.isFinite)
    if(i<0)throw Error()
    const points=timestamp.map((t,j)=>({time:period==='1d'?new Date(t*1000).toISOString():new Date((t+(m.gmtoffset||0))*1000).toISOString().slice(0,10),price:q.close[j]})).filter(p=>Number.isFinite(p.price))
    cache()
    return res.json({points,name:m.longName||m.shortName||symbol,currency:m.currency,exchange:m.fullExchangeName,last:m.regularMarketPrice??q.close[i],at:m.regularMarketTime*1000,prev:period==='1d'?m.chartPreviousClose:null,high:m.regularMarketDayHigh,low:m.regularMarketDayLow,volume:m.regularMarketVolume,yearHigh:m.fiftyTwoWeekHigh,yearLow:m.fiftyTwoWeekLow})
  }catch{return res.status(502).json({error:'数据源暂不可用'})}
}
