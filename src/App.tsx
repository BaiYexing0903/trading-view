import { useCallback, useEffect, useRef, useState } from 'react'
import { CandlestickSeries, ColorType, createChart, HistogramSeries, type UTCTimestamp } from 'lightweight-charts'
import { Activity, ArrowDown, ArrowUp, BarChart3, ChevronDown, CircleHelp, Clock3, Maximize2, Radio, RefreshCw, Settings2, Wifi, WifiOff } from 'lucide-react'

type Candle = { time: UTCTimestamp; open: number; high: number; low: number; close: number; volume: number }
type Ticker = { price: number; change: number; high: number; low: number; volume: number }
const PAIRS = [
  { symbol: 'BTCUSDT', label: 'BTC / USDT', name: 'Bitcoin', icon: '₿', color: '#f5a623' },
  { symbol: 'ETHUSDT', label: 'ETH / USDT', name: 'Ethereum', icon: '◆', color: '#9297f5' },
  { symbol: 'SOLUSDT', label: 'SOL / USDT', name: 'Solana', icon: '◎', color: '#bd83f5' },
  { symbol: 'BNBUSDT', label: 'BNB / USDT', name: 'BNB', icon: '⬡', color: '#f0bd42' },
  { symbol: 'XRPUSDT', label: 'XRP / USDT', name: 'XRP', icon: '✕', color: '#b9c2cf' },
  { symbol: 'DOGEUSDT', label: 'DOGE / USDT', name: 'Dogecoin', icon: 'Ð', color: '#c2a653' },
]
const INTERVALS = ['1m', '5m', '15m', '1h', '4h', '1d']
const intervalSeconds: Record<string, number> = { '1m': 60, '5m': 300, '15m': 900, '1h': 3600, '4h': 14400, '1d': 86400 }
const money = (value: number, digits = 2) => value.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits })
const compact = (value: number) => new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 2 }).format(value)

