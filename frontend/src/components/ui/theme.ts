import { createSystem, defaultConfig, defineConfig } from '@chakra-ui/react'
import { palette, statusTokens } from './palette'

const statusSemantic = Object.fromEntries(
  Object.entries(statusTokens).map(([status, value]) => [
    status.toLowerCase(),
    {
      fg: { value: { _light: value.fg.light, _dark: value.fg.dark } },
      bg: { value: { _light: value.bg.light, _dark: value.bg.dark } },
    },
  ]),
)

const serif = "Newsreader, Georgia, 'Times New Roman', serif"
const sans = "'IBM Plex Sans', system-ui, -apple-system, 'Segoe UI', sans-serif"
const mono = "'IBM Plex Mono', ui-monospace, Menlo, monospace"

/** CareerLedger "ledger paper" theme: warm grounds, hairline rules, serif headings, tabular figures. */
const appTheme = defineConfig({
  globalCss: {
    '::selection': { bg: 'brand.muted', color: 'fg' },
    ':focus-visible': { outlineColor: 'brand.focusRing' },
  },
  theme: {
    tokens: {
      colors: {
        brand: Object.fromEntries(
          Object.entries(palette.brand).map(([shade, value]) => [shade, { value }]),
        ),
      },
      fonts: {
        body: { value: sans },
        heading: { value: serif },
        mono: { value: mono },
      },
      radii: {
        xs: { value: '4px' },
        sm: { value: '6px' },
        md: { value: '6px' },
        lg: { value: '10px' },
        xl: { value: '10px' },
        '2xl': { value: '14px' },
        card: { value: '10px' },
        full: { value: '9999px' },
      },
      shadows: {
        card: { value: `0 1px 0 ${palette.alpha.cardShadow}, 0 1px 2px ${palette.alpha.cardShadow}` },
      },
    },
    semanticTokens: {
      colors: {
        brand: {
          contrast: { value: { _light: palette.ledger.onLight, _dark: palette.ledger.onDark } },
          fg: { value: { _light: palette.ledger.light, _dark: palette.ledger.dark } },
          subtle: { value: { _light: palette.ledger.tintLight, _dark: palette.alpha.brandSubtleDark } },
          muted: { value: { _light: palette.ledger.tintLight, _dark: palette.alpha.brandMutedDark } },
          emphasized: { value: { _light: '{colors.brand.200}', _dark: palette.alpha.brandEmphasizedDark } },
          solid: { value: { _light: palette.ledger.light, _dark: palette.ledger.dark } },
          focusRing: { value: { _light: palette.ledger.light, _dark: palette.ledger.dark } },
        },
        marker: {
          solid: { value: { _light: palette.marker.light, _dark: palette.marker.dark } },
          contrast: { value: { _light: '#1b1d18', _dark: '#1b1d18' } },
        },
        status: statusSemantic,
        bg: {
          DEFAULT: { value: { _light: palette.light.background, _dark: palette.dark.background } },
          subtle: { value: { _light: palette.light.backgroundSubtle, _dark: palette.dark.backgroundSubtle } },
          muted: { value: { _light: palette.light.backgroundMuted, _dark: palette.dark.backgroundMuted } },
          emphasized: { value: { _light: palette.light.backgroundEmphasized, _dark: palette.dark.backgroundEmphasized } },
          panel: { value: { _light: palette.light.panel, _dark: palette.dark.panel } },
          elevated: { value: { _light: palette.light.elevated, _dark: palette.dark.elevated } },
        },
        fg: {
          DEFAULT: { value: { _light: palette.light.text, _dark: palette.dark.text } },
          muted: { value: { _light: palette.light.textMuted, _dark: palette.dark.textMuted } },
          subtle: { value: { _light: palette.light.textSubtle, _dark: palette.dark.textSubtle } },
          error: { value: { _light: palette.danger.light, _dark: palette.danger.dark } },
        },
        border: {
          DEFAULT: { value: { _light: palette.light.border, _dark: palette.dark.border } },
          muted: { value: { _light: palette.light.borderMuted, _dark: palette.dark.borderMuted } },
          emphasized: { value: { _light: palette.light.borderEmphasized, _dark: palette.dark.borderEmphasized } },
        },
      },
    },
  },
})

export const appSystem = createSystem(defaultConfig, appTheme)
