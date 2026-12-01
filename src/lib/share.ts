import type { Activity } from '../types'

export function formatShare(themeName: string, activity: Activity): string {
  return [
    `【时间盲盒 · ${themeName}】`,
    activity.title,
    activity.task,
    `彩蛋：${activity.twist}`,
    '——让生活跳出原有的轨迹',
  ].join('\n')
}

export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text)
      return true
    }
  } catch {
    // Fall through to the legacy path.
  }

  try {
    const area = document.createElement('textarea')
    area.value = text
    area.setAttribute('readonly', '')
    area.style.position = 'fixed'
    area.style.left = '-9999px'
    document.body.appendChild(area)
    area.select()
    const ok = document.execCommand('copy')
    document.body.removeChild(area)
    return ok
  } catch {
    return false
  }
}
