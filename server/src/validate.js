const PROFANITY = [
  '傻逼',
  '傻b',
  '煞笔',
  '妈的',
  '他妈',
  '操你',
  '肏你',
  '滚蛋',
  '去死',
  '色情',
  '裸体',
  'fuck',
  'shit',
  'bitch',
  'asshole',
  'nigger',
  'slut',
  'cunt',
]

const URL_RE = /https?:\/\/|www\./i
const DOMAIN_RE =
  /(?:^|[^\p{L}\p{N}])(?:[a-z0-9-]+\.)+(?:com|cn|net|org|io|me|co|xyz|app)(?:[^\p{L}\p{N}]|$)/iu
const EMAIL_RE = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i
const PHONE_RE = /(?:\+?\d[\d\s-]{7,}\d)|(?:1[3-9]\d{9})/
const ADDRESS_RE =
  /(?:\d+\s*(?:号楼|号|栋|幢|单元|室))|(?:[路街巷弄]\s*\d)|(?:\d+\s*[路街巷])|(?:小区|公寓|大厦).{0,8}\d/

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

export const WISH_CATEGORIES = ['小忙', '陪伴', '技能', '小物', '其他']

export function rejectPrivateContact(text) {
  if (
    PHONE_RE.test(text) ||
    EMAIL_RE.test(text) ||
    URL_RE.test(text) ||
    DOMAIN_RE.test(text) ||
    ADDRESS_RE.test(text)
  ) {
    return { error: '这里不留电话、邮箱、链接或地址' }
  }
  return null
}

export function normalizeText(value, { min, max }) {
  if (typeof value !== 'string') return { error: '格式不对' }
  const text = value.replace(/\s+/g, ' ').trim()
  const length = Array.from(text).length
  if (length < min) return { error: min === 1 ? '还空着' : '太短了' }
  if (URL_RE.test(text) || DOMAIN_RE.test(text)) return { error: '不能带链接' }
  const lower = text.toLowerCase()
  if (PROFANITY.some((word) => lower.includes(word))) return { error: '这句话不适合挂出来' }
  if (length > max) return { error: '太长了' }
  return { text }
}

function normalizeWishField(value, { min, max }) {
  const parsed = normalizeText(value, { min, max })
  if (parsed.error === '不能带链接') return { error: '这里不留电话、邮箱、链接或地址' }
  if (parsed.error) return parsed
  const contact = rejectPrivateContact(parsed.text)
  if (contact) return contact
  return parsed
}

export function normalizeNickname(value) {
  const parsed = normalizeText(value, { min: 1, max: 16 })
  if (parsed.error) return parsed
  const contact = rejectPrivateContact(parsed.text)
  if (contact) return contact
  return parsed
}

export function normalizeWishText(value) {
  return normalizeWishField(value, { min: 1, max: 120 })
}

export function normalizeWishNote(value) {
  return normalizeWishField(value, { min: 1, max: 100 })
}

export function normalizeThankYou(value) {
  if (value == null || String(value).trim() === '') return { text: '' }
  return normalizeWishField(value, { min: 1, max: 80 })
}

export function normalizeWishCategory(value) {
  if (value == null || value === '') return { text: '其他' }
  if (!WISH_CATEGORIES.includes(value)) return { error: '这个分类没有' }
  return { text: value }
}

export function normalizeClientId(value) {
  if (typeof value !== 'string' || !UUID_RE.test(value)) return { error: '缺少访客记号' }
  return { text: value.toLowerCase() }
}

export function allowedOrigin(origin) {
  if (!origin) return true
  if (origin === 'https://time-blind-box.onrender.com' || origin === 'https://shijian-manghe.onrender.com') {
    return true
  }
  try {
    const url = new URL(origin)
    const local = url.hostname === 'localhost' || url.hostname === '127.0.0.1'
    return local && (url.protocol === 'http:' || url.protocol === 'https:')
  } catch {
    return false
  }
}