export default function App() {
  const chartHost = useRef<HTMLDivElement>(null)
  const socket = useRef<WebSocket | null>(null)
  const [pair, setPair] = useState(PAIRS[0])
  const [availablePairs, setAvailablePairs] = useState(PAIRS)
  const [interval, setInterval] = useState('1m')
  const [ticker, setTicker] = useState<Ticker | null>(null)
  const [connected, setConnected] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [clock, setClock] = useState(new Date())
  const [menuOpen, setMenuOpen] = useState(false)
  const candleData = useRef<Candle[]>([])

  useEffect(() => {
    fetch('/api/config').then((response) => response.json()).then((config: { instruments?: string[] }) => {
      if (!config.instruments?.length) return
      const pairs = config.instruments.map((symbol) => PAIRS.find((item) => item.symbol === symbol) ?? {
        symbol, label: symbol.replace(/(USD|EUR|GBP|JPY|CHF|AUD|CAD)$/, ' / $1'), name: symbol, icon: '◈', color: '#8ca0b3',
      })
      setAvailablePairs(pairs)
      setPair((current) => pairs.find((item) => item.symbol === current.symbol) ?? pairs[0])
    }).catch(() => {})
  }, [])

  useEffect(() => {
    const timer = window.setInterval(() => setClock(new Date()), 1000)
    return () => window.clearInterval(timer)
  }, [])

  useEffect(() => {
    if (!chartHost.current) return
    const host = chartHost.current
    const chart = createChart(host, {
      width: host.clientWidth,
      height: host.clientHeight,
      layout: { background: { type: ColorType.Solid, color: '#0c0e12' }, textColor: '#737986', fontFamily: "'DM Mono', monospace", fontSize: 11 },
      grid: { vertLines: { color: '#171a20' }, horzLines: { color: '#171a20' } },
      crosshair: { mode: 0, vertLine: { color: '#73798666', labelBackgroundColor: '#292e38' }, horzLine: { color: '#73798666', labelBackgroundColor: '#292e38' } },
      rightPriceScale: { borderColor: '#1b1e25', scaleMargins: { top: 0.1, bottom: 0.25 } },
      timeScale: { borderColor: '#1b1e25', timeVisible: true, secondsVisible: false },
      handleScroll: { vertTouchDrag: false },
    })
    const candles = chart.addSeries(CandlestickSeries, {
      upColor: '#20c997', downColor: '#f05c70', borderUpColor: '#20c997', borderDownColor: '#f05c70', wickUpColor: '#20c997', wickDownColor: '#f05c70',
    })
    const volume = chart.addSeries(HistogramSeries, {
      priceFormat: { type: 'volume' }, priceScaleId: 'volume',
    })
    chart.priceScale('volume').applyOptions({ scaleMargins: { top: 0.82, bottom: 0 }, visible: false })
    const resize = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect
      if (rect) chart.applyOptions({ width: rect.width, height: rect.height })
    })
    resize.observe(host)
    const pairConfig = pair
    let active = true
    let retryTimer = 0
    candleData.current = []
    candles.setData([])
    volume.setData([])
    setTicker(null)

    const connect = () => {
      if (!active) return
      setConnected(false)
      setLoading(true)
      setError('')
      const ws = new WebSocket(`${window.location.protocol === 'https:' ? 'wss:' : 'ws:'}//${window.location.host}/ws/market?instrument=${encodeURIComponent(pairConfig.symbol)}`)
      socket.current = ws
      ws.onopen = () => active && setConnected(true)
      ws.onmessage = (event) => {
        if (!active) return
        let message: Record<string, unknown>
        try { message = JSON.parse(event.data) as Record<string, unknown> } catch { return }
        if (message.type === 'status') {
          setConnected(message.status === 'live')
          if (message.status === 'error') { setError(String(message.message ?? 'Exness 连接失败')); setLoading(false) }
          if (message.status === 'live') { setError(''); setLoading(false) }
          return
        }
        const bid = Number(message.bid)
        const ask = Number(message.ask)
        const rawTime = message.timestamp ?? message.time ?? message.event_time
        const tickTime = typeof rawTime === 'number' ? rawTime : Date.parse(String(rawTime ?? ''))
        if (!Number.isFinite(bid) || !Number.isFinite(ask) || bid <= 0 || ask <= 0) return
        const price = (bid + ask) / 2
        const digits = Number(message.digits ?? 2)
        const seconds = intervalSeconds[interval]
        const timestamp = Number.isFinite(tickTime) ? Math.floor(tickTime > 1e12 ? tickTime / 1000 : tickTime) : Math.floor(Date.now() / 1000)
        const bucket = Math.floor(timestamp / seconds) * seconds as UTCTimestamp
        const previous = candleData.current.at(-1)
        const candle: Candle = previous?.time === bucket
          ? { ...previous, high: Math.max(previous.high, price), low: Math.min(previous.low, price), close: price }
          : { time: bucket, open: previous?.close ?? price, high: price, low: price, close: price, volume: 0 }
        candles.update(candle)
        volume.update({ time: candle.time, value: 0, color: candle.close >= candle.open ? '#20c99740' : '#f05c7040' })
        if (!previous || previous.time !== bucket) candleData.current.push(candle)
        else candleData.current[candleData.current.length - 1] = candle
        setTicker({ price, change: previous ? ((price - previous.open) / previous.open) * 100 : 0, high: Math.max(previous?.high ?? price, price), low: Math.min(previous?.low ?? price, price), volume: 0 })
        setLoading(false)
      }
      ws.onerror = () => setConnected(false)
      ws.onclose = () => {
        if (!active) return
        setConnected(false)
        retryTimer = window.setTimeout(connect, 3000)
      }
    }
    connect()
    return () => {
      active = false
      window.clearTimeout(retryTimer)
      socket.current?.close()
      socket.current = null
      resize.disconnect()
      chart.remove()
    }
  }, [pair, interval])

  const reconnect = useCallback(() => {
    socket.current?.close()
    setError('')
  }, [])

  const currentCandle = candleData.current.at(-1)
  const displayPrice = ticker?.price || currentCandle?.close || 0
  const change = ticker?.change ?? 0
  const positive = change >= 0

  return (
    <main className="app-shell">
      <header className="topbar">
        <a className="brand" href="#" aria-label="Pulse home"><span className="brand-mark"><Activity size={16} strokeWidth={2.5} /></span><span>PULSE<span className="brand-dot">.</span></span></a>
        <div className="topbar-center"><span className="market-pulse" /><span>MARKET IS LIVE</span><span className="topbar-divider" /><span className="utc-clock">{clock.toLocaleTimeString('en-GB', { timeZone: 'UTC', hour12: false })} <span>UTC</span></span></div>
        <div className="topbar-right"><button className="icon-button" aria-label="帮助"><CircleHelp size={17} /></button><span className="topbar-avatar">A</span></div>
      </header>

      <section className="market-header">
        <div className="pair-area">
          <div className="pair-dropdown-wrap">
            <button className="pair-selector" onClick={() => setMenuOpen(!menuOpen)} aria-expanded={menuOpen}>
              <span className="coin-icon" style={{ color: pair.color }}>{pair.icon}</span>
              <span className="pair-copy"><strong>{pair.label}</strong><small>{pair.name} <span>·</span> Spot</small></span><ChevronDown className="pair-chevron" size={15} />
            </button>
            {menuOpen && <><button className="menu-dismiss" aria-label="关闭选择菜单" onClick={() => setMenuOpen(false)} /><div className="pair-menu">{availablePairs.map((item) => <button key={item.symbol} className={`pair-option ${item.symbol === pair.symbol ? 'selected' : ''}`} onClick={() => { setPair(item); setTicker(null); setMenuOpen(false) }}><span className="coin-icon small" style={{ color: item.color }}>{item.icon}</span><span>{item.label}<small>{item.name}</small></span><span className="pair-market">EXNESS</span></button>)}</div></>}
          </div>
          <span className="market-divider" />
          <div className="price-block"><div className="price-main"><span>$</span>{displayPrice ? money(displayPrice, pair.symbol.includes('JPY') ? 3 : 5) : '—'}</div><div className={`price-change ${positive ? 'up' : 'down'}`}>{positive ? <ArrowUp size={13} /> : <ArrowDown size={13} />}{change >= 0 ? '+' : ''}{change.toFixed(2)}%</div></div>
          <span className="market-divider price-divider" />
          <div className="market-stats"><div className="stat"><span>当前报价</span><strong>{ticker ? money((Number((ticker as Ticker & { bid?: number }).bid) || ticker.price), 5) : '—'}</strong></div><div className="stat"><span>行情来源</span><strong>EXNESS</strong></div><div className="stat volume-stat"><span>报价类型</span><strong>BID / ASK</strong></div></div>
        </div>
        <div className="header-actions"><div className={`connection ${connected ? 'live' : 'offline'}`}>{connected ? <Wifi size={13} /> : <WifiOff size={13} />}<span>{connected ? 'LIVE' : loading ? 'CONNECTING' : 'RECONNECTING'}</span></div><button className="icon-button settings-button" aria-label="设置"><Settings2 size={17} /></button></div>
      </section>

      <section className="chart-panel">
        <div className="chart-toolbar"><div className="intervals">{INTERVALS.map((item) => <button key={item} className={`interval-button ${interval === item ? 'active' : ''}`} onClick={() => setInterval(item)}>{item}</button>)}</div><span className="toolbar-separator" /><button className="toolbar-indicator"><BarChart3 size={14} /> <span>指标</span></button><div className="toolbar-spacer" /><div className="chart-status"><span className="chart-dot" /> EXNESS <span className="chart-status-divider">/</span> {pair.symbol} <span className="chart-status-divider">·</span> {interval}</div><button className="icon-button expand-button" onClick={() => chartHost.current?.requestFullscreen?.()} aria-label="全屏"><Maximize2 size={15} /></button></div>
        <div className="chart-legend"><span className="legend-pair">{pair.label}</span>{currentCandle && <><span className="legend-item">O <b className={currentCandle.close >= currentCandle.open ? 'up-text' : 'down-text'}>{money(currentCandle.open)}</b></span><span className="legend-item">H <b className="up-text">{money(currentCandle.high)}</b></span><span className="legend-item">L <b className="down-text">{money(currentCandle.low)}</b></span><span className="legend-item">C <b className={currentCandle.close >= currentCandle.open ? 'up-text' : 'down-text'}>{money(currentCandle.close)}</b></span><span className="legend-item volume-legend">VOL <b>{compact(currentCandle.volume)}</b></span></>}</div>
        <div className="chart-body"><div ref={chartHost} className="chart-host" />{loading && <div className="chart-overlay"><span className="loading-ring" /><span>{loading ? '等待 Exness 行情…' : '行情数据暂不可用'}</span></div>}{error && !loading && <div className="chart-overlay error-overlay"><span className="error-icon"><Radio size={19} /></span><strong>Exness 行情连接中</strong><span>{error || '等待实时行情'} · 请检查服务端 API 配置</span><button onClick={reconnect}><RefreshCw size={13} /> 重新连接</button></div>}<div className="chart-watermark"><span className="watermark-icon"><Activity size={19} /></span><span>LIGHTWEIGHT <b>CHARTS</b></span></div><div className="chart-corner"><Clock3 size={12} /> UTC</div></div>
        <div className="chart-footer"><span><span className="footer-green-dot" /> 实时数据</span><span className="footer-source"><span>EXNESS TICKS</span></span><span className="footer-right">Lightweight Charts™</span></div>
      </section>

      <footer className="app-footer"><span>行情仅供参考，不构成投资建议。</span><span>数据源：Exness Trading API <i>·</i> {connected ? 'WebSocket 实时推送' : '正在连接 WebSocket'}</span></footer>
    </main>
  )
}
