import type { CSSProperties } from 'react'
import { THEME_LIST, type ThemeMeta } from '../themes'
import type { ThemeId } from '../types'
import { ThemeMark } from './ThemeMark'

type Props = {
  active: ThemeId
  onSelect: (theme: ThemeId) => void
}

export function ThemeSwitcher({ active, onSelect }: Props) {
  return (
    <div id="themes" className="themes" role="radiogroup" aria-label="选择身边是谁">
      {THEME_LIST.map((theme) => (
        <ThemePill key={theme.id} theme={theme} active={theme.id === active} onSelect={onSelect} />
      ))}
    </div>
  )
}

function ThemePill({
  theme,
  active,
  onSelect,
}: {
  theme: ThemeMeta
  active: boolean
  onSelect: (theme: ThemeId) => void
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={active}
      className={`theme-pill ${active ? 'is-active' : ''}`}
      data-testid={`theme-${theme.id}`}
      style={{ '--swatch': theme.swatch } as CSSProperties}
      onClick={() => onSelect(theme.id)}
    >
      <span className="theme-mark">
        <ThemeMark theme={theme.id} />
      </span>
      <span className="theme-copy">
        <strong>{theme.name}</strong>
        <small>{theme.epithet}</small>
      </span>
    </button>
  )
}
