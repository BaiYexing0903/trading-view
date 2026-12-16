import { useMemo, useState } from 'react'
import {
  Activity, ArrowDownRight, ArrowRight, ArrowUpRight, Bell, BookOpen, BrainCircuit,
  CalendarDays, Check, ChevronDown, CircleHelp, Clock3, Crosshair, Expand, Globe2,
  LayoutDashboard, LineChart, Menu, MoreHorizontal, Newspaper, Plus, Radio, Search,
  Settings2, ShieldAlert, Sparkles, Target, TrendingUp, X,
} from 'lucide-react'

type Candle = { open: number; close: number; high: number; low: number; volume: number }
const makeCandles = (): Candle[] => {
  let price = 3328
  return Array.from({ length: 64 }, (_, i) => {
    const drift = i > 45 ? 0.23 : i > 30 ? -0.08 : 0.04
    const move = (Math.sin(i * 1.7) * 2.4 + Math.cos(i * 0.73) * 1.6 + drift) * (i > 52 ? 1.25 : 1)
    const open = price
    const close = open + move
    const candle = { open, close, high: Math.max(open, close) + 0.8 + Math.abs(Math.sin(i)) * 1.4, low: Math.min(open, close) - 0.7 - Math.abs(Math.cos(i)) * 1.1, volume: 18 + Math.abs(move) * 16 + Math.abs(Math.sin(i * 3)) * 32 }
    price = close
    return candle
  })
}

function Chart({ timeframe }: { timeframe: string }) {
  const candles = useMemo(makeCandles, [timeframe])
  const width = 940, height = 420, left = 30, right = 74, top = 22, bottom = 38
  const min = Math.min(...candles.map(c => c.low)) - 2
  const max = Math.max(...candles.map(c => c.high)) + 2
  const xStep = (width - left - right) / candles.length
  const y = (v: number) => top + (max - v) / (max - min) * (height - top - bottom)
  const current = candles[candles.length - 1].close
  const linePoints = candles.map((c, i) => `${left + i * xStep + xStep / 2},${y(c.close)}`).join(' ')
  const ema = candles.map((_, i) => {
    const slice = candles.slice(Math.max(0, i - 11), i + 1)
    return `${left + i * xStep + xStep / 2},${y(slice.reduce((sum, c) => sum + c.close, 0) / slice.length)}`
  }).join(' ')
  return <div className="chart-wrap">
    <svg className="chart-svg" viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" role="img" aria-label={`${timeframe} 黄金蜡烛图`}>
      <defs><linearGradient id="area" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#d6aa61" stopOpacity=".12"/><stop offset="100%" stopColor="#d6aa61" stopOpacity="0"/></linearGradient></defs>
      {[0, 1, 2, 3, 4, 5].map(i => { const yy = top + i * (height - top - bottom) / 5; return <g key={i}><line x1={left} x2={width - right} y1={yy} y2={yy} className="gridline"/><text x={width - right + 10} y={yy + 4} className="axis-label">{(max - i * (max - min) / 5).toFixed(1)}</text></g> })}
      {[0, 1, 2, 3, 4, 5, 6].map(i => { const xx = left + i * (width - left - right) / 6; return <g key={i}><line x1={xx} x2={xx} y1={top} y2={height - bottom} className="gridline vertical"/><text x={xx} y={height - 12} textAnchor="middle" className="axis-label">{['09:00','10:30','12:00','13:30','15:00','16:30','18:00'][i]}</text></g> })}
      <line x1={left} x2={width - right} y1={y(3335.5)} y2={y(3335.5)} className="resistance"/><text x={width - right - 4} y={y(3335.5) - 5} textAnchor="end" className="level-label">R 3335.5</text>
      <line x1={left} x2={width - right} y1={y(3317.5)} y2={y(3317.5)} className="support"/><text x={width - right - 4} y={y(3317.5) - 5} textAnchor="end" className="level-label support-text">S 3317.5</text>
      <polygon points={`${linePoints} ${left + (candles.length - 1) * xStep + xStep / 2},${height - bottom} ${left + xStep / 2},${height - bottom}`} fill="url(#area)" />
      {candles.map((c, i) => { const x = left + i * xStep + xStep / 2, up = c.close >= c.open, color = up ? '#62c7a1' : '#e57975'; return <g key={i}><line x1={x} x2={x} y1={y(c.high)} y2={y(c.low)} stroke={color} strokeWidth="1.2"/><rect x={x - 3} y={Math.min(y(c.open), y(c.close))} width="6" height={Math.max(1.6, Math.abs(y(c.open) - y(c.close)))} rx=".6" fill={color}/><rect x={x - 3} y={height - bottom - c.volume * .45} width="6" height={c.volume * .45} fill={color} opacity=".2"/></g> })}
      <polyline points={ema} fill="none" stroke="#8ba3c7" strokeWidth="1.5" opacity=".9"/><polyline points={linePoints} fill="none" stroke="#e8bd79" strokeWidth="1.5"/>
      <line x1={left} x2={width - right} y1={y(current)} y2={y(current)} className="price-line"/><rect x={width - right + 4} y={y(current) - 11} width="65" height="22" rx="4" fill="#d6aa61"/><text x={width - right + 36} y={y(current) + 4} textAnchor="middle" className="price-tag">{current.toFixed(2)}</text>
    </svg>
    <div className="chart-watermark">XAUUSD · GOLD SPOT</div>
  </div>
}

