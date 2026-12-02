import { createHash } from 'node:crypto'
import http from 'node:http'

import { allowedOrigin } from './validate.js'
import { createWish, fulfillWish, helpWish, listWishes, migrate, reportWish, togglePlus } from './wishes.js'

export function poolConfig(connectionString) {
  const local = /localhost|127\.0\.0\.1/.test(connectionString)
  return {
    connectionString,
    max: 5,
    connectionTimeoutMillis: 10_000,
    ssl: local ? undefined : { rejectUnauthorized: false },
  }
}

export { migrate }

function json(res, status, body, origin) {
  const headers = { 'Content-Type': 'application/json; charset=utf-8' }
  if (origin && allowedOrigin(origin)) {
    headers['Access-Control-Allow-Origin'] = origin
    headers.Vary = 'Origin'
  }
  res.writeHead(status, headers)
  res.end(JSON.stringify(body))
}

function clientIp(req) {
  const forwarded = req.headers['x-forwarded-for']
  if (typeof forwarded === 'string' && forwarded.trim()) return forwarded.split(',')[0].trim()
  return req.socket.remoteAddress || 'unknown'
}

function hashIp(ip) {
  return createHash('sha256').update(ip).digest('hex')
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = []
    let size = 0
    req.on('data', (chunk) => {
      size += chunk.length
      if (size > 16_000) {
        reject(Object.assign(new Error('太大了'), { status: 413 }))
        req.destroy()
        return
      }
      chunks.push(chunk)
    })
    req.on('end', () => {
      if (chunks.length === 0) {
        resolve({})
        return
      }
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')))
      } catch {
        reject(Object.assign(new Error('格式不对'), { status: 400 }))
      }
    })
    req.on('error', reject)
  })
}

export function createApp(pool) {
  return http.createServer(async (req, res) => {
    const origin = typeof req.headers.origin === 'string' ? req.headers.origin : ''
    if (origin && !allowedOrigin(origin)) {
      json(res, 403, { error: '这个来处不能挂心愿' }, '')
      return
    }
    if (req.method === 'OPTIONS') {
      res.writeHead(204, {
        'Access-Control-Allow-Origin': origin,
        'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type',
        'Access-Control-Max-Age': '86400',
        Vary: 'Origin',
      })
      res.end()
      return
    }

    const url = new URL(req.url || '/', 'http://localhost')
    try {
      if (req.method === 'GET' && url.pathname === '/api/health') {
        json(res, 200, { ok: true }, origin)
        return
      }
      const wishHelp = /^\/api\/wishes\/([0-9a-f-]{36})\/help$/.exec(url.pathname)
      const wishFulfill = /^\/api\/wishes\/([0-9a-f-]{36})\/fulfill$/.exec(url.pathname)
      const wishPlus = /^\/api\/wishes\/([0-9a-f-]{36})\/plus$/.exec(url.pathname)
      const wishReport = /^\/api\/wishes\/([0-9a-f-]{36})\/report$/.exec(url.pathname)
      if (req.method === 'GET' && url.pathname === '/api/wishes') {
        const result = await listWishes(pool, url)
        json(res, result.status, result.body, origin)
        return
      }
      if (req.method === 'POST' && (url.pathname === '/api/wishes' || wishHelp || wishFulfill || wishPlus || wishReport)) {
        const body = await readBody(req)
        const ipHash = hashIp(clientIp(req))
        const result = url.pathname === '/api/wishes'
          ? await createWish(pool, body, ipHash)
          : wishHelp
            ? await helpWish(pool, wishHelp[1], body, ipHash)
            : wishFulfill
              ? await fulfillWish(pool, wishFulfill[1], body)
              : wishPlus
                ? await togglePlus(pool, wishPlus[1], body)
                : await reportWish(pool, wishReport[1], body)
        json(res, result.status, result.body, origin)
        return
      }
      json(res, 404, { error: '没有这条路' }, origin)
    } catch (error) {
      const status = error.status || 503
      json(res, status, { error: error.status ? error.message : '香火暂时没有点着' }, origin)
    }
  })
}
