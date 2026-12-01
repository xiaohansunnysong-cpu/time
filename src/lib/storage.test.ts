import { describe, expect, it } from 'vitest'
import type { CollectionEntry } from '../types'
import {
  STORAGE_KEY,
  bumpDaily,
  defaultState,
  loadState,
  saveState,
  trimNote,
  visibleDailyCount,
  type StorageLike,
} from './storage'

function memoryStorage(): StorageLike {
  const map = new Map<string, string>()
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value)
    },
  }
}

const entry: CollectionEntry = {
  entryId: 'entry-1',
  activityId: 'so-01',
  theme: 'solo',
  tag: '感官漫步',
  title: '下一条街的风',
  task: '走到下一条街，记住风先摸到哪里。',
  twist: '给这阵风起一个只用一次的名字。',
  note: '风先碰到了手腕。',
  acceptedAt: 1_767_225_600_000,
}

describe('storage', () => {
  it('round-trips drawn ids, collection, and the daily counter', () => {
    const storage = memoryStorage()
    const today = '2026-12-01'
    const state = defaultState(today)
    state.theme = 'solo'
    state.sound = false
    state.drawn.solo = ['so-01', 'so-02']
    state.collection = [entry]
    state.daily = { date: today, count: 3 }

    saveState(storage, state)
    const loaded = loadState(storage, today)

    expect(loaded).toEqual(state)
    expect(loaded.sound).toBe(false)
    expect(visibleDailyCount(loaded.daily, today)).toBe(3)
    expect(visibleDailyCount(loaded.daily, '2026-12-02')).toBe(0)
    expect(bumpDaily(loaded.daily, '2026-12-02')).toEqual({ date: '2026-12-02', count: 1 })
    expect(bumpDaily(loaded.daily, today)).toEqual({ date: today, count: 4 })
  })

  it('drops corrupt records and keeps sound off by default', () => {
    const storage = memoryStorage()
    expect(loadState(storage, '2026-12-01').sound).toBe(false)

    storage.setItem(STORAGE_KEY, '{not json')
    expect(loadState(storage, '2026-12-01').collection).toEqual([])

    storage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        drawn: { qinzi: [1, 'qz-01', '', null], friends: 'nope' },
        collection: [entry, { title: '缺字段' }, null],
        sound: 'yes',
        theme: 'party-time',
        daily: { date: '2026-11-02', count: 4.8 },
      }),
    )

    const loaded = loadState(storage, '2026-12-01')
    expect(loaded.drawn.qinzi).toEqual(['qz-01'])
    expect(loaded.drawn.friends).toEqual([])
    expect(loaded.collection).toEqual([entry])
    expect(loaded.sound).toBe(false)
    expect(loaded.theme).toBe('qinzi')
    expect(loaded.daily).toEqual({ date: '2026-11-02', count: 4 })
    expect(trimNote('  今晚\n他笑到蹲下去   ')).toBe('今晚 他笑到蹲下去')
    expect([...trimNote('字'.repeat(120))].length).toBe(80)
  })
})
