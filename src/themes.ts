import type { ThemeId } from './types'

export type ThemeMeta = {
  id: ThemeId
  name: string
  epithet: string
  blurb: string
  seal: string
  themeColor: string
  swatch: string
}

export const THEMES: Record<ThemeId, ThemeMeta> = {
  qinzi: {
    id: 'qinzi',
    name: '亲子',
    epithet: '星光故事',
    blurb: '把客厅、枕头和晚饭前的十分钟，变成一小段只属于你们的冒险。',
    seal: '星',
    themeColor: '#1a2744',
    swatch: '#ffc46b',
  },
  friends: {
    id: 'friends',
    name: '朋友',
    epithet: '城市微光',
    blurb: '不用计划行程。走到下一盏灯，就把普通的路走成一次微探险。',
    seal: '城',
    themeColor: '#241028',
    swatch: '#ff5d73',
  },
  family: {
    id: 'family',
    name: '家人',
    epithet: '炉边',
    blurb: '饭桌、旧事和一句具体的谢谢，够把今晚轻轻拐一个弯。',
    seal: '暖',
    themeColor: '#2a1810',
    swatch: '#e8a05a',
  },
  party: {
    id: 'party',
    name: '聚会',
    epithet: '夜宴',
    blurb: '四个人到十二个人刚刚好。热闹可以很聪明，不必尴尬。',
    seal: '焰',
    themeColor: '#1a0a10',
    swatch: '#e8c872',
  },
  solo: {
    id: 'solo',
    name: '独处',
    epithet: '月色',
    blurb: '一个人走路、坐窗边、把小事看清楚，也能留下一段情节。',
    seal: '月',
    themeColor: '#0c1424',
    swatch: '#9fd8c8',
  },
}

export const THEME_LIST = Object.values(THEMES)
