export const THEME_IDS = ['qinzi', 'friends', 'family', 'party', 'solo'] as const

export type ThemeId = (typeof THEME_IDS)[number]

export type Activity = {
  id: string
  theme: ThemeId
  tag: string
  title: string
  task: string
  twist: string
}

export type CollectionEntry = {
  entryId: string
  activityId: string
  theme: ThemeId
  tag: string
  title: string
  task: string
  twist: string
  note: string
  acceptedAt: number
}
