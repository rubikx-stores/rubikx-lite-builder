import type { FieldConfig } from './editor/useBlockRegistry'

// Navbar currency dropdown. The builder only emits a marker; the hydration
// handler `loadCurrencySelector` fills it from /api/currencies
// (website.headlessCurrencyIds, shown whenever it has any value). The marker
// stays hidden when the store has none.
export interface CurrencySelectorData {
  showCurrencySelector: boolean
  currencySelectorColor: string
}

export const currencySelectorDefaults: CurrencySelectorData = {
  showCurrencySelector: true,
  currencySelectorColor: '#111827',
}

export const currencySelectorFields: FieldConfig[] = [
  {
    key: 'showCurrencySelector',
    label: 'Show Currency Selector',
    type: 'toggle',
  },
  {
    key: 'currencySelectorColor',
    label: 'Currency Selector Colour',
    type: 'color',
    visibleIf: (d: any) => d.showCurrencySelector !== false,
  },
]

// Same rule as rubikx-lite's safeCssColor: the value lands in an HTML
// attribute that the storefront renders with v-html, so only plain colours
// are allowed.
const SAFE_CSS_COLOR_RE =
  /^#[0-9a-fA-F]{3,8}$|^[a-z]+$|^rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}(\s*,\s*[\d.]+)?\s*\)$/
export function safeCurrencyColor(
  ...candidates: Array<string | undefined>
): string {
  for (const c of candidates) if (c && SAFE_CSS_COLOR_RE.test(c)) return c
  return currencySelectorDefaults.currencySelectorColor
}

export function renderCurrencySelector(
  data: Partial<CurrencySelectorData> & { textColor?: string },
  // Spacing goes on the marker so it disappears with it when hidden.
  extraStyle = ''
): string {
  // Headers saved before this option existed have no value: treat as on.
  if (data.showCurrencySelector === false) return ''
  // No saved colour (header saved before the option existed) → follow the
  // header's own text colour so it stays readable on dark headers.
  const color = safeCurrencyColor(data.currencySelectorColor, data.textColor)
  return `<span data-rubikx-component="CurrencySelector" data-on-mount="loadCurrencySelector" data-text-color="${color}" style="display:none;align-items:center;flex-shrink:0;${extraStyle}"></span>`
}
