import type { ThemeId } from '../types'

type Props = {
  theme: ThemeId
  className?: string
}

export function ThemeMark({ theme, className }: Props) {
  const common = {
    viewBox: '0 0 48 48',
    className,
    'aria-hidden': true as const,
  }

  if (theme === 'qinzi') {
    return (
      <svg {...common}>
        <path
          fill="currentColor"
          d="M24 4.5 27.2 15H38l-8.7 6.4 3.3 10.4L24 25.6 15.4 31.8l3.3-10.4L10 15h10.8L24 4.5Z"
        />
        <circle cx="12" cy="36" r="1.6" fill="currentColor" />
        <circle cx="24" cy="40" r="1.4" fill="currentColor" />
        <circle cx="36" cy="35" r="1.5" fill="currentColor" />
      </svg>
    )
  }

  if (theme === 'friends') {
    return (
      <svg {...common}>
        <path fill="currentColor" d="M8 34V22l6-8 5 6 4-10 7 12h10v12H8Z" />
        <circle cx="34" cy="12" r="3" fill="currentColor" />
        <path fill="none" stroke="currentColor" strokeWidth="2" d="M14 34v4M24 34v6M33 34v4" />
      </svg>
    )
  }

  if (theme === 'family') {
    return (
      <svg {...common}>
        <path
          fill="currentColor"
          d="M24 8c2 6 2 8 0 12 6-2 10 1 10 6 0 6-4.4 10-10 10S14 32 14 26c0-5 4-8 10-6 2-4 2-6 0-12Z"
        />
        <path fill="currentColor" d="M18 38h12v3H18z" opacity="0.85" />
      </svg>
    )
  }

  if (theme === 'party') {
    return (
      <svg {...common}>
        <path fill="currentColor" d="M23 40 26 18l3 22h-6Z" />
        <circle cx="24" cy="14" r="3" fill="currentColor" />
        <path
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          d="M16 16c2 2 2 3 0 5M32 16c-2 2-2 3 0 5M12 24h6M30 24h6M18 8l2 4M30 8l-2 4"
        />
      </svg>
    )
  }

  return (
    <svg {...common}>
      <path fill="currentColor" d="M28 8a14 14 0 1 0 8 22 11 11 0 0 1-8-22Z" />
      <circle cx="16" cy="14" r="1.3" fill="currentColor" />
      <circle cx="38" cy="12" r="1.1" fill="currentColor" />
    </svg>
  )
}
