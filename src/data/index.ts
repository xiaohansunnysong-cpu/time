import type { Activity, ThemeId } from '../types'
import { familyActivities } from './family'
import { friendsActivities } from './friends'
import { partyActivities } from './party'
import { qinziActivities } from './qinzi'
import { soloActivities } from './solo'

export const activitiesByTheme: Record<ThemeId, Activity[]> = {
  qinzi: qinziActivities,
  friends: friendsActivities,
  family: familyActivities,
  party: partyActivities,
  solo: soloActivities,
}

export const activities: Activity[] = [
  ...qinziActivities,
  ...friendsActivities,
  ...familyActivities,
  ...partyActivities,
  ...soloActivities,
]
