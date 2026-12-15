import { createServer } from 'node:http'
import { createPrivateKey, createPublicKey, sign, type KeyObject, createHash } from 'node:crypto'
import { WebSocket, WebSocketServer, type RawData } from 'ws'
import express from 'express'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const port = Number(process.env.PORT ?? 3000)
const apiKey = process.env.EXNESS_API_KEY ?? ''
const privateKeyText = process.env.EXNESS_PRIVATE_KEY ?? ''
const accountId = process.env.EXNESS_ACCOUNT_ID ?? ''
const discoveryBaseUrl = process.env.EXNESS_DISCOVERY_BASE_URL ?? ''
const allowedInstruments = (process.env.EXNESS_INSTRUMENTS ?? 'XAUUSD,EURUSD,GBPUSD,USDJPY,BTCUSD,ETHUSD')
  .split(',').map((item) => item.trim().toUpperCase()).filter(Boolean)
const app = express()
const server = createServer(app)
const wss = new WebSocketServer({ noServer: true })
const indexPath = path.join(path.dirname(fileURLToPath(import.meta.url)), '../dist')
let cachedAccessPoint = ''
let cachedAt = 0

function loadSigningKey(text: string): KeyObject {
  const input = text.trim()
  if (input.startsWith('-----BEGIN PRIVATE KEY-----')) return createPrivateKey(input)
  if (!/^[0-9a-fA-F]{128}$/.test(input)) throw new Error('EXNESS_PRIVATE_KEY must be a 128-character hex key or PKCS#8 PEM')
  const raw = Buffer.from(input, 'hex')
  const seed = raw.subarray(0, 32)
  const key = createPrivateKey({ key: Buffer.concat([Buffer.from('302e020100300506032b657004220420', 'hex'), seed]), format: 'der', type: 'pkcs8' })
  const expectedPublic = raw.subarray(32)
  const actualPublic = Buffer.from(createPublicKey(key).export({ format: 'jwk' }).x ?? '', 'base64url')
  if (!actualPublic.equals(expectedPublic)) throw new Error('Private key public half does not match its seed')
  return key
}

const privateKey = privateKeyText ? loadSigningKey(privateKeyText) : null
const emptyBodyHash = createHash('sha256').update(Buffer.alloc(0)).digest('base64url')
function signedHeaders(method: string, requestPath: string, body = '') {
  if (!privateKey || !apiKey) throw new Error('Set EXNESS_API_KEY and EXNESS_PRIVATE_KEY in the server environment')
  const timestamp = Date.now()
  const payload = JSON.stringify({
    api_key: apiKey,
    idempotency_key: '',
    timestamp,
    sign_version: 1,
    method,
    path: requestPath,
    body_hash: body ? createHash('sha256').update(body).digest('base64url') : emptyBodyHash,
  })
  const bytes = Buffer.from(payload)
  return {
    'User-Agent': 'PulseMarketChart/1.0',
    'EXN-API-KEY': apiKey,
    'EXN-IDEMPOTENCY-KEY': '',
    'EXN-TIMESTAMP': String(timestamp),
    'EXN-SIGN-VERSION': '1',
    'EXN-DATA': bytes.toString('base64url'),
    'EXN-SIGN': sign(null, bytes, privateKey).toString('base64url'),
  }
}

async function resolveAccessPoint() {
  if (cachedAccessPoint && Date.now() - cachedAt < 6 * 60 * 60 * 1000) return cachedAccessPoint
  if (!accountId || !/^\d+$/.test(accountId)) throw new Error('Set a numeric EXNESS_ACCOUNT_ID')
  if (!discoveryBaseUrl) throw new Error('Set EXNESS_DISCOVERY_BASE_URL to the HTTPS Gateway URL shown in Exness Key Management')
  const base = new URL(discoveryBaseUrl)
  if (base.protocol !== 'https:') throw new Error('EXNESS_DISCOVERY_BASE_URL must use HTTPS')
  const requestPath = `/v1/trading/access-point?account_id=${encodeURIComponent(accountId)}`
  const response = await fetch(new URL(requestPath, base), { headers: signedHeaders('GET', requestPath) })
  const body = await response.text()
  if (!response.ok) throw new Error(`Exness Access Point discovery failed (${response.status}): ${body.slice(0, 300)}`)
  const data = JSON.parse(body) as { access_point?: string }
  if (!data.access_point) throw new Error('Access Point missing from Exness response')
  const accessPoint = new URL(data.access_point)
  if (accessPoint.protocol !== 'https:') throw new Error('Exness returned a non-HTTPS Access Point')
  cachedAccessPoint = accessPoint.origin
  cachedAt = Date.now()
  return cachedAccessPoint
}

app.get('/api/config', (_req, res) => res.json({ instruments: allowedInstruments, configured: Boolean(apiKey && privateKey && accountId && discoveryBaseUrl) }))
app.use(express.static(indexPath))

server.on('upgrade', (request, socket, head) => {
  if (request.url !== '/ws/market') { socket.destroy(); return }
  wss.handleUpgrade(request, socket, head, (client) => wss.emit('connection', client, request))
})

wss.on('connection', async (client, request) => {
  const url = new URL(request.url ?? '/', 'http://localhost')
  const instrument = (url.searchParams.get('instrument') ?? '').toUpperCase()
  if (!allowedInstruments.includes(instrument)) {
    client.close(1008, 'Instrument is not enabled on this server')
    return
  }

  let upstream: WebSocket | undefined
  let reconnectTimer: ReturnType<typeof setTimeout> | undefined
  let stopped = false
  let retryDelay = 1000
  const sendStatus = (status: string, message?: string) => {
    if (client.readyState === WebSocket.OPEN) client.send(JSON.stringify({ type: 'status', status, message }))
  }
  const connect = async () => {
    if (stopped || client.readyState !== WebSocket.OPEN) return
    try {
      sendStatus('connecting')
      const accessPoint = await resolveAccessPoint()
      const wsPath = `/v1/server-events/accounts/${accountId}/ws/ticks`
      const wsUrl = new URL(wsPath, accessPoint)
      wsUrl.protocol = 'wss:'
      upstream = new WebSocket(wsUrl, { headers: signedHeaders('GET', wsPath) })
      upstream.on('open', () => {
        retryDelay = 1000
        sendStatus('live')
        upstream?.send(JSON.stringify({ id: `pulse-${Date.now()}`, subscribe: { event: 'ticks', instruments: [instrument], 'send-last-ticks-on-subscribe': true } }))
      })
      upstream.on('message', (raw: RawData) => {
        if (client.readyState !== WebSocket.OPEN) return
        client.send(raw.toString())
      })
      upstream.on('error', () => upstream?.close())
      upstream.on('close', () => {
        if (stopped) return
        sendStatus('reconnecting')
        reconnectTimer = setTimeout(connect, retryDelay)
        retryDelay = Math.min(retryDelay * 2, 30000)
      })
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Exness connection failed'
      sendStatus('error', message)
      reconnectTimer = setTimeout(connect, retryDelay)
      retryDelay = Math.min(retryDelay * 2, 30000)
    }
  }
  client.on('close', () => { stopped = true; if (reconnectTimer) clearTimeout(reconnectTimer); upstream?.close() })
  client.on('error', () => { stopped = true; if (reconnectTimer) clearTimeout(reconnectTimer); upstream?.close() })
  await connect()
})

server.listen(port, () => console.log(`Pulse market chart listening on http://localhost:${port}`))
