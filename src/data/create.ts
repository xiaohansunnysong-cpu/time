import type { Activity, ThemeId } from '../types'

export function activity(
  theme: ThemeId,
  id: string,
  tag: string,
  title: string,
  task: string,
  twist: string,
): Activity {
  return { id, theme, tag, title, task, twist }
}
