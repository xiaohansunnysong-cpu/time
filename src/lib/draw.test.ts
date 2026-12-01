import { describe, expect, it } from 'vitest'
import { activitiesByTheme } from '../data'
import { drawActivity, remainingCount } from './draw'

describe('drawActivity', () => {
  it('never repeats a theme until every activity has been drawn', () => {
    const pool = activitiesByTheme.friends
    let drawn: string[] = []
    const seen: string[] = []

    for (let index = 0; index < pool.length; index += 1) {
      const result = drawActivity(pool, drawn, () => 0)
      expect(result.reshuffled).toBe(false)
      expect(seen).not.toContain(result.activity.id)
      seen.push(result.activity.id)
      drawn = result.drawnIds
      expect(remainingCount(pool, drawn)).toBe(pool.length - seen.length)
    }

    expect(new Set(seen).size).toBe(pool.length)
    expect(remainingCount(pool, drawn)).toBe(0)

    const reshuffled = drawActivity(pool, drawn, () => 0)
    expect(reshuffled.reshuffled).toBe(true)
    expect(reshuffled.drawnIds).toEqual([reshuffled.activity.id])
    expect(reshuffled.activity.id).not.toBe(seen[seen.length - 1])
    expect(remainingCount(pool, reshuffled.drawnIds)).toBe(pool.length - 1)
  })

  it('ignores stale ids and can target the end of the remaining pool', () => {
    const pool = activitiesByTheme.solo.slice(0, 4)
    const result = drawActivity(pool, ['missing', pool[0]!.id], () => 0.999)
    expect(result.activity.id).toBe(pool[3]!.id)
    expect(result.drawnIds).toEqual([pool[0]!.id, pool[3]!.id])
    expect(result.reshuffled).toBe(false)
  })
})
