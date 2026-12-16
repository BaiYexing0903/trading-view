import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { dirname, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const root = resolve(here, '..')

async function loadEnv() {
  try {
    const text = await readFile(resolve(root, '.env'), 'utf8')
    for (const line of text.split(/\r?\n/)) {
      const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/)
      if (match && !process.env[match[1]]) process.env[match[1]] = match[2].replace(/^(["'])(.*)\1$/, '$2')
    }
  } catch { /* .env is optional */ }
}

await loadEnv()
const port = Number(process.env.PORT || 8787)
const mime: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.json': 'application/json; charset=utf-8' }
const json = (res: import('node:http').ServerResponse, status: number, body: unknown) => { res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'access-control-allow-origin': '*' }); res.end(JSON.stringify(body)) }
const server = createServer(async (req, res) => {
  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`)
  if (req.method === 'OPTIONS') { res.writeHead(204, { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET,POST,OPTIONS', 'access-control-allow-headers': 'content-type' }); return res.end() }
  if (url.pathname === '/api/config' && req.method === 'GET') return json(res, 200, { marketConfigured: Boolean(process.env.TWELVE_DATA_API_KEY), marketSymbol: process.env.TWELVE_DATA_SYMBOL || 'XAU/USD', aiConfigured: Boolean(process.env.OPENAI_API_KEY), aiModel: process.env.OPENAI_MODEL || 'gpt-4o-mini', newsProvider: 'GDELT' })
  if (url.pathname === '/api/market' && req.method === 'GET') {
    if (!process.env.TWELVE_DATA_API_KEY) return json(res, 503, { error: '未配置 Twelve Data API Key。请复制 .env.example 为 .env 并填写 TWELVE_DATA_API_KEY。' })
    const interval = url.searchParams.get('interval') || '15min'
    const allowed = new Set(['1min','5min','15min','30min','1h','4h','1day','1week'])
    if (!allowed.has(interval)) return json(res, 400, { error: '不支持的周期。' })
    try {
      const symbol = process.env.TWELVE_DATA_SYMBOL || 'XAU/USD'
      const api = new URL('https://api.twelvedata.com/time_series')
      api.searchParams.set('symbol', symbol); api.searchParams.set('interval', interval); api.searchParams.set('outputsize', '120'); api.searchParams.set('apikey', process.env.TWELVE_DATA_API_KEY)
      const response = await fetch(api, { signal: AbortSignal.timeout(12000) })
      const data = await response.json() as any
      if (!response.ok || data.status === 'error' || !Array.isArray(data.values)) return json(res, 502, { error: data.message || `行情供应商返回错误 (${response.status})` })
      const values = data.values.slice().reverse().map((v: any) => ({ time: v.datetime, open: Number(v.open), high: Number(v.high), low: Number(v.low), close: Number(v.close), volume: Number(v.volume || 0) })).filter((v: any) => [v.open,v.high,v.low,v.close].every(Number.isFinite))
      return json(res, 200, { symbol, exchange: data.meta?.exchange || 'Twelve Data', interval, currency: data.meta?.currency || 'USD', values, updatedAt: new Date().toISOString(), source: 'Twelve Data' })
    } catch (error) { return json(res, 502, { error: error instanceof Error ? error.message : '行情请求失败' }) }
  }
  if (url.pathname === '/api/news' && req.method === 'GET') {
    const gdeltUrl = new URL('https://api.gdeltproject.org/api/v2/doc/doc')
    gdeltUrl.searchParams.set('query', 'gold OR XAU OR bullion OR "Federal Reserve" OR inflation'); gdeltUrl.searchParams.set('mode', 'ArtList'); gdeltUrl.searchParams.set('format', 'json'); gdeltUrl.searchParams.set('sort', 'DateDesc'); gdeltUrl.searchParams.set('maxrecords', '20'); gdeltUrl.searchParams.set('timespan', '24h')
    try {
      let articles: any[] = []
      let provider = 'GDELT'
      let gdeltStatus = 0
      try {
        const gdeltResponse = await fetch(gdeltUrl, { headers: { 'user-agent': 'AurumTerminal/0.2 personal research dashboard' }, signal: AbortSignal.timeout(5000) })
        gdeltStatus = gdeltResponse.status
        if (gdeltResponse.ok) {
          const data = await gdeltResponse.json() as any
          articles = (data.articles || []).map((item: any) => ({ title: item.title, url: item.url, domain: item.domain, source: item.source || item.domain, publishedAt: item.seendate, language: item.language, tone: Number(item.tone) })).filter((item: any) => item.title && item.url)
        }
      } catch { gdeltStatus = 0 }
      if (!articles.length) {
        provider = 'Google News RSS'
        const rssUrl = new URL('https://news.google.com/rss/search')
        rssUrl.searchParams.set('q', 'gold OR XAU OR bullion when:1d'); rssUrl.searchParams.set('hl', 'en-US'); rssUrl.searchParams.set('gl', 'US'); rssUrl.searchParams.set('ceid', 'US:en')
        const rssResponse = await fetch(rssUrl, { headers: { 'user-agent': 'Mozilla/5.0 AurumTerminal/0.2' }, signal: AbortSignal.timeout(9000) })
        if (!rssResponse.ok) return json(res, 502, { error: gdeltStatus ? `GDELT ${gdeltStatus}; Google News RSS ${rssResponse.status}` : `GDELT unreachable; Google News RSS ${rssResponse.status}` })
        const xml = await rssResponse.text()
        const entities = (s: string) => s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&#(\\d+);/g, (_: string, n: string) => String.fromCodePoint(Number(n)))
        articles = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].slice(0, 20).map(match => {
          const tag = (name: string) => entities(match[1].match(new RegExp(`<${name}>([\\s\\S]*?)<\\/${name}>`))?.[1]?.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1') || '')
          const title = tag('title'); const rawLink = tag('link'); const pubDate = tag('pubDate')
          const parts = title.match(/^(.*)\\s+-\\s+([^-]+)$/)
          return { title: parts?.[1] || title, source: parts?.[2]?.trim() || 'Google News', domain: (() => { try { return new URL(rawLink).hostname } catch { return '' } })(), url: rawLink, publishedAt: pubDate ? new Date(pubDate).toISOString() : new Date().toISOString() }
        }).filter(item => item.title && item.url)
      }
      return json(res, 200, { provider, updatedAt: new Date().toISOString(), articles })
    } catch (error) { return json(res, 502, { error: error instanceof Error ? error.message : '新闻请求失败' }) }
  }
  if (url.pathname === '/api/analyze' && req.method === 'POST') {
    if (!process.env.OPENAI_API_KEY) return json(res, 503, { error: '未配置 AI API Key。请在 .env 中填写 OPENAI_API_KEY。' })
    try {
      let raw = ''; for await (const chunk of req) { raw += chunk; if (raw.length > 1_000_000) return json(res, 413, { error: '请求内容过大' }) }
      const input = JSON.parse(raw || '{}')
      const system = '你是黄金(XAUUSD)市场研究助手。用中文简洁分析，明确区分数据事实、情景推演和不确定因素。不得声称确定预测或保证收益。结合用户提供的行情/新闻，不编造价格和来源。输出：1)消息面 2)技术结构 3)多空情景及触发条件 4)关键风险。不是个性化投资建议。'
      const response = await fetch(`${(process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1').replace(/\/$/, '')}/chat/completions`, { method: 'POST', headers: { authorization: `Bearer ${process.env.OPENAI_API_KEY}`, 'content-type': 'application/json' }, body: JSON.stringify({ model: process.env.OPENAI_MODEL || 'gpt-4o-mini', temperature: 0.2, messages: [{ role: 'system', content: system }, { role: 'user', content: JSON.stringify(input) }] }), signal: AbortSignal.timeout(45000) })
      const data = await response.json() as any
      if (!response.ok) return json(res, 502, { error: data.error?.message || `AI 服务返回错误 (${response.status})` })
      return json(res, 200, { analysis: data.choices?.[0]?.message?.content || '', model: data.model, usage: data.usage })
    } catch (error) { return json(res, 502, { error: error instanceof Error ? error.message : 'AI 分析请求失败' }) }
  }
  if (url.pathname.startsWith('/api/')) return json(res, 404, { error: 'API endpoint not found' })
  const relative = decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname)
  const target = resolve(root, 'dist', `.${relative}`)
  if (!target.startsWith(resolve(root, 'dist') + sep) && target !== resolve(root, 'dist', 'index.html')) { res.writeHead(403); return res.end('Forbidden') }
  try { const body = await readFile(target); res.writeHead(200, { 'content-type': mime[target.slice(target.lastIndexOf('.'))] || 'application/octet-stream' }); res.end(body) }
  catch { try { const body = await readFile(resolve(root, 'dist/index.html')); res.writeHead(200, { 'content-type': mime['.html'] }); res.end(body) } catch { res.writeHead(503, { 'content-type': 'text/plain' }); res.end('Run npm run build before starting the production server.') } }
})
server.listen(port, '0.0.0.0', () => console.log(`Aurum API listening on http://localhost:${port}`))
