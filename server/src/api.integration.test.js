import assert from 'node:assert/strict'
import test from 'node:test'

import { Pool } from 'pg'

import { createApp, migrate, poolConfig } from './app.js'

const databaseUrl = process.env.DATABASE_URL
const owner = 'a1111111-1111-4111-8111-111111111111'
const helper = 'a2222222-2222-4222-8222-222222222222'
const stranger = 'a3333333-3333-4333-8333-333333333333'
const reporterB = 'a4444444-4444-4444-8444-444444444444'
const reporterC = 'a5555555-5555-4555-8555-555555555555'

async function request(base, path, options = {}) {
  const response = await fetch(`${base}${path}`, {
    method: options.method ?? 'GET',
    headers: {
      Origin: 'http://127.0.0.1:4178',
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
  })
  const text = await response.text()
  return { status: response.status, body: text ? JSON.parse(text) : null, headers: response.headers }
}

test('wish wall', { skip: databaseUrl ? false : 'DATABASE_URL not set' }, async () => {
  const pool = new Pool(poolConfig(databaseUrl))
  await migrate(pool)
  const people = [owner, helper, stranger, reporterB, reporterC]
  const clearWishes = () => pool.query('DELETE FROM wishes WHERE client_id = ANY($1::text[])', [people])
  await clearWishes()
  const server = createApp(pool)
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  const base = `http://127.0.0.1:${server.address().port}`
  try {
    const health = await request(base, '/api/health')
    assert.equal(health.status, 200)
    assert.equal(health.body.ok, true)
    assert.equal(health.headers.get('access-control-allow-origin'), 'http://127.0.0.1:4178')

    const created = await request(base, '/api/wishes', {
      method: 'POST',
      body: {
        nickname: ' 路过的云 ',
        text: '想有人在公园陪我走十分钟',
        category: '陪伴',
        clientId: owner,
      },
    })
    assert.equal(created.status, 201)
    assert.equal(created.body.status, 'open')
    assert.equal(created.body.category, '陪伴')
    assert.equal(created.body.mine, true)
    const id = created.body.id

    for (const text of ['电话13800138000', '写到 me@example.com', '看 https://example.com', '我住幸福路18号']) {
      const rejected = await request(base, '/api/wishes', {
        method: 'POST',
        body: { nickname: '云', text, clientId: owner },
      })
      assert.equal(rejected.status, 400)
    }

    const ownHelp = await request(base, `/api/wishes/${id}/help`, {
      method: 'POST',
      body: { nickname: '路过的云', note: '我自己来', clientId: owner },
    })
    assert.equal(ownHelp.status, 400)

    const helped = await request(base, `/api/wishes/${id}/help`, {
      method: 'POST',
      body: { nickname: '接愿的人', note: '明天下午我可以在公园等你', clientId: helper },
    })
    assert.equal(helped.status, 201)
    assert.equal(helped.body.status, 'claimed')

    const claimed = await request(base, `/api/wishes?status=open&clientId=${helper}`)
    const listed = claimed.body.wishes.find((wish) => wish.id === id)
    assert.equal(listed.status, 'claimed')
    assert.equal(listed.helps.length, 1)
    assert.equal(listed.helps[0].note, '明天下午我可以在公园等你')

    const forbidden = await request(base, `/api/wishes/${id}/fulfill`, {
      method: 'POST',
      body: { clientId: stranger, thankYou: '谢谢' },
    })
    assert.equal(forbidden.status, 403)

    const fulfilled = await request(base, `/api/wishes/${id}/fulfill`, {
      method: 'POST',
      body: { clientId: owner, thankYou: '谢谢你陪我走完了' },
    })
    assert.equal(fulfilled.status, 200)
    assert.equal(fulfilled.body.status, 'fulfilled')
    assert.equal(fulfilled.body.thankYou, '谢谢你陪我走完了')

    const late = await request(base, `/api/wishes/${id}/help`, {
      method: 'POST',
      body: { nickname: '晚了', note: '我也想帮', clientId: stranger },
    })
    assert.equal(late.status, 400)

    const open = await request(base, '/api/wishes?status=open')
    assert.equal(open.body.wishes.some((wish) => wish.id === id), false)
    const done = await request(base, '/api/wishes?status=fulfilled')
    assert.equal(done.body.wishes.some((wish) => wish.id === id), true)

    const plus = await request(base, `/api/wishes/${id}/plus`, {
      method: 'POST',
      body: { clientId: helper },
    })
    assert.equal(plus.body.plusedByMe, true)
    assert.equal(plus.body.plusCount, 1)
    const unplus = await request(base, `/api/wishes/${id}/plus`, {
      method: 'POST',
      body: { clientId: helper },
    })
    assert.equal(unplus.body.plusedByMe, false)
    assert.equal(unplus.body.plusCount, 0)

    for (const clientId of [helper, stranger, reporterB]) {
      const report = await request(base, `/api/wishes/${id}/report`, {
        method: 'POST',
        body: { clientId },
      })
      assert.equal(report.status, 200)
    }
    const hidden = await request(base, '/api/wishes?status=fulfilled')
    assert.equal(hidden.body.wishes.some((wish) => wish.id === id), false)

    await clearWishes()
    for (let index = 0; index < 3; index += 1) {
      const ok = await request(base, '/api/wishes', {
        method: 'POST',
        body: { nickname: '限额', text: `第${index}个小愿望，想有人提醒我喝水`, clientId: reporterC },
      })
      assert.equal(ok.status, 201)
    }
    const limited = await request(base, '/api/wishes', {
      method: 'POST',
      body: { nickname: '限额', text: '第四个不该挂上', clientId: reporterC },
    })
    assert.equal(limited.status, 429)

    await clearWishes()
    const noteWish = await request(base, '/api/wishes', {
      method: 'POST',
      body: { nickname: '限额', text: '想有人帮我看看窗边的植物', clientId: owner },
    })
    assert.equal(noteWish.status, 201)
    for (let index = 0; index < 20; index += 1) {
      const ok = await request(base, `/api/wishes/${noteWish.body.id}/help`, {
        method: 'POST',
        body: { nickname: '帮手', note: `第${index}句我可以浇一点水`, clientId: helper },
      })
      assert.equal(ok.status, 201)
    }
    const tooMany = await request(base, `/api/wishes/${noteWish.body.id}/help`, {
      method: 'POST',
      body: { nickname: '帮手', note: '第二十一条不该挂上', clientId: helper },
    })
    assert.equal(tooMany.status, 429)
  } finally {
    await new Promise((resolve) => server.close(resolve))
    await clearWishes()
    await pool.end()
  }
})
