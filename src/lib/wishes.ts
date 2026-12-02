const FALLBACK = 'https://time-blind-box-api.onrender.com'

export const API_BASE = (import.meta.env.VITE_API_URL || FALLBACK).replace(/\/$/, '')

export const WISH_CATEGORIES = ['小忙', '陪伴', '技能', '小物', '其他'] as const
export type WishCategory = (typeof WISH_CATEGORIES)[number]
export type WishStatus = 'open' | 'claimed' | 'fulfilled'

export type WishHelp = {
  id: string
  nickname: string
  note: string
  createdAt: string
}

export type Wish = {
  id: string
  nickname: string
  text: string
  category: WishCategory
  status: WishStatus
  createdAt: string
  fulfilledAt: string | null
  thankYou: string
  plusCount: number
  plusedByMe: boolean
  mine: boolean
  helps: WishHelp[]
}

export type WishPage = {
  wishes: Wish[]
  nextCursor: string | null
}

async function readError(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as { error?: string }
    if (body.error) return body.error
  } catch {
    /* the cold API sometimes returns an empty body */
  }
  return '香火还没点着，稍后再试'
}

export async function fetchWishes(
  cursor: string | null,
  clientId: string,
  status: 'open' | 'fulfilled',
  signal?: AbortSignal,
): Promise<WishPage> {
  const url = new URL(`${API_BASE}/api/wishes`)
  url.searchParams.set('status', status)
  if (cursor) url.searchParams.set('cursor', cursor)
  if (clientId) url.searchParams.set('clientId', clientId)
  const response = await fetch(url, { signal })
  if (!response.ok) throw new Error(await readError(response))
  return (await response.json()) as WishPage
}

async function postJson<T>(path: string, body: unknown): Promise<{ ok: true; body: T } | { ok: false; error: string }> {
  try {
    const response = await fetch(`${API_BASE}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(60_000),
    })
    if (!response.ok) return { ok: false, error: await readError(response) }
    return { ok: true, body: (await response.json()) as T }
  } catch {
    return { ok: false, error: '心愿墙暂时没应声，稍后再挂' }
  }
}

export function createWish(input: { nickname: string; text: string; category: WishCategory; clientId: string }) {
  return postJson<Wish>('/api/wishes', input)
}

export function helpWish(id: string, input: { nickname: string; note: string; clientId: string }) {
  return postJson<{ help: WishHelp; status: WishStatus }>(`/api/wishes/${id}/help`, input)
}

export function fulfillWish(id: string, input: { clientId: string; thankYou: string }) {
  return postJson<Wish>(`/api/wishes/${id}/fulfill`, input)
}

export function toggleWishPlus(id: string, clientId: string) {
  return postJson<{ plusCount: number; plusedByMe: boolean }>(`/api/wishes/${id}/plus`, { clientId })
}

export function reportWish(id: string, clientId: string) {
  return postJson<{ hidden: boolean }>(`/api/wishes/${id}/report`, { clientId })
}

export function formatRelative(then: number, now: number): string {
  const minutes = Math.floor(Math.max(0, now - then) / 60000)
  if (minutes < 1) return '刚刚'
  if (minutes < 60) return `${minutes}分钟前`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}小时前`
  const days = Math.floor(hours / 24)
  if (days === 1) return '昨天'
  if (days < 30) return `${days}天前`
  const date = new Date(then)
  return `${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日`
}
