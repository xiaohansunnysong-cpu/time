import assert from 'node:assert/strict'
import test from 'node:test'

import {
  allowedOrigin,
  normalizeClientId,
  normalizeNickname,
  normalizeThankYou,
  normalizeWishCategory,
  normalizeWishNote,
  normalizeWishText,
} from './validate.js'

test('wishes refuse contact details and keep categories small', () => {
  assert.equal(normalizeWishText('想有人陪我在公园走十分钟').text, '想有人陪我在公园走十分钟')
  assert.equal(normalizeWishText('电话13800138000').error, '这里不留电话、邮箱、链接或地址')
  assert.equal(normalizeWishText('写到 me@example.com').error, '这里不留电话、邮箱、链接或地址')
  assert.equal(normalizeWishText('看 https://example.com').error, '这里不留电话、邮箱、链接或地址')
  assert.equal(normalizeWishText('我住幸福路18号').error, '这里不留电话、邮箱、链接或地址')
  assert.equal(normalizeWishText('3栋201室有一盆花').error, '这里不留电话、邮箱、链接或地址')
  assert.equal(normalizeWishText('路灯下的长椅很好').text, '路灯下的长椅很好')
  assert.equal(normalizeWishText('你这个傻逼').error, '这句话不适合挂出来')
  assert.equal(normalizeWishText('愿'.repeat(121)).error, '太长了')
  assert.equal(normalizeWishNote('我可以帮你看一看').text, '我可以帮你看一看')
  assert.equal(normalizeWishNote('好'.repeat(101)).error, '太长了')
  assert.equal(normalizeThankYou('').text, '')
  assert.equal(normalizeThankYou('谢谢你在公园陪我走了十分钟').text, '谢谢你在公园陪我走了十分钟')
  assert.equal(normalizeWishCategory(undefined).text, '其他')
  assert.equal(normalizeWishCategory('陪伴').text, '陪伴')
  assert.equal(normalizeWishCategory('发财').error, '这个分类没有')
  assert.equal(normalizeNickname('  树下的人 ').text, '树下的人')
  assert.equal(normalizeNickname('13800138000').error, '这里不留电话、邮箱、链接或地址')
})

test('client id must be a uuid and cors stays narrow', () => {
  assert.equal(
    normalizeClientId('a1111111-1111-4111-8111-111111111111').text,
    'a1111111-1111-4111-8111-111111111111',
  )
  assert.ok(normalizeClientId('nope').error)
  assert.equal(allowedOrigin(undefined), true)
  assert.equal(allowedOrigin('https://time-blind-box.onrender.com'), true)
  assert.equal(allowedOrigin('https://shijian-manghe.onrender.com'), true)
  assert.equal(allowedOrigin('http://127.0.0.1:4178'), true)
  assert.equal(allowedOrigin('https://evil.example'), false)
})
