import { randomUUID } from 'node:crypto'

import {
  normalizeClientId,
  normalizeNickname,
  normalizeThankYou,
  normalizeWishCategory,
  normalizeWishNote,
  normalizeWishText,
} from './validate.js'

const WISH_LIMIT = 3
const HELP_LIMIT = 20

const WISH_COLUMNS = [
  ['nickname', "TEXT NOT NULL DEFAULT ''"],
  ['body', "TEXT NOT NULL DEFAULT ''"],
  ['category', "TEXT NOT NULL DEFAULT '其他'"],
  ['status', "TEXT NOT NULL DEFAULT 'open'"],
  ['client_id', "TEXT NOT NULL DEFAULT ''"],
  ['ip_hash', "TEXT NOT NULL DEFAULT ''"],
  ['thank_you', "TEXT NOT NULL DEFAULT ''"],
  ['plus_count', 'INTEGER NOT NULL DEFAULT 0'],
  ['report_count', 'INTEGER NOT NULL DEFAULT 0'],
  ['hidden', 'BOOLEAN NOT NULL DEFAULT FALSE'],
  ['created_at', 'TIMESTAMPTZ NOT NULL DEFAULT now()'],
  ['fulfilled_at', 'TIMESTAMPTZ'],
]

const HELP_COLUMNS = [
  ['wish_id', 'UUID'],
  ['nickname', "TEXT NOT NULL DEFAULT ''"],
  ['note', "TEXT NOT NULL DEFAULT ''"],
  ['client_id', "TEXT NOT NULL DEFAULT ''"],
  ['ip_hash', "TEXT NOT NULL DEFAULT ''"],
  ['created_at', 'TIMESTAMPTZ NOT NULL DEFAULT now()'],
  ['hidden', 'BOOLEAN NOT NULL DEFAULT FALSE'],
]

async function addColumns(pool, table, columns) {
  for (const [name, definition] of columns) {
    await pool.query(`ALTER TABLE ${table} ADD COLUMN IF NOT EXISTS ${name} ${definition}`)
  }
}

