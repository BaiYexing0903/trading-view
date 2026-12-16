import { useEffect, useState } from 'react'
import {
  Activity, ArrowDownRight, ArrowRight, ArrowUpRight, Bell, BookOpen, BrainCircuit,
  Check, CalendarDays, ChevronDown, CircleHelp, Clock3, Crosshair, Expand, Globe2,
  LayoutDashboard, LineChart, Menu, MoreHorizontal, Newspaper, Plus, Radio, Search,
  Settings2, ShieldAlert, Sparkles, Target, X,
} from 'lucide-react'

type Candle = { open: number; close: number; high: number; low: number; volume: number; time?: string }
type Article = { title: string; url: string; source: string; publishedAt: string; tone?: number }
type StoredPlan = { id: string; side: string; entry: string; stop: string; target: string; risk: string; createdAt: string; note: string }
type AppConfig = { marketConfigured: boolean; marketSymbol: string; aiConfigured: boolean; aiModel: string; newsProvider: string }
const defaultConfig: AppConfig = { marketConfigured: false, marketSymbol: 'XAU/USD', aiConfigured: false, aiModel: 'gpt-4o-mini', newsProvider: 'GDELT' }
const tfMap: Record<string, string> = { '1m': '1min', '5m': '5min', '15m': '15min', '30m': '30min', '1H': '1h', '4H': '4h', '1D': '1day', '1W': '1week' }
const formatTime = (value?: string) => value ? (value.includes('T') ? value.slice(11, 16) : value.slice(-5)) : ''
const readPlans = (): StoredPlan[] => { try { return JSON.parse(localStorage.getItem('aurum.tradePlans') || '[]') as StoredPlan[] } catch { return [] } }

function Chart({ timeframe, candles: realCandles }: { timeframe: string; candles?: Candle[] }) {
  const candles = realCandles || []
  const width = 940, height = 420, left = 30, right = 74, top = 22, bottom = 38
  if (!candles.length) return <div className="chart-wrap chart-empty"><div><LineChart size={24}/><strong>行情数据未连接</strong><span>配置 Twelve Data API Key 并启动 API 服务后显示 XAUUSD K 线。</span></div></div>
  const min = Math.min(...candles.map(c => c.low)) - 2
  const max = Math.max(...candles.map(c => c.high)) + 2
  const xStep = (width - left - right) / candles.length
  const y = (v: number) => top + (max - v) / (max - min) * (height - top - bottom)
  const current = candles[candles.length - 1].close
  const rangeHigh = Math.max(...candles.map(c => c.high))
  const rangeLow = Math.min(...candles.map(c => c.low))
  const resistance = rangeHigh - (rangeHigh - rangeLow) * .15
  const support = rangeLow + (rangeHigh - rangeLow) * .15
  const linePoints = candles.map((c, i) => `${left + i * xStep + xStep / 2},${y(c.close)}`).join(' ')
  const ema = candles.map((_, i) => {
    const slice = candles.slice(Math.max(0, i - 11), i + 1)
    return `${left + i * xStep + xStep / 2},${y(slice.reduce((sum, c) => sum + c.close, 0) / slice.length)}`
  }).join(' ')
  if (!candles.length) return <div className="chart-wrap chart-empty"><div><LineChart size={24}/><strong>行情数据未连接</strong><span>配置 Twelve Data API Key 并启动 API 服务后显示 XAUUSD K 线。</span></div></div>
  return <div className="chart-wrap">
    <svg className="chart-svg" viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" role="img" aria-label={`${timeframe} 黄金蜡烛图`}>
      <defs><linearGradient id="area" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#d6aa61" stopOpacity=".12"/><stop offset="100%" stopColor="#d6aa61" stopOpacity="0"/></linearGradient></defs>
      {[0, 1, 2, 3, 4, 5].map(i => { const yy = top + i * (height - top - bottom) / 5; return <g key={i}><line x1={left} x2={width - right} y1={yy} y2={yy} className="gridline"/><text x={width - right + 10} y={yy + 4} className="axis-label">{(max - i * (max - min) / 5).toFixed(1)}</text></g> })}
      {[0, 1, 2, 3, 4, 5, 6].map(i => { const xx = left + i * (width - left - right) / 6; return <g key={i}><line x1={xx} x2={xx} y1={top} y2={height - bottom} className="gridline vertical"/><text x={xx} y={height - 12} textAnchor="middle" className="axis-label">{['09:00','10:30','12:00','13:30','15:00','16:30','18:00'][i]}</text></g> })}
      <line x1={left} x2={width - right} y1={y(resistance)} y2={y(resistance)} className="resistance"/><text x={width - right - 4} y={y(resistance) - 5} textAnchor="end" className="level-label">R {resistance.toFixed(2)}</text>
      <line x1={left} x2={width - right} y1={y(support)} y2={y(support)} className="support"/><text x={width - right - 4} y={y(support) - 5} textAnchor="end" className="level-label support-text">S {support.toFixed(2)}</text>
      <polygon points={`${linePoints} ${left + (candles.length - 1) * xStep + xStep / 2},${height - bottom} ${left + xStep / 2},${height - bottom}`} fill="url(#area)" />
      {candles.map((c, i) => { const x = left + i * xStep + xStep / 2, up = c.close >= c.open, color = up ? '#62c7a1' : '#e57975'; return <g key={i}><line x1={x} x2={x} y1={y(c.high)} y2={y(c.low)} stroke={color} strokeWidth="1.2"/><rect x={x - 3} y={Math.min(y(c.open), y(c.close))} width="6" height={Math.max(1.6, Math.abs(y(c.open) - y(c.close)))} rx=".6" fill={color}/><rect x={x - 3} y={height - bottom - c.volume * .45} width="6" height={c.volume * .45} fill={color} opacity=".2"/></g> })}
      <polyline points={ema} fill="none" stroke="#8ba3c7" strokeWidth="1.5" opacity=".9"/><polyline points={linePoints} fill="none" stroke="#e8bd79" strokeWidth="1.5"/>
      <line x1={left} x2={width - right} y1={y(current)} y2={y(current)} className="price-line"/><rect x={width - right + 4} y={y(current) - 11} width="65" height="22" rx="4" fill="#d6aa61"/><text x={width - right + 36} y={y(current) + 4} textAnchor="middle" className="price-tag">{current.toFixed(2)}</text>
    </svg>
    <div className="chart-watermark">XAUUSD · GOLD SPOT</div>
  </div>
}

