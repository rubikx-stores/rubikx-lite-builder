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

export function renderCurrencySelector(
  data: Partial<CurrencySelectorData>,
  // Spacing goes on the marker so it disappears with it when hidden.
  extraStyle = ''
): string {
  // Headers saved before this option existed have no value: treat as on.
  if (data.showCurrencySelector === false) return ''
  const color =
    data.currencySelectorColor || currencySelectorDefaults.currencySelectorColor
  return `<span data-rubikx-component="CurrencySelector" data-on-mount="loadCurrencySelector" data-text-color="${color}" style="display:none;align-items:center;flex-shrink:0;${extraStyle}"></span>`
}
