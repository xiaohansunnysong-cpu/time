import type { Activity } from '../types'

export type DrawResult = {
  activity: Activity
  drawnIds: string[]
  reshuffled: boolean
}

export function drawActivity(
  pool: readonly Activity[],
  drawnIds: readonly string[],
  rng: () => number = Math.random,
): DrawResult {
  if (pool.length === 0) {
    throw new Error('这个主题的活动池是空的')
  }

  const seen = new Set(drawnIds)
  let remaining = pool.filter((item) => !seen.has(item.id))
  let reshuffled = false

  if (remaining.length === 0) {
    reshuffled = true
    const lastId = drawnIds[drawnIds.length - 1]
    const withoutLast = pool.filter((item) => item.id !== lastId)
    remaining = withoutLast.length > 0 ? withoutLast : [...pool]
  }

  const rawIndex = Math.floor(rng() * remaining.length)
  const index = Math.min(remaining.length - 1, Math.max(0, rawIndex))
  const activity = remaining[index]
  if (!activity) {
    throw new Error('没能抽到活动')
  }

  const known = new Set(pool.map((item) => item.id))
  const nextDrawn = reshuffled
    ? [activity.id]
    : [...drawnIds.filter((id) => known.has(id) && id !== activity.id), activity.id]

  return { activity, drawnIds: nextDrawn, reshuffled }
}

export function remainingCount(pool: readonly Activity[], drawnIds: readonly string[]): number {
  const seen = new Set(drawnIds)
  return pool.filter((item) => !seen.has(item.id)).length
}
