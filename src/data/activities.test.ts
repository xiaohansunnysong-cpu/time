import { describe, expect, it } from 'vitest'
import { THEME_IDS } from '../types'
import { activities, activitiesByTheme } from './index'

const TEMPLATE_MARK = /[{}]|TODO|某某|xxx|___|【|】/

describe('activity bank', () => {
  it('holds 300+ unique activities and at least 60 in every theme', () => {
    expect(activities.length).toBeGreaterThanOrEqual(300)
    for (const theme of THEME_IDS) {
      expect(activitiesByTheme[theme].length).toBeGreaterThanOrEqual(60)
    }

    const ids = activities.map((item) => item.id)
    const titles = activities.map((item) => item.title)
    expect(new Set(ids).size).toBe(activities.length)
    expect(new Set(titles).size).toBe(activities.length)
  })

  it('keeps every activity concrete, filled in, and free of template scraps', () => {
    const problems: string[] = []

    for (const theme of THEME_IDS) {
      for (const item of activitiesByTheme[theme]) {
        const titleLength = [...item.title].length
        if (item.theme !== theme) problems.push(`${item.id} theme`)
        if (!item.id.trim() || !item.tag.trim() || !item.title.trim() || !item.task.trim() || !item.twist.trim()) {
          problems.push(`${item.id} empty`)
        }
        if (titleLength < 4 || titleLength > 12) problems.push(`${item.id} title ${item.title} (${titleLength})`)
        if ([...item.tag].length > 8) problems.push(`${item.id} tag ${item.tag}`)
        if ([...item.task.trim()].length < 24) problems.push(`${item.id} task short`)
        if ([...item.twist.trim()].length < 8) problems.push(`${item.id} twist short`)
        if (TEMPLATE_MARK.test(`${item.title}${item.tag}${item.task}${item.twist}`)) {
          problems.push(`${item.id} template`)
        }
      }
    }

    expect(problems).toEqual([])
  })
})