const news = [
  { time: '14:30', tag: '美国数据', title: '美国核心 PCE 物价指数（年率）', detail: '前值 2.8% · 预期 2.7%', impact: 'high', tone: 'red' },
  { time: '16:00', tag: '美联储', title: '美联储理事 Waller 发表讲话', detail: '关注利率路径与通胀措辞', impact: 'medium', tone: 'amber' },
  { time: '22:00', tag: '美国数据', title: '密歇根大学消费者信心指数', detail: '前值 57.9 · 预期 58.5', impact: 'low', tone: 'blue' },
]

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
  const riskReward = (Number(target) - Number(entry)) / (Number(entry) - Number(stop))
  const nav = [{ label: '市场总览', icon: LayoutDashboard }, { label: '图表分析', icon: LineChart }, { label: '经济日历', icon: CalendarDays }, { label: '交易日志', icon: BookOpen }]
  const periods = ['1m', '5m', '15m', '30m', '1H', '4H', '1D', '1W']

  return <div className="app-shell">
    <aside className={`sidebar ${mobileMenu ? 'sidebar-open' : ''}`}>
      <a className="brand" href="#top"><span className="brand-mark"><span/><span/><span/></span><span className="brand-word">AURUM<span className="brand-dot">.</span><small>TRADING DESK</small></span></a>
      <div className="workspace-label">WORKSPACE <ChevronDown size={13}/></div>
      <div className="profile"><div className="avatar">A</div><div><strong>我的工作区</strong><span>个人终端</span></div><MoreHorizontal size={17} className="more-icon"/></div>
      <div className="nav-caption">工作台</div>
      <nav>{nav.map(item => <button key={item.label} onClick={() => { setActiveNav(item.label); setMobileMenu(false) }} className={`nav-item ${activeNav === item.label ? 'active' : ''}`}><item.icon size={17}/><span>{item.label}</span>{item.label === '经济日历' && <span className="nav-count">3</span>}</button>)}</nav>
      <div className="nav-caption watch-caption">自选市场 <Plus size={14}/></div>
      <button className="watch-item selected"><span className="watch-icon gold-icon">Au</span><span className="watch-name"><strong>XAUUSD</strong><small>Gold / U.S. Dollar</small></span><span className="watch-change positive">+0.42%</span></button>
      <button className="watch-item"><span className="watch-icon">€</span><span className="watch-name"><strong>EURUSD</strong><small>Euro / U.S. Dollar</small></span><span className="watch-change negative">−0.18%</span></button>
      <button className="watch-item"><span className="watch-icon">₿</span><span className="watch-name"><strong>BTCUSD</strong><small>Bitcoin / U.S. Dollar</small></span><span className="watch-change positive">+1.26%</span></button>
      <div className="sidebar-bottom"><div className="connection"><span className="connection-dot"/><span>演示行情 · 延迟数据</span><CircleHelp size={14}/></div><button className="nav-item settings"><Settings2 size={17}/><span>设置与数据源</span></button><div className="user-row"><div className="user-avatar">L</div><span><strong>Local Trader</strong><small>Personal plan</small></span><MoreHorizontal size={17} className="more-icon"/></div></div>
    </aside>

    <main className="main-content" id="top">
      <header className="topbar"><div className="topbar-left"><button className="mobile-menu" onClick={() => setMobileMenu(!mobileMenu)}><Menu size={19}/></button><div className="breadcrumb">工作台 <span>/</span> <strong>{activeNav}</strong></div></div><div className="topbar-right"><div className="market-status"><span className="connection-dot"/>市场已开盘</div><button className="icon-button" aria-label="搜索"><Search size={17}/></button><button className="icon-button notification" aria-label="通知"><Bell size={17}/><i/></button><div className="top-avatar">L</div></div></header>

      <div className="page-content">
        <section className="instrument-header"><div className="instrument-title"><div className="instrument-emblem">Au</div><div><div className="eyebrow">SPOT METALS <span>·</span> OTC</div><h1>黄金 <span className="ticker">XAUUSD</span><ChevronDown size={18}/></h1></div></div><div className="instrument-price"><div className="price-primary">3,328.64 <span className="change-pill"><ArrowUpRight size={14}/> +13.82 (0.42%)</span></div><div className="price-secondary">买入 3,328.78 <span/> 卖出 3,328.50 <span className="spread">点差 0.28</span></div></div><div className="header-actions"><button className="outline-button" onClick={() => setModal(true)}><Plus size={15}/> 交易计划</button><button className="square-button"><Bell size={16}/></button><button className="square-button"><MoreHorizontal size={17}/></button></div></section>

        <div className="market-strip"><div><span>今日开盘</span><strong>3,314.82</strong></div><div><span>最高</span><strong className="up-text">3,336.15</strong></div><div><span>最低</span><strong>3,309.47</strong></div><div><span>振幅</span><strong>0.81%</strong></div><div><span>上次更新</span><strong className="mono">14:08:32 <span className="live-dot"/></strong></div><div className="session-tag"><Globe2 size={13}/> 伦敦时段</div></div>

        <section className="workspace-grid">
          <div className="chart-panel panel"><div className="panel-heading chart-heading"><div className="chart-title"><div className="gold-mini">Au</div><div><strong>黄金兑美元</strong><span className="chart-symbol">OANDA · XAUUSD</span></div></div><div className="timeframes">{periods.map(p => <button key={p} onClick={() => setTimeframe(p)} className={timeframe === p ? 'selected-period' : ''}>{p}</button>)}</div><div className="chart-tools"><button title="指标"><Activity size={16}/></button><button title="全屏"><Expand size={15}/></button><button title="更多"><MoreHorizontal size={17}/></button></div></div><div className="chart-subtools"><div className="candle-select"><span className="candle-glyph">▮</span> 蜡烛图 <ChevronDown size={13}/></div><div className="indicator-tags"><span><i className="legend-gold"/> XAUUSD</span><span><i className="legend-blue"/> EMA 12</span><button>＋ 添加指标</button></div><div className="chart-live"><span className="live-dot"/> 实时报价</div></div><Chart timeframe={timeframe}/><div className="chart-footer"><span>时间 (UTC+8)</span><div><button>−</button><button>＋</button><button>‹</button><button>›</button></div><span>自动 <ChevronDown size={12}/></span></div><div className="chart-legend"><span><i className="legend-green"/> 看涨</span><span><i className="legend-red"/> 看跌</span><span><i className="legend-gold"/> EMA (12)</span><span className="chart-disclaimer">示意行情 · 非实时交易数据</span></div></div>

          <aside className="analysis-column"><div className="panel sentiment-panel"><div className="section-title"><div><span className="section-icon purple"><BrainCircuit size={16}/></span><strong>AI 市场观点</strong></div><button className="ghost-icon"><MoreHorizontal size={17}/></button></div><div className="sentiment-main"><div className="sentiment-ring"><div><strong>偏多</strong><span>综合倾向</span></div></div><div className="sentiment-copy"><div className="sentiment-score">62<span>/100</span></div><div className="score-caption">多空情绪指数</div><div className="sentiment-change"><TrendingUp size={13}/> 较上周期 +8</div></div></div><div className="sentiment-meter"><span/><i/></div><div className="sentiment-scale"><span>看空</span><span>中性</span><span>看多</span></div><div className="sentiment-note"><Sparkles size={14}/><span>美元回落与避险需求为金价提供支撑，短线留意数据公布前的波动收敛。</span></div><div className="ai-updated">基于演示数据生成 · 尚未连接 AI 服务</div></div>

            <div className="panel levels-panel"><div className="section-title"><div><span className="section-icon amber"><Crosshair size={15}/></span><strong>关键价位</strong></div><button className="text-action">图表标记 <ArrowRight size={13}/></button></div><div className="level-row resistance-row"><span className="level-badge resistance-badge">R2</span><span className="level-name">强阻力</span><strong>3,345.00</strong><span className="level-distance">+0.49%</span></div><div className="level-row resistance-row"><span className="level-badge resistance-badge">R1</span><span className="level-name">近端阻力</span><strong>3,335.50</strong><span className="level-distance">+0.21%</span></div><div className="level-row current-level"><span className="level-badge current-badge">●</span><span className="level-name">当前价格</span><strong>3,328.64</strong><span className="now-label">NOW</span></div><div className="level-row support-row"><span className="level-badge support-badge">S1</span><span className="level-name">近端支撑</span><strong>3,317.50</strong><span className="level-distance">−0.33%</span></div><div className="level-row support-row"><span className="level-badge support-badge">S2</span><span className="level-name">强支撑</span><strong>3,308.00</strong><span className="level-distance">−0.62%</span></div><div className="levels-footnote"><span className="live-dot"/> 价位来自演示数据，可手动调整</div></div></aside>
        </section>

        <section className="lower-grid"><div className="panel news-panel"><div className="section-title"><div><span className="section-icon blue"><Newspaper size={15}/></span><strong>今日事件日历</strong><span className="today-tag">3 项关注</span></div><button className="text-action">完整日历 <ArrowRight size={13}/></button></div><div className="news-list">{news.map((item, i) => <div className="news-row" key={item.time}><div className="news-time mono">{item.time}<span>UTC+8</span></div><div className={`impact-dot ${item.tone}`}/><div className="news-content"><div className="news-headline"><span className={`news-tag ${item.tone}`}>{item.tag}</span><strong>{item.title}</strong></div><span className="news-detail">{item.detail}</span></div><span className={`impact-label ${item.impact}`}>{item.impact === 'high' ? '高影响' : item.impact === 'medium' ? '中影响' : '低影响'}</span><button className="ghost-icon"><ChevronDown size={15}/></button>{i < news.length - 1 && <div className="row-divider"/>}</div>)}</div><div className="news-foot"><ShieldAlert size={14}/> 经济日历为示例内容，请接入数据源后再用于交易决策。<button>设置提醒 <ArrowRight size={12}/></button></div></div>

          <div className="panel ai-panel"><div className="section-title"><div><span className="section-icon purple"><Sparkles size={15}/></span><strong>AI 分析助手</strong><span className="beta-tag">BETA</span></div><button className="ghost-icon"><MoreHorizontal size={17}/></button></div><div className="ai-tabs">{['综合分析','消息面','技术面'].map(tab => <button key={tab} onClick={() => setAiTab(tab)} className={aiTab === tab ? 'active' : ''}>{tab}</button>)}</div><div className="ai-insight"><div className="insight-label"><span className="insight-dot"/> {aiTab === '消息面' ? '消息面观察' : aiTab === '技术面' ? '技术结构' : '市场简报'} <span>· 14:05</span></div><p>{aiTab === '消息面' ? '市场关注晚间美国核心 PCE。若通胀低于预期，美元可能承压并支撑黄金；高于预期则需留意金价回撤风险。' : aiTab === '技术面' ? '15 分钟结构呈震荡偏强，价格位于 EMA12 上方。3,335.5 附近为短线阻力，回踩 3,317.5 后的反应可作为结构观察点。' : '黄金在 3,317–3,335 区间整理，短线动能略偏多。晚间核心 PCE 是潜在波动催化剂，数据公布前注意仓位与滑点风险。'}</p><div className="insight-source"><span><Check size={12}/> 引用行情结构</span><span><Clock3 size={12}/> 15m · XAUUSD</span></div></div><button className={`generate-button ${analysis ? 'done' : ''}`} onClick={() => { setAnalysis(true); setTimeout(() => setAnalysis(false), 2200) }}>{analysis ? <><Check size={15}/> 分析已更新</> : <><Sparkles size={15}/> 生成最新分析 <ArrowRight size={14}/></>}</button><div className="ai-disclaimer">AI 生成内容仅供研究参考，不构成投资建议。</div></div></section>

        <footer className="page-footer"><span>© 2025 AURUM TERMINAL <span className="footer-sep">·</span> PERSONAL ANALYTICS</span><span><Radio size={12}/> DEMO MODE <span className="footer-sep">·</span> 数据源未连接</span></footer>
      </div>
    </main>
    {mobileMenu && <button className="mobile-scrim" aria-label="关闭菜单" onClick={() => setMobileMenu(false)}/>}
    {modal && <div className="modal-backdrop" onClick={() => setModal(false)}><section className="plan-modal" onClick={e => e.stopPropagation()}><div className="modal-head"><div><span className="section-icon amber"><Target size={16}/></span><strong>新建交易计划</strong></div><button className="ghost-icon" onClick={() => setModal(false)}><X size={17}/></button></div><p className="modal-sub">为 XAUUSD 记录你的交易假设与风险边界。</p><div className="direction-toggle"><button className={side === '做多' ? 'long active' : 'long'} onClick={() => setSide('做多')}><ArrowUpRight size={15}/> 做多</button><button className={side === '做空' ? 'short active' : 'short'} onClick={() => setSide('做空')}><ArrowDownRight size={15}/> 做空</button></div><div className="form-grid"><label>入场价格<input value={entry} onChange={e => setEntry(e.target.value)} inputMode="decimal"/></label><label>止损价格<input value={stop} onChange={e => setStop(e.target.value)} inputMode="decimal"/></label><label>止盈目标<input value={target} onChange={e => setTarget(e.target.value)} inputMode="decimal"/></label><label>仓位风险<select defaultValue="1"><option value="0.5">0.5% 账户权益</option><option value="1">1% 账户权益</option><option value="2">2% 账户权益</option></select></label></div><div className="rr-summary"><span>预估风险收益比</span><strong>1 : {Number.isFinite(riskReward) && riskReward > 0 ? riskReward.toFixed(2) : '—'}</strong></div><button className="save-plan" onClick={() => setModal(false)}>保存交易计划 <ArrowRight size={15}/></button><div className="modal-note"><ShieldAlert size={13}/> 计划仅保存在当前会话，尚未接入持久化存储。</div></section></div>}
  </div>
}

export default App