function App() {
  const [timeframe, setTimeframe] = useState('15m')
  const [activeNav, setActiveNav] = useState('市场总览')
  const [aiTab, setAiTab] = useState('综合分析')
  const [mobileMenu, setMobileMenu] = useState(false)
  const [modal, setModal] = useState(false)
  const [analysis, setAnalysis] = useState(false)
  const [side, setSide] = useState('做多')
  const [entry, setEntry] = useState('3326.50')
  const [stop, setStop] = useState('3318.00')
  const [target, setTarget] = useState('3343.00')
  const [config, setConfig] = useState<AppConfig>(defaultConfig)
  const [candles, setCandles] = useState<Candle[]>([])
  const [marketMeta, setMarketMeta] = useState<{ symbol: string; updatedAt: string; source: string } | null>(null)
  const [marketError, setMarketError] = useState('')
  const [articles, setArticles] = useState<Article[]>([])
  const [newsError, setNewsError] = useState('')
  const [newsProvider, setNewsProvider] = useState('GDELT')
  const [newsCachedAt, setNewsCachedAt] = useState('')
  const [newsLoading, setNewsLoading] = useState(false)
  const [aiResult, setAiResult] = useState('')
  const [aiError, setAiError] = useState('')
  const [aiLoading, setAiLoading] = useState(false)
  const [plans, setPlans] = useState<StoredPlan[]>(readPlans)
  const [planNotice, setPlanNotice] = useState('')
  const currentPrice = candles.length ? candles[candles.length - 1].close : null
  const dailyOpen = candles[0]?.open
  const highest = candles.length ? Math.max(...candles.map(c => c.high)) : null
  const lowest = candles.length ? Math.min(...candles.map(c => c.low)) : null
  const priceChange = currentPrice !== null && dailyOpen ? currentPrice - dailyOpen : null
  const pricePercent = priceChange !== null && dailyOpen ? priceChange / dailyOpen * 100 : null
  const savePlans = (next: StoredPlan[]) => { setPlans(next); localStorage.setItem('aurum.tradePlans', JSON.stringify(next)) }
  const loadNews = async () => {
    setNewsLoading(true); setNewsError('')
    try { const response = await fetch('/api/news'); const data = await response.json(); if (!response.ok) throw new Error(data.error || '新闻获取失败'); setArticles(data.articles || []); setNewsProvider(data.provider || 'GDELT'); setNewsCachedAt(data.updatedAt || new Date().toISOString()); localStorage.setItem('aurum.newsCache', JSON.stringify({ savedAt: Date.now(), provider: data.provider || 'GDELT', articles: data.articles || [] })) }
    catch (error) { const message = error instanceof Error ? error.message : '新闻获取失败'; try { const cache = JSON.parse(localStorage.getItem('aurum.newsCache') || 'null'); if (cache?.articles?.length) { setArticles(cache.articles); setNewsProvider(cache.provider || '缓存'); setNewsCachedAt(new Date(cache.savedAt).toISOString()); setNewsError(`${message} · 显示本地缓存新闻`) } else setNewsError(message) } catch { setNewsError(message) } }
    finally { setNewsLoading(false) }
  }
  useEffect(() => {
    let alive = true
    fetch('/api/config').then(r => r.json()).then(data => { if (alive) setConfig({ ...defaultConfig, ...data }) }).catch(() => {})
    return () => { alive = false }
  }, [])
  useEffect(() => { loadNews() }, [])
  useEffect(() => {
    let alive = true
    const loadMarket = async () => {
      if (!config.marketConfigured) { setMarketError(''); setCandles([]); setMarketMeta(null); return }
      try {
        const response = await fetch(`/api/market?interval=${encodeURIComponent(tfMap[timeframe] || '15min')}`)
        const data = await response.json()
        if (!response.ok) throw new Error(data.error || '行情获取失败')
        if (alive) { setCandles(data.values || []); setMarketMeta({ symbol: data.symbol, updatedAt: data.updatedAt, source: data.source }); setMarketError('') }
      } catch (error) { if (alive) setMarketError(error instanceof Error ? error.message : '行情获取失败') }
    }
    void loadMarket()
    const timer = window.setInterval(loadMarket, 60000)
    return () => { alive = false; window.clearInterval(timer) }
  }, [config.marketConfigured, timeframe])
  const requestAnalysis = async () => {
    setAiLoading(true); setAiError('')
    try {
      const response = await fetch('/api/analyze', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ symbol: marketMeta?.symbol || config.marketSymbol, timeframe, currentPrice, candles: candles.slice(-40), news: articles.slice(0, 10).map(a => ({ title: a.title, source: a.source, publishedAt: a.publishedAt, url: a.url })) }) })
      const data = await response.json(); if (!response.ok) throw new Error(data.error || 'AI 分析失败')
      setAiResult(data.analysis || 'AI 服务未返回分析文本。')
    } catch (error) { setAiError(error instanceof Error ? error.message : 'AI 分析失败') }
    finally { setAiLoading(false) }
  }
  const addPlan = () => {
    const plan: StoredPlan = { id: crypto.randomUUID(), side, entry, stop, target, risk: '1%', createdAt: new Date().toISOString(), note: '' }
    savePlans([plan, ...plans]); setPlanNotice('交易计划已保存在此浏览器'); setModal(false); window.setTimeout(() => setPlanNotice(''), 2600)
  }
  const riskReward = (Number(target) - Number(entry)) / (Number(entry) - Number(stop))
  const nav = [{ label: '市场总览', icon: LayoutDashboard }, { label: '图表分析', icon: LineChart }, { label: '经济日历', icon: CalendarDays }, { label: '交易日志', icon: BookOpen }]
  const periods = ['1m', '5m', '15m', '30m', '1H', '4H', '1D', '1W']

  return <div className="app-shell">
    {mobileMenu && <button className="mobile-scrim" aria-label="关闭菜单" onClick={() => setMobileMenu(false)}/>}
    <aside className={`sidebar ${mobileMenu ? 'sidebar-open' : ''}`}>
      <a className="brand" href="#top"><span className="brand-mark"><span/><span/><span/></span><span className="brand-word">AURUM<span className="brand-dot">.</span><small>TRADING DESK</small></span></a>
      <div className="workspace-label">WORKSPACE <ChevronDown size={13}/></div>
      <div className="profile"><div className="avatar">A</div><div><strong>我的工作区</strong><span>个人终端</span></div><MoreHorizontal size={17} className="more-icon"/></div>
      <div className="nav-caption">工作台</div>
      <nav>{nav.map(item => <button key={item.label} onClick={() => { setActiveNav(item.label); setMobileMenu(false) }} className={`nav-item ${activeNav === item.label ? 'active' : ''}`}><item.icon size={17}/><span>{item.label}</span>{item.label === '经济日历' && <span className="nav-count">3</span>}</button>)}</nav>
      <div className="nav-caption watch-caption">自选市场 <Plus size={14}/></div>
      <button className="watch-item selected"><span className="watch-icon gold-icon">Au</span><span className="watch-name"><strong>XAUUSD</strong><small>Gold / U.S. Dollar</small></span><div className="watch-change positive">{marketMeta && pricePercent !== null ? `${pricePercent >= 0 ? '+' : ''}${pricePercent.toFixed(2)}%` : '—'}</div></button>
      <button className="watch-item"><span className="watch-icon">€</span><span className="watch-name"><strong>EURUSD</strong><small>Euro / U.S. Dollar</small></span><span className="watch-change negative">−0.18%</span></button>
      <button className="watch-item"><span className="watch-icon">₿</span><span className="watch-name"><strong>BTCUSD</strong><small>Bitcoin / U.S. Dollar</small></span><span className="watch-change positive">+1.26%</span></button>
      <div className="sidebar-bottom"><div className="connection"><span className="connection-dot"/>{marketMeta ? `Twelve Data · ${marketMeta.symbol}` : '行情未连接'}<CircleHelp size={14}/></div><button className="nav-item settings" onClick={() => window.alert('服务器配置：复制 .env.example 为 .env，填写 TWELVE_DATA_API_KEY、OPENAI_API_KEY 后重启 npm run server。')}><Settings2 size={17}/><span>设置与数据源</span></button><div className="user-row"><div className="user-avatar">L</div><span><strong>Local Trader</strong><small>Personal plan</small></span><MoreHorizontal size={17} className="more-icon"/></div></div>
    </aside>

    <main className="main-content" id="top">
      <header className="topbar"><div className="topbar-left"><button className="mobile-menu" onClick={() => setMobileMenu(!mobileMenu)}><Menu size={19}/></button><div className="breadcrumb">工作台 <span>/</span> <strong>{activeNav}</strong></div></div><div className="topbar-right"><div className="market-status"><span className={`connection-dot ${marketMeta ? '' : 'offline-dot'}`}/>{marketMeta ? '行情已连接' : '行情未连接'}</div><button className="icon-button" aria-label="搜索"><Search size={17}/></button><button className="icon-button notification" aria-label="通知"><Bell size={17}/><i/></button><div className="top-avatar">L</div></div></header>

      <div className="page-content">
        <section className="instrument-header"><div className="instrument-title"><div className="instrument-emblem">Au</div><div><div className="eyebrow">SPOT METALS <span>·</span> OTC</div><h1>黄金 <span className="ticker">XAUUSD</span><ChevronDown size={18}/></h1></div></div><div className="instrument-price"><div className="price-primary">{currentPrice !== null ? currentPrice.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '行情未连接'} {priceChange !== null && pricePercent !== null && <span className={`change-pill ${priceChange < 0 ? 'down-pill' : ''}`}><ArrowUpRight size={14}/> {priceChange >= 0 ? '+' : ''}{priceChange.toFixed(2)} ({pricePercent >= 0 ? '+' : ''}{pricePercent.toFixed(2)}%)</span>}</div><div className="price-secondary">{marketMeta ? `${marketMeta.source} · ${marketMeta.updatedAt.slice(11, 19)} UTC` : '请配置 Twelve Data API Key'}{marketError && <span className="market-error"> · {marketError}</span>}</div></div><div className="header-actions"><button className="outline-button" onClick={() => setModal(true)}><Plus size={15}/> 交易计划</button><button className="square-button"><Bell size={16}/></button><button className="square-button"><MoreHorizontal size={17}/></button></div></section>

        <div className="market-strip"><div><span>当前周期开盘</span><strong>{dailyOpen?.toFixed(2) || '—'}</strong></div><div><span>周期最高</span><strong className="up-text">{highest?.toFixed(2) || '—'}</strong></div><div><span>周期最低</span><strong>{lowest?.toFixed(2) || '—'}</strong></div><div><span>涨跌幅</span><strong>{pricePercent !== null ? `${pricePercent >= 0 ? '+' : ''}${pricePercent.toFixed(2)}%` : '—'}</strong></div><div><span>数据更新时间</span><strong className="mono">{marketMeta ? marketMeta.updatedAt.slice(11, 19) : '未连接'} <span className={`live-dot ${marketMeta ? '' : 'offline-dot'}`}/></strong></div><div className="session-tag"><Globe2 size={13}/> {marketMeta?.source || '数据源未连接'}</div></div>

        <section className="workspace-grid">
          <div className="chart-panel panel"><div className="panel-heading chart-heading"><div className="chart-title"><div className="gold-mini">Au</div><div><strong>黄金兑美元</strong><span className="chart-symbol">{marketMeta?.source || config.marketSymbol} · {marketMeta?.symbol || config.marketSymbol}</span></div></div><div className="timeframes">{periods.map(p => <button key={p} onClick={() => setTimeframe(p)} className={timeframe === p ? 'selected-period' : ''}>{p}</button>)}</div><div className="chart-tools"><button title="指标"><Activity size={16}/></button><button title="全屏"><Expand size={15}/></button><button title="更多"><MoreHorizontal size={17}/></button></div></div><div className="chart-subtools"><div className="candle-select"><span className="candle-glyph">▮</span> 蜡烛图 <ChevronDown size={13}/></div><div className="indicator-tags"><span><i className="legend-gold"/> XAUUSD</span><span><i className="legend-blue"/> EMA 12</span><button>＋ 添加指标</button></div><div className="chart-live"><span className={`live-dot ${marketMeta ? '' : 'offline-dot'}`}/> {marketMeta ? `更新于 ${marketMeta.updatedAt.slice(11, 16)}` : '等待连接'}</div></div><Chart timeframe={timeframe} candles={candles}/><div className="chart-footer"><span>时间 (UTC+8)</span><div><button>−</button><button>＋</button><button>‹</button><button>›</button></div><span>自动 <ChevronDown size={12}/></span></div><div className="chart-legend"><span><i className="legend-green"/> 看涨</span><span><i className="legend-red"/> 看跌</span><span><i className="legend-gold"/> EMA (12)</span><span className="chart-disclaimer">{marketMeta ? `数据源：${marketMeta.source}` : '行情未连接 · 图表为空'}</span></div></div>

          <aside className="analysis-column"><div className="panel sentiment-panel"><div className="section-title"><div><span className="section-icon purple"><BrainCircuit size={16}/></span><strong>AI 市场观点</strong></div><button className="ghost-icon"><MoreHorizontal size={17}/></button></div><div className="sentiment-main"><div className="sentiment-ring"><div><strong>待分析</strong><span>连接 AI 后生成</span></div></div><div className="sentiment-copy"><div className="sentiment-score">—<span>/100</span></div><div className="score-caption">暂无线性评分</div><div className="sentiment-change"><Activity size={13}/> 基于行情与新闻生成</div></div></div><div className="sentiment-note"><Sparkles size={14}/><span>{aiResult || (config.aiConfigured ? 'AI 服务已配置，生成分析以获取市场观点。' : '请配置 AI API Key 后生成分析。')}</span></div><div className="ai-updated">{config.aiConfigured ? `模型：${config.aiModel}` : 'AI 服务未配置 · 不显示演示结论'}</div></div>

            <div className="panel levels-panel"><div className="section-title"><div><span className="section-icon amber"><Crosshair size={15}/></span><strong>周期价位</strong></div><span className="chart-symbol">{timeframe}</span></div><div className="level-row resistance-row"><span className="level-badge resistance-badge">H</span><span className="level-name">周期高点</span><strong>{highest?.toFixed(2) || '—'}</strong><span className="level-distance">{highest && currentPrice ? `${((highest / currentPrice - 1) * 100).toFixed(2)}%` : ''}</span></div><div className="level-row resistance-row"><span className="level-badge resistance-badge">R</span><span className="level-name">近端参考阻力</span><strong>{highest && lowest ? (highest - (highest - lowest) * .25).toFixed(2) : '—'}</strong><span className="level-distance">自动</span></div><div className="level-row current-level"><span className="level-badge current-badge">●</span><span className="level-name">当前价格</span><strong>{currentPrice?.toFixed(2) || '—'}</strong><span className="now-label">NOW</span></div><div className="level-row support-row"><span className="level-badge support-badge">S</span><span className="level-name">近端参考支撑</span><strong>{highest && lowest ? (lowest + (highest - lowest) * .25).toFixed(2) : '—'}</strong><span className="level-distance">自动</span></div><div className="level-row support-row"><span className="level-badge support-badge">L</span><span className="level-name">周期低点</span><strong>{lowest?.toFixed(2) || '—'}</strong><span className="level-distance">{lowest && currentPrice ? `${((lowest / currentPrice - 1) * 100).toFixed(2)}%` : ''}</span></div><div className="levels-footnote"><span className={`live-dot ${marketMeta ? '' : 'offline-dot'}`}/> {marketMeta ? `按 ${timeframe} K 线区间计算` : '连接行情后显示实际周期价位'}</div></div></aside>
        </section>

        <section className="lower-grid"><div className="panel news-panel"><div className="section-title"><div><span className="section-icon blue"><Newspaper size={15}/></span><strong>黄金市场新闻</strong><span className="today-tag">{newsProvider} · 24h{newsCachedAt ? ` · ${newsCachedAt.slice(11, 16)}` : ''}</span></div><button className="text-action" onClick={() => void loadNews()}>{newsLoading ? '更新中…' : '重新获取新闻'} <ArrowRight size={13}/></button></div><div className="news-list">{newsLoading && <div className="empty-state">正在读取 GDELT 新闻…</div>}{newsError && <div className={`empty-state ${newsError.includes('缓存') ? '' : 'error-state'}`}>{newsError}</div>}{!newsLoading && !newsError && articles.length === 0 && <div className="empty-state">最近 24 小时没有匹配新闻。</div>}{articles.slice(0, 5).map((item, i) => <a className="news-row live-news-row" href={item.url} target="_blank" rel="noreferrer" key={`${item.url}-${i}`}><div className="news-time mono">{formatTime(item.publishedAt)}<span>{item.source || 'GDELT'}</span></div><div className={`impact-dot ${item.tone !== undefined && item.tone < -2 ? 'red' : 'amber'}`}/><div className="news-content"><div className="news-headline"><span className="news-tag blue">{item.source || '新闻'}</span><strong>{item.title}</strong></div><span className="news-detail">{item.publishedAt || '最近 24 小时'} · 点击阅读原文</span></div><ArrowRight size={13} className="news-link-icon"/></a>)}</div><div className="news-foot"><ShieldAlert size={14}/> 新闻由 GDELT 汇总，请核对原文与事件时间。<button onClick={() => void loadNews()}>刷新 <ArrowRight size={12}/></button></div></div>

          <div className="panel ai-panel"><div className="section-title"><div><span className="section-icon purple"><Sparkles size={15}/></span><strong>AI 分析助手</strong><span className="beta-tag">BETA</span></div><button className="ghost-icon"><MoreHorizontal size={17}/></button></div><div className="ai-tabs">{['综合分析','消息面','技术面'].map(tab => <button key={tab} onClick={() => setAiTab(tab)} className={aiTab === tab ? 'active' : ''}>{tab}</button>)}</div><div className="ai-insight"><div className="insight-label"><span className="insight-dot"/> {aiLoading ? '正在分析' : aiTab} <span>{aiResult ? `· ${config.aiModel}` : '· 等待生成'}</span></div><p>{aiResult || aiError || (config.aiConfigured ? '基于当前行情与最近新闻生成分析。' : 'AI 服务未配置。填写 OPENAI_API_KEY 后可使用兼容 Chat Completions 的模型服务。')}</p><div className="insight-source"><span><Check size={12}/> {candles.length ? `${candles.length} 根行情 K 线` : '行情未连接'}</span><span><Clock3 size={12}/> {timeframe} · {articles.length} 条新闻</span></div></div><button className={`generate-button ${analysis ? 'done' : ''}`} disabled={aiLoading || !config.aiConfigured} onClick={() => { setAnalysis(true); void requestAnalysis().finally(() => setAnalysis(false)) }}>{aiLoading ? <><Activity size={15}/> 分析中…</> : <><Sparkles size={15}/> 生成最新分析 <ArrowRight size={14}/></>}</button>{aiError && <div className="inline-error">{aiError}</div>}<div className="ai-disclaimer">AI 输出仅供研究参考，不构成投资建议。</div></div></section>

        {activeNav === '交易日志' && <section className="panel plans-panel"><div className="section-title"><div><span className="section-icon amber"><Target size={15}/></span><strong>已保存的交易计划</strong><span className="today-tag">{plans.length}</span></div><button className="text-action" onClick={() => setModal(true)}><Plus size={13}/> 新建计划</button></div>{planNotice && <div className="plan-notice"><Check size={13}/>{planNotice}</div>}{plans.length === 0 ? <div className="empty-state">还没有保存的交易计划。创建计划后会保存在此浏览器中。</div> : <div className="saved-plans">{plans.map(plan => <div className="saved-plan" key={plan.id}><span className={`plan-side ${plan.side === '做多' ? 'long' : 'short'}`}>{plan.side}</span><span className="plan-date">{new Date(plan.createdAt).toLocaleString()}</span><span>入场 <b>{plan.entry}</b></span><span>止损 <b>{plan.stop}</b></span><span>止盈 <b>{plan.target}</b></span><button className="ghost-icon" aria-label="删除计划" onClick={() => savePlans(plans.filter(p => p.id !== plan.id))}><X size={14}/></button></div>)}</div>}</section>}
        <footer className="page-footer"><span>© 2025 AURUM TERMINAL <span className="footer-sep">·</span> PERSONAL ANALYTICS</span><span><Radio size={12}/> {marketMeta ? `行情：${marketMeta.source}` : '行情未连接'} <span className="footer-sep">·</span> {articles.length ? `${articles.length} 条新闻` : 'GDELT 新闻'}</span></footer>
      </div>
    </main>
    {mobileMenu && <button className="mobile-scrim" aria-label="关闭菜单" onClick={() => setMobileMenu(false)}/>}
    {modal && <div className="modal-backdrop" onClick={() => setModal(false)}><section className="plan-modal" onClick={e => e.stopPropagation()}><div className="modal-head"><div><span className="section-icon amber"><Target size={16}/></span><strong>新建交易计划</strong></div><button className="ghost-icon" onClick={() => setModal(false)}><X size={17}/></button></div><p className="modal-sub">为 XAUUSD 记录你的交易假设与风险边界。</p><div className="direction-toggle"><button className={side === '做多' ? 'long active' : 'long'} onClick={() => setSide('做多')}><ArrowUpRight size={15}/> 做多</button><button className={side === '做空' ? 'short active' : 'short'} onClick={() => setSide('做空')}><ArrowDownRight size={15}/> 做空</button></div><div className="form-grid"><label>入场价格<input value={entry} onChange={e => setEntry(e.target.value)} inputMode="decimal"/></label><label>止损价格<input value={stop} onChange={e => setStop(e.target.value)} inputMode="decimal"/></label><label>止盈目标<input value={target} onChange={e => setTarget(e.target.value)} inputMode="decimal"/></label><label>仓位风险<select defaultValue="1"><option value="0.5">0.5% 账户权益</option><option value="1">1% 账户权益</option><option value="2">2% 账户权益</option></select></label></div><div className="rr-summary"><span>预估风险收益比</span><strong>1 : {Number.isFinite(riskReward) && riskReward > 0 ? riskReward.toFixed(2) : '—'}</strong></div><button className="save-plan" onClick={addPlan}>保存交易计划 <ArrowRight size={15}/></button><div className="modal-note"><ShieldAlert size={13}/> 计划保存在当前浏览器本地，不会上传。</div></section></div>}
  </div>
}

export default App