export async function migrate(pool) {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS wishes (
      id UUID PRIMARY KEY,
      nickname TEXT NOT NULL DEFAULT '',
      body TEXT NOT NULL DEFAULT '',
      category TEXT NOT NULL DEFAULT '其他',
      status TEXT NOT NULL DEFAULT 'open',
      client_id TEXT NOT NULL DEFAULT '',
      ip_hash TEXT NOT NULL DEFAULT '',
      thank_you TEXT NOT NULL DEFAULT '',
      plus_count INTEGER NOT NULL DEFAULT 0,
      report_count INTEGER NOT NULL DEFAULT 0,
      hidden BOOLEAN NOT NULL DEFAULT FALSE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      fulfilled_at TIMESTAMPTZ
    )
  `)
  await addColumns(pool, 'wishes', WISH_COLUMNS)
  await pool.query(`
    CREATE TABLE IF NOT EXISTS wish_helps (
      id UUID PRIMARY KEY,
      wish_id UUID NOT NULL REFERENCES wishes(id) ON DELETE CASCADE,
      nickname TEXT NOT NULL DEFAULT '',
      note TEXT NOT NULL DEFAULT '',
      client_id TEXT NOT NULL DEFAULT '',
      ip_hash TEXT NOT NULL DEFAULT '',
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      hidden BOOLEAN NOT NULL DEFAULT FALSE
    )
  `)
  await addColumns(pool, 'wish_helps', HELP_COLUMNS)
  await pool.query(`
    CREATE TABLE IF NOT EXISTS wish_pluses (
      wish_id UUID NOT NULL REFERENCES wishes(id) ON DELETE CASCADE,
      client_id TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      PRIMARY KEY (wish_id, client_id)
    )
  `)
  await pool.query(`
    CREATE TABLE IF NOT EXISTS wish_reports (
      wish_id UUID NOT NULL REFERENCES wishes(id) ON DELETE CASCADE,
      client_id TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      PRIMARY KEY (wish_id, client_id)
    )
  `)
  await pool.query('CREATE INDEX IF NOT EXISTS wishes_feed_idx ON wishes (created_at DESC, id DESC)')
  await pool.query('CREATE INDEX IF NOT EXISTS wishes_client_day_idx ON wishes (client_id, created_at)')
  await pool.query('CREATE INDEX IF NOT EXISTS wish_helps_wish_idx ON wish_helps (wish_id, created_at)')
}

function presentHelp(row) {
  return {
    id: row.id,
    nickname: row.nickname,
    note: row.note,
    createdAt: new Date(row.created_at).toISOString(),
  }
}

function presentWish(row, helps) {
  return {
    id: row.id,
    nickname: row.nickname,
    text: row.body,
    category: row.category,
    status: row.status,
    createdAt: new Date(row.created_at).toISOString(),
    fulfilledAt: row.fulfilled_at ? new Date(row.fulfilled_at).toISOString() : null,
    thankYou: row.thank_you || '',
    plusCount: row.plus_count,
    plusedByMe: row.plused_by_me === true,
    mine: row.mine === true,
    helps: helps.map(presentHelp),
  }
}

async function helpsFor(pool, ids) {
  if (ids.length === 0) return new Map()
  const result = await pool.query(
    `SELECT id, wish_id, nickname, note, created_at
     FROM wish_helps
     WHERE hidden = FALSE AND wish_id = ANY($1::uuid[])
     ORDER BY created_at ASC, id ASC`,
    [ids],
  )
  const grouped = new Map()
  for (const row of result.rows) {
    const list = grouped.get(row.wish_id) ?? []
    list.push(row)
    grouped.set(row.wish_id, list)
  }
  return grouped
}

function statusClause(status) {
  if (status === 'fulfilled') return "w.status = 'fulfilled'"
  if (status === 'claimed') return "w.status = 'claimed'"
  if (status === 'all') return 'TRUE'
  return "w.status <> 'fulfilled'"
}

export async function listWishes(pool, url) {
  const cursor = url.searchParams.get('cursor')
  let createdAt = null
  let id = null
  if (cursor) {
    try {
      const raw = Buffer.from(cursor, 'base64url').toString('utf8')
      const split = raw.indexOf('|')
      createdAt = new Date(raw.slice(0, split))
      id = raw.slice(split + 1)
      if (split <= 0 || Number.isNaN(createdAt.getTime()) || !/^[0-9a-f-]{36}$/i.test(id)) {
        return { status: 400, body: { error: '翻页记号不对' } }
      }
    } catch {
      return { status: 400, body: { error: '翻页记号不对' } }
    }
  }
  const requested = url.searchParams.get('status') || 'open'
  if (!['open', 'claimed', 'fulfilled', 'all'].includes(requested)) {
    return { status: 400, body: { error: '这个状态没有' } }
  }
  const clientRaw = url.searchParams.get('clientId')
  let clientId = ''
  if (clientRaw) {
    const parsed = normalizeClientId(clientRaw)
    if (parsed.error) return { status: 400, body: { error: parsed.error } }
    clientId = parsed.text
  }
  const result = await pool.query(
    `SELECT w.id, w.nickname, w.body, w.category, w.status, w.created_at, w.fulfilled_at,
            w.thank_you, w.plus_count,
            (w.client_id = $3) AS mine,
            EXISTS (
              SELECT 1 FROM wish_pluses p WHERE p.wish_id = w.id AND p.client_id = $3
            ) AS plused_by_me
     FROM wishes w
     WHERE w.hidden = FALSE
       AND ${statusClause(requested)}
       AND ($1::timestamptz IS NULL OR (w.created_at, w.id) < ($1::timestamptz, $2::uuid))
     ORDER BY w.created_at DESC, w.id DESC
     LIMIT 21`,
    [createdAt, id, clientId],
  )
  const hasMore = result.rows.length > 20
  const page = hasMore ? result.rows.slice(0, 20) : result.rows
  const grouped = await helpsFor(pool, page.map((row) => row.id))
  const last = page.at(-1)
  return {
    status: 200,
    body: {
      wishes: page.map((row) => presentWish(row, grouped.get(row.id) ?? [])),
      nextCursor:
        hasMore && last
          ? Buffer.from(`${new Date(last.created_at).toISOString()}|${last.id}`).toString('base64url')
          : null,
    },
  }
}

async function quota(pool, table, clientId, ipHash, limit) {
  const result = await pool.query(
    `SELECT
       (SELECT count(*)::int FROM ${table} WHERE client_id = $1 AND created_at > now() - interval '1 day') AS by_client,
       (SELECT count(*)::int FROM ${table} WHERE ip_hash = $2 AND created_at > now() - interval '1 day') AS by_ip`,
    [clientId, ipHash],
  )
  const row = result.rows[0]
  return row.by_client >= limit || row.by_ip >= limit
}

export async function createWish(pool, body, ipHash) {
  const nickname = normalizeNickname(body.nickname)
  const text = normalizeWishText(body.text)
  const category = normalizeWishCategory(body.category)
  const clientId = normalizeClientId(body.clientId)
  const invalid = [nickname, text, category, clientId].find((item) => item.error)
  if (invalid) return { status: 400, body: { error: invalid.error } }
  if (await quota(pool, 'wishes', clientId.text, ipHash, WISH_LIMIT)) {
    return { status: 429, body: { error: '今天的心愿已经挂得够多了，明天再来' } }
  }
  const inserted = await pool.query(
    `INSERT INTO wishes (id, nickname, body, category, client_id, ip_hash)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING id, nickname, body, category, status, created_at, fulfilled_at, thank_you, plus_count,
               TRUE AS mine, FALSE AS plused_by_me`,
    [randomUUID(), nickname.text, text.text, category.text, clientId.text, ipHash],
  )
  return { status: 201, body: presentWish(inserted.rows[0], []) }
}

export async function helpWish(pool, id, body, ipHash) {
  const nickname = normalizeNickname(body.nickname)
  const note = normalizeWishNote(body.note)
  const clientId = normalizeClientId(body.clientId)
  const invalid = [nickname, note, clientId].find((item) => item.error)
  if (invalid) return { status: 400, body: { error: invalid.error } }
  const found = await pool.query('SELECT client_id, status, hidden FROM wishes WHERE id = $1', [id])
  if (found.rowCount === 0 || found.rows[0].hidden) {
    return { status: 404, body: { error: '这条心愿不在了' } }
  }
  if (found.rows[0].status === 'fulfilled') {
    return { status: 400, body: { error: '这个愿已经还了' } }
  }
  if (found.rows[0].client_id === clientId.text) {
    return { status: 400, body: { error: '这是你自己的愿，留给别人来接' } }
  }
  if (await quota(pool, 'wish_helps', clientId.text, ipHash, HELP_LIMIT)) {
    return { status: 429, body: { error: '今天帮得够多了，明天再来' } }
  }
  const inserted = await pool.query(
    `INSERT INTO wish_helps (id, wish_id, nickname, note, client_id, ip_hash)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING id, nickname, note, created_at`,
    [randomUUID(), id, nickname.text, note.text, clientId.text, ipHash],
  )
  const updated = await pool.query(
    `UPDATE wishes
     SET status = CASE WHEN status = 'open' THEN 'claimed' ELSE status END
     WHERE id = $1
     RETURNING status`,
    [id],
  )
  return {
    status: 201,
    body: { help: presentHelp(inserted.rows[0]), status: updated.rows[0].status },
  }
}

export async function fulfillWish(pool, id, body) {
  const clientId = normalizeClientId(body.clientId)
  if (clientId.error) return { status: 400, body: { error: clientId.error } }
  const thankYou = normalizeThankYou(body.thankYou)
  if (thankYou.error) return { status: 400, body: { error: thankYou.error } }
  const found = await pool.query('SELECT client_id, hidden FROM wishes WHERE id = $1', [id])
  if (found.rowCount === 0 || found.rows[0].hidden) {
    return { status: 404, body: { error: '这条心愿不在了' } }
  }
  if (found.rows[0].client_id !== clientId.text) {
    return { status: 403, body: { error: '只有挂愿的人可以还愿' } }
  }
  const updated = await pool.query(
    `UPDATE wishes
     SET status = 'fulfilled',
         thank_you = CASE WHEN $2 = '' THEN thank_you ELSE $2 END,
         fulfilled_at = COALESCE(fulfilled_at, now())
     WHERE id = $1
     RETURNING id, nickname, body, category, status, created_at, fulfilled_at, thank_you, plus_count,
               TRUE AS mine,
               EXISTS (
                 SELECT 1 FROM wish_pluses p WHERE p.wish_id = wishes.id AND p.client_id = $3
               ) AS plused_by_me`,
    [id, thankYou.text, clientId.text],
  )
  const grouped = await helpsFor(pool, [id])
  return { status: 200, body: presentWish(updated.rows[0], grouped.get(id) ?? []) }
}

export async function togglePlus(pool, id, body) {
  const clientId = normalizeClientId(body.clientId)
  if (clientId.error) return { status: 400, body: { error: clientId.error } }
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const found = await client.query('SELECT hidden FROM wishes WHERE id = $1', [id])
    if (found.rowCount === 0 || found.rows[0].hidden) {
      await client.query('ROLLBACK')
      return { status: 404, body: { error: '这条心愿不在了' } }
    }
    const removed = await client.query('DELETE FROM wish_pluses WHERE wish_id = $1 AND client_id = $2', [
      id,
      clientId.text,
    ])
    const plused = removed.rowCount === 0
    if (plused) {
      await client.query('INSERT INTO wish_pluses (wish_id, client_id) VALUES ($1, $2)', [id, clientId.text])
      await client.query('UPDATE wishes SET plus_count = plus_count + 1 WHERE id = $1', [id])
    } else {
      await client.query('UPDATE wishes SET plus_count = GREATEST(plus_count - 1, 0) WHERE id = $1', [id])
    }
    const updated = await client.query('SELECT plus_count FROM wishes WHERE id = $1', [id])
    await client.query('COMMIT')
    return { status: 200, body: { plusCount: updated.rows[0].plus_count, plusedByMe: plused } }
  } catch (error) {
    await client.query('ROLLBACK')
    throw error
  } finally {
    client.release()
  }
}

export async function reportWish(pool, id, body) {
  const clientId = normalizeClientId(body.clientId)
  if (clientId.error) return { status: 400, body: { error: clientId.error } }
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const found = await client.query('SELECT hidden FROM wishes WHERE id = $1', [id])
    if (found.rowCount === 0) {
      await client.query('ROLLBACK')
      return { status: 404, body: { error: '这条心愿不在了' } }
    }
    const inserted = await client.query(
      'INSERT INTO wish_reports (wish_id, client_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
      [id, clientId.text],
    )
    let hidden = found.rows[0].hidden
    if (inserted.rowCount > 0) {
      const updated = await client.query(
        `UPDATE wishes
         SET report_count = report_count + 1,
             hidden = hidden OR (report_count + 1) >= 3
         WHERE id = $1
         RETURNING hidden`,
        [id],
      )
      hidden = updated.rows[0].hidden
    }
    await client.query('COMMIT')
    return { status: 200, body: { ok: true, hidden } }
  } catch (error) {
    await client.query('ROLLBACK')
    throw error
  } finally {
    client.release()
  }
}
