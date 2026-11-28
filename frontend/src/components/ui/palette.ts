import type { ApplicationStatus } from '../../types/application'

/**
 * Single source of truth for CareerLedger colour choices ("ledger paper").
 *
 * Change values here to reskin the application. Components reference semantic
 * Chakra tokens such as `brand.solid`, `bg.panel`, `fg.muted` or `status.offer.fg`
 * instead of importing these raw values.
 */
export const palette = {
  brand: {
    50: '#f0f6f2',
    100: '#e2ede5',
    200: '#c4dccb',
    300: '#98c4a9',
    400: '#6aa788',
    500: '#438b6b',
    600: '#2d7255',
    700: '#1d5640',
    800: '#123a2b',
    900: '#0c2a20',
    950: '#071a14',
  },
  light: {
    background: '#f5f3ec',
    backgroundSubtle: '#f5f3ec',
    backgroundMuted: '#ebe7dc',
    backgroundEmphasized: '#ddd8ca',
    panel: '#fffefa',
    elevated: '#fffefa',
    text: '#1b1d18',
    textMuted: '#545849',
    textSubtle: '#696c60',
    border: '#dcd6c8',
    borderMuted: '#ebe7dc',
    borderEmphasized: '#8f8878',
  },
  dark: {
    background: '#121410',
    backgroundSubtle: '#121410',
    backgroundMuted: '#23261f',
    backgroundEmphasized: '#2e3229',
    panel: '#1a1c17',
    elevated: '#1a1c17',
    text: '#ecebe3',
    textMuted: '#b7b9ab',
    textSubtle: '#9a9d8f',
    border: '#30342b',
    borderMuted: '#23261f',
    borderEmphasized: '#6b7062',
  },
  ledger: {
    light: '#1d5640',
    dark: '#8fcfae',
    onLight: '#ffffff',
    onDark: '#0d2219',
    tintLight: '#e2ede5',
    tintDark: '#1f2a23',
  },
  marker: { light: '#e9b949', dark: '#e0b44a' },
  danger: { light: '#a8342a', dark: '#f08a7e' },
  alpha: {
    brandSubtleDark: 'rgba(143, 207, 174, 0.12)',
    brandMutedDark: 'rgba(143, 207, 174, 0.2)',
    brandEmphasizedDark: 'rgba(143, 207, 174, 0.3)',
    cardShadow: 'rgba(27, 29, 24, 0.06)',
  },
} as const

/** Status pairs: text colour on a tinted fill. Each pair holds 4.5:1 in its theme. */
export const statusTokens: Record<ApplicationStatus, { fg: { light: string; dark: string }; bg: { light: string; dark: string } }> = {
  SAVED: { fg: { light: '#545849', dark: '#c4c6b9' }, bg: { light: '#e6e2d6', dark: '#2a2d25' } },
  APPLIED: { fg: { light: '#24548f', dark: '#a9c6f0' }, bg: { light: '#dde7f4', dark: '#1c2c44' } },
  SCREENING: { fg: { light: '#17616c', dark: '#95d3db' }, bg: { light: '#d8ebed', dark: '#13333a' } },
  ASSESSMENT: { fg: { light: '#5b3f8c', dark: '#c9b6ec' }, bg: { light: '#e8e1f3', dark: '#2c2240' } },
  INTERVIEW: { fg: { light: '#7d5200', dark: '#f0c66e' }, bg: { light: '#f8e7c2', dark: '#3a2c0c' } },
  OFFER: { fg: { light: '#1f6b3a', dark: '#9fd8ad' }, bg: { light: '#d8eedc', dark: '#163322' } },
  REJECTED: { fg: { light: '#9e2f25', dark: '#f2a39a' }, bg: { light: '#f6dedb', dark: '#3d1b17' } },
  WITHDRAWN: { fg: { light: '#696c60', dark: '#9a9d8f' }, bg: { light: 'transparent', dark: 'transparent' } },
}

/** Token name for each status, resolved by `StatusBadge` through the theme. */
export const applicationStatusTokens: Record<ApplicationStatus, string> = {
  SAVED: 'saved',
  APPLIED: 'applied',
  SCREENING: 'screening',
  ASSESSMENT: 'assessment',
  INTERVIEW: 'interview',
  OFFER: 'offer',
  REJECTED: 'rejected',
  WITHDRAWN: 'withdrawn',
}
