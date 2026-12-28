import './nav.js'
const $=id=>document.getElementById(id),put=(id,v)=>$(id).textContent=v,fmt=x=>x==null?'—':x.toLocaleString('zh-CN',{maximumFractionDigits:4}),date=x=>x?new Date(x).toLocaleString('zh-CN',{hour12:false}):'—',big=x=>x>=1e8?fmt(+(x/1e8).toFixed(2))+' 亿':x>=1e4?fmt(+(x/1e4).toFixed(2))+' 万':fmt(x)
function buttons(id,obj,fn){for(let [k,v] of Object.entries(obj)){let b=document.createElement('button');b.textContent=v;b.value=k;b.onclick=()=>fn(k);$(id).append(b)}}
function mark(id,k){$(id).querySelectorAll('button').forEach(b=>b.classList.toggle('on',b.value===k))}
function draw(mouse){let c=$('plot'),w=c.clientWidth,h=c.clientHeight,r=devicePixelRatio;c.width=w*r;c.height=h*r;let a=c.getContext('2d');a.scale(r,r);a.font='12px sans-serif';a.fillStyle='#698092';if(!pts.length)return a.fillText(msg,15,h/2)
let v=pts.map(p=>p.price),n=v.length,l=Math.min(...v),u=Math.max(...v),pad=(u-l||1)*.08;l-=pad;u+=pad;let x=i=>10+(w-88)*i/Math.max(n-1,1),y=p=>36+(h-78)*(u-p)/(u-l),label=i=>period==='1d'?date(pts[i].time).slice(-8):pts[i].time.slice(0,10)
for(let i=0;i<5;i++){let p=l+(u-l)*i/4;a.fillStyle='#29323c';a.fillRect(10,y(p),w-83,1);a.fillStyle='#a5afbd';a.fillText(fmt(+p.toFixed(3)),w-67,y(p)+4)}
for(let i of [0,Math.floor(n/2),n-1])a.fillText(label(i),Math.max(1,x(i)-(i===0?0:32)),h-15)
color=v[n-1]>=v[0]?'#0ecb81':'#f6465d';a.beginPath();v.forEach((p,i)=>a.lineTo(x(i),y(p)));a.strokeStyle=color;a.lineWidth=2;a.stroke();a.lineTo(x(n-1),h-42);a.lineTo(10,h-42);let g=a.createLinearGradient(0,30,0,h-40);g.addColorStop(0,color+'33');g.addColorStop(1,color+'02');a.fillStyle=g;a.fill()
let j=mouse==null?n-1:Math.max(0,Math.min(n-1,Math.round((mouse-10)/(w-88)*(n-1))));a.fillStyle=color;a.fillRect(x(j),36,1,h-78);a.beginPath();a.arc(x(j),y(v[j]),4,0,7);a.fill();a.fillText((period==='1d'?date(pts[j].time):label(j))+'   '+fmt(v[j]),10,20)}
$('plot').onmousemove=e=>draw(e.offsetX);$('plot').onmouseleave=()=>draw();window.onresize=()=>draw()
let ticker='AAPL',period='1y',pts=[],color,msg='',quote=[],news=[],all=[],feed='markets',quoteSeq=0,feedSeq=0
async function request(params){
 const res=await fetch('/api/market?'+new URLSearchParams(params),{signal:AbortSignal.timeout(16000)})
 if(!res.ok)throw Error()
 return res.json()
}
async function load(symbol){
 const id=++quoteSeq
 ticker=symbol.toUpperCase().trim().replace(/:US$/,'').replace(/^(\d+):HK$/,(_,n)=>n.padStart(4,'0')+'.HK')
 mark('quick',ticker);mark('ranges',period)
 pts=[];quote=[];msg='正在加载走势…';draw()
 for(const k of ['metrics','delta','symbol'])put(k,'')
 put('name',ticker);put('price','—');put('stamp','正在查询…')
 try{
 const d=await request({symbol:ticker,period})
 if(id!==quoteSeq)return
 pts=d.points;draw()
 put('name',d.name);put('symbol',[ticker,d.exchange,d.currency].filter(Boolean).join(' · '));put('price',fmt(d.last));put('stamp','报价时间 '+date(d.at))
 const ref=d.prev||pts[0].price,change=(d.last/ref-1)*100
 put('delta',(d.prev?'较昨收 ':'区间 ')+(change>0?'+':'')+change.toFixed(2)+'%')
 $('delta').style.color=change>=0?'var(--up)':'var(--down)'
 const stats=[['日内最高',d.high],['日内最低',d.low],['成交量',d.volume],['52周最高',d.yearHigh],['52周最低',d.yearLow],['区间起始价',pts[0].price]]
 quote=[['代码',ticker],['名称',d.name],['币种',d.currency],['最新价',d.last],['报价时间',date(d.at)],['区间',period],['来源','Yahoo Finance'],...stats]
 for(const [label,value] of stats){const el=document.createElement('div');el.innerHTML='<small></small><b></b>';el.firstChild.textContent=label;el.lastChild.textContent=big(value);$('metrics').append(el)}
 }catch{if(id===quoteSeq){msg='暂无走势';draw();put('stamp','无法获取行情，请检查代码或稍后重试。')}}
}
function reader(p){
 put('headline',p.headline);put('meta',p.publisher+' · '+date(p.published_at));put('summary',p.summary||'请前往原站阅读全文。')
 $('original').href=p.link
 $('reader').showModal();$('reader').scrollTop=0
}
$('close').onclick=()=>$('reader').close()
const terms={markets:'',opinion:'',tech:'',fool:''}
function render(){
 const term=terms[feed]=$('term').value.trim().toLowerCase()
 news=all.filter(p=>[p.headline,p.summary,p.tags].join(' ').toLowerCase().includes(term))
 put('feed','');put('status',news.length?'近期文章 · '+news.length+' 篇':'暂无匹配结果')
 for(const p of news){
 const b=document.createElement('button');b.innerHTML='<small></small><b></b>';b.firstChild.textContent=date(p.published_at)+' · '+p.publisher;b.lastChild.textContent=p.headline;b.onclick=()=>reader(p);$('feed').append(b)
 }
}
let bb='markets'
async function stories(k){
 const id=++feedSeq;feed=k;const fool=k==='fool'
 if(!fool)bb=k
 mark('providers',fool?'fool':'bb');mark('channels',k);$('channels').style.display=fool?'none':'flex'
 $('term').value=terms[k];$('term').disabled=true;all=[];news=[];put('feed','');put('status','正在加载…')
 try{
 const {xml}=await request({feed:k});if(id!==feedSeq)return
 const items=new DOMParser().parseFromString(xml,'application/xml').querySelectorAll('item')
 for(const item of items){
 const text=n=>item.querySelector(n)?.textContent.trim()||''
 const link=text('link')
 if(!(fool?/^https:\/\/www\.fool\.com\/investing\//:/^https:\/\/www\.bloomberg\.com\//).test(link))continue
 all.push({publisher:fool?'The Motley Fool':'Bloomberg',headline:text('title'),published_at:text('pubDate'),summary:text('description').replace(/<[^>]*>/g,' ').trim(),tags:[...item.querySelectorAll('category')].map(n=>n.textContent).join(' '),link})
 }
 if(!all.length)throw Error()
 $('term').disabled=false;render()
 }catch{if(id===feedSeq)put('status','此栏目暂时不可用，点击栏目重试。')}
}
buttons('providers',{bb:'彭博',fool:'The Motley Fool'},k=>stories(k==='bb'?bb:k))
buttons('channels',{markets:'市场',tech:'科技'},stories)
buttons('quick',{AAPL:'苹果',NVDA:'英伟达',MSFT:'微软',TSLA:'特斯拉',VOO:'VOO','0700.HK':'腾讯'},load)
buttons('ranges',{'1d':'日内','1m':'1月','6m':'半年',ytd:'今年','1y':'1年','5y':'5年'},k=>{period=k;load(ticker)})
$('search').onsubmit=e=>{e.preventDefault();load($('code').value)}
$('filter').onsubmit=e=>{e.preventDefault();render()}
$('term').oninput=render
$('refresh').onclick=()=>{load(ticker);stories(feed)}
$('save').onclick=async()=>{
 if(!quote.length&&!news.length)return alert('请等待数据加载。')
 $('save').disabled=true
 try{
 const sheet=(sheet,rows,widths)=>({sheet,columns:widths.map(width=>({width})),data:rows.map((r,i)=>r.map(value=>({value:value??'',...(i?{}:{fontWeight:'bold',backgroundColor:'#FFE08A'})})))})
 const data=[sheet('行情',[['指标','数值'],...quote],[20,42]),sheet('历史走势',[['时间','价格'],...pts.map(p=>[p.time,p.price])],[30,20]),sheet('新闻与研究',[['来源','发布时间','标题','摘要','原文'],...news.map(p=>[p.publisher,p.published_at,p.headline,p.summary,p.link])],[22,34,65,85,65])]
 const file=ticker+'-'+period+'.xlsx'
 const write=(await import('write-excel-file/browser')).default
 await write(data).toFile(file)
 }catch{alert('导出失败，请重试。')}finally{$('save').disabled=false}
}
load(ticker);stories(feed)
