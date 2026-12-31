import type { FieldConfig } from '../editor/useBlockRegistry'
import { productImageSrc } from '../useProductImageSrc'
import { socialIconHtml } from '../useSocialIcons'
import { icon } from '../useIconSvg'
import { fontField, fontCss } from '../editor/fontFields'
import { balanceBadgesDefaults, balanceBadgesFields, renderBalanceBadges } from '../useBalanceBadges'
import type { BalanceBadgesData } from '../useBalanceBadges'
import { currencySelectorDefaults, currencySelectorFields, renderCurrencySelector } from '../useCurrencySelector'
import type { CurrencySelectorData } from '../useCurrencySelector'
import type { Product } from '../themes/themes-data'
import type { CategoryOverride } from '../categories/categoryOverrides'
import { visibleOverrideRoots } from '../categories/categoryOverrides'
import { renderDynamicNavDesktopItems, renderCategoryTreeInline, categorySlugHref } from '../categories/renderCategoryMarkup'

// Shared by every navbar/header block's "auto-generated categories row" —
// one nav item PER top-level category, auto-built at hydration time by
// loadDynamicNav (rubikx-hydration.client.ts). Each caller only differs in
// its own gap spacing and its own field's fallback text colour (used before
// categoryDropdownTextColor existed on that block), so those are the only
// two things passed in; everything else (markup, CSS override, hydration
// attrs) is identical across callers.
// Ru1/Ru2 only: stops a multi-column category dropdown from being squeezed
// into a box only as wide as its own nav link (columns then wrap one letter
// per line). The box takes its natural content width (capped to the
// viewport), columns flow in a row, and each column has a small minimum
// width — so a dropdown that already fit looks the same as before and only a
// crowded one grows. Not :hover-scoped on purpose; the :hover twin is needed
// because the shared [data-mega-contained]:hover rule would otherwise win.
export function renderMegaFitCss(sectionTitle: string): string {
  const b = `section[data-component-title="${sectionTitle}"] nav[data-rubikx-component="DynamicCategoryNav"] [data-cat-nav][data-mega]`
  return `${b} [data-cat-dropdown],
  ${b}:hover [data-cat-dropdown] { width: max-content !important; max-width: calc(100vw - 32px) !important; box-sizing: border-box; }
  ${b} [data-cat-dropdown-inner] { grid-template-columns: none !important; grid-auto-flow: column; grid-auto-columns: auto; }
  ${b} [data-cat-dropdown-inner] > div { min-width: 140px !important; }`
}

export function renderDynamicCategoriesRow(data: {
  showDynamicCategories: boolean
  maxCategories?: number
  linkColor: string
  linkFontSize: number
  linkFontWeight: string
  paddingX: number
  categoryDropdownTextColor?: string
}, gap: string, fallbackColor: string, opts: {
  // Ru1-Navbar: its "Edit Categories" checkboxes replace the Max Categories
  // limit, so no data-max-categories is emitted and loadDynamicNav shows
  // every checked category. Every other caller keeps its limit.
  unlimited?: boolean
} = {}): {
  desktopEl: string
  mobileEl: string
  css: string
  hydrationAttrs: string
} {
  if (!data.showDynamicCategories) return { desktopEl: '', mobileEl: '', css: '', hydrationAttrs: '' }
  const maxCategoriesAttr = opts.unlimited ? '' : ` data-max-categories="${data.maxCategories ?? 8}"`

  const desktopPlaceholder = `<span style="color:#9ca3af;font-size:13px;font-style:italic;">⟳ Loading categories…</span>`
  const mobilePlaceholder = `<span style="display:block;padding:6px 0;color:#9ca3af;font-size:13px;font-style:italic;">⟳ Loading categories…</span>`
  const textColor = data.categoryDropdownTextColor ?? fallbackColor

  return {
    desktopEl: `<div data-ru5-desktop-items style="display:flex;align-items:center;gap:${gap};">${desktopPlaceholder}</div>`,
    mobileEl: `<div data-ru5-mobile-items style="display:flex;flex-direction:column;">${mobilePlaceholder}</div>`,
    // loadDynamicNav shares one colour between its own nav-row trigger text
    // and the white dropdown's contents — force the dropdown text back to
    // the dedicated dark colour here.
    css: `[data-ru5-desktop-items] [data-cat-dropdown] a { color: ${textColor} !important; }
  nav[data-rubikx-component="DynamicCategoryNav"][data-mega-contained] [data-cat-nav][data-mega] { position: relative !important; }
  nav[data-rubikx-component="DynamicCategoryNav"][data-mega-contained] [data-cat-nav][data-mega]:hover [data-cat-dropdown] { left: 0 !important; right: auto !important; width: auto !important; min-width: 200px !important; border-radius: 8px !important; }`,
    hydrationAttrs: ` data-rubikx-component="DynamicCategoryNav" data-mega-contained="true" data-on-mount="loadDynamicNav"${maxCategoriesAttr} data-link-color="${data.linkColor}" data-font-size="${data.linkFontSize}" data-font-weight="${data.linkFontWeight}" data-padding-x="${data.paddingX}"`,
  }
}

// "Edit Categories" (FieldConfig type 'category-picker', stored as
// categoryOverrides) for a header's categories row — Ru1-Navbar,
// Ru2-Mega-Menu-Header, Ru4-Navbar, Ru5-Dynamic-Navbar, Ru7-Navbar,
// Ru8-Navbar. Same idea as Ru3-Mega-Header's "Sync Categories from API":
// once the box has been used, the row is written into the saved HTML as
// static nav items — exactly the checked categories, in the box's order,
// each from its stored snapshot — so the live storefront shows those and
// nothing else, with no headless-side change.
//
// Returns null when the box was never used (or the row is off) — the
// caller then keeps its live row (renderDynamicCategoriesRow / its own
// loadDynamicNav shell), unchanged. Otherwise returns the same shape
// renderDynamicCategoriesRow does, so a caller can use it as a drop-in:
// - desktopEl/mobileEl: the exact markup loadDynamicNav would draw
//   (renderDynamicNavDesktopItems / renderCategoryTreeInline), so every
//   header's own mega-dropdown design applies unchanged. Links are
//   /shop?category=<name>, same as the live row — except Ru1-Navbar
//   (slugLinks), whose top-level links follow Ru3's /<slug> convention.
//   Mobile toggles are self-contained (selfToggle).
// - hydrationAttrs: the styling markers only (DynamicCategoryNav +
//   data-mega-contained, which each header's existing mega CSS keys on) —
//   NO data-on-mount="loadDynamicNav" and no [data-ru5-*-items] containers,
//   so neither this app's plugin nor the headless storefront refills the
//   row with every category (the same marker-without-loader shape
//   Ru5-Dynamic-Navbar already publishes when its row is switched off).
//   Pass contained: false for a nav that already carries DynamicCategoryNav
//   itself and uses the full-width dropdown (Ru5).
// - css: renderDynamicCategoriesRow's css, with its dropdown-text-colour rule
//   pointed at the static row instead of [data-ru5-desktop-items].
// Every category unchecked → all-empty (no row), like the row toggle off.
export function renderStaticCategoriesRow(data: {
  categoryOverrides?: CategoryOverride[]
  linkColor: string
  linkFontSize: number
  linkFontWeight: string
  categoryDropdownTextColor?: string
}, opts: {
  enabled: boolean
  gap: string
  paddingX: number
  fallbackColor: string
  // Matches the section's data-headless-categories (every header except Ru5).
  headless: boolean
  contained?: boolean
  // Ru1-Navbar only: top-level links as /<slug> (Ru3's convention). Every
  // other header keeps /shop?category=<name>, same as its live row.
  slugLinks?: boolean
}): { desktopEl: string, mobileEl: string, css: string, hydrationAttrs: string } | null {
  if (!opts.enabled || !(data.categoryOverrides?.length)) return null
  const roots = visibleOverrideRoots(data.categoryOverrides)
  if (!roots.length) return { desktopEl: '', mobileEl: '', css: '', hydrationAttrs: '' }

  // Same linkStyle/dropdownInnerStyle loadDynamicNav builds from the nav's
  // data-link-color/-font-size/-font-weight/-padding-x.
  const linkStyle = `color:${data.linkColor};font-size:${data.linkFontSize}px;font-weight:${data.linkFontWeight};white-space:nowrap;`
  const dropdownInnerStyle = `max-width:90rem;margin:0 auto;padding-left:${opts.paddingX}px;padding-right:${opts.paddingX}px;box-sizing:border-box;`
  const contained = opts.contained !== false
  const textColor = data.categoryDropdownTextColor ?? opts.fallbackColor
  const rootHref = opts.slugLinks ? categorySlugHref : undefined

  return {
    desktopEl: `<div data-static-cat-row style="display:flex;align-items:center;gap:${opts.gap};">${renderDynamicNavDesktopItems(roots, linkStyle, dropdownInnerStyle, opts.headless, { rootHref })}</div>`,
    mobileEl: `<div data-static-cat-mobile style="display:flex;flex-direction:column;">${renderCategoryTreeInline(roots, linkStyle, 0, opts.headless, { selfToggle: true, rootHref })}</div>`,
    css: `[data-static-cat-row] [data-cat-dropdown] a { color: ${textColor} !important; }
  ${staticCategoriesRowBaseCss(contained)}${contained ? `
  nav[data-rubikx-component="DynamicCategoryNav"][data-mega-contained] [data-cat-nav][data-mega] { position: relative !important; }
  nav[data-rubikx-component="DynamicCategoryNav"][data-mega-contained] [data-cat-nav][data-mega]:hover [data-cat-dropdown],
  nav[data-rubikx-component="DynamicCategoryNav"][data-mega-contained] [data-cat-nav][data-mega]:focus-within [data-cat-dropdown] { left: 0 !important; right: auto !important; width: auto !important; min-width: 200px !important; border-radius: 8px !important; }` : ''}`,
    hydrationAttrs: contained ? ' data-rubikx-component="DynamicCategoryNav" data-mega-contained="true"' : '',
  }
}

// Everything the static row needs to open and lay out its mega dropdowns on
// its own. The live row never needed this: in the builder, the hydration
// plugin's injected rubikx-cat-styles opens [data-cat-nav][data-mega] on
// :hover, and on the live site the headless storefront wires up hover on
// the rows its own loader renders. The static row has no loader on either
// side, so without these rules its dropdowns stayed display:none — the
// "category shows but won't expand" bug after changing a checkbox.
//
// Mirrors the matching rubikx-cat-styles rules, scoped to
// [data-static-cat-row] at the same or lower specificity and without
// !important on layout, so each header's own overrides (renderMegaFitCss,
// Ru4's --ru4-cols grid) still win exactly as they do for the live row.
// :focus-within also opens it — keyboard users, and a click in the builder
// (which focuses the link without navigating).
function staticCategoriesRowBaseCss(contained: boolean): string {
  const r = '[data-static-cat-row]'
  const base = `${r} [data-cat-nav][data-mega]:hover > [data-cat-dropdown],
  ${r} [data-cat-nav][data-mega]:focus-within > [data-cat-dropdown] { display: block !important; }
  ${r} [data-cat-dropdown-inner] { display: grid; grid-template-columns: repeat(6, 1fr); gap: 0; }
  ${r} [data-cat-dropdown-inner] > div { min-width: 0; box-sizing: border-box; padding-left: 30px; padding-right: 30px; }
  ${r} [data-cat-nav][data-mega][data-mega-cols="1"] [data-cat-dropdown-inner] > div { grid-column: 1 / -1; }
  ${r} [data-cat-dropdown] a { text-decoration: none; }
  ${r} [data-cat-dropdown] a:hover { opacity: 0.7; }
  ${r} [data-cat-dropdown] .rubikx-mega-header a { display: block; font-weight: 600; font-size: 15px; padding: 4px 8px 2px; border-bottom: 1px solid #f0f0f0; margin-bottom: 4px; overflow-wrap: break-word; }
  ${r} [data-cat-dropdown-inner] > div > div a { display: block; font-size: 14px; padding: 6px 8px; overflow-wrap: break-word; }`
  if (contained) return base
  // Ru5: full-nav-width dropdown, same as rubikx-cat-styles' Ru5 rules.
  const n = 'nav[data-rubikx-component="DynamicCategoryNav"]:not([data-mega-contained])'
  return `${base}
  ${n} { position: relative; }
  ${n} ${r} [data-cat-nav][data-mega] { position: static !important; }
  ${n} ${r} [data-cat-nav][data-mega]:hover > [data-cat-dropdown],
  ${n} ${r} [data-cat-nav][data-mega]:focus-within > [data-cat-dropdown] { left: 0 !important; right: 0 !important; width: 100% !important; min-width: 0 !important; border-radius: 0 !important; }
  @media (max-width: 1280px) {
    ${n} ${r} [data-cat-dropdown-inner] { grid-template-columns: repeat(3, 1fr); }
  }`
}

// The "Edit Categories" editor field, shared by every header above. Shown
// only while that header's categories-row toggle is on.
export function categoryPickerField(opts: { plainCategoryNames?: boolean, showWhenRowUnset?: boolean } = {}): FieldConfig {
  return {
    key: 'categoryOverrides', label: 'Edit Categories', type: 'category-picker',
    siteSpecific: true, cloneValue: [],
    ...(opts.plainCategoryNames ? { plainCategoryNames: true } : {}),
    visibleIf: opts.showWhenRowUnset
      ? (d) => d.showDynamicCategories !== false
      : (d) => !!d.showDynamicCategories,
  }
}



export interface MegaMenuProduct { id: number; label: string; href: string; image?: string; price?: number }
export interface MegaMenuGroup   { label: string; href: string; products: MegaMenuProduct[] }
export interface NavLink         { label: string; href: string; megaMenu?: MegaMenuGroup[]; newTab?: boolean; position?: 'Before Categories' | 'After Categories' }
export interface CtaButton {
  label: string
  href: string
  style: string       // 'outline' | 'filled'
  textColor: string
  bgColor: string
  borderColor: string
}

export interface MegaMenuHeaderData extends BalanceBadgesData, CurrencySelectorData {
  logoUrl: string
  logoText: string
  logoWidth: number
  logoAlign: string
  brandFontSize: number
  brandFontWeight: string
  navLinks: NavLink[]
  navLinksAlign: string
  dynamicCategoriesFloating: boolean
  dynamicCategoriesInline: boolean
  // One nav item PER top-level category, auto-built from the live category
  // tree by loadDynamicNav — a second, independent way to show categories
  // alongside the "Categories" dropdown above (both can be on at once).
  showDynamicCategories: boolean
  // Not editable any more ("Edit Categories" replaces it); kept optional only
  // so previously saved blocks stay type-valid.
  maxCategories?: number
  // "Edit Categories" box — see renderStaticCategoriesRow.
  categoryOverrides: CategoryOverride[]
  // Text colour used INSIDE the white "Categories" dropdown popup only —
  // kept separate from linkColor below, which colours the nav bar's own
  // trigger text and would otherwise be invisible against the dropdown's
  // white background if the nav bar itself uses light text.
  categoryDropdownTextColor: string
  linkFontSize: number
  linkFontWeight: string
  linkColor: string
  showSearch: boolean
  searchPlaceholder: string
  searchAlign: string
  ctaButtons: CtaButton[]
  buttonsAlign: string
  showCart: boolean
  cartUrl: string
  showSignIn: boolean
  signInUrl: string
  signInLabel: string
  buttonBorderRadius: number
  bgColor: string
  textColor: string
  paddingY: number
  paddingX: number
  sticky: boolean
  showBottomBorder: boolean
  bottomBorderColor: string
  fontFamily: string
  brandFont: string
  linkFont: string
  megaGroupLabelFont: string
  megaProductNameFont: string
  megaProductPriceFont: string
  searchFont: string
  buttonFont: string
}

export const megaMenuHeaderDefaults: MegaMenuHeaderData = {
  logoUrl: '',
  logoText: 'Brand',
  logoWidth: 120,
  logoAlign: 'left',
  brandFontSize: 20,
  brandFontWeight: '700',

  navLinks: [
    { label: 'Home',    href: '/'        },
    { label: 'Contact', href: '/contactus' },
  ],
  navLinksAlign: 'center',
  dynamicCategoriesFloating: true,
  dynamicCategoriesInline: false,
  showDynamicCategories: false,
  categoryOverrides: [],
  categoryDropdownTextColor: '#000000',
  linkFontSize: 14,
  linkFontWeight: '500',
  linkColor: '#1f2937',

  showSearch: false,
  searchPlaceholder: 'Search products…',
  searchAlign: 'center',

  ctaButtons: [
    { label: 'Sign In', href: '/login', style: 'outline', textColor: '#1f2937', bgColor: '#ffffff', borderColor: '#1f2937' },
  ],
  buttonsAlign: 'right',
  showCart: true,
  ...balanceBadgesDefaults,
  ...currencySelectorDefaults,
  cartUrl: '/cart',
  showSignIn: false,
  signInUrl: '/login',
  signInLabel: 'Sign In',
  buttonBorderRadius: 6,

  bgColor: '#ffffff',
  textColor: '#1f2937',
  paddingY: 12,
  paddingX: 16,
  sticky: false,
  showBottomBorder: true,
  bottomBorderColor: '#e5e7eb',
  fontFamily: '',
  brandFont: '',
  linkFont: '',
  megaGroupLabelFont: '',
  megaProductNameFont: '',
  megaProductPriceFont: '',
  searchFont: '',
  buttonFont: '',
}

export const megaMenuHeaderFields: FieldConfig[] = [
  { key: '_h_font', label: 'Font', type: 'header' },
  fontField('fontFamily', 'Font Family'),

  { key: '_h_branding', label: 'Branding', type: 'header' },
  { key: 'logoUrl',         label: 'Logo Image',           type: 'image',
    placeholder: 'https://example.com/logo.png', noAspectRatio: true       },
  { key: 'logoText',        label: 'Brand Name',           type: 'text',
    placeholder: 'e.g. Acme Co'                                             },
  { key: 'logoWidth',       label: 'Logo Width (px)',      type: 'number',
    placeholder: '120'                                                      },
  { key: 'logoAlign',       label: 'Logo Position',        type: 'select',
    options: ['left', 'center', 'right']                                    },
  { key: 'brandFontSize',   label: 'Brand Font Size (px)', type: 'number',
    placeholder: '20 — size of the brand text when no logo image is set'    },
  { key: 'brandFontWeight', label: 'Brand Font Weight',    type: 'select',
    options: ['400', '500', '600', '700', '800']                            },
  fontField('brandFont', 'Brand Font'),

  { key: '_h_navigation', label: 'Navigation', type: 'header' },
  {
    key: 'navLinks', label: 'Nav Links', type: 'list',
    listFields: [
      { key: 'label', label: 'Label', type: 'text', placeholder: 'e.g. Shop'          },
      { key: 'href',  label: 'URL',   type: 'url',  placeholder: 'e.g. /shop or https://…' },
      { key: 'newTab', label: 'Open in New Tab', type: 'toggle', default: false },
      { key: 'position', label: 'Position', type: 'select', options: ['Before Categories', 'After Categories'],
        default: 'Before Categories', placeholder: 'Where this link appears relative to categories' },
    ],
  },
  { key: 'navLinksAlign',      label: 'Links Position',                  type: 'select',
    options: ['left', 'center', 'right', 'lower-left', 'lower-center', 'lower-right'] },
  { key: 'linkColor',          label: 'Link Colour',                       type: 'color'   },
  { key: 'linkFontSize',    label: 'Link Font Size (px)',   type: 'number',
    placeholder: '14'                                                       },
  { key: 'linkFontWeight',  label: 'Link Font Weight',      type: 'select',
    options: ['400', '500', '600', '700']                                   },
  fontField('linkFont', 'Link Font'),
  fontField('megaGroupLabelFont', 'Mega Menu Group Label Font'),
  fontField('megaProductNameFont', 'Mega Menu Product Name Font'),
  fontField('megaProductPriceFont', 'Mega Menu Product Price Font'),

  { key: 'showSearch',        label: 'Show Search Bar',               type: 'toggle'  },
  { key: 'dynamicCategoriesFloating', label: 'Dynamic Categories (Floating)', type: 'toggle', siteSpecific: true, cloneValue: false },
  { key: 'dynamicCategoriesInline', label: 'Dynamic Categories (Inline)', type: 'toggle', siteSpecific: true, cloneValue: false },
  { key: 'showDynamicCategories', label: 'Show Categories Row (one item per category)', type: 'toggle', siteSpecific: true, cloneValue: false },
  categoryPickerField(),
  { key: 'categoryDropdownTextColor', label: 'Category Dropdown Text Colour', type: 'color',
    placeholder: 'Text colour inside the white "Categories" dropdown popup — keep this dark regardless of Link Colour below' },
  { key: 'searchPlaceholder', label: 'Search Placeholder',  type: 'text',
    placeholder: 'e.g. Search products…'                                    },
  { key: 'searchAlign',     label: 'Search Position',       type: 'select',
    options: ['left', 'center', 'right']                                    },
  fontField('searchFont', 'Search Font'),

  { key: '_h_buttons', label: 'Buttons', type: 'header' },
  {
    key: 'ctaButtons', label: 'CTA Buttons', type: 'list',
    listFields: [
      { key: 'label',       label: 'Label',        type: 'text',   placeholder: 'e.g. Sign In'        },
      { key: 'href',        label: 'URL',           type: 'url',    placeholder: 'e.g. /signin'        },
      { key: 'style',       label: 'Style',         type: 'select', options: ['outline', 'filled']     },
      { key: 'textColor',   label: 'Text Colour',   type: 'color'                                      },
      { key: 'bgColor',     label: 'BG Colour',     type: 'color'                                      },
      { key: 'borderColor', label: 'Border Colour', type: 'color'                                      },
    ],
  },
  { key: 'buttonsAlign',    label: 'Buttons Position',      type: 'select',
    options: ['left', 'center', 'right']                                    },
  { key: 'showCart',    label: 'Show Cart Icon',  type: 'toggle' },
  ...balanceBadgesFields,
  ...currencySelectorFields,
  { key: 'cartUrl',     label: 'Cart URL',        type: 'url'    },
  { key: 'buttonBorderRadius', label: 'Button Radius (px)', type: 'number',
    placeholder: '6 — corner roundness for all CTA buttons'                },
  fontField('buttonFont', 'Button Font'),

  { key: '_h_layout', label: 'Layout', type: 'header' },
  { key: 'bgColor',         label: 'Background Colour',     type: 'color'   },
  { key: 'paddingY',        label: 'Vertical Padding (px)', type: 'number',
    placeholder: '12'                                                       },
  { key: 'paddingX',        label: 'Horizontal Padding (px)', type: 'number',
    placeholder: '16'                                                       },
  { key: 'sticky',          label: 'Sticky Navbar',         type: 'toggle'  },
  { key: 'showBottomBorder',label: 'Show Bottom Border',    type: 'toggle'  },
  { key: 'bottomBorderColor', label: 'Bottom Border Colour', type: 'color'  },
]

export function renderMegaMenuHeader(data: MegaMenuHeaderData): string {
  const navStyle = [
    `background:${data.bgColor}`,
    `color:${data.textColor}`,
    `max-width:90rem`,
    `margin:0 auto`,
    `padding:${data.paddingY}px ${data.paddingX}px`,
    data.showBottomBorder ? `border-bottom:1px solid ${data.bottomBorderColor}` : '',
  ].filter(Boolean).join(';')

  const logoInner = data.logoUrl
    ? `<img src="${data.logoUrl}" alt="${data.logoText}" style="width:${data.logoWidth}px;height:auto;display:block;" />`
    : `<span data-field-key="logoText" style="font-size:${data.brandFontSize}px;font-weight:${data.brandFontWeight};color:inherit;${fontCss(data.brandFont, data.fontFamily)}">${data.logoText}</span>`
  const logoEl = `<a href="/" style="text-decoration:none;color:inherit;display:flex;align-items:center;">${logoInner}</a>`

  const searchEl = data.showSearch
    ? `<div style="display:flex;align-items:center;border:1px solid #d1d5db;border-radius:9999px;padding:0.375rem 0.75rem;gap:0.5rem;min-width:160px;max-width:220px;">
        ${icon('magnifyingGlass', { size: 16, style: 'flex-shrink:0;' })}
        <input type="text" placeholder="${data.searchPlaceholder}" style="border:none;outline:none;background:transparent;font-size:0.875rem;width:100%;color:${data.textColor};${fontCss(data.searchFont, data.fontFamily)}" />
      </div>`
    : ''

  const linkStyle = `color:${data.linkColor};text-decoration:none;font-size:${data.linkFontSize}px;font-weight:${data.linkFontWeight};white-space:nowrap;${fontCss(data.linkFont, data.fontFamily)}`

  const renderStaticDrop = (megaMenu: typeof data.navLinks[0]['megaMenu']) => {
    if (!megaMenu || !megaMenu.length) return ''
    return megaMenu.map((g, gi) => {
      const productsHtml = g.products.map(p => {
        const imgSrc = productImageSrc(p.image)
        const img = imgSrc
          ? `<img src="${imgSrc}" style="width:44px;height:44px;object-fit:cover;border-radius:6px;flex-shrink:0;"/>`
          : `<div style="width:44px;height:44px;background:#f3f4f6;border-radius:6px;flex-shrink:0;"></div>`
        const price = p.price != null ? `<span class="ru-ptile-price" style="font-size:11px;color:#6b7280;${fontCss(data.megaProductPriceFont, data.fontFamily)}">$${Number(p.price).toFixed(2)}</span>` : ''
        return `<a href="/shop/${p.id}" class="ru-ptile" data-img="${p.image ?? ''}" style="display:flex;align-items:center;gap:10px;padding:7px 14px;text-decoration:none;cursor:pointer;" onmouseover="this.style.background='#f9fafb'" onmouseout="this.style.background=''">${img}<div style="min-width:0;"><div class="ru-ptile-name" style="font-size:13px;font-weight:500;color:#1f2937;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:160px;${fontCss(data.megaProductNameFont, data.fontFamily)}">${p.label}</div>${price}</div></a>`
      }).join('')
      const divider = gi > 0 ? '<div style="height:1px;background:#f3f4f6;margin:4px 0;"></div>' : ''
      return `${divider}<div><a href="${g.href}" style="display:block;padding:8px 14px 4px;font-size:11px;font-weight:700;color:#6b7280;text-transform:uppercase;letter-spacing:.06em;text-decoration:none;${fontCss(data.megaGroupLabelFont, data.fontFamily)}">${g.label}</a>${productsHtml || '<div style="padding:4px 14px 8px;font-size:12px;color:#9ca3af;font-style:italic;">No products selected</div>'}</div>`
    }).join('')
  }

  const renderStaticLink = (l: NavLink): string => {
    if (l.megaMenu && l.megaMenu.length > 0) {
      const groups = l.megaMenu.map(g => ({ label: g.label, href: g.href, ids: g.products.map(p => p.id) }))
      const json = JSON.stringify(groups).replace(/'/g, '&quot;')
      const staticContent = renderStaticDrop(l.megaMenu)
      return `<div class='ru-mega-item' data-mega-json='${json}' style='position:relative;display:inline-block;'>` +
        `<a href='${l.href}' style='${linkStyle}cursor:pointer;'${l.newTab ? ` target='_blank' rel='noopener noreferrer'` : ''}>${l.label} ▾</a>` +
        `<div class='ru-mega-drop' style='display:none;position:absolute;top:100%;left:0;min-width:260px;background:#fff;border:1px solid #e5e7eb;border-radius:8px;box-shadow:0 8px 24px rgba(0,0,0,.12);z-index:100;overflow:hidden;'>${staticContent}</div>` +
        `</div>`
    }
    return `<a href='${l.href}' style='${linkStyle}'${l.newTab ? ` target='_blank' rel='noopener noreferrer'` : ''}>${l.label}</a>`
  }
  // Links marked 'After Categories' render after both category mechanisms below;
  // everything else (undefined/'Before Categories') keeps the original pre-categories spot.
  const beforeNavLinks = data.navLinks.filter(l => l.position !== 'After Categories')
  const afterNavLinks  = data.navLinks.filter(l => l.position === 'After Categories')
  const staticLinks = beforeNavLinks.map(renderStaticLink).join('')
  const staticLinksAfter = afterNavLinks.map(renderStaticLink).join('')

  const dynamicPlaceholder = (data.dynamicCategoriesFloating || data.dynamicCategoriesInline)
    ? `<div
        data-rubikx-component='CategoryNav'
        data-on-mount='loadCategories'
        data-max-items='20'
        data-label='Categories'
        data-link-color='${data.categoryDropdownTextColor ?? '#000000'}'
        data-font-size='${data.linkFontSize}'
        data-font-weight='${data.linkFontWeight}'
        data-category-dropdown-style='${data.dynamicCategoriesInline ? 'inline' : 'floating'}'
        style='position:relative;display:inline-block;' data-cat-nav='true'
      >
        <a style='${linkStyle}cursor:pointer;'>Categories ▾</a>
        <div data-cat-dropdown='true' style='display:none;position:absolute;top:100%;left:0;background:#fff;min-width:200px;box-shadow:0 4px 12px rgba(0,0,0,0.1);border-radius:8px;padding:8px 0;z-index:100;margin-top:-2px;padding-top:4px;'>
          <span style='display:block;padding:8px 16px;color:#999;font-size:12px;font-style:italic;'>⟳ Load Categories</span>
        </div>
      </div>`
    : ''

  // Second, independent way to show categories — one nav item PER top-level
  // category, auto-built by loadDynamicNav (same handler Ru5-Dynamic-Navbar
  // uses). Can be on at the same time as the "Categories" dropdown above.
  // "Edit Categories" box used → static row of exactly the checked
  // categories (renderStaticCategoriesRow); otherwise the live row, every
  // category (no Max Categories limit).
  const dynamicCategoriesRow = renderStaticCategoriesRow(data, {
    enabled: !!data.showDynamicCategories, gap: '1.5rem', paddingX: data.paddingX, fallbackColor: '#000000', headless: true,
  }) ?? renderDynamicCategoriesRow(data, '1.5rem', '#000000', { unlimited: true })
  const { desktopEl: dynamicCategoriesRowEl, mobileEl: dynamicCategoriesMobileEl } = dynamicCategoriesRow

  const linksEl = (staticLinks || staticLinksAfter || dynamicPlaceholder || dynamicCategoriesRowEl)
    ? `<nav style='display:flex;align-items:center;gap:1.5rem;'>${staticLinks}${dynamicPlaceholder}${dynamicCategoriesRowEl}${staticLinksAfter}</nav>`
    : ''

  const signInBtnStyle = `display:inline-flex;align-items:center;padding:0.4375rem 1rem;border-radius:${data.buttonBorderRadius}px;text-decoration:none;font-size:0.875rem;font-weight:500;white-space:nowrap;border:1.5px solid ${data.textColor};color:${data.textColor};background:transparent;${fontCss(data.buttonFont, data.fontFamily)}`
  const signInEl = data.showSignIn
    ? `<a href="${data.signInUrl}" data-auth-signin-btn="true" style="${signInBtnStyle}">${data.signInLabel}</a><span data-rubikx-component="AuthState" data-on-mount="loadAuthState" data-sign-in-url="${data.signInUrl}" data-profile-url="/me/personal" data-text-color="${data.textColor}" style="position:relative;display:none;align-items:center;"></span>`
    : ''
  const balanceEl = renderBalanceBadges(data)
  const cartEl = data.showCart
    ? `<span data-rubikx-component="CartBadge" data-on-mount="loadCartCount" data-cart-url="${data.cartUrl}" data-text-color="${data.textColor}" style="position:relative;display:inline-flex;"><a href="${data.cartUrl}" style="color:${data.textColor};display:inline-flex;">${icon('shoppingCart')}</a></span>`
    : ''
  const ctaEl = data.ctaButtons.length
    ? data.ctaButtons.map(btn => {
        const base = `display:inline-block;padding:0.4375rem 1rem;border-radius:${data.buttonBorderRadius}px;text-decoration:none;font-size:0.875rem;font-weight:500;white-space:nowrap;${fontCss(data.buttonFont, data.fontFamily)}`
        const bg = btn.style === 'outline' ? (btn.bgColor || 'transparent') : btn.bgColor
        return `<a href="${btn.href}" style="${base}background:${bg};color:${btn.textColor};border:1.5px solid ${btn.borderColor};">${btn.label}</a>`
      }).join('')
    : ''
  const currencyEl = renderCurrencySelector(data)
  const buttonsEl = (signInEl || cartEl || ctaEl || balanceEl || currencyEl)
    ? `<div style="display:flex;align-items:center;gap:1rem;">${signInEl}${ctaEl}${currencyEl}${balanceEl}${cartEl}</div>`
    : ''

  const lowerJustifyMap: Record<string, string> = {
    'lower-left': 'flex-start',
    'lower-center': 'center',
    'lower-right': 'flex-end',
  }
  const isLowerLinks = data.navLinksAlign in lowerJustifyMap

  const cols: Record<string, string[]> = { left: [], center: [], right: [] }
  const put = (zone: string, el: string) => { if (el && zone in cols) cols[zone].push(el) }
  put(data.logoAlign,   logoEl)
  if (!isLowerLinks) put(data.navLinksAlign, linksEl)
  put(data.searchAlign,  searchEl)
  put(data.buttonsAlign, buttonsEl)

  const zone = (items: string[], justify: string) =>
    `<div style="display:flex;align-items:center;gap:0.75rem;justify-content:${justify};">${items.join('')}</div>`

  const lowerRow = isLowerLinks && linksEl
    ? `<div style="max-width:80rem;margin:0 auto;display:flex;align-items:center;justify-content:${lowerJustifyMap[data.navLinksAlign]};padding-top:0.5rem;">${linksEl}</div>`
    : ''

  const hasMegaMenu = data.navLinks.some(l => l.megaMenu && l.megaMenu.length > 0)

  const mobileDrawerLinks = data.navLinks.map(l =>
    `<a href="${l.href}" style="display:block;padding:0.75rem 0;font-size:1.125rem;font-weight:500;color:${data.textColor};text-decoration:none;border-bottom:1px solid #f3f4f6;${fontCss(data.linkFont, data.fontFamily)}"${l.newTab ? ' target="_blank" rel="noopener noreferrer"' : ''}>${l.label}</a>`
  ).join('')

  const mobileSearchEl = data.showSearch
    ? `<div style="display:flex;align-items:center;border:1px solid #e5e7eb;border-radius:0.375rem;padding:0 0.5rem;gap:0.5rem;background:#fff;margin-bottom:1rem;">
        ${icon('magnifyingGlass', { size: 20, stroke: '#1e40af', style: 'flex-shrink:0;' })}
        <input type="text" placeholder="${data.searchPlaceholder}" style="border:none;outline:none;background:#fff;font-size:0.875rem;width:100%;color:#3b82f6;padding:0.5rem 0;${fontCss(data.searchFont, data.fontFamily)}" />
      </div>`
    : ''

  const mobileCTAButtons = data.ctaButtons.map(btn =>
    `<a href="${btn.href}" style="display:flex;align-items:center;justify-content:center;border:1.5px solid ${btn.borderColor};border-radius:${data.buttonBorderRadius}px;padding:0.625rem 1rem;font-size:0.875rem;font-weight:500;color:${btn.textColor};background:${btn.bgColor};text-decoration:none;${fontCss(data.buttonFont, data.fontFamily)}">${btn.label}</a>`
  ).join('')

  const mobileNav = `
<style>
  [data-nav-mobile] { display: none; }
  [data-nav-desktop] { display: grid; }
  [data-nav-desktop-lower] { display: block; }
  @media (max-width: 1024px) {
    [data-nav-mobile] { display: flex !important; }
    [data-nav-desktop] { display: none !important; }
    [data-nav-desktop-lower] { display: none !important; }
  }
</style>
<!-- Mobile header -->
<div data-nav-mobile="true" style="display:none;align-items:center;justify-content:space-between;padding:1.25rem ${data.paddingX}px;${data.showBottomBorder ? `border-bottom:1px solid ${data.bottomBorderColor};` : ''}">
  ${logoEl}
  <div style="display:flex;align-items:center;gap:1rem;">
    ${data.showCart ? `<span data-rubikx-component="CartBadge" data-on-mount="loadCartCount" data-cart-url="${data.cartUrl}" data-text-color="${data.textColor}" style="position:relative;display:inline-flex;"><a href="${data.cartUrl}" style="color:${data.textColor};display:inline-flex;">${icon('shoppingCart')}</a></span>` : ''}
    <button onclick="(function(btn){var s=btn.closest('section');var d=s&&s.querySelector('[data-mobile-drawer]');var o=s&&s.querySelector('[data-mobile-overlay]');if(d){d.style.transform='translateX(0)';}if(o){o.style.display='block';}document.body.style.overflow='hidden';})(this);event.stopPropagation();" style="background:none;border:none;cursor:pointer;padding:0;display:inline-flex;align-items:center;">
      <svg width="24" height="24" fill="none" viewBox="0 0 24 24" stroke="${data.textColor}" stroke-width="1.5"><path stroke-linecap="round" stroke-linejoin="round" d="M4 6h16M4 12h16M4 18h16"/></svg>
    </button>
  </div>
</div>
<!-- Drawer -->
<div data-mobile-drawer="true" style="position:fixed;top:0;left:0;width:320px;max-width:85vw;height:100vh;background:#fff;z-index:99999;transform:translateX(-100%);transition:transform 0.3s ease;box-shadow:4px 0 24px rgba(0,0,0,0.15);overflow-y:auto;padding:1.5rem;">
  <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:1.5rem;">
    ${logoEl}
    <button onclick="(function(btn){var d=document.querySelector('[data-mobile-drawer]');var o=document.querySelector('[data-mobile-overlay]');if(d){d.style.transform='translateX(-100%)';}if(o){o.style.display='none';}document.body.style.overflow='';})(this);event.stopPropagation();" style="background:none;border:none;cursor:pointer;padding:0.25rem;display:flex;align-items:center;">
      ${icon('xMark', { size: 24, stroke: data.textColor })}
    </button>
  </div>
  ${renderBalanceBadges(data, 'compact', 'margin-bottom:1rem;')}
  ${mobileSearchEl}
  <div style="display:flex;flex-direction:column;">
    ${mobileDrawerLinks}
    ${(data.dynamicCategoriesFloating || data.dynamicCategoriesInline) ? `<a style="display:block;padding:0.75rem 0;font-size:1.125rem;font-weight:500;color:${data.textColor};text-decoration:none;border-bottom:1px solid #f3f4f6;cursor:pointer;">Categories</a>` : ''}
    ${dynamicCategoriesMobileEl}
  </div>
  <div style="display:flex;flex-direction:column;gap:0.75rem;margin-top:1.5rem;">
    ${mobileCTAButtons}
    ${data.showCart ? `<a href="${data.cartUrl}" style="display:flex;align-items:center;justify-content:center;border:1px solid ${data.textColor};border-radius:${data.buttonBorderRadius}px;padding:0.625rem 1rem;font-size:0.875rem;font-weight:500;color:${data.textColor};text-decoration:none;">Cart</a>` : ''}
  </div>
</div>
<!-- Overlay -->
<div data-mobile-overlay="true" onclick="(function(el){var d=document.querySelector('[data-mobile-drawer]');if(d){d.style.transform='translateX(-100%)';}el.style.display='none';document.body.style.overflow='';})(this);" style="display:none;position:fixed;inset:0;background:rgba(0,0,0,0.5);z-index:99998;"></div>`


  // Refresh dropdowns with live Odoo data + wire product-tile click → detail panel
  const megaScript = hasMegaMenu
    ? `<script>(function(){function wireTiles(sec){sec.querySelectorAll('.ru-ptile').forEach(function(a){a.addEventListener('click',function(e){e.preventDefault();var panel=sec.querySelector('.ru-pd');if(!panel)return;var imgEl=a.querySelector('img');var imgSrc=imgEl?imgEl.src:'';var name=(a.querySelector('.ru-ptile-name')||{}).textContent||'';var price=(a.querySelector('.ru-ptile-price')||{}).textContent||'';var imgCol=imgSrc?'<img src="'+imgSrc+'" style="width:100%;height:100%;object-fit:cover;display:block;" />':'<div style="width:100%;height:100%;background:#f3f4f6;"></div>';panel.innerHTML='<div style="display:grid;grid-template-columns:40% 60%;height:380px;position:relative;">'+  '<div style="overflow:hidden;">'+imgCol+'</div>'+  '<div style="padding:40px 48px;display:flex;flex-direction:column;justify-content:center;background:#fff;">'+    '<div style="font-size:10px;font-weight:700;color:#9ca3af;letter-spacing:.12em;text-transform:uppercase;margin-bottom:12px;">Featured Product</div>'+    '<div style="font-size:26px;font-weight:700;color:#111827;line-height:1.25;margin-bottom:12px;">'+name+'</div>'+    '<div style="font-size:22px;font-weight:600;color:#374151;margin-bottom:28px;">'+price+'</div>'+    '<div><a href="'+a.href+'" style="display:inline-block;padding:12px 28px;background:#111827;color:#fff;text-decoration:none;border-radius:6px;font-size:14px;font-weight:500;letter-spacing:.02em;">View Product →</a></div>'+  '</div>'+  '<button onclick="this.closest(\\'.ru-pd\\').style.display=\\'none\\'" style="position:absolute;top:12px;right:16px;background:rgba(255,255,255,.9);border:1px solid #e5e7eb;border-radius:50%;width:28px;height:28px;cursor:pointer;font-size:16px;color:#6b7280;display:flex;align-items:center;justify-content:center;line-height:1;">×</button>'+  '</div>';panel.style.display='block';panel.scrollIntoView({behavior:'smooth',block:'nearest'});});})}function init(){var ts=document.querySelectorAll('.ru-mega-item[data-mega-json]');if(!ts.length)return;var allIds=[];ts.forEach(function(t){try{JSON.parse(t.getAttribute('data-mega-json').replace(/&quot;/g,'"')).forEach(function(g){(g.ids||[]).forEach(function(id){if(allIds.indexOf(id)<0)allIds.push(id);});});}catch(e){}});ts.forEach(function(t){var sec=t.closest('section');if(sec)wireTiles(sec);});if(!allIds.length)return;fetch('/api/products?ids='+allIds.join(',')).then(function(r){return r.json();}).then(function(prods){var map={};prods.forEach(function(p){map[p.id]=p;});ts.forEach(function(t){var groups;try{groups=JSON.parse(t.getAttribute('data-mega-json').replace(/&quot;/g,'"'));}catch(e){return;}var drop=t.querySelector('.ru-mega-drop');if(!drop)return;var html=groups.map(function(g){var items=(g.ids||[]).map(function(id){var p=map[id];if(!p)return'';var img=p.image?'<img src="data:image/png;base64,'+p.image+'" style="width:44px;height:44px;object-fit:cover;border-radius:6px;flex-shrink:0;"/>':'<div style="width:44px;height:44px;background:#f3f4f6;border-radius:6px;flex-shrink:0;"></div>';var price=p.price!=null?'<span class="ru-ptile-price" style="font-size:11px;color:#6b7280;">$'+Number(p.price).toFixed(2)+'</span>':'';return'<a href="/shop/'+p.id+'" class="ru-ptile" style="display:flex;align-items:center;gap:10px;padding:7px 14px;text-decoration:none;cursor:pointer;" onmouseover="this.style.background=\\'#f9fafb\\'" onmouseout="this.style.background=\\'\\''">'+img+'<div style="min-width:0;"><div class="ru-ptile-name" style="font-size:13px;font-weight:500;color:#1f2937;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:160px;">'+p.name+'</div>'+price+'</div></a>';}).join('');if(!items.trim())return'';return'<div><a href="'+(g.href||'#')+'" style="display:block;padding:8px 14px 4px;font-size:11px;font-weight:700;color:#6b7280;text-transform:uppercase;letter-spacing:.06em;text-decoration:none;">'+g.label+'</a>'+items+'</div>';}).filter(Boolean).join('<div style="height:1px;background:#f3f4f6;margin:4px 0;"></div>');drop.innerHTML=html;var sec=t.closest('section');if(sec)wireTiles(sec);});}).catch(function(){});}if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();})();<\/script>`
    : ''

  const { css: dynamicCategoriesRowCss, hydrationAttrs: dynamicNavHydrationAttrs } = dynamicCategoriesRow

  const sectionFontStyle = fontCss(undefined, data.fontFamily) + (data.sticky ? 'position:sticky;top:0;z-index:9999' : '')
  return `<section data-component-title="Ru2-Mega-Menu-Header" data-headless-categories="true" data-component-props="${encodeURIComponent(JSON.stringify(data))}"${sectionFontStyle ? ` style="${sectionFontStyle}"` : ''}>
<style>
.ru-mega-item:hover .ru-mega-drop{display:block !important;}
.ru-pd{display:none;width:100%;border-top:1px solid #e5e7eb;overflow:hidden;}
${dynamicCategoriesRowCss}
${dynamicCategoriesRowCss ? renderMegaFitCss('Ru2-Mega-Menu-Header') : ''}
</style>
<nav style="${navStyle}"${dynamicNavHydrationAttrs}>
  ${mobileNav}
  <div data-nav-desktop="true" style="max-width:90rem;margin:0 auto;width:100%;display:grid;grid-template-columns:1fr 1fr 1fr;align-items:center;gap:1rem;">
    ${zone(cols.left,   'flex-start')}
    ${zone(cols.center, 'center')}
    ${zone(cols.right,  'flex-end')}
  </div>
  <div data-nav-desktop-lower="true">${lowerRow}</div>
</nav>
${hasMegaMenu ? '<div class="ru-pd"></div>' : ''}
${megaScript}</section>`
}


export interface OverflowLink { label: string; href: string; newTab?: boolean }
export interface Ru3NavLink { label: string; href: string; showDropdown: boolean; categoryFilter?: string; newTab?: boolean; position?: 'Before Categories' | 'After Categories' }

export interface Ru3MegaHeaderData extends BalanceBadgesData, CurrencySelectorData {
  logoUrl: string
  logoText: string
  logoWidth: number
  brandFontSize: number
  brandFontWeight: string
  fontFamily: string
  brandFont: string

  navLinks: Ru3NavLink[]
  navLinksAlign: string
  overflowLinks: OverflowLink[]
  // Standalone "Categories" trigger + auto-generated categories row — two
  // more, independent ways to show categories alongside the per-link
  // showDropdown above (any/all can be on at once).
  dynamicCategoriesFloating: boolean
  dynamicCategoriesInline: boolean
  showDynamicCategories: boolean
  maxCategories: number
  // Text colour used INSIDE the white per-link categories dropdown popup
  // only — kept separate from linkColor below, which colours the nav bar's
  // own trigger text.
  categoryDropdownTextColor: string
  linkFontSize: number
  linkFontWeight: string
  linkColor: string
  linkFont: string

  showSearch: boolean
  searchBarWidth: number
  cartUrl: string
  showCart: boolean
  accountUrl: string
  showAccount: boolean
  accountGuestLabel: string
  accountLoginLabel: string
  accountCartLabel: string

  bgColor: string
  textColor: string
  paddingY: number
  paddingX: number
  sticky: boolean
  showBottomBorder: boolean
  bottomBorderColor: string
}

export const ru3MegaHeaderDefaults: Ru3MegaHeaderData = {
  logoUrl: '',
  logoText: 'Brand',
  logoWidth: 120,
  brandFontSize: 20,
  brandFontWeight: '700',
  fontFamily: '',
  brandFont: '',

  navLinks: [
    { label: 'Home', href: '/', showDropdown: false },
  ],
  navLinksAlign: 'left',
  overflowLinks: [],
  dynamicCategoriesFloating: false,
  dynamicCategoriesInline: false,
  showDynamicCategories: false,
  maxCategories: 8,
  categoryDropdownTextColor: '#000000',
  linkFontSize: 14,
  linkFontWeight: '500',
  linkColor: '#1f2937',
  linkFont: '',

  showSearch: true,
  searchBarWidth: 1280,
  cartUrl: '/cart',
  showCart: true,
  ...balanceBadgesDefaults,
  ...currencySelectorDefaults,
  accountUrl: '/login',
  showAccount: true,
  accountGuestLabel: 'Guest',
  accountLoginLabel: 'Login',
  accountCartLabel: 'My Cart',

  bgColor: '#ffffff',
  textColor: '#1f2937',
  paddingY: 12,
  paddingX: 0,
  sticky: false,
  showBottomBorder: true,
  bottomBorderColor: '#e5e7eb',
}

export const ru3MegaHeaderFields: FieldConfig[] = [
  { key: '_h_font', label: 'Font', type: 'header' },
  fontField('fontFamily', 'Font Family'),

  { key: '_h_branding', label: 'Branding', type: 'header' },
  { key: 'logoUrl',         label: 'Logo Image',           type: 'image',
    placeholder: 'https://example.com/logo.png', noAspectRatio: true       },
  { key: 'logoText',        label: 'Brand Name',           type: 'text',
    placeholder: 'e.g. Acme Co'                                             },
  { key: 'logoWidth',       label: 'Logo Width (px)',      type: 'number',
    placeholder: '120'                                                      },
  { key: 'brandFontSize',   label: 'Brand Font Size (px)', type: 'number',
    placeholder: '20 — size of the brand text when no logo image is set'    },
  { key: 'brandFontWeight', label: 'Brand Font Weight',    type: 'select',
    options: ['400', '500', '600', '700', '800']                            },
  fontField('brandFont', 'Brand Font'),

  { key: '_h_navigation', label: 'Navigation', type: 'header' },
  {
    key: 'navLinks', label: 'Nav Links', type: 'list',
    listFields: [
      { key: 'label',        label: 'Label',                   type: 'text', placeholder: 'e.g. Apparel'          },
      { key: 'href',         label: 'URL',                     type: 'url',  placeholder: 'e.g. /apparel or https://…' },
      { key: 'showDropdown', label: 'Show Categories Dropdown', type: 'toggle', siteSpecific: true, cloneValue: false },
      { key: 'categoryFilter', label: 'Category Name (from backend)', type: 'text', siteSpecific: true, cloneValue: '',
        placeholder: 'e.g. Apparel — only that category\'s children show; blank shows all' },
      { key: 'newTab', label: 'Open in New Tab', type: 'toggle', default: false },
      { key: 'position', label: 'Position', type: 'select', options: ['Before Categories', 'After Categories'],
        default: 'Before Categories', placeholder: 'Where this link appears relative to the standalone categories dropdown/row' },
    ],
  },
  { key: 'navLinksAlign', label: 'Links Position', type: 'select', options: ['left', 'center', 'right'] },
  { key: 'syncCategoriesFromApi', label: 'Sync Categories from API', type: 'button' },
  {
    key: 'overflowLinks', label: 'Overflow Links (shown behind the + button)', type: 'list',
    listFields: [
      { key: 'label', label: 'Label', type: 'text', placeholder: 'e.g. Contact us' },
      { key: 'href',  label: 'URL',   type: 'url',  placeholder: 'e.g. /contactus' },
      { key: 'newTab', label: 'Open in New Tab', type: 'toggle', default: false },
    ],
  },
  { key: 'dynamicCategoriesFloating', label: 'Dynamic Categories (Floating)', type: 'toggle', siteSpecific: true, cloneValue: false },
  { key: 'dynamicCategoriesInline', label: 'Dynamic Categories (Inline)', type: 'toggle', siteSpecific: true, cloneValue: false },
  { key: 'showDynamicCategories', label: 'Show Categories Row (one item per category)', type: 'toggle', siteSpecific: true, cloneValue: false },
  { key: 'maxCategories', label: 'Max Categories Shown', type: 'number', placeholder: '8' },
  { key: 'categoryDropdownTextColor', label: 'Category Dropdown Text Colour', type: 'color',
    placeholder: 'Text colour inside the white categories dropdown popups — keep this dark regardless of Link Colour below' },
  { key: 'linkColor',       label: 'Link Colour',            type: 'color'   },
  { key: 'linkFontSize',    label: 'Link Font Size (px)',    type: 'number',
    placeholder: '14'                                                        },
  { key: 'linkFontWeight',  label: 'Link Font Weight',       type: 'select',
    options: ['400', '500', '600', '700']                                    },
  fontField('linkFont', 'Link Font'),

  { key: '_h_buttons', label: 'Buttons', type: 'header' },
  { key: 'showSearch',    label: 'Show Search Icon',    type: 'toggle' },
  { key: 'searchBarWidth', label: 'Search Bar Width (px)', type: 'number',
    placeholder: '1280'                                                    },
  { key: 'cartUrl',      label: 'Cart URL',           type: 'url'    },
  { key: 'showCart',     label: 'Show Cart Icon',     type: 'toggle' },
  ...balanceBadgesFields,
  ...currencySelectorFields,
  { key: 'accountUrl',   label: 'Login URL',          type: 'url'    },
  { key: 'showAccount',  label: 'Show Account Icon',  type: 'toggle' },
  { key: 'accountGuestLabel',    label: 'Account Dropdown: Guest Label',    type: 'text', placeholder: 'Guest'    },
  { key: 'accountLoginLabel',    label: 'Account Dropdown: Login Label',    type: 'text', placeholder: 'Login'    },
  { key: 'accountCartLabel',     label: 'Account Dropdown: Cart Label',     type: 'text', placeholder: 'My Cart'  },

  { key: '_h_style', label: 'Style', type: 'header' },
  { key: 'bgColor',         label: 'Background Colour',       type: 'color'   },

  { key: '_h_layout', label: 'Layout', type: 'header' },
  { key: 'paddingY',        label: 'Vertical Padding (px)',   type: 'number',
    placeholder: '12'                                                        },
  { key: 'paddingX',        label: 'Horizontal Padding (px)', type: 'number',
    placeholder: '16'                                                        },
  { key: 'sticky',          label: 'Sticky Navbar (stays fixed while scrolling)', type: 'toggle' },
  { key: 'showBottomBorder', label: 'Show Bottom Border',     type: 'toggle'  },
  { key: 'bottomBorderColor', label: 'Bottom Border Colour',  type: 'color'   },
]

export function renderRu3MegaHeader(data: Ru3MegaHeaderData): string {
  const navStyle = [
    `width:100%`,
    `box-sizing:border-box`,
    `background:${data.bgColor}`,
    `color:${data.textColor}`,
    `max-width:90rem`,
    `margin:0 auto`,
    `padding:${data.paddingY}px ${data.paddingX}px`,
    data.showBottomBorder ? `border-bottom:1px solid ${data.bottomBorderColor}` : '',
  ].filter(Boolean).join(';')

  const logoInner = data.logoUrl
    ? `<img src="${data.logoUrl}" alt="${data.logoText}" style="width:${data.logoWidth}px;height:auto;display:block;" />`
    : `<span data-field-key="logoText" style="font-size:${data.brandFontSize}px;font-weight:${data.brandFontWeight};color:inherit;${fontCss(data.brandFont, data.fontFamily)}">${data.logoText}</span>`
  const logoEl = `<a href="/" style="text-decoration:none;color:inherit;display:flex;align-items:center;">${logoInner}</a>`

  const linkStyle = `color:${data.linkColor};text-decoration:none;font-size:${data.linkFontSize}px;font-weight:${data.linkFontWeight};white-space:nowrap;${fontCss(data.linkFont, data.fontFamily)}`

  // Dropdown under a nav link shows the site's real category tree (same
  // CategoryNav/loadCategories mechanism used elsewhere) — not hand-picked
  // products. Any nav link can turn this on via its own toggle.
  //
  // navLinks is populated either by hand, or in bulk via the "Sync Categories
  // from API" button (EditorSidebar.client.vue), which fetches /api/categories
  // once and writes one entry per root category — showDropdown on for any
  // that have children. After syncing, entries are plain, editable Nav Links:
  // labels/URLs can be hand-tuned, and re-syncing preserves any URL you've
  // already edited (matched by label) while adding newly-appeared categories.
  //
  // Rendered items — navLinks and overflowLinks — share one shape: a
  // [data-nav-item] div inside a [data-rubikx-component="MainNavRow"] row.
  // This exact shape is read by mountCmsNavOverflow in the headless repo
  // (app/layouts/default.vue, branch feat/navbar-functions), which measures
  // available width at runtime and relocates whichever trailing items don't
  // fit into the "+" panel. A dropdown-enabled item also gets
  // data-category-name="<label>" so mountCmsCategoryNav can scope that
  // item's dropdown to just its own children — the label must exactly match
  // the real Odoo category's displayName/name (case/whitespace-sensitive) or
  // scoping silently falls back to showing the full tree. This repo only
  // emits the markup those functions read; it does no measurement itself.
  const renderStaticNavItem = (l: Ru3NavLink): string => {
    const pinned = l.href === '/' ? ` data-nav-pinned='true'` : ''
    if (l.showDropdown) {
      return `<div
        data-nav-item${pinned}
        data-rubikx-component='CategoryNav'
        data-category-name='${l.label}'
        data-on-mount='loadCategories'
        data-max-items='20'
        data-link-color='${data.categoryDropdownTextColor ?? '#000000'}'
        data-font-size='${data.linkFontSize}'
        data-font-weight='${data.linkFontWeight}'
        data-category-filter='${l.categoryFilter ?? ''}'
        style='position:relative;display:inline-block;' data-cat-nav='true'
      >
        <a href='${l.href}' style='${linkStyle}cursor:pointer;'${l.newTab ? ` target='_blank' rel='noopener noreferrer'` : ''}>${l.label} ▾</a>
        <div data-cat-dropdown='true' style='display:none;position:absolute;top:100%;left:0;background:#fff;min-width:200px;box-shadow:0 4px 12px rgba(0,0,0,0.1);border-radius:8px;padding:8px 0;z-index:100;margin-top:-2px;padding-top:4px;'>
          <span style='display:block;padding:8px 16px;color:#999;font-size:12px;font-style:italic;'>⟳ Loading…</span>
        </div>
      </div>`
    }
    return `<div data-nav-item${pinned}><a href='${l.href}' style='${linkStyle}'${l.newTab ? ` target='_blank' rel='noopener noreferrer'` : ''}>${l.label}</a></div>`
  }

  // Links marked 'After Categories' render after the standalone dropdown/row below;
  // everything else (undefined/'Before Categories') keeps its original spot, alongside
  // the overflow links/button which aren't split (no position control of their own).
  const beforeNavLinks = data.navLinks.filter(l => l.position !== 'After Categories')
  const afterNavLinks  = data.navLinks.filter(l => l.position === 'After Categories')
  const navLinksHtml = beforeNavLinks.map(renderStaticNavItem).join('')
  const navLinksHtmlAfter = afterNavLinks.map(renderStaticNavItem).join('')

  const overflowLinksHtml = data.overflowLinks
    .map(l => renderStaticNavItem({ ...l, showDropdown: false }))
    .join('')

  const linksHtml = navLinksHtml + overflowLinksHtml

  // Standalone "Categories" trigger — unscoped, shows the whole tree, same
  // mechanism Ru1-Navbar/Ru4-Navbar use. Independent of the per-link
  // showDropdown items above.
  const dynamicPlaceholder = (data.dynamicCategoriesFloating || data.dynamicCategoriesInline)
    ? `<div
        data-rubikx-component='CategoryNav'
        data-on-mount='loadCategories'
        data-max-items='20'
        data-label='Categories'
        data-link-color='${data.categoryDropdownTextColor ?? '#000000'}'
        data-font-size='${data.linkFontSize}'
        data-font-weight='${data.linkFontWeight}'
        data-category-dropdown-style='${data.dynamicCategoriesInline ? 'inline' : 'floating'}'
        style='position:relative;display:inline-block;' data-cat-nav='true'
      >
        <a style='${linkStyle}cursor:pointer;'>Categories ▾</a>
        <div data-cat-dropdown='true' style='display:none;position:absolute;top:100%;left:0;background:#fff;min-width:200px;box-shadow:0 4px 12px rgba(0,0,0,0.1);border-radius:8px;padding:8px 0;z-index:100;margin-top:-2px;padding-top:4px;'>
          <span style='display:block;padding:8px 16px;color:#999;font-size:12px;font-style:italic;'>⟳ Load Categories</span>
        </div>
      </div>`
    : ''

  // Second, independent way to show categories — one nav item PER top-level
  // category, auto-built by loadDynamicNav (same handler Ru5-Dynamic-Navbar
  // uses).
  const dynamicCategoriesRow = renderDynamicCategoriesRow(data, '2rem', '#000000')
  const { desktopEl: dynamicCategoriesRowEl, mobileEl: dynamicCategoriesMobileEl } = dynamicCategoriesRow

  // "+" overflow — always present but hidden by default; its dropdown starts
  // empty. mountCmsNavOverflow (headless repo) shows this wrapper and moves
  // whichever [data-nav-item] elements above don't fit into
  // [data-overflow-dropdown], rendering ones with children as an expandable
  // accordion. It binds its own hover show/hide on this trigger, so no
  // onclick is needed here (unlike the other self-contained toggles in this
  // header) — this one only works once that headless function runs.
  const overflowHtml = `<div data-rubikx-component="NavOverflow" style="position:relative;display:none;">
        <span style="${linkStyle}cursor:pointer;">+</span>
        <div data-overflow-dropdown="true" style="display:none;position:absolute;top:100%;left:0;min-width:180px;background:#fff;border:1px solid #e5e7eb;border-radius:8px;box-shadow:0 8px 24px rgba(0,0,0,.12);z-index:100;overflow:hidden;padding:4px 0;"></div>
      </div>`

  const iconLabelStyle = `display:flex;flex-direction:column;align-items:center;gap:2px;color:${data.textColor};text-decoration:none;font-size:11px;background:none;border:none;cursor:pointer;`

  const searchEl = data.showSearch
    ? `<button type="button" class="ru3-search-toggle" onclick="(function(btn){var sec=btn.closest('section');var bar=sec.querySelector('[data-ru3-search-bar]');var open=bar.style.display==='block';bar.style.display=open?'none':'block';if(!open){var inp=bar.querySelector('input');if(inp)setTimeout(function(){inp.focus()},0);}})(this)" style="${iconLabelStyle}">${icon('magnifyingGlass', { size: 20 })}<span>Search</span></button>`
    : ''

  const balanceEl = renderBalanceBadges(data)
  const cartEl = data.showCart
    ? `<span data-rubikx-component="CartBadge" data-on-mount="loadCartCount" style="position:relative;display:inline-flex;">
    <a href="${data.cartUrl}" style="${iconLabelStyle}">${icon('shoppingCart', { size: 20 })}<span>My Cart</span></a>
  </span>`
    : ''

  // Plain inline onclick (not a data-on-mount hydration handler) — this
  // fragment is embedded directly into Odoo's own page template on publish,
  // where this app's Nuxt plugin (rubikx-hydration.client.ts) never loads.
  // Same self-contained-closure convention already used by the mobile
  // drawer, search toggle and overflow "+" button above, so it works
  // identically in the builder preview and on the live published page.
  const accountEl = data.showAccount
    ? `<div style="position:relative;display:flex;flex-direction:column;align-items:center;">
    <button type="button" onclick="(function(btn){var d=btn.nextElementSibling;var open=d.style.display==='block';document.querySelectorAll('[data-ru3-account-drop]').forEach(function(x){x.style.display='none'});d.style.display=open?'none':'block';event.stopPropagation();})(this)" style="${iconLabelStyle}">${icon('user', { size: 20 })}<span style="display:flex;align-items:center;gap:2px;">Account${icon('chevronDown', { size: 12 })}</span></button>
    <div data-ru3-account-drop style="display:none;position:absolute;top:calc(100% + 10px);right:0;background:#fff;border-radius:8px;box-shadow:0 4px 12px rgba(0,0,0,.12);min-width:170px;z-index:9999;padding:6px 0;">
      <div style="padding:8px 16px;font-size:14px;font-weight:700;color:#111827;">${data.accountGuestLabel}</div>
      <a href="${data.accountUrl}" style="display:block;padding:8px 16px;font-size:14px;font-weight:700;color:#1f2937;text-decoration:none;">${data.accountLoginLabel}</a>
      <div style="height:1px;background:#f3f4f6;margin:4px 0;"></div>
      <a href="${data.cartUrl}" style="display:block;padding:8px 16px;font-size:14px;font-weight:500;color:#1f2937;text-decoration:none;">${data.accountCartLabel}</a>
    </div>
  </div>`
    : ''

  // Flat list for the mobile drawer, mirroring desktop's navLinks/overflowLinks
  // one-to-one — no separate live-fetch mechanism needed anymore (the old
  // "Categories" placeholder + mountCmsMobileCategoryNav route independently
  // rebuilt every real category from categoriesMaster, which duplicated
  // whatever "Sync Categories from API" already wrote into navLinks — same
  // duplicate-source bug as the desktop one, just on mobile). Dropdown-enabled
  // items reuse mountCmsCategoryNav's exact population mechanism (same
  // data-rubikx-component="CategoryNav" + data-category-name shape desktop
  // uses), just with a self-contained onclick chevron instead of hover, since
  // hover isn't a reliable mobile interaction — no headless changes needed,
  // mountCmsCategoryNav already populates any matching element regardless of
  // where it lives in the DOM.
  const renderMobileNavItem = (l: Ru3NavLink): string => {
    if (!l.showDropdown) {
      return `<a href="${l.href}" style="display:block;padding:0.75rem 0;font-size:1.125rem;font-weight:500;color:${data.textColor};text-decoration:none;border-bottom:1px solid #f3f4f6;"${l.newTab ? ' target="_blank" rel="noopener noreferrer"' : ''}>${l.label}</a>`
    }
    return `<div data-rubikx-component='CategoryNav' data-category-name='${l.label}' data-category-filter='${l.categoryFilter ?? ''}' data-on-mount='loadCategories' data-max-items='20' data-link-color='${data.textColor}' data-font-size='18' data-font-weight='500' style='border-bottom:1px solid #f3f4f6;'>
      <div style='display:flex;align-items:center;justify-content:space-between;'>
        <a href='${l.href}' style='flex:1;display:block;padding:0.75rem 0;font-size:1.125rem;font-weight:500;color:${data.textColor};text-decoration:none;'${l.newTab ? ` target='_blank' rel='noopener noreferrer'` : ''}>${l.label}</a>
        <button type='button' onclick="(function(btn){var d=btn.parentElement.nextElementSibling;var open=d.style.display==='block';d.style.display=open?'none':'block';event.stopPropagation();})(this)" style='background:none;border:none;padding:0.75rem;cursor:pointer;color:${data.textColor};font-size:14px;'>▾</button>
      </div>
      <div data-cat-dropdown='true' style='display:none;padding-left:1rem;padding-bottom:0.5rem;'>
        <span style='display:block;padding:6px 0;color:#999;font-size:12px;font-style:italic;'>⟳ Loading…</span>
      </div>
    </div>`
  }

  const navLinksMobileHtml = data.navLinks.map(renderMobileNavItem).join('')
  const overflowLinksMobileHtml = data.overflowLinks
    .map(l => renderMobileNavItem({ ...l, showDropdown: false }))
    .join('')
  const mobileDrawerLinks = navLinksMobileHtml + overflowLinksMobileHtml

  const mobileSearchEl = data.showSearch
    ? `<div style="display:flex;align-items:center;border:1px solid #e5e7eb;border-radius:0.375rem;padding:0 0.5rem;gap:0.5rem;background:#fff;margin-bottom:1rem;">
        ${icon('magnifyingGlass', { size: 20, stroke: '#6b7280', style: 'flex-shrink:0;' })}
        <input type="text" placeholder="Search" data-rubikx-component="SearchBar" data-on-mount="loadSearch" style="border:none;outline:none;background:#fff;font-size:0.875rem;width:100%;padding:0.5rem 0;" />
      </div>`
    : ''

  const mobileAccountLinks = data.showAccount
    ? `<a href="${data.accountUrl}" style="display:flex;align-items:center;justify-content:center;border:1px solid ${data.textColor};border-radius:0.375rem;padding:0.625rem 1rem;font-size:0.875rem;font-weight:500;color:${data.textColor};text-decoration:none;">Login</a>`
    : ''

  const { css: dynamicCategoriesRowCss } = dynamicCategoriesRow

  const mobileNav = `
<style>
  [data-nav-mobile] { display: none; }
  [data-nav-desktop] { display: grid; }
  @media (max-width: 1024px) {
    [data-nav-mobile] { display: flex !important; }
    [data-nav-desktop] { display: none !important; }
  }
  ${dynamicCategoriesRowCss}
  ${dynamicCategoriesRowCss ? renderMegaFitCss('Ru3-Mega-Header') : ''}
</style>
<!-- Mobile header -->
<div data-nav-mobile="true" style="display:none;align-items:center;justify-content:space-between;padding:1.25rem ${data.paddingX}px;${data.showBottomBorder ? `border-bottom:1px solid ${data.bottomBorderColor};` : ''}">
  ${logoEl}
  <div style="display:flex;align-items:center;gap:1rem;">
    ${data.showCart ? `<span data-rubikx-component="CartBadge" data-on-mount="loadCartCount" style="position:relative;display:inline-flex;"><a href="${data.cartUrl}" style="color:${data.textColor};display:inline-flex;">${icon('shoppingCart', { size: 22 })}</a></span>` : ''}
    <button onclick="(function(btn){var s=btn.closest('section');var d=s&&s.querySelector('[data-mobile-drawer]');var o=s&&s.querySelector('[data-mobile-overlay]');if(d){d.style.transform='translateX(0)';}if(o){o.style.display='block';}document.body.style.overflow='hidden';})(this);event.stopPropagation();" style="background:none;border:none;cursor:pointer;padding:0;display:inline-flex;align-items:center;">
      <svg width="24" height="24" fill="none" viewBox="0 0 24 24" stroke="${data.textColor}" stroke-width="1.5"><path stroke-linecap="round" stroke-linejoin="round" d="M4 6h16M4 12h16M4 18h16"/></svg>
    </button>
  </div>
</div>
<!-- Drawer -->
<div data-mobile-drawer="true" style="position:fixed;top:0;left:0;width:320px;max-width:85vw;height:100vh;background:#fff;z-index:99999;transform:translateX(-100%);transition:transform 0.3s ease;box-shadow:4px 0 24px rgba(0,0,0,0.15);overflow-y:auto;padding:1.5rem;">
  <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:1.5rem;">
    ${logoEl}
    <button onclick="(function(btn){var d=document.querySelector('[data-mobile-drawer]');var o=document.querySelector('[data-mobile-overlay]');if(d){d.style.transform='translateX(-100%)';}if(o){o.style.display='none';}document.body.style.overflow='';})(this);event.stopPropagation();" style="background:none;border:none;cursor:pointer;padding:0.25rem;display:flex;align-items:center;">
      ${icon('xMark', { size: 24, stroke: data.textColor })}
    </button>
  </div>
  ${renderBalanceBadges(data, 'compact', 'margin-bottom:1rem;')}
  ${mobileSearchEl}
  <div style="display:flex;flex-direction:column;">
    ${mobileDrawerLinks}
    ${(data.dynamicCategoriesFloating || data.dynamicCategoriesInline) ? `<a style="display:block;padding:0.75rem 0;font-size:1.125rem;font-weight:500;color:${data.textColor};text-decoration:none;border-bottom:1px solid #f3f4f6;cursor:pointer;">Categories</a>` : ''}
    ${dynamicCategoriesMobileEl}
  </div>
  <div style="display:flex;flex-direction:column;gap:0.75rem;margin-top:1.5rem;">
    ${mobileAccountLinks}
  </div>
</div>
<!-- Overlay -->
<div data-mobile-overlay="true" onclick="(function(el){var d=document.querySelector('[data-mobile-drawer]');if(d){d.style.transform='translateX(-100%)';}el.style.display='none';document.body.style.overflow='';})(this);" style="display:none;position:fixed;inset:0;background:rgba(0,0,0,0.5);z-index:99998;"></div>`

  const isCenterLinks = data.navLinksAlign === 'center'
  const navLinksJustify = data.navLinksAlign === 'right' ? 'flex-end' : 'flex-start'

  const sectionStyle = `width:100%;display:block;${fontCss(undefined, data.fontFamily)}${data.sticky ? 'position:sticky;top:0;z-index:9999;' : ''}`

  const { hydrationAttrs: dynamicNavHydrationAttrs } = dynamicCategoriesRow

  return `<section data-component-title="Ru3-Mega-Header" data-headless-categories="true" data-component-props="${encodeURIComponent(JSON.stringify(data))}" style="${sectionStyle}">
<nav style="${navStyle}"${dynamicNavHydrationAttrs}>
  ${mobileNav}
  <div data-nav-desktop="true" style="width:100%;${isCenterLinks ? 'display:grid;grid-template-columns:1fr minmax(0,auto) 1fr;' : 'display:flex;'}align-items:center;gap:3rem;">
    <div style="display:flex;align-items:center;flex-shrink:0;${isCenterLinks ? 'justify-self:start;' : ''}">${logoEl}</div>
    <nav data-rubikx-component="MainNavRow" data-on-mount="loadNavOverflow" style="display:flex;align-items:center;justify-content:${isCenterLinks ? 'center' : navLinksJustify};gap:2rem;min-width:0;${isCenterLinks ? '' : 'flex:1;'}">${linksHtml}${overflowHtml}${dynamicPlaceholder}${dynamicCategoriesRowEl}${navLinksHtmlAfter}</nav>
    <div style="display:flex;align-items:center;justify-content:flex-end;gap:2.5rem;flex-shrink:0;${isCenterLinks ? 'justify-self:end;' : ''}">${searchEl}${renderCurrencySelector(data)}${balanceEl}${cartEl}${accountEl}</div>
  </div>
  <div data-ru3-search-bar style="display:none;border-top:1px solid ${data.bottomBorderColor};">
    <div style="max-width:${data.searchBarWidth}px;margin:0 auto;width:100%;padding:0.75rem ${data.paddingX}px;">
      <div style="position:relative;display:flex;">
        <input type="text" placeholder="Search" data-rubikx-component="SearchBar" data-on-mount="loadSearch" style="flex:1;border:1px solid #d1d5db;border-radius:0.375rem 0 0 0.375rem;padding:0.6rem 1rem;font-size:0.875rem;outline:none;" />
        <button type="button" style="background:#111827;color:#fff;border:none;border-radius:0 0.375rem 0.375rem 0;padding:0 1.25rem;cursor:pointer;display:flex;align-items:center;justify-content:center;">${icon('magnifyingGlass', { size: 18, stroke: '#fff' })}</button>
      </div>
    </div>
  </div>
</nav>
</section>`
}


export interface Ru4NavLink { label: string; url: string; visible?: boolean; newTab?: boolean; position?: 'Before Categories' | 'After Categories' }

export interface Ru4NavbarData extends BalanceBadgesData, CurrencySelectorData {
  logoUrl: string
  logoText: string
  logoWidth: number
  brandFontSize: number
  brandFontWeight: string
  fontFamily: string
  brandFont: string

  navLinks: Ru4NavLink[]
  navLinksAlign: string
  dynamicCategories: boolean
  // One nav item PER top-level category, auto-built from the live category
  // tree by loadDynamicNav — a second, independent way to show categories
  // alongside the "Categories" dropdown above (both can be on at once).
  showDynamicCategories: boolean
  // Not editable any more ("Edit Categories" replaces it); kept optional only
  // so previously saved blocks stay type-valid.
  maxCategories?: number
  // "Edit Categories" box — see renderStaticCategoriesRow.
  categoryOverrides: CategoryOverride[]
  // Text colour used INSIDE the white "Categories" dropdown popup only —
  // kept separate from linkColor below, which colours the nav bar's own
  // trigger text.
  categoryDropdownTextColor: string
  linkColor: string
  linkFontSize: number
  linkFontWeight: string
  linkFont: string

  showSignIn: boolean
  signInLabel: string
  signInUrl: string
  showCreateAccount: boolean
  createAccountLabel: string
  createAccountUrl: string
  authLinksColor: string

  showSearch: boolean
  searchPlaceholder: string
  searchBarWidth: number
  searchColor: string

  showCart: boolean
  cartUrl: string
  cartColor: string

  bgColor: string
  textColor: string
  paddingY: number
  paddingX: number
  sticky: boolean
  showBottomBorder: boolean
  bottomBorderColor: string
}

export const ru4NavbarDefaults: Ru4NavbarData = {
  logoUrl: '',
  logoText: 'Your Logo',
  logoWidth: 140,
  brandFontSize: 20,
  brandFontWeight: '700',
  fontFamily: '',
  brandFont: '',

  navLinks: [
    { label: 'Home', url: '/', visible: true },
    { label: 'Shop', url: '/shop', visible: true },
    { label: 'Contact Us', url: '/contactus', visible: true },
  ],
  navLinksAlign: 'left',
  dynamicCategories: false,
  showDynamicCategories: false,
  categoryOverrides: [],
  categoryDropdownTextColor: '#000000',
  linkColor: '#111827',
  linkFontSize: 14,
  linkFontWeight: '500',
  linkFont: '',

  showSignIn: true,
  signInLabel: 'Sign In',
  signInUrl: '/login',
  showCreateAccount: true,
  createAccountLabel: 'Create an account',
  createAccountUrl: '/registration',
  authLinksColor: '#111827',

  showSearch: true,
  searchPlaceholder: 'Search',
  searchBarWidth: 1600,
  searchColor: '#111827',

  showCart: true,
  ...balanceBadgesDefaults,
  ...currencySelectorDefaults,
  cartUrl: '/cart',
  cartColor: '#111827',

  bgColor: '#ffffff',
  textColor: '#111827',
  paddingY: 14,
  paddingX: 16,
  sticky: false,
  showBottomBorder: false,
  bottomBorderColor: '#e5e7eb',
}

export const ru4NavbarFields: FieldConfig[] = [
  { key: '_h_font', label: 'Font', type: 'header' },
  fontField('fontFamily', 'Font Family'),

  { key: '_h_branding', label: 'Branding', type: 'header' },
  { key: 'logoUrl', label: 'Logo Image', type: 'image', noAspectRatio: true },
  { key: 'logoText', label: 'Logo Alt Text / Brand Name', type: 'text',
    placeholder: 'Used as the logo image\'s alt text, and shown instead when no logo image is set' },
  { key: 'logoWidth', label: 'Logo Width (px)', type: 'number', step: 4, placeholder: '140' },
  { key: 'brandFontSize', label: 'Brand Font Size (px)', type: 'number', step: 1, placeholder: '20' },
  { key: 'brandFontWeight', label: 'Brand Font Weight', type: 'select', options: ['400', '500', '600', '700', '800'] },
  fontField('brandFont', 'Brand Font'),

  { key: '_h_navigation', label: 'Navigation', type: 'header' },
  {
    key: 'navLinks', label: 'Nav Links', type: 'list',
    listFields: [
      { key: 'label', label: 'Label', type: 'text' },
      { key: 'url', label: 'URL', type: 'url' },
      { key: 'visible', label: 'Visible', type: 'toggle' },
      { key: 'newTab', label: 'Open in New Tab', type: 'toggle', default: false },
      { key: 'position', label: 'Position', type: 'select', options: ['Before Categories', 'After Categories'],
        default: 'Before Categories', placeholder: 'Where this link appears relative to categories' },
    ],
  },
  { key: 'navLinksAlign', label: 'Links Position', type: 'select', options: ['left', 'center', 'right'] },
  { key: 'dynamicCategories', label: 'Dynamic Categories', type: 'toggle', siteSpecific: true, cloneValue: false },
  { key: 'showDynamicCategories', label: 'Show Categories Row (one item per category)', type: 'toggle', siteSpecific: true, cloneValue: false },
  categoryPickerField(),
  { key: 'categoryDropdownTextColor', label: 'Category Dropdown Text Colour', type: 'color',
    placeholder: 'Text colour inside the white "Categories" dropdown popup — keep this dark regardless of Link Colour below' },
  { key: 'linkColor', label: 'Link Colour', type: 'color' },
  { key: 'linkFontSize', label: 'Link Font Size (px)', type: 'number', step: 1, placeholder: '14' },
  { key: 'linkFontWeight', label: 'Link Font Weight', type: 'select', options: ['400', '500', '600', '700', '800'] },
  fontField('linkFont', 'Link Font'),

  { key: '_h_auth', label: 'Sign In / Account', type: 'header' },
  { key: 'showSignIn', label: 'Show Sign In', type: 'toggle' },
  { key: 'signInLabel', label: 'Sign In Label', type: 'text' },
  { key: 'signInUrl', label: 'Sign In URL', type: 'url' },
  { key: 'showCreateAccount', label: 'Show Create an Account', type: 'toggle' },
  { key: 'createAccountLabel', label: 'Create Account Label', type: 'text' },
  { key: 'createAccountUrl', label: 'Create Account URL', type: 'url' },
  { key: 'authLinksColor', label: 'Sign In / Create Account Colour', type: 'color' },

  { key: '_h_search', label: 'Search', type: 'header' },
  { key: 'showSearch', label: 'Show Search Icon', type: 'toggle' },
  { key: 'searchPlaceholder', label: 'Search Placeholder', type: 'text' },
  { key: 'searchBarWidth', label: 'Search Bar Width (px)', type: 'number', step: 10, placeholder: '1280' },
  { key: 'searchColor', label: 'Search Icon / Text Colour', type: 'color' },

  { key: '_h_cart', label: 'Cart', type: 'header' },
  { key: 'showCart', label: 'Show Cart Icon', type: 'toggle' },
  ...balanceBadgesFields,
  ...currencySelectorFields,
  { key: 'cartUrl', label: 'Cart URL', type: 'url' },
  { key: 'cartColor', label: 'Cart Icon Colour', type: 'color' },

  { key: '_h_style', label: 'Style', type: 'header' },
  { key: 'bgColor', label: 'Background Colour', type: 'color' },
  { key: 'textColor', label: 'Text / Icon Colour', type: 'color' },

  { key: '_h_layout', label: 'Layout', type: 'header' },
  { key: 'paddingY', label: 'Vertical Padding (px)', type: 'number', step: 4, placeholder: '14' },
  { key: 'paddingX', label: 'Horizontal Padding (px)', type: 'number', step: 4, placeholder: '24' },
  { key: 'showBottomBorder', label: 'Show Bottom Border', type: 'toggle' },
  { key: 'bottomBorderColor', label: 'Bottom Border Colour', type: 'color' },
]

export function renderRu4Navbar(data: Ru4NavbarData): string {
  const navStyle = [
    `width:100%`,
    `box-sizing:border-box`,
    `background:${data.bgColor}`,
    `color:${data.textColor}`,
    `max-width:90rem`,
    `margin:0 auto`,
    `padding:${data.paddingY}px ${data.paddingX}px`,
    data.showBottomBorder ? `border-bottom:1px solid ${data.bottomBorderColor}` : '',
  ].filter(Boolean).join(';')

  const logoInner = data.logoUrl
    ? `<img src="${data.logoUrl}" alt="${data.logoText}" style="width:${data.logoWidth}px;height:auto;display:block;" />`
    : `<span data-field-key="logoText" style="font-size:${data.brandFontSize}px;font-weight:${data.brandFontWeight};color:inherit;${fontCss(data.brandFont, data.fontFamily)}">${data.logoText}</span>`
  const logoEl = `<a href="/" style="text-decoration:none;color:inherit;display:flex;align-items:center;">${logoInner}</a>`

  const linkStyle = `color:${data.linkColor};font-size:${data.linkFontSize}px;font-weight:${data.linkFontWeight};text-decoration:none;white-space:nowrap;${fontCss(data.linkFont, data.fontFamily)}`

  const visibleNavLinks = data.navLinks.filter(l => l.visible !== false)
  // Links with position 'After Categories' sit after the categories block;
  // everything else (no position set, or 'Before Categories') sits before it.
  // This preserves backward-compatibility: existing saved links that have no
  // position field default to 'Before Categories' automatically.
  const beforeLinks = visibleNavLinks.filter(l => l.position !== 'After Categories')
  const afterLinks  = visibleNavLinks.filter(l => l.position === 'After Categories')

  const makeLinksHtml = (links: Ru4NavLink[]) =>
    links.map(l => `<a href="${l.url}" style="${linkStyle}"${l.newTab ? ' target="_blank" rel="noopener noreferrer"' : ''}>${l.label}</a>`).join('')

  const staticLinksHtml = makeLinksHtml(beforeLinks)
  const staticLinksAfterHtml = makeLinksHtml(afterLinks)
  const dynamicCategoriesHtml = data.dynamicCategories
    ? `<div
        data-rubikx-component='CategoryNav'
        data-on-mount='loadCategories'
        data-max-items='20'
        data-link-color='${data.categoryDropdownTextColor ?? '#000000'}'
        data-font-size='${data.linkFontSize}'
        data-font-weight='${data.linkFontWeight}'
        style='position:relative;display:inline-block;' data-cat-nav='true'
      >
        <a style='${linkStyle}cursor:pointer;'>Categories ▾</a>
        <div data-cat-dropdown='true' style='display:none;position:absolute;top:100%;left:0;background:#fff;min-width:200px;box-shadow:0 4px 12px rgba(0,0,0,0.1);border-radius:8px;padding:8px 0;z-index:100;margin-top:-2px;padding-top:4px;'>
          <span style='display:block;padding:8px 16px;color:#999;font-size:12px;font-style:italic;'>⟳ Load Categories</span>
        </div>
      </div>`
    : ''
  // Second, independent way to show categories — one nav item PER top-level
  // category, auto-built by loadDynamicNav (same handler Ru5-Dynamic-Navbar
  // uses). Can be on at the same time as the "Categories" dropdown above.
  // "Edit Categories" box used → static row of exactly the checked
  // categories (renderStaticCategoriesRow); otherwise the live row, every
  // category (no Max Categories limit).
  const dynamicCategoriesRow = renderStaticCategoriesRow(data, {
    enabled: !!data.showDynamicCategories, gap: '1.75rem', paddingX: data.paddingX, fallbackColor: '#000000', headless: true,
  }) ?? renderDynamicCategoriesRow(data, '1.75rem', '#000000', { unlimited: true })
  const { desktopEl: dynamicCategoriesRowEl, mobileEl: dynamicCategoriesMobileEl } = dynamicCategoriesRow
  const navLinksJustifyMap: Record<string, string> = { left: 'flex-start', center: 'center', right: 'flex-end' }
  const linksEl = `<nav style="display:flex;align-items:center;justify-content:${navLinksJustifyMap[data.navLinksAlign] ?? 'flex-start'};gap:1.75rem;">${staticLinksHtml}${dynamicCategoriesHtml}${dynamicCategoriesRowEl}${staticLinksAfterHtml}</nav>`

  const authLinksArr = [
    data.showSignIn ? `<a href="${data.signInUrl}" data-auth-signin-btn="true" style="color:${data.authLinksColor};font-size:0.875rem;font-weight:500;text-decoration:none;white-space:nowrap;${fontCss(data.linkFont, data.fontFamily)}">${data.signInLabel}</a>` : '',
    data.showCreateAccount ? `<a href="${data.createAccountUrl}" data-auth-signin-btn="true" style="color:${data.authLinksColor};font-size:0.875rem;font-weight:500;text-decoration:none;white-space:nowrap;${fontCss(data.linkFont, data.fontFamily)}">${data.createAccountLabel}</a>` : '',
  ].filter(Boolean)
  const authLinksEl = authLinksArr.length
    ? `<div style="display:flex;align-items:center;gap:0.5rem;flex-shrink:0;">${authLinksArr.join('<span style="opacity:0.5;">|</span>')}</div>`
    : ''
  const authStateEl = (data.showSignIn || data.showCreateAccount)
    ? `<span data-rubikx-component="AuthState" data-on-mount="loadAuthState" data-sign-in-url="${data.signInUrl}" data-profile-url="/me/personal" data-text-color="${data.authLinksColor}" style="position:relative;display:none;align-items:center;flex-shrink:0;"></span>`
    : ''

  const searchToggleEl = data.showSearch
    ? `<button type="button" onclick="(function(btn){var sec=btn.closest('section');var bar=sec.querySelector('[data-ru4-search-bar]');var open=bar.style.display==='block';bar.style.display=open?'none':'block';var s=btn.querySelector('[data-icon-search]');var x=btn.querySelector('[data-icon-close]');if(s)s.style.display=open?'inline-flex':'none';if(x)x.style.display=open?'none':'inline-flex';if(!open){var inp=bar.querySelector('input');if(inp)setTimeout(function(){inp.focus()},0);}})(this)" style="background:none;border:none;cursor:pointer;padding:0;display:inline-flex;align-items:center;color:${data.searchColor};flex-shrink:0;">
        <span data-icon-search style="display:inline-flex;">${icon('magnifyingGlass', { size: 20 })}</span>
        <span data-icon-close style="display:none;">${icon('xMark', { size: 20 })}</span>
      </button>`
    : ''

  const balanceEl = renderBalanceBadges(data)
  const cartEl = data.showCart
    ? `<span data-rubikx-component="CartBadge" data-on-mount="loadCartCount" data-cart-url="${data.cartUrl}" data-text-color="${data.cartColor}" style="position:relative;display:inline-flex;flex-shrink:0;"><a href="${data.cartUrl}" style="color:${data.cartColor};display:inline-flex;">${icon('shoppingCart', { size: 20 })}</a></span>`
    : ''

  const rightClusterEl = `<div style="display:flex;align-items:center;justify-content:flex-end;gap:1.5rem;flex-shrink:0;">${authLinksEl}${authStateEl}${searchToggleEl}${renderCurrencySelector(data)}${balanceEl}${cartEl}</div>`

  const mobileDrawerLinks = visibleNavLinks.map(l =>
    `<a href="${l.url}" style="display:block;padding:0.75rem 0;font-size:1.125rem;font-weight:500;color:${data.textColor};text-decoration:none;border-bottom:1px solid rgba(255,255,255,0.15);"${l.newTab ? ' target="_blank" rel="noopener noreferrer"' : ''}>${l.label}</a>`
  ).join('')

  const mobileSearchEl = data.showSearch
    ? `<div style="display:flex;align-items:center;border:1px solid #e5e7eb;border-radius:0.5rem;padding:0.5rem 0.75rem;gap:0.5rem;background:#fff;margin-bottom:1rem;">
        ${icon('magnifyingGlass', { size: 18, stroke: '#9ca3af' })}
        <input type="text" placeholder="${data.searchPlaceholder}" data-rubikx-component="SearchBar" data-on-mount="loadSearch" style="border:none;outline:none;background:#fff;font-size:0.875rem;width:100%;color:#111827;padding:0.25rem 0;" />
      </div>`
    : ''

  const { css: dynamicCategoriesRowCss } = dynamicCategoriesRow

  const mobileNav = `
<style>
  [data-nav-mobile] { display: none; }
  [data-nav-desktop] { display: flex; }
  @media (max-width: 1024px) {
    [data-nav-mobile] { display: flex !important; }
    [data-nav-desktop] { display: none !important; }
  }
  ${dynamicCategoriesRowCss}
  /* Ru4 only: mega dropdown width follows its column count (data-mega-cols,
     max 4 across, extra columns wrap to a new row) at ~220px per column,
     opening under its own nav item, left-aligned with it. Not scoped to :hover
     on purpose: the live site hides the dropdown 200ms AFTER mouseleave, and
     hover-only rules made it flash the full-width Ru5 style during that gap.
     The :hover twin is needed too: the shared [data-mega-contained]:hover rule
     (width:auto) out-specifies the plain selector while hovered. */
  section[data-component-title="Ru4-Navbar"] nav[data-rubikx-component="DynamicCategoryNav"] [data-cat-nav][data-mega] { position: relative !important; --ru4-cols: 4; }
  section[data-component-title="Ru4-Navbar"] nav[data-rubikx-component="DynamicCategoryNav"] [data-cat-nav][data-mega][data-mega-cols="1"] { --ru4-cols: 1; }
  section[data-component-title="Ru4-Navbar"] nav[data-rubikx-component="DynamicCategoryNav"] [data-cat-nav][data-mega][data-mega-cols="2"] { --ru4-cols: 2; }
  section[data-component-title="Ru4-Navbar"] nav[data-rubikx-component="DynamicCategoryNav"] [data-cat-nav][data-mega][data-mega-cols="3"] { --ru4-cols: 3; }
  section[data-component-title="Ru4-Navbar"] nav[data-rubikx-component="DynamicCategoryNav"] [data-cat-nav][data-mega] [data-cat-dropdown],
  section[data-component-title="Ru4-Navbar"] nav[data-rubikx-component="DynamicCategoryNav"] [data-cat-nav][data-mega]:hover [data-cat-dropdown] { left: 0 !important; right: auto !important; width: calc(var(--ru4-cols) * 220px) !important; min-width: 0 !important; max-width: calc(100vw - 32px) !important; box-sizing: border-box; border-radius: 8px !important; }
  section[data-component-title="Ru4-Navbar"] nav[data-rubikx-component="DynamicCategoryNav"] [data-cat-nav][data-mega] [data-cat-dropdown-inner] { grid-template-columns: repeat(var(--ru4-cols), minmax(0, 1fr)) !important; }
</style>
<!-- Mobile header -->
<div data-nav-mobile="true" style="display:none;align-items:center;justify-content:space-between;padding:1rem ${data.paddingX}px;${data.showBottomBorder ? `border-bottom:1px solid ${data.bottomBorderColor};` : ''}">
  ${logoEl}
  <div style="display:flex;align-items:center;gap:1rem;">
    ${data.showCart ? `<span data-rubikx-component="CartBadge" data-on-mount="loadCartCount" data-cart-url="${data.cartUrl}" data-text-color="${data.textColor}" style="position:relative;display:inline-flex;"><a href="${data.cartUrl}" style="color:${data.textColor};display:inline-flex;">${icon('shoppingCart', { size: 22 })}</a></span>` : ''}
    <button onclick="(function(btn){var s=btn.closest('section');var d=s&&s.querySelector('[data-mobile-drawer]');var o=s&&s.querySelector('[data-mobile-overlay]');if(d){d.style.transform='translateX(0)';}if(o){o.style.display='block';}document.body.style.overflow='hidden';})(this);event.stopPropagation();" style="background:none;border:none;cursor:pointer;padding:0;display:inline-flex;align-items:center;">
      <svg width="24" height="24" fill="none" viewBox="0 0 24 24" stroke="${data.textColor}" stroke-width="1.5"><path stroke-linecap="round" stroke-linejoin="round" d="M4 6h16M4 12h16M4 18h16"/></svg>
    </button>
  </div>
</div>
<!-- Drawer -->
<div data-mobile-drawer="true" style="position:fixed;top:0;left:0;width:320px;max-width:85vw;height:100vh;background:${data.bgColor};color:${data.textColor};z-index:99999;transform:translateX(-100%);transition:transform 0.3s ease;box-shadow:4px 0 24px rgba(0,0,0,0.15);overflow-y:auto;padding:1.5rem;">
  <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:1.5rem;">
    ${logoEl}
    <button onclick="(function(btn){var d=document.querySelector('[data-mobile-drawer]');var o=document.querySelector('[data-mobile-overlay]');if(d){d.style.transform='translateX(-100%)';}if(o){o.style.display='none';}document.body.style.overflow='';})(this);event.stopPropagation();" style="background:none;border:none;cursor:pointer;padding:0.25rem;display:flex;align-items:center;">
      ${icon('xMark', { size: 24, stroke: data.textColor })}
    </button>
  </div>
  ${renderBalanceBadges(data, 'compact', 'margin-bottom:1rem;')}
  ${mobileSearchEl}
  <div style="display:flex;flex-direction:column;">
    ${mobileDrawerLinks}
    ${data.dynamicCategories ? `<a style="display:block;padding:0.75rem 0;font-size:1.125rem;font-weight:500;color:${data.textColor};text-decoration:none;border-bottom:1px solid rgba(255,255,255,0.15);cursor:pointer;">Categories</a>` : ''}
    ${dynamicCategoriesMobileEl}
  </div>
  <div style="display:flex;flex-direction:column;gap:0.75rem;margin-top:1.5rem;">
    ${data.showSignIn ? `<a href="${data.signInUrl}" data-auth-signin-btn="true" style="display:flex;align-items:center;justify-content:center;border:1px solid ${data.textColor};border-radius:0.375rem;padding:0.625rem 1rem;font-size:0.875rem;font-weight:500;color:${data.textColor};text-decoration:none;">${data.signInLabel}</a>` : ''}
    ${data.showCreateAccount ? `<a href="${data.createAccountUrl}" data-auth-signin-btn="true" style="display:flex;align-items:center;justify-content:center;border:1px solid ${data.textColor};border-radius:0.375rem;padding:0.625rem 1rem;font-size:0.875rem;font-weight:500;color:${data.textColor};text-decoration:none;">${data.createAccountLabel}</a>` : ''}
  </div>
</div>
<!-- Overlay -->
<div data-mobile-overlay="true" onclick="(function(el){var d=document.querySelector('[data-mobile-drawer]');if(d){d.style.transform='translateX(-100%)';}el.style.display='none';document.body.style.overflow='';})(this);" style="display:none;position:fixed;inset:0;background:rgba(0,0,0,0.5);z-index:99998;"></div>`

  const sectionStyle = `width:100%;display:block;${fontCss(undefined, data.fontFamily)}${data.sticky ? 'position:sticky;top:0;z-index:9999;' : ''}`

  const dynamicNavHydrationAttrs = dynamicCategoriesRow.hydrationAttrs
    ? `${dynamicCategoriesRow.hydrationAttrs} data-headless-categories="true"`
    : ''

  return `<section data-component-title="Ru4-Navbar" data-headless-categories="true" data-component-props="${encodeURIComponent(JSON.stringify(data))}" style="${sectionStyle}">
<nav style="${navStyle}"${dynamicNavHydrationAttrs}>
  ${mobileNav}
  <div data-nav-desktop="true" style="width:100%;display:flex;align-items:center;gap:2rem;">
    <div style="display:flex;align-items:center;flex-shrink:0;">${logoEl}</div>
    <div style="flex:1;min-width:0;">${linksEl}</div>
    ${rightClusterEl}
  </div>
  <div data-ru4-search-bar style="display:none;background:${data.bgColor};">
    <div style="max-width:${data.searchBarWidth}px;margin:0 auto;width:100%;padding:0.875rem ${data.paddingX}px;">
      <div style="display:flex;align-items:center;background:#ffffff;border-radius:0.5rem;padding:0.625rem 1rem;gap:0.625rem;">
        ${icon('magnifyingGlass', { size: 18, stroke: '#6b7280' })}
        <input type="text" placeholder="${data.searchPlaceholder}" data-rubikx-component="SearchBar" data-on-mount="loadSearch" style="border:none;outline:none;background:transparent;font-size:0.875rem;width:100%;color:#111827;" />
      </div>
    </div>
  </div>
</nav>
</section>`
}


// A hand-authored nav link whose dropdown shows one column per selected
// logo GROUP (Odoo StoreProductTemplate.productVariants[].logoIds[].
// groupName — a plain string grouping several individual logos together,
// e.g. several "Bystronic ..." logo variants share one groupName) — e.g. a
// "Shop by Brand" link where each selected group is a column heading. Each
// column's content is that group's own real categories: the union of
// productCategoryIds across every logo sharing that groupName.
//
// logoGroups stores just the picked group NAME strings — categories are
// deliberately NOT baked in here. This is a live-data feature, matching
// loadDynamicNav's own "always refetch, no cache" convention: loadLogoNav
// fetches /api/logo-groups fresh at hydration time, so a category added on
// the backend shows up on the live site without republishing — the same
// guarantee the site-wide auto-category row already has. groupName is the
// identity (no separate id exists for a group).
export interface Ru5LogoNavLink {
  label: string
  href: string        // fallback target when not logo-filtering (plain-link mode)
  logoGroups: string[]   // [] = not logo-enabled yet
  newTab?: boolean
  position?: 'Before Categories' | 'After Categories'
}

export interface Ru5DynamicNavbarData extends CurrencySelectorData {
  logoUrl: string
  logoText: string
  logoWidth: number
  brandFontSize: number
  brandFontWeight: string
  fontFamily: string
  brandFont: string
  // Read directly by this render function to decide whether logoNavLinks
  // dropdowns are logo-scoped or fall back to plain links (see
  // renderLogoNavLinkShell) — also still carried through as a plain
  // data-logo-filter-by-category attribute on the <nav> shell (the same
  // element data-rubikx-component="DynamicCategoryNav" lives on) so a
  // headless consumer can read it there with no extra DOM traversal.
  logoFilterByCategory: boolean

  homeLabel: string
  homeHref: string
  // Standalone "Categories" trigger — a second, independent way to show
  // categories alongside the auto-generated row below (both can be on at
  // once).
  dynamicCategoriesFloating: boolean
  dynamicCategoriesInline: boolean
  showDynamicCategories: boolean
  // Not editable any more ("Edit Categories" replaces it); kept optional only
  // so previously saved blocks stay type-valid.
  maxCategories?: number
  // "Edit Categories" box — see renderStaticCategoriesRow.
  categoryOverrides: CategoryOverride[]
  // Hand-authored links, rendered between Home and the auto-generated
  // category row. A link is only logo-scoped when it has logoIds selected
  // AND logoFilterByCategory is on — otherwise it renders as a plain link.
  logoNavLinks: Ru5LogoNavLink[]

  // Text colour used INSIDE the white category/logo dropdown popups only —
  // kept separate from linkColor below, which colours the nav-row trigger
  // text and would otherwise be invisible against the dropdown's white
  // background.
  categoryDropdownTextColor: string
  linkColor: string
  linkFontSize: number
  linkFontWeight: string
  linkFont: string

  showSearch: boolean
  searchPlaceholder: string
  searchFont: string

  // Pulled out of ctaButtons rather than flagging one of its entries —
  // CtaButton is a shared shape other components use too, and this needs to
  // render as the data-auth-signin-btn + AuthState shell pair
  // mountCmsAuthState (headless) / loadAuthState (builder preview) already
  // know how to swap for a logged-in profile icon + sign-out dropdown, same
  // pattern Ru2-Mega-Menu-Header already uses.
  showSignIn: boolean
  signInLabel: string
  signInUrl: string

  ctaButtons: CtaButton[]
  buttonBorderRadius: number
  buttonFont: string

  showCart: boolean
  cartUrl: string

  bgColor: string
  textColor: string
  paddingY: number
  paddingX: number
  sticky: boolean
  showBottomBorder: boolean
  bottomBorderColor: string
}

export const ru5DynamicNavbarDefaults: Ru5DynamicNavbarData = {
  ...currencySelectorDefaults,
  logoUrl: '',
  logoText: 'Brand',
  logoWidth: 140,
  brandFontSize: 20,
  brandFontWeight: '700',
  fontFamily: '',
  brandFont: '',
  logoFilterByCategory: false,

  homeLabel: 'Home',
  homeHref: '/',
  dynamicCategoriesFloating: false,
  dynamicCategoriesInline: false,
  showDynamicCategories: true,
  categoryOverrides: [],
  logoNavLinks: [],

  categoryDropdownTextColor: '#000000',
  linkColor: '#1f2937',
  linkFontSize: 14,
  linkFontWeight: '500',
  linkFont: '',

  showSearch: true,
  searchPlaceholder: 'Search...',
  searchFont: '',

  showSignIn: true,
  signInLabel: 'Sign in',
  signInUrl: '/login',

  ctaButtons: [
    { label: 'Contact Us', href: '/contactus', style: 'filled', textColor: '#ffffff', bgColor: '#1e3a5f', borderColor: '#1e3a5f' },
  ],
  buttonBorderRadius: 6,
  buttonFont: '',

  showCart: true,
  cartUrl: '/cart',

  bgColor: '#ffffff',
  textColor: '#1f2937',
  paddingY: 16,
  paddingX: 24,
  sticky: false,
  showBottomBorder: true,
  bottomBorderColor: '#e5e7eb',
}

export const ru5DynamicNavbarFields: FieldConfig[] = [
  { key: '_h_font', label: 'Font', type: 'header' },
  fontField('fontFamily', 'Font Family'),

  { key: '_h_branding', label: 'Branding', type: 'header' },
  { key: 'logoUrl',         label: 'Logo Image',           type: 'image',
    placeholder: 'https://example.com/logo.png', noAspectRatio: true       },
  { key: 'logoText',        label: 'Brand Name',           type: 'text',
    placeholder: 'e.g. Acme Co'                                             },
  { key: 'logoWidth',       label: 'Logo Width (px)',      type: 'number',
    placeholder: '140'                                                      },
  { key: 'brandFontSize',   label: 'Brand Font Size (px)', type: 'number',
    placeholder: '20 — size of the brand text when no logo image is set'    },
  { key: 'brandFontWeight', label: 'Brand Font Weight',    type: 'select',
    options: ['400', '500', '600', '700', '800']                            },
  fontField('brandFont', 'Brand Font'),

  { key: '_h_nav', label: 'Navigation', type: 'header' },
  { key: 'homeLabel', label: 'Home Link Label', type: 'text', placeholder: 'Home' },
  { key: 'homeHref',  label: 'Home Link URL',   type: 'url',  placeholder: '/'    },
  { key: 'dynamicCategoriesFloating', label: 'Dynamic Categories (Floating)', type: 'toggle', siteSpecific: true, cloneValue: false },
  { key: 'dynamicCategoriesInline', label: 'Dynamic Categories (Inline)', type: 'toggle', siteSpecific: true, cloneValue: false },
  { key: 'showDynamicCategories', label: 'Show Dynamic Categories', type: 'toggle', siteSpecific: true, cloneValue: false },
  categoryPickerField({ plainCategoryNames: true, showWhenRowUnset: true }),
  {
    key: 'logoNavLinks', label: 'Logo/Brand Nav Links', type: 'list',
    listFields: [
      { key: 'label', label: 'Label', type: 'text', placeholder: 'e.g. Shop by Brand' },
      { key: 'href',  label: 'Fallback URL', type: 'url', placeholder: 'used if no logos selected or logo filtering is off' },
      { key: 'newTab', label: 'Open in New Tab', type: 'toggle', default: false },
      { key: 'position', label: 'Position', type: 'select', options: ['Before Categories', 'After Categories'],
        default: 'Before Categories', placeholder: 'Where this link appears relative to the categories dropdown/row' },
    ],
  },
  { key: 'logoFilterByCategory', label: 'Show Logo/Brand Nav Link Dropdowns', type: 'toggle', siteSpecific: true, cloneValue: false,
    placeholder: 'Must be on for any Logo/Brand Nav Link above to show its dropdown — off shows those links as plain links instead' },
  { key: 'categoryDropdownTextColor', label: 'Category Dropdown Text Colour', type: 'color',
    placeholder: 'Text colour inside the white category/logo dropdown popups — keep this dark regardless of Link Colour below' },
  { key: 'linkColor',       label: 'Link Colour',            type: 'color'   },
  { key: 'linkFontSize',    label: 'Link Font Size (px)',    type: 'number',
    placeholder: '14'                                                        },
  { key: 'linkFontWeight',  label: 'Link Font Weight',       type: 'select',
    options: ['400', '500', '600', '700']                                    },
  fontField('linkFont', 'Link Font'),

  { key: 'showSearch',    label: 'Show Search Bar',    type: 'toggle' },
  { key: 'searchPlaceholder', label: 'Search Placeholder', type: 'text',
    placeholder: 'Search...'                                                 },
  fontField('searchFont', 'Search Font'),

  { key: '_h_buttons', label: 'Buttons', type: 'header' },
  { key: 'showSignIn',   label: 'Show Sign In',       type: 'toggle' },
  { key: 'signInLabel',  label: 'Sign In Label',      type: 'text', placeholder: 'Sign in' },
  { key: 'signInUrl',    label: 'Sign In URL',        type: 'url',  placeholder: '/login' },

  {
    key: 'ctaButtons', label: 'Top Bar Buttons', type: 'list',
    listFields: [
      { key: 'label',       label: 'Label',        type: 'text',   placeholder: 'e.g. Contact Us'     },
      { key: 'href',        label: 'URL',           type: 'url',    placeholder: 'e.g. /contactus'     },
      { key: 'style',       label: 'Style',         type: 'select', options: ['outline', 'filled']     },
      { key: 'textColor',   label: 'Text Colour',   type: 'color'                                      },
      { key: 'bgColor',     label: 'BG Colour',     type: 'color'                                      },
      { key: 'borderColor', label: 'Border Colour', type: 'color'                                      },
    ],
  },
  { key: 'buttonBorderRadius', label: 'Button Radius (px)', type: 'number',
    placeholder: '6'                                                        },
  fontField('buttonFont', 'Button Font'),

  { key: 'showCart',    label: 'Show Cart Icon',  type: 'toggle' },
  { key: 'cartUrl',     label: 'Cart URL',        type: 'url'    },
  ...currencySelectorFields,

  { key: '_h_layout', label: 'Layout', type: 'header' },
  { key: 'bgColor',         label: 'Background Colour',       type: 'color'   },
  { key: 'paddingY',        label: 'Vertical Padding (px)',   type: 'number',
    placeholder: '16'                                                        },
  { key: 'paddingX',        label: 'Horizontal Padding (px)', type: 'number',
    placeholder: '24'                                                        },
  { key: 'sticky',          label: 'Sticky Navbar (stays fixed while scrolling)', type: 'toggle' },
  { key: 'showBottomBorder', label: 'Show Bottom Border',     type: 'toggle'  },
  { key: 'bottomBorderColor', label: 'Bottom Border Colour',  type: 'color'   },
]

// Unlike Ru1–Ru4's Headers, this navbar's category items are never hand-authored
// as a `navLinks` list — the nav row is rebuilt entirely from the live category
// tree at hydration time (loadDynamicNav in rubikx-hydration.client.ts), so it
// automatically grows or shrinks to whatever top-level categories the backend
// returns (one, five, nine — no per-site config). Each top-level category with
// children gets its own mega dropdown (one column per brand/sub-category, or a
// single column headed by the category's own name when it has no such grouping
// level — see renderMegaColumn); a childless category renders as a plain link.
//
// Builder-preview only, same split as loadCategories/loadNavOverflow elsewhere
// in this file: the published Odoo page doesn't run this app's Nuxt plugin, so
// the live storefront needs its own equivalent mount function in the headless
// repo. This function only emits the static shell + placeholder the handler
// replaces.
export function renderRu5DynamicNavbar(data: Ru5DynamicNavbarData): string {
  const navStyle = [
    `background:${data.bgColor}`,
    `color:${data.textColor}`,
    data.showBottomBorder ? `border-bottom:1px solid ${data.bottomBorderColor}` : '',
  ].filter(Boolean).join(';')

  const logoInner = data.logoUrl
    ? `<img src="${data.logoUrl}" alt="${data.logoText}" style="width:${data.logoWidth}px;height:auto;display:block;" />`
    : `<span data-field-key="logoText" style="font-size:${data.brandFontSize}px;font-weight:${data.brandFontWeight};color:inherit;${fontCss(data.brandFont, data.fontFamily)}">${data.logoText}</span>`
  const logoEl = `<a href="/" style="text-decoration:none;color:inherit;display:flex;align-items:center;">${logoInner}</a>`

  const searchEl = data.showSearch
    ? `<div data-ru5-desktop-search style="display:flex;flex:1;max-width:640px;">
        <input type="text" placeholder="${data.searchPlaceholder}" data-rubikx-component="SearchBar" data-on-mount="loadSearch" style="flex:1;min-width:0;border:1px solid #d1d5db;border-radius:0.375rem 0 0 0.375rem;padding:0.6rem 1rem;font-size:0.875rem;outline:none;${fontCss(data.searchFont, data.fontFamily)}" />
        <button type="button" style="background:#ffffff;border:1px solid #d1d5db;border-left:none;border-radius:0 0.375rem 0.375rem 0;padding:0 1.1rem;cursor:pointer;display:flex;align-items:center;justify-content:center;flex-shrink:0;">${icon('magnifyingGlass', { size: 18, stroke: data.linkColor })}</button>
      </div>`
    : ''

  // Full-width counterpart to searchEl — searchEl itself is hidden at the
  // same <=1024px breakpoint (see responsiveStyle below), since flex:1 +
  // max-width:640px alongside a non-shrinking logo otherwise squeezes it
  // down to an unusably thin input on small phones instead of ever actually
  // going full-width. Rendered as its own always-visible row directly under
  // the logo (data-ru5-mobile-search-row, shown at the same breakpoint as
  // data-ru5-mobile-bar) rather than tucked inside the collapsible
  // mobilePanel — shoppers shouldn't need to open the hamburger just to
  // search. Own data-on-mount="loadSearch" (not shared with the desktop
  // input) — loadSearch is self-contained per element (input.dataset.
  // searchWired guard, own results dropdown appended via
  // input.closest('div')), so wiring both independently is safe, same
  // pattern authStateEl already relies on via renderTopBarButtons() being
  // called for both the top row and mobilePanel.
  const mobileSearchRow = data.showSearch
    ? `<div data-ru5-mobile-search-row style="padding:0 ${data.paddingX}px 0.75rem;">
      <div style="display:flex;">
        <input type="text" placeholder="${data.searchPlaceholder}" data-rubikx-component="SearchBar" data-on-mount="loadSearch" style="flex:1;min-width:0;border:1px solid #d1d5db;border-radius:0.375rem 0 0 0.375rem;padding:0.6rem 1rem;font-size:0.875rem;outline:none;${fontCss(data.searchFont, data.fontFamily)}" />
        <button type="button" style="background:#ffffff;border:1px solid #d1d5db;border-left:none;border-radius:0 0.375rem 0.375rem 0;padding:0 1.1rem;cursor:pointer;display:flex;align-items:center;justify-content:center;flex-shrink:0;">${icon('magnifyingGlass', { size: 18, stroke: data.linkColor })}</button>
      </div>
    </div>`
    : ''

  const linkStyle = `color:${data.linkColor};text-decoration:none;font-size:${data.linkFontSize}px;font-weight:${data.linkFontWeight};white-space:nowrap;${fontCss(data.linkFont, data.fontFamily)}`

  // ?? 6 (not left bare) so a stale saved instance with no buttonBorderRadius
  // key — or any other path where it ends up undefined — doesn't render the
  // literal invalid CSS text "border-radius:undefinedpx", which the browser
  // silently drops, defaulting to square corners instead of ru5DynamicNavbar
  // Defaults' actual buttonBorderRadius: 6.
  const buttonBorderRadius = data.buttonBorderRadius ?? 6
  const renderCtaButtons = () => data.ctaButtons.map((btn) => {
    const bg = btn.style === 'outline' ? (btn.bgColor || 'transparent') : btn.bgColor
    return `<a href="${btn.href}" style="display:inline-flex;align-items:center;justify-content:center;padding:0.5rem 1.25rem;border-radius:${buttonBorderRadius}px;text-decoration:none;font-size:0.875rem;font-weight:600;white-space:nowrap;background:${bg};color:${btn.textColor};border:1.5px solid ${btn.borderColor};${fontCss(data.buttonFont, data.fontFamily)}">${btn.label}</a>`
  }).join('')

  // data-auth-signin-btn + the adjacent AuthState shell is the exact pair
  // mountCmsAuthState (headless) / loadAuthState (builder preview) already
  // look for — hiding the link and swapping in a profile trigger + dropdown
  // once a shopper is logged in. data-auth-trigger-style/data-account-label/
  // data-logout-label are Ru5-specific opt-ins: mountCmsAuthState (headless)
  // must fall back to its current icon-only trigger + "Your Profile"/"Sign
  // out" labels whenever these are absent, so every other navbar using this
  // same shell keeps behaving exactly as it does today — only a shell that
  // sets data-auth-trigger-style="name" (this one) gets the username+chevron
  // trigger and "My Account"/"Logout" labels.
  // !== false (not truthy) so a block instance saved before this field
  // existed — whose stored data has no showSignIn key at all — still
  // defaults to on, matching ru5DynamicNavbarDefaults, instead of an
  // absent key silently reading as "off" and falling back to whatever
  // static, non-auth-aware entry happened to already be sitting in that
  // instance's ctaButtons list. Same class of bug as showDynamicCategories
  // earlier — see that fix's comment for the full explanation.
  // Same staleness concern applies to the URL/label themselves — a stale
  // instance has these as undefined too, which would otherwise render a
  // literal href="undefined" and button text "undefined" the moment the
  // fix above starts showing this shell for it.
  const signInUrl = data.signInUrl ?? '/login'
  const signInLabel = data.signInLabel ?? 'Sign in'
  const signInBtnStyle = `display:inline-flex;align-items:center;justify-content:center;padding:0.5rem 1.25rem;border-radius:${buttonBorderRadius}px;text-decoration:none;font-size:0.875rem;font-weight:600;white-space:nowrap;border:1.5px solid ${data.textColor};color:${data.textColor};background:transparent;${fontCss(data.buttonFont, data.fontFamily)}`
  // showSignIn only controls the static logged-out CTA — the AuthState span
  // always renders regardless, since it's the shell an already-authenticated
  // shopper needs to reach their account/logout menu, and it already
  // self-hides when nobody's logged in (mountCmsAuthState/loadAuthState both
  // set display:none in that case). Gating both together under one flag
  // would strand a logged-in shopper with no way back to their account on
  // any store that turns showSignIn off (e.g. SSO-only, where
  // mountCmsAuthState already has explicit isSSOStore handling to hide just
  // the login CTA while still showing account/logout once authenticated).
  const signInLinkEl = data.showSignIn !== false
    ? `<a href="${signInUrl}" data-auth-signin-btn="true" style="${signInBtnStyle}">${signInLabel}</a>`
    : ''
  const authStateEl = `<span data-rubikx-component="AuthState" data-on-mount="loadAuthState" data-sign-in-url="${signInUrl}" data-profile-url="/me/personal" data-auth-trigger-style="name" data-account-label="My Account" data-logout-label="Logout" data-text-color="${data.textColor}" style="position:relative;display:none;align-items:center;"></span>`
  const signInEl = signInLinkEl + authStateEl

  const renderTopBarButtons = () => signInEl + renderCtaButtons()

  const cartEl = data.showCart
    ? `<span data-rubikx-component="CartBadge" data-on-mount="loadCartCount" data-cart-url="${data.cartUrl}" data-text-color="${data.textColor}" style="position:relative;display:inline-flex;"><a href="${data.cartUrl}" style="color:${data.textColor};display:inline-flex;">${icon('shoppingCart')}</a></span>`
    : ''

  const homeLinkStyle = `${linkStyle}font-weight:600;`

  // logoNavLinks — hand-authored links whose dropdown shows one column per
  // selected logo GROUP (picked via the EditorSidebar logo picker, see
  // Ru5LogoNavLink). The group is a column heading, not a filter — each
  // column's content is that group's own real categories, fetched LIVE at
  // hydration time by loadLogoNav (rubikx-hydration.client.ts), matching
  // loadDynamicNav's own "always refetch, no cache" convention: a category
  // added on the backend shows up on the published site without
  // republishing. Headers (group names) are known at render time and
  // emitted directly; only the category content under each needs fetching.
  // A link only gets a dropdown when it has groups selected AND the
  // whole-navbar logoFilterByCategory toggle is on — off (or no groups
  // selected yet) falls back to a plain link using its own href, same
  // pattern as navHydrationAttrs omitting data-on-mount entirely below
  // rather than mounting a handler with nothing to do.
  const logoNavLinks = data.logoNavLinks ?? []
  const logoFilterOn = data.logoFilterByCategory === true
  // Desktop uses the same hover-flyout data-cat-nav/data-cat-dropdown shell
  // the auto-generated category row uses (renderMegaColumn's consumer,
  // _renderDynamicNavResults). Mobile can't reuse that shell as-is — it's a
  // CSS :hover flyout, meaningless on touch — so it instead follows
  // renderCategoryTreeInline's tap-to-expand convention (data-cat-inline-*),
  // matching how Ru5's own auto-generated mobile items already behave.
  const renderLogoNavLinkShell = (link: Ru5LogoNavLink, idx: number, forMobile: boolean) => {
    const groups = link.logoGroups ?? []
    const target = link.newTab ? ` target="_blank" rel="noopener"` : ''
    // font-weight:600 appended last so it wins over linkStyle's own
    // font-weight:${data.linkFontWeight} for the same inline style attribute
    // — matches homeLinkStyle's identical pattern, so logoNavLinks read the
    // same weight as the Home link instead of the auto-category row's
    // lighter default.
    const shellLinkStyle = forMobile ? `${linkStyle}display:block;padding:0.7rem 0;font-weight:600;` : `${linkStyle}font-weight:600;`
    if (!groups.length || !logoFilterOn) {
      return `<a href="${link.href}" style="${shellLinkStyle}"${target}>${link.label}</a>`
    }
    // Hydration TRIGGERS only from the desktop shell — loadLogoNav does ONE
    // /api/logo-groups fetch (a full paginated catalog scan, unlike the
    // lightweight /api/categories loadDynamicNav uses) and updates BOTH the
    // desktop and mobile representations of this same link in that one
    // call, matched by data-logo-nav-index. Both shells independently
    // carrying data-on-mount would double the number of full-catalog scans
    // per link (desktop + mobile, each on every hydration pass) for no
    // benefit — they show identical content. data-logo-nav-index/-mobile
    // are still emitted on both regardless, since loadLogoNav needs them to
    // find the mobile sibling from the desktop element it's triggered on.
    //
    // The mobile shell still needs data-rubikx-component="LogoNav" (just
    // not data-on-mount) — the published/live storefront's own equivalent
    // mount script discovers every LogoNav shell by querying that attribute
    // directly (it doesn't know about this file's own desktop-triggers-both
    // convention), so omitting it left every mobile "fbin"-style dropdown
    // structurally invisible to that script — the categories inside got
    // filled by something else, but the click-to-expand listener never got
    // attached, since the shell was never even found. This repo's own
    // hydrateElement() only acts on data-on-mount, so adding the marker
    // here alone doesn't trigger a second fetch on this side.
    const indexAttrs = ` data-logo-nav-index="${idx}"`
    const hydrationAttrs = forMobile
      ? ` data-rubikx-component="LogoNav"`
      : ` data-rubikx-component="LogoNav" data-on-mount="loadLogoNav" data-link-color="${data.categoryDropdownTextColor ?? '#000000'}" data-font-size="${data.linkFontSize}" data-font-weight="${data.linkFontWeight}"`
    // data-logo-group carries the raw group name URL-encoded (groupName is
    // free text off Odoo, not a numeric id) so it survives round-tripping
    // through an HTML attribute intact; loadLogoNav decodeURIComponent()s it
    // back before matching against /api/logo-groups.
    if (forMobile) {
      const columnsHtml = groups.map((groupName) => `<div data-logo-group="${encodeURIComponent(groupName)}"><div style="padding:6px 16px;font-weight:600;font-size:12px;color:#111;text-transform:uppercase;letter-spacing:.04em;">${groupName}</div><div data-logo-col-items></div></div>`).join('')
      // shellLinkStyle comes first (not appended after the flex properties)
      // so its own display:block — needed as-is for the plain-link branch
      // above, which reuses the same shellLinkStyle — doesn't win the
      // duplicate-declaration fight with this row's display:flex; the same
      // property repeated in one style attribute resolves to whichever
      // comes last, so display:flex has to be the last one written here or
      // justify-content:space-between silently does nothing and the chevron
      // just sits inline after the label instead of being pushed right.
      return `<div data-cat-inline-parent="true"${indexAttrs}${hydrationAttrs} data-logo-nav-mobile="true">
        <div data-cat-inline-toggle="true" style="${shellLinkStyle}display:flex;align-items:center;justify-content:space-between;gap:12px;cursor:pointer;">${link.label}<span data-cat-inline-chevron="true" style="font-size:11px;opacity:.6;transition:transform .15s;display:inline-block;">▾</span></div>
        <div data-cat-inline-children="true" style="display:none;">${columnsHtml}</div>
      </div>`
    }
    // href scoped to this group via ?logoGroup= — the header is this
    // group's own "view all of this company" entry point (the headless/shop
    // side is expected to filter by it, same as the category links below
    // it), not just a non-dead placeholder anymore.
    const columnsHtml = groups.map((groupName) => `<div data-logo-group="${encodeURIComponent(groupName)}"><div class='rubikx-mega-header'><a href='/shop?logoGroup=${encodeURIComponent(groupName)}' style='text-decoration:none;'>${groupName}</a></div><div data-logo-col-items></div></div>`).join('')
    // Same data-mega-cols convention as _renderDynamicNavResults
    // (rubikx-hydration.client.ts) — drives the 6-track grid groups sit in
    // (naturally adjacent, however many there are) and lets a single group
    // span the whole box instead of just the first track.
    // Inner wrapper (data-cat-dropdown-inner) mirrors the auto-generated
    // category row's own dropdown shell (_renderDynamicNavResults in the
    // hydration plugin) — see rubikx-cat-styles there for why the outer box
    // stays full-nav-width (the mega dropdown's edge-to-edge background)
    // while the columns need their own narrower, centered box lined up with
    // the header row's actual content (paddingX matches [data-ru5-desktop-
    // nav]'s own padding so "Home" and this column's content share the same
    // left edge).
    // This trigger is deliberately NOT an <a> — link.href is documented on
    // Ru5LogoNavLink as "fallback target when not logo-filtering (plain-
    // link mode)" only; it isn't a real destination once this link has
    // groups selected and is showing a dropdown instead. An <a href> here
    // was live-navigating shoppers away the moment they clicked the label
    // (e.g. "FBIN") instead of just opening its dropdown. tabindex="0" +
    // role="button" keep it keyboard-focusable/announced the same way the
    // old <a> was — both the builder's own CSS (:hover, this file) and the
    // published site's bindHoverDropdown (rubikx-hydration.client.ts in the
    // headless repo) key off :hover/focusin on the [data-cat-nav] wrapper
    // itself, not this element's tag, so no dropdown behavior depends on it
    // being a link.
    return `<div data-cat-nav="true" data-mega="true" data-mega-cols="${groups.length}" style="position:relative;display:inline-block;"${indexAttrs}${hydrationAttrs} data-logo-nav-mobile="false">
      <span role="button" tabindex="0" aria-haspopup="true" aria-expanded="false" style="${shellLinkStyle}cursor:pointer;display:inline-block;">${link.label} ▾</span>
      <div data-cat-dropdown="true" style="display:none;position:absolute;top:100%;left:0;background:#fff;min-width:200px;box-shadow:0 4px 12px rgba(0,0,0,0.1);border-radius:8px;padding:8px 0;z-index:100;margin-top:-2px;padding-top:4px;">
        <div data-cat-dropdown-inner="true" style="max-width:90rem;margin:0 auto;padding-left:${data.paddingX}px;padding-right:${data.paddingX}px;box-sizing:border-box;">${columnsHtml}</div>
      </div>
    </div>`
  }
  // Links marked 'After Categories' render after both the standalone dropdown
  // and the auto-generated row below; everything else (undefined/'Before
  // Categories') keeps its original spot, right after Home.
  const beforeLogoNavLinks = logoNavLinks.filter(l => l.position !== 'After Categories')
  const afterLogoNavLinks  = logoNavLinks.filter(l => l.position === 'After Categories')
  const desktopLogoLinksEl = beforeLogoNavLinks.map((l, i) => renderLogoNavLinkShell(l, i, false)).join('')
  const desktopLogoLinksAfterEl = afterLogoNavLinks.map((l, i) => renderLogoNavLinkShell(l, beforeLogoNavLinks.length + i, false)).join('')
  const mobileLogoLinksEl = beforeLogoNavLinks.map((l, i) => renderLogoNavLinkShell(l, i, true)).join('')
  const mobileLogoLinksAfterEl = afterLogoNavLinks.map((l, i) => renderLogoNavLinkShell(l, beforeLogoNavLinks.length + i, true)).join('')

  // Placeholder shown until loadDynamicNav replaces it with one nav item per
  // top-level category — keeps the palette preview / freshly-dropped block
  // non-empty instead of a bare row before hydration runs.
  const desktopPlaceholder = `<span style="color:#9ca3af;font-size:13px;font-style:italic;">⟳ Loading categories…</span>`
  const mobilePlaceholder = `<span style="display:block;padding:6px 0;color:#9ca3af;font-size:13px;font-style:italic;">⟳ Loading categories…</span>`

  // !== false (not === true) so a block instance saved before this field
  // existed — whose stored data has no showDynamicCategories key at all —
  // still defaults to on, matching ru5DynamicNavbarDefaults, instead of an
  // absent key silently reading as "off" and dropping categories the next
  // time the block re-renders from that stale data.
  //
  // "Edit Categories" box used → static row of exactly the checked
  // categories instead (renderStaticCategoriesRow). contained: false — this
  // <nav> already carries DynamicCategoryNav itself (see navHydrationAttrs
  // below) and keeps Ru5's full-width mega dropdown. headless: false — this
  // <section> has no data-headless-categories.
  const staticCategoriesRow = renderStaticCategoriesRow(data, {
    enabled: data.showDynamicCategories !== false, gap: '1.75rem', paddingX: data.paddingX,
    fallbackColor: '#000000', headless: false, contained: false,
  })
  const desktopItemsEl = staticCategoriesRow
    ? staticCategoriesRow.desktopEl
    : data.showDynamicCategories !== false
      ? `<div data-ru5-desktop-items style="display:flex;align-items:center;gap:1.75rem;">${desktopPlaceholder}</div>`
      : ''

  // Standalone "Categories" trigger — unscoped, shows the whole tree, same
  // mechanism Ru1-Navbar/Ru4-Navbar use. Independent of logoNavLinks/the
  // auto-generated row above.
  const dynamicCategoriesDropdown = (data.dynamicCategoriesFloating || data.dynamicCategoriesInline)
    ? `<div
        data-rubikx-component='CategoryNav'
        data-on-mount='loadCategories'
        data-max-items='20'
        data-label='Categories'
        data-link-color='${data.categoryDropdownTextColor ?? '#000000'}'
        data-font-size='${data.linkFontSize}'
        data-font-weight='${data.linkFontWeight}'
        data-category-dropdown-style='${data.dynamicCategoriesInline ? 'inline' : 'floating'}'
        style='position:relative;display:inline-block;' data-cat-nav='true'
      >
        <a style='${linkStyle}cursor:pointer;'>Categories ▾</a>
        <div data-cat-dropdown='true' style='display:none;position:absolute;top:100%;left:0;background:#fff;min-width:200px;box-shadow:0 4px 12px rgba(0,0,0,0.1);border-radius:8px;padding:8px 0;z-index:100;margin-top:-2px;padding-top:4px;'>
          <span style='display:block;padding:8px 16px;color:#999;font-size:12px;font-style:italic;'>⟳ Load Categories</span>
        </div>
      </div>`
    : ''

  const desktopNavRow = `<div data-ru5-desktop-nav style="max-width:90rem;margin:0 auto;width:100%;align-items:center;justify-content:space-between;gap:1.5rem;padding:0.625rem ${data.paddingX}px;${data.showBottomBorder ? `border-top:1px solid ${data.bottomBorderColor};` : ''}">
    <div style="display:flex;align-items:center;gap:1.75rem;flex:1;min-width:0;">
      <a href="${data.homeHref}" style="${homeLinkStyle}">${data.homeLabel}</a>
      ${desktopLogoLinksEl}
      ${dynamicCategoriesDropdown}
      ${desktopItemsEl}
      ${desktopLogoLinksAfterEl}
    </div>
    <div style="display:flex;align-items:center;gap:1.25rem;flex-shrink:0;">${renderCurrencySelector(data)}${cartEl}</div>
  </div>`

  const mobileBar = `<div data-ru5-mobile-bar style="align-items:center;justify-content:space-between;padding:0.75rem ${data.paddingX}px;${data.showBottomBorder ? `border-top:1px solid ${data.bottomBorderColor};` : ''}">
    <button type="button" onclick="(function(btn){var sec=btn.closest('section');var d=sec&&sec.querySelector('[data-ru5-mobile-drawer]');var o=sec&&sec.querySelector('[data-ru5-mobile-overlay]');if(d){d.style.transform='translateX(0)';}if(o){o.style.display='block';}document.body.style.overflow='hidden';})(this);event.stopPropagation();" style="background:none;border:none;cursor:pointer;padding:6px;display:inline-flex;align-items:center;flex-shrink:0;">
      <svg width="22" height="22" fill="none" viewBox="0 0 24 24" stroke="${data.textColor}" stroke-width="1.5"><path stroke-linecap="round" stroke-linejoin="round" d="M4 6h16M4 12h16M4 18h16"/></svg>
    </button>
    <div style="display:flex;align-items:center;flex-wrap:nowrap;gap:0.6rem;">${renderTopBarButtons()}</div>
  </div>`

  const mobileItemsEl = staticCategoriesRow
    ? staticCategoriesRow.mobileEl
    : data.showDynamicCategories !== false
      ? `<div data-ru5-mobile-items style="display:flex;flex-direction:column;">${mobilePlaceholder}</div>`
      : ''

  // Left-side slide-in overlay drawer — matches Ru2/Ru3/Ru4's mobile pattern
  // (data-mobile-drawer/data-mobile-overlay, translateX), replacing the
  // in-place push-down panel this used to have. Own data-ru5-mobile-drawer/
  // -overlay attribute names (not Ru1-4's shared data-mobile-drawer/-overlay)
  // so a page with more than one navbar variant can't have one block's
  // hamburger open another's drawer. Scoped via closest('section') rather
  // than Ru1-4's unscoped document.querySelector, for the same reason.
  const mobileDrawer = `<div data-ru5-mobile-drawer style="position:fixed;top:0;left:0;width:320px;max-width:85vw;height:100vh;background:${data.bgColor};color:${data.textColor};z-index:99999;transform:translateX(-100%);transition:transform 0.3s ease;box-shadow:4px 0 24px rgba(0,0,0,0.15);overflow-y:auto;padding:1.5rem;">
    <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:1.5rem;">
      ${logoEl}
      <button type="button" onclick="(function(btn){var sec=btn.closest('section');var d=sec&&sec.querySelector('[data-ru5-mobile-drawer]');var o=sec&&sec.querySelector('[data-ru5-mobile-overlay]');if(d){d.style.transform='translateX(-100%)';}if(o){o.style.display='none';}document.body.style.overflow='';})(this);event.stopPropagation();" style="background:none;border:none;cursor:pointer;padding:0.25rem;display:flex;align-items:center;">
        ${icon('xMark', { size: 24, stroke: data.textColor })}
      </button>
    </div>
    <a href="${data.homeHref}" style="display:block;padding:0.7rem 0;${homeLinkStyle}">${data.homeLabel}</a>
    ${mobileLogoLinksEl}
    ${(data.dynamicCategoriesFloating || data.dynamicCategoriesInline) ? `<a style="display:block;padding:0.75rem 0;font-size:1rem;font-weight:600;color:${data.textColor};text-decoration:none;cursor:pointer;">Categories</a>` : ''}
    ${mobileItemsEl}
    ${mobileLogoLinksAfterEl}
    <div style="padding:0.75rem 0;">${cartEl}</div>
    <div style="display:flex;flex-direction:column;gap:0.75rem;margin-top:0.75rem;">${renderTopBarButtons()}</div>
  </div>`

  const mobileOverlay = `<div data-ru5-mobile-overlay onclick="(function(el){var sec=el.closest('section');var d=sec&&sec.querySelector('[data-ru5-mobile-drawer]');if(d){d.style.transform='translateX(-100%)';}el.style.display='none';document.body.style.overflow='';})(this);" style="display:none;position:fixed;inset:0;background:rgba(0,0,0,0.5);z-index:99998;"></div>`

  const responsiveStyle = `<style>
  [data-ru5-desktop-nav] { display: flex; }
  [data-ru5-desktop-search] { display: flex; }
  [data-ru5-mobile-bar] { display: none; }
  [data-ru5-mobile-search-row] { display: none; }
  @media (max-width: 1024px) {
    [data-ru5-desktop-nav] { display: none !important; }
    [data-ru5-mobile-bar] { display: flex !important; }
  }
  /* loadDynamicNav shares ONE colour between the nav-row trigger text (light,
     sits on this navbar's own dark background) and the dropdown's contents
     (needs dark — the dropdown itself has a hardcoded white background). We
     pass the light colour so the trigger stays legible, then force the
     dropdown's own contents back to the dedicated dark colour here — scoped
     to [data-ru5-desktop-items] only, so it never touches the nav-row
     trigger links (which live outside [data-cat-dropdown]) or mobile (whose
     drawer background is dark, so the light colour is already correct there). */
  [data-ru5-desktop-items] [data-cat-dropdown] a { color: ${data.categoryDropdownTextColor ?? '#000000'} !important; }
  ${staticCategoriesRow?.css ?? ''}
  /* Search bar keeps its own, narrower breakpoint (tablet/768px) rather than
     sharing the nav's 1024px one — on a tablet-width screen there's still
     enough room for it inline next to the logo (just the nav links move
     into the hamburger at 1024px); it only needs to drop to its own
     full-width row, below the logo, once we're actually at phone width. */
  @media (max-width: 768px) {
    [data-ru5-desktop-search] { display: none !important; }
    [data-ru5-mobile-search-row] { display: block !important; }
  }
  /* The drawer's open/closed state lives purely in an inline style the
     hamburger's onclick sets — nothing else ever resets it. Without this,
     opening it at mobile width then resizing to desktop leaves it slid open
     (and the dimmed overlay up) with no CSS touching it. min-width (not the
     max-width:1024px block above) so it only forces the drawer shut once
     we're past the breakpoint the hamburger itself is hidden at — inline
     JS-controlled open/close at mobile width is untouched, since this rule
     doesn't apply there at all. */
  @media (min-width: 1025px) {
    [data-ru5-mobile-drawer] { transform: translateX(-100%) !important; }
    [data-ru5-mobile-overlay] { display: none !important; }
  }
</style>`

  const sectionStyle = `width:100%;display:block;${fontCss(undefined, data.fontFamily)}${data.sticky ? 'position:sticky;top:0;z-index:9999;' : ''}`

  // data-rubikx-component="DynamicCategoryNav" is emitted unconditionally
  // (moved off the showDynamicCategories toggle below) because the hydration
  // plugin's Ru5 full-width mega-dropdown CSS override is scoped to
  // nav[data-rubikx-component="DynamicCategoryNav"] [data-cat-nav][data-mega]
  // — logoNavLinks' own mega-dropdowns (renderLogoNavLinkShell) use that same
  // [data-cat-nav][data-mega] shell and need that scoping regardless of
  // whether the auto-generated category row is on. loadDynamicNav itself is
  // still fully gated: it only ever runs when data-on-mount="loadDynamicNav"
  // is present, which stays conditional on showDynamicCategories below — with
  // it off there's nothing for loadDynamicNav to wire up, so only its own
  // data-on-mount + sibling attrs are skipped, not the whole shell.
  //
  // Static "Edit Categories" row → no loader attrs at all (nothing to fill).
  // No data-max-categories either way: "Edit Categories" replaces the limit,
  // so the live row shows every category.
  const navHydrationAttrs = !staticCategoriesRow && data.showDynamicCategories !== false
    ? `data-on-mount="loadDynamicNav"
  data-link-color="${data.linkColor}"
  data-font-size="${data.linkFontSize}"
  data-font-weight="${data.linkFontWeight}"`
    : ''

  return `<section data-component-title="Ru5-Dynamic-Navbar" data-component-props="${encodeURIComponent(JSON.stringify(data))}" style="${sectionStyle}">
${responsiveStyle}
<nav
  style="${navStyle}"
  data-rubikx-component="DynamicCategoryNav"
  data-logo-filter-by-category="${data.logoFilterByCategory}"
  data-padding-x="${data.paddingX}"
  ${navHydrationAttrs}
>
  <div style="max-width:90rem;margin:0 auto;width:100%;display:flex;align-items:center;justify-content:space-between;gap:1.5rem;padding:${data.paddingY}px ${data.paddingX}px;">
    <div style="flex-shrink:0;">${logoEl}</div>
    ${searchEl}
    <div data-ru5-desktop-nav style="flex-shrink:0;align-items:center;gap:0.75rem;">${renderTopBarButtons()}</div>
  </div>
  ${mobileSearchRow}
  ${desktopNavRow}
  ${mobileBar}
  ${mobileDrawer}
  ${mobileOverlay}
</nav>
</section>`
}

// ─── Ru8-Navbar ────────────────────────────────────────────────────────────
// Two-row navbar: top bar (logo, search, sign-in/CTA buttons, cart) + a
// second row of hand-configured nav links, any of which can carry its own
// narrow categories dropdown via categoryFilter — same CategoryNav/
// loadCategories shell Ru3-Mega-Header's navLinks already use for this, and
// the same global [data-cat-nav]:hover CSS in rubikx-hydration.client.ts
// (keyed off data-cat-nav/data-cat-dropdown, not any one component name), so
// this needs zero headless-repo or hydration-plugin changes. Search/
// Sign-in/Cart reuse the SearchBar/AuthState/CartBadge shells +
// loadSearch/loadAuthState/loadCartCount handlers every other navbar already
// relies on, for the same reason — this file only renders markup those
// existing handlers already know how to find.

export interface Ru8NavLink {
  label: string
  href: string
  showDropdown: boolean
  categoryFilter?: string
  newTab?: boolean
  position?: 'Before Categories' | 'After Categories'
}

export interface Ru8NavbarData extends BalanceBadgesData, CurrencySelectorData {
  logoUrl: string
  logoText: string
  logoWidth: number
  brandFontSize: number
  brandFontWeight: string
  fontFamily: string
  brandFont: string

  navLinks: Ru8NavLink[]
  // Auto-populated from the live category tree: one nav item PER top-level
  // category (not one combined "Categories" link) — same loadDynamicNav
  // mechanism Ru5-Dynamic-Navbar's own auto-generated row uses, appended
  // after the hand-authored navLinks above, not a replacement for them.
  showDynamicCategories: boolean
  // Not editable any more ("Edit Categories" replaces it); kept optional only
  // so previously saved blocks stay type-valid.
  maxCategories?: number
  // "Edit Categories" box — see renderStaticCategoriesRow.
  categoryOverrides: CategoryOverride[]
  // Standalone "Categories" trigger — a third, independent way to show
  // categories alongside the per-link categoryFilter dropdowns and the
  // auto-generated row above (any/all can be on at once).
  dynamicCategoriesFloating: boolean
  dynamicCategoriesInline: boolean
  // Text colour used INSIDE the white dropdown popups only (both per-link
  // categoryFilter dropdowns and the dynamic-categories row) — kept separate
  // from linkColor below, which colours the nav bar's own light-on-dark
  // trigger text and would otherwise be invisible against the dropdown's
  // white background.
  categoryDropdownTextColor: string
  linkColor: string
  linkFontSize: number
  linkFontWeight: string
  linkFont: string

  showSearch: boolean
  searchPlaceholder: string
  searchWidth: number
  searchFont: string
  searchBgColor: string
  searchTextColor: string
  searchBorderColor: string
  searchBorderRadius: number
  searchBtnBgColor: string
  searchBtnIconColor: string

  showSignIn: boolean
  signInLabel: string
  signInUrl: string
  signInTextColor: string
  signInBgColor: string
  signInBorderColor: string

  ctaButtons: CtaButton[]
  buttonBorderRadius: number
  buttonFont: string

  showCart: boolean
  cartUrl: string
  cartIconColor: string
  // 'inline' = beside Sign In/Contact Us in the top bar; 'below' = its own
  // slot at the right end of the nav-links row instead.
  cartPosition: string

  bgColor: string
  textColor: string
  paddingY: number
  paddingX: number
  sticky: boolean
  showBottomBorder: boolean
  bottomBorderColor: string
}

export const ru8NavbarDefaults: Ru8NavbarData = {
  logoUrl: '',
  logoText: 'Brand',
  logoWidth: 140,
  brandFontSize: 20,
  brandFontWeight: '700',
  fontFamily: '',
  brandFont: '',

  navLinks: [
    { label: 'Home', href: '/', showDropdown: false },
    { label: 'Shop', href: '/shop', showDropdown: false },
  ],
  showDynamicCategories: false,
  categoryOverrides: [],
  dynamicCategoriesFloating: false,
  dynamicCategoriesInline: false,
  categoryDropdownTextColor: '#111827',
  linkColor: '#ffffff',
  linkFontSize: 15,
  linkFontWeight: '500',
  linkFont: '',

  showSearch: true,
  searchPlaceholder: 'Search...',
  searchWidth: 480,
  searchFont: '',
  searchBgColor: '#ffffff',
  searchTextColor: '#111827',
  searchBorderColor: '#d1d5db',
  searchBorderRadius: 6,
  searchBtnBgColor: '#2563eb',
  searchBtnIconColor: '#ffffff',

  showSignIn: true,
  signInLabel: 'Sign in',
  signInUrl: '/login',
  signInTextColor: '#ffffff',
  signInBgColor: 'transparent',
  signInBorderColor: '#facc15',

  ctaButtons: [
    { label: 'Contact Us', href: '/contactus', style: 'filled', textColor: '#1f2937', bgColor: '#facc15', borderColor: '#facc15' },
  ],
  buttonBorderRadius: 4,
  buttonFont: '',

  showCart: true,
  ...balanceBadgesDefaults,
  ...currencySelectorDefaults,
  // Dark (#1f2937) header by default: the shared dark default would vanish.
  currencySelectorColor: '#ffffff',
  cartUrl: '/cart',
  cartIconColor: '#ffffff',
  cartPosition: 'inline',

  bgColor: '#1f2937',
  textColor: '#ffffff',
  paddingY: 14,
  paddingX: 24,
  sticky: false,
  showBottomBorder: false,
  bottomBorderColor: '#374151',
}

export const ru8NavbarFields: FieldConfig[] = [
  { key: '_h_font', label: 'Font', type: 'header' },
  fontField('fontFamily', 'Font Family'),

  { key: '_h_branding', label: 'Branding', type: 'header' },
  { key: 'logoUrl', label: 'Logo Image', type: 'image', noAspectRatio: true },
  { key: 'logoText', label: 'Brand Name', type: 'text', placeholder: 'e.g. Acme Co' },
  { key: 'logoWidth', label: 'Logo Width (px)', type: 'number', placeholder: '140' },
  { key: 'brandFontSize', label: 'Brand Font Size (px)', type: 'number', placeholder: '20' },
  { key: 'brandFontWeight', label: 'Brand Font Weight', type: 'select', options: ['400', '500', '600', '700', '800'] },
  fontField('brandFont', 'Brand Font'),

  { key: '_h_navigation', label: 'Navigation', type: 'header' },
  {
    key: 'navLinks', label: 'Nav Links', type: 'list',
    listFields: [
      { key: 'label', label: 'Label', type: 'text', placeholder: 'e.g. Apparel' },
      { key: 'href', label: 'URL', type: 'url', placeholder: 'e.g. /apparel' },
      { key: 'showDropdown', label: 'Show Categories Dropdown', type: 'toggle', siteSpecific: true, cloneValue: false },
      { key: 'categoryFilter', label: 'Category Name (from backend)', type: 'text', siteSpecific: true, cloneValue: '',
        placeholder: 'e.g. Apparel — only that category\'s children show; blank shows all' },
      { key: 'newTab', label: 'Open in New Tab', type: 'toggle', default: false },
      { key: 'position', label: 'Position', type: 'select', options: ['Before Categories', 'After Categories'],
        default: 'Before Categories', placeholder: 'Where this link appears relative to the standalone categories dropdown/row' },
    ],
  },
  { key: 'showDynamicCategories', label: 'Show Dynamic Categories', type: 'toggle', siteSpecific: true, cloneValue: false,
    placeholder: 'Adds one nav item per top-level category (e.g. Apparel, Headwear) straight into the nav row, alongside the Nav Links above — each with its own dropdown of that category\'s children' },
  categoryPickerField(),
  { key: 'dynamicCategoriesFloating', label: 'Standalone "Categories" Trigger (Floating)', type: 'toggle', siteSpecific: true, cloneValue: false },
  { key: 'dynamicCategoriesInline', label: 'Standalone "Categories" Trigger (Inline)', type: 'toggle', siteSpecific: true, cloneValue: false },
  { key: 'categoryDropdownTextColor', label: 'Category Dropdown Text Colour', type: 'color',
    placeholder: 'Text colour inside the white dropdown popups — keep this dark regardless of the nav bar\'s own colours' },
  { key: 'linkColor', label: 'Link Colour', type: 'color' },
  { key: 'linkFontSize', label: 'Link Font Size (px)', type: 'number', placeholder: '15' },
  { key: 'linkFontWeight', label: 'Link Font Weight', type: 'select', options: ['400', '500', '600', '700'] },
  fontField('linkFont', 'Link Font'),

  { key: '_h_search', label: 'Search Bar', type: 'header' },
  { key: 'showSearch', label: 'Show Search Bar', type: 'toggle' },
  { key: 'searchPlaceholder', label: 'Search Placeholder', type: 'text' },
  { key: 'searchWidth', label: 'Search Width (px)', type: 'number', placeholder: '480' },
  { key: 'searchBgColor', label: 'Search Background Colour', type: 'color' },
  { key: 'searchTextColor', label: 'Search Text Colour', type: 'color' },
  { key: 'searchBorderColor', label: 'Search Border Colour', type: 'color' },
  { key: 'searchBorderRadius', label: 'Search Border Radius (px)', type: 'number', placeholder: '6' },
  { key: 'searchBtnBgColor', label: 'Search Button Colour', type: 'color' },
  { key: 'searchBtnIconColor', label: 'Search Icon Colour', type: 'color' },
  fontField('searchFont', 'Search Font'),

  { key: '_h_buttons', label: 'Buttons', type: 'header' },
  { key: 'showSignIn', label: 'Show Sign In', type: 'toggle' },
  { key: 'signInLabel', label: 'Sign In Label', type: 'text' },
  { key: 'signInUrl', label: 'Sign In URL', type: 'url' },
  { key: 'signInTextColor', label: 'Sign In Text Colour', type: 'color' },
  { key: 'signInBgColor', label: 'Sign In Background Colour', type: 'color' },
  { key: 'signInBorderColor', label: 'Sign In Border Colour', type: 'color' },
  {
    key: 'ctaButtons', label: 'Top Bar Buttons', type: 'list',
    listFields: [
      { key: 'label', label: 'Label', type: 'text', placeholder: 'e.g. Contact Us' },
      { key: 'href', label: 'URL', type: 'url', placeholder: 'e.g. /contactus' },
      { key: 'style', label: 'Style', type: 'select', options: ['outline', 'filled'] },
      { key: 'textColor', label: 'Text Colour', type: 'color' },
      { key: 'bgColor', label: 'BG Colour', type: 'color' },
      { key: 'borderColor', label: 'Border Colour', type: 'color' },
    ],
  },
  { key: 'buttonBorderRadius', label: 'Button Border Radius (px)', type: 'number', placeholder: '4' },
  fontField('buttonFont', 'Button Font'),

  { key: '_h_cart', label: 'Cart', type: 'header' },
  { key: 'showCart', label: 'Show Cart Icon', type: 'toggle' },
  ...balanceBadgesFields,
  ...currencySelectorFields,
  { key: 'cartUrl', label: 'Cart URL', type: 'url' },
  { key: 'cartIconColor', label: 'Cart Icon Colour', type: 'color' },
  { key: 'cartPosition', label: 'Cart Position', type: 'select', options: ['inline', 'below'],
    placeholder: 'inline = beside Sign In/Contact Us; below = its own slot in the nav-links row' },

  { key: '_h_style', label: 'Style', type: 'header' },
  { key: 'bgColor', label: 'Background Colour', type: 'color' },
  { key: 'textColor', label: 'Text Colour', type: 'color' },
  { key: 'paddingY', label: 'Vertical Padding (px)', type: 'number', placeholder: '14' },
  { key: 'paddingX', label: 'Horizontal Padding (px)', type: 'number', placeholder: '24' },
  { key: 'sticky', label: 'Sticky Navbar', type: 'toggle' },
  { key: 'showBottomBorder', label: 'Show Bottom Border', type: 'toggle' },
  { key: 'bottomBorderColor', label: 'Bottom Border Colour', type: 'color' },
]

export function renderRu8Navbar(data: Ru8NavbarData): string {
  const navStyle = [
    `background:${data.bgColor}`,
    `color:${data.textColor}`,
    data.showBottomBorder ? `border-bottom:1px solid ${data.bottomBorderColor}` : '',
  ].filter(Boolean).join(';')

  const logoInner = data.logoUrl
    ? `<img src="${data.logoUrl}" alt="${data.logoText}" style="width:${data.logoWidth}px;height:auto;display:block;" />`
    : `<span data-field-key="logoText" style="font-size:${data.brandFontSize}px;font-weight:${data.brandFontWeight};color:inherit;${fontCss(data.brandFont, data.fontFamily)}">${data.logoText}</span>`
  const logoEl = `<a href="/" style="text-decoration:none;color:inherit;display:flex;align-items:center;">${logoInner}</a>`

  const searchRadius = data.searchBorderRadius ?? 6
  const buildSearchEl = (widthStyle: string) => data.showSearch
    ? `<div style="display:flex;${widthStyle}">
        <input type="text" placeholder="${data.searchPlaceholder}" data-rubikx-component="SearchBar" data-on-mount="loadSearch" style="flex:1;min-width:0;background:${data.searchBgColor};color:${data.searchTextColor};border:1px solid ${data.searchBorderColor};border-radius:${searchRadius}px 0 0 ${searchRadius}px;padding:0.6rem 1rem;font-size:0.875rem;outline:none;${fontCss(data.searchFont, data.fontFamily)}" />
        <button type="button" style="background:${data.searchBtnBgColor};border:none;border-radius:0 ${searchRadius}px ${searchRadius}px 0;padding:0 1.1rem;cursor:pointer;display:flex;align-items:center;justify-content:center;flex-shrink:0;">${icon('magnifyingGlass', { size: 18, stroke: data.searchBtnIconColor })}</button>
      </div>`
    : ''
  const searchEl = buildSearchEl(`flex:1;max-width:${data.searchWidth || 480}px;`)
  const mobileSearchEl = buildSearchEl(`width:100%;`)

  const linkStyle = `color:${data.linkColor};text-decoration:none;font-size:${data.linkFontSize}px;font-weight:${data.linkFontWeight};white-space:nowrap;${fontCss(data.linkFont, data.fontFamily)}`

  const buttonBorderRadius = data.buttonBorderRadius ?? 4
  const renderCtaButtons = () => (data.ctaButtons ?? []).map((btn) => {
    const bg = btn.style === 'outline' ? (btn.bgColor || 'transparent') : btn.bgColor
    return `<a href="${btn.href}" style="display:inline-flex;align-items:center;justify-content:center;padding:0.5rem 1.25rem;border-radius:${buttonBorderRadius}px;text-decoration:none;font-size:0.875rem;font-weight:600;white-space:nowrap;background:${bg};color:${btn.textColor};border:1.5px solid ${btn.borderColor};${fontCss(data.buttonFont, data.fontFamily)}">${btn.label}</a>`
  }).join('')

  const signInBtnStyle = `display:inline-flex;align-items:center;justify-content:center;padding:0.5rem 1.25rem;border-radius:${buttonBorderRadius}px;text-decoration:none;font-size:0.875rem;font-weight:600;white-space:nowrap;border:1.5px solid ${data.signInBorderColor};color:${data.signInTextColor};background:${data.signInBgColor || 'transparent'};${fontCss(data.buttonFont, data.fontFamily)}`
  const signInLinkEl = data.showSignIn !== false
    ? `<a href="${data.signInUrl}" data-auth-signin-btn="true" style="${signInBtnStyle}">${data.signInLabel}</a>`
    : ''
  const authStateEl = `<span data-rubikx-component="AuthState" data-on-mount="loadAuthState" data-sign-in-url="${data.signInUrl}" data-profile-url="/me/personal" data-text-color="${data.textColor}" style="position:relative;display:none;align-items:center;"></span>`
  const signInEl = signInLinkEl + authStateEl

  const balanceEl = renderBalanceBadges(data)
  const cartEl = data.showCart
    ? `<span data-rubikx-component="CartBadge" data-on-mount="loadCartCount" data-cart-url="${data.cartUrl}" data-text-color="${data.cartIconColor}" style="position:relative;display:inline-flex;"><a href="${data.cartUrl}" style="color:${data.cartIconColor};display:inline-flex;">${icon('shoppingCart')}</a></span>`
    : ''
  const cartInline = data.cartPosition !== 'below' ? cartEl : ''
  const cartBelow = data.cartPosition === 'below' ? cartEl : ''

  const topBarButtonsEl = `<div style="display:flex;align-items:center;gap:0.75rem;flex-shrink:0;">${signInEl}${renderCtaButtons()}${renderCurrencySelector(data)}${balanceEl}${cartInline}</div>`

  // Any navLinks entry with showDropdown gets its own narrow categories
  // dropdown scoped via data-category-filter — same CategoryNav/
  // loadCategories shell + global [data-cat-nav]:hover CSS every other
  // per-link dropdown in this file already relies on.
  const visibleNavLinks = data.navLinks ?? []
  const renderDesktopNavItem = (l: Ru8NavLink): string => {
    const target = l.newTab ? ` target="_blank" rel="noopener noreferrer"` : ''
    if (l.showDropdown) {
      return `<div
        data-rubikx-component='CategoryNav'
        data-category-name='${l.label}'
        data-category-filter='${l.categoryFilter ?? ''}'
        data-on-mount='loadCategories'
        data-max-items='20'
        data-link-color='${data.categoryDropdownTextColor ?? '#111827'}'
        data-font-size='${data.linkFontSize}'
        data-font-weight='${data.linkFontWeight}'
        style='position:relative;display:inline-block;' data-cat-nav='true'
      >
        <a href='${l.href}' style='${linkStyle}cursor:pointer;'${target}>${l.label} ▾</a>
        <div data-cat-dropdown='true' style='display:none;position:absolute;top:100%;left:0;background:#fff;min-width:200px;box-shadow:0 4px 12px rgba(0,0,0,0.1);border-radius:8px;padding:8px 0;z-index:100;margin-top:-2px;padding-top:4px;'>
          <span style='display:block;padding:8px 16px;color:#999;font-size:12px;font-style:italic;'>⟳ Loading…</span>
        </div>
      </div>`
    }
    return `<a href='${l.href}' style='${linkStyle}'${target}>${l.label}</a>`
  }
  // Links marked 'After Categories' render after the standalone dropdown and
  // auto-generated row below; everything else (undefined/'Before Categories')
  // keeps its original spot.
  const beforeNavLinks = visibleNavLinks.filter(l => l.position !== 'After Categories')
  const afterNavLinks  = visibleNavLinks.filter(l => l.position === 'After Categories')
  const navLinksEl = beforeNavLinks.map(renderDesktopNavItem).join('')
  const navLinksAfterEl = afterNavLinks.map(renderDesktopNavItem).join('')

  // Standalone "Categories" trigger — unscoped, shows the whole tree, same
  // mechanism Ru1-Navbar/Ru4-Navbar use. Independent of the per-link
  // showDropdown items and the auto-generated row below.
  const dynamicCategoriesDropdown = (data.dynamicCategoriesFloating || data.dynamicCategoriesInline)
    ? `<div
        data-rubikx-component='CategoryNav'
        data-on-mount='loadCategories'
        data-max-items='20'
        data-label='Categories'
        data-link-color='${data.categoryDropdownTextColor ?? '#111827'}'
        data-font-size='${data.linkFontSize}'
        data-font-weight='${data.linkFontWeight}'
        data-category-dropdown-style='${data.dynamicCategoriesInline ? 'inline' : 'floating'}'
        style='position:relative;display:inline-block;' data-cat-nav='true'
      >
        <a style='${linkStyle}cursor:pointer;'>Categories ▾</a>
        <div data-cat-dropdown='true' style='display:none;position:absolute;top:100%;left:0;background:#fff;min-width:200px;box-shadow:0 4px 12px rgba(0,0,0,0.1);border-radius:8px;padding:8px 0;z-index:100;margin-top:-2px;padding-top:4px;'>
          <span style='display:block;padding:8px 16px;color:#999;font-size:12px;font-style:italic;'>⟳ Load Categories</span>
        </div>
      </div>`
    : ''

  // Trailing, auto-populated dropdown alongside the hand-authored navLinks
  // above — unscoped (no data-category-filter), so it shows every
  // top-level category the backend returns, same loadCategories shell, just
  // without a categoryFilter to narrow it. Left out of the DOM entirely
  // when off rather than just hidden, matching showDynamicCategories'
  // toggle semantics elsewhere in this file.
  // One nav item PER top-level category (Apparel, Headwear, …), built
  // automatically by loadDynamicNav — the exact same handler + container
  // contract Ru5-Dynamic-Navbar's own auto-generated row uses
  // ([data-ru5-desktop-items]/[data-ru5-mobile-items], hardcoded by that
  // function — not renamed per-block), so this needs no new hydration
  // handler. A root with children gets its own mega-dropdown item (one
  // column per grouping level, or a single column when it has none); a
  // childless root renders as a plain link. Populated after mount, so this
  // is only the pre-hydration placeholder.
  const desktopCategoriesPlaceholder = `<span style="color:#9ca3af;font-size:13px;font-style:italic;">⟳ Loading categories…</span>`
  const mobileCategoriesPlaceholder = `<span style="display:block;padding:6px 0;color:#9ca3af;font-size:13px;font-style:italic;">⟳ Loading categories…</span>`
  // "Edit Categories" box used → static row of exactly the checked
  // categories instead (renderStaticCategoriesRow), which also replaces the
  // <nav>'s hydration attrs below.
  const staticCategoriesRow = renderStaticCategoriesRow(data, {
    enabled: !!data.showDynamicCategories, gap: '1.75rem', paddingX: data.paddingX, fallbackColor: '#111827', headless: true,
  })
  const dynamicCategoriesDesktopEl = staticCategoriesRow
    ? staticCategoriesRow.desktopEl
    : data.showDynamicCategories
      ? `<div data-ru5-desktop-items style="display:flex;align-items:center;gap:1.75rem;">${desktopCategoriesPlaceholder}</div>`
      : ''
  const dynamicCategoriesMobileWrap = staticCategoriesRow
    ? staticCategoriesRow.mobileEl
    : data.showDynamicCategories
      ? `<div data-ru5-mobile-items style="display:flex;flex-direction:column;">${mobileCategoriesPlaceholder}</div>`
      : ''

  const renderMobileNavItem = (l: Ru8NavLink): string => {
    if (!l.showDropdown) {
      return `<a href="${l.href}" style="display:block;padding:0.75rem 0;font-size:1.0625rem;font-weight:500;color:${data.textColor};text-decoration:none;border-bottom:1px solid rgba(255,255,255,0.08);"${l.newTab ? ' target="_blank" rel="noopener noreferrer"' : ''}>${l.label}</a>`
    }
    return `<div data-rubikx-component='CategoryNav' data-category-name='${l.label}' data-category-filter='${l.categoryFilter ?? ''}' data-on-mount='loadCategories' data-max-items='20' data-link-color='${data.textColor}' data-font-size='17' data-font-weight='500' style='border-bottom:1px solid rgba(255,255,255,0.08);'>
      <div style='display:flex;align-items:center;justify-content:space-between;'>
        <a href='${l.href}' style='flex:1;display:block;padding:0.75rem 0;font-size:1.0625rem;font-weight:500;color:${data.textColor};text-decoration:none;'${l.newTab ? ` target='_blank' rel='noopener noreferrer'` : ''}>${l.label}</a>
        <button type='button' onclick="(function(btn){var d=btn.parentElement.nextElementSibling;var open=d.style.display==='block';d.style.display=open?'none':'block';event.stopPropagation();})(this)" style='background:none;border:none;padding:0.75rem;cursor:pointer;color:${data.textColor};font-size:14px;'>▾</button>
      </div>
      <div data-cat-dropdown='true' style='display:none;padding-left:1rem;padding-bottom:0.5rem;'>
        <span style='display:block;padding:6px 0;color:#999;font-size:12px;font-style:italic;'>⟳ Loading…</span>
      </div>
    </div>`
  }
  const mobileNavLinksEl = visibleNavLinks.map(renderMobileNavItem).join('')

  const sectionStyle = fontCss(undefined, data.fontFamily) + (data.sticky ? 'position:sticky;top:0;z-index:9999' : '')

  const topRow = `<div data-ru8-desktop-top style="max-width:90rem;margin:0 auto;width:100%;display:flex;align-items:center;justify-content:space-between;gap:1.5rem;padding:${data.paddingY}px ${data.paddingX}px;">
    <div style="flex-shrink:0;">${logoEl}</div>
    ${searchEl}
    ${topBarButtonsEl}
  </div>`

  const navRow = `<div data-ru8-desktop-nav style="max-width:90rem;margin:0 auto;width:100%;display:flex;align-items:center;justify-content:${cartBelow ? 'space-between' : 'flex-start'};gap:1.75rem;padding:0.625rem ${data.paddingX}px;border-top:1px solid rgba(255,255,255,0.08);">
    <div style="display:flex;align-items:center;gap:1.75rem;">${navLinksEl}${dynamicCategoriesDropdown}${dynamicCategoriesDesktopEl}${navLinksAfterEl}</div>
    ${cartBelow}
  </div>`

  const mobileBar = `<div data-ru8-mobile-bar style="align-items:center;justify-content:space-between;padding:${data.paddingY}px ${data.paddingX}px;">
    ${logoEl}
    <div style="display:flex;align-items:center;gap:1rem;">
      ${cartEl}
      <button type="button" onclick="(function(btn){var sec=btn.closest('section');var d=sec&&sec.querySelector('[data-ru8-mobile-drawer]');var o=sec&&sec.querySelector('[data-ru8-mobile-overlay]');if(d){d.style.transform='translateX(0)';}if(o){o.style.display='block';}document.body.style.overflow='hidden';})(this);event.stopPropagation();" style="background:none;border:none;cursor:pointer;padding:6px;display:inline-flex;align-items:center;">
        <svg width="22" height="22" fill="none" viewBox="0 0 24 24" stroke="${data.textColor}" stroke-width="1.5"><path stroke-linecap="round" stroke-linejoin="round" d="M4 6h16M4 12h16M4 18h16"/></svg>
      </button>
    </div>
  </div>`

  const mobileDrawer = `<div data-ru8-mobile-drawer style="position:fixed;top:0;left:0;width:320px;max-width:85vw;height:100vh;background:${data.bgColor};color:${data.textColor};z-index:99999;transform:translateX(-100%);transition:transform 0.3s ease;box-shadow:4px 0 24px rgba(0,0,0,0.15);overflow-y:auto;padding:1.5rem;">
    <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:1.25rem;">
      ${logoEl}
      <button type="button" onclick="(function(btn){var sec=btn.closest('section');var d=sec&&sec.querySelector('[data-ru8-mobile-drawer]');var o=sec&&sec.querySelector('[data-ru8-mobile-overlay]');if(d){d.style.transform='translateX(-100%)';}if(o){o.style.display='none';}document.body.style.overflow='';})(this);event.stopPropagation();" style="background:none;border:none;cursor:pointer;padding:0.25rem;display:flex;align-items:center;">
        ${icon('xMark', { size: 24, stroke: data.textColor })}
      </button>
    </div>
    ${renderBalanceBadges(data, 'compact', 'margin-bottom:1rem;')}
    <div style="margin-bottom:1.25rem;">${mobileSearchEl}</div>
    <div style="display:flex;flex-direction:column;">${mobileNavLinksEl}</div>
    ${(data.dynamicCategoriesFloating || data.dynamicCategoriesInline) ? `<a style="display:block;padding:0.75rem 0;font-size:1.0625rem;font-weight:500;color:${data.textColor};text-decoration:none;border-bottom:1px solid rgba(255,255,255,0.08);cursor:pointer;">Categories</a>` : ''}
    ${dynamicCategoriesMobileWrap}
    <div style="display:flex;flex-direction:column;gap:0.75rem;margin-top:1.25rem;">${signInEl}${renderCtaButtons()}</div>
  </div>`

  const mobileOverlay = `<div data-ru8-mobile-overlay onclick="(function(el){var sec=el.closest('section');var d=sec&&sec.querySelector('[data-ru8-mobile-drawer]');if(d){d.style.transform='translateX(-100%)';}el.style.display='none';document.body.style.overflow='';})(this);" style="display:none;position:fixed;inset:0;background:rgba(0,0,0,0.5);z-index:99998;"></div>`

  const responsiveStyle = `<style>
  [data-ru8-desktop-top] { display: flex; }
  [data-ru8-desktop-nav] { display: flex; }
  [data-ru8-mobile-bar] { display: none; }
  /* loadDynamicNav shares ONE colour between the nav-row trigger text (light,
     sits on this navbar's own dark background) and the dropdown's contents
     (needs dark — the dropdown itself has a hardcoded white background). We
     pass the light colour so the trigger stays legible, then force the
     dropdown's own contents back to the dedicated dark colour here — scoped
     to [data-ru5-desktop-items] only, so it never touches the nav-row
     trigger links (which live outside [data-cat-dropdown]) or mobile (whose
     drawer background is dark, so the light colour is already correct there). */
  [data-ru5-desktop-items] [data-cat-dropdown] a { color: ${data.categoryDropdownTextColor ?? '#111827'} !important; }
  /* data-rubikx-component="DynamicCategoryNav" has to stay on this <nav> —
     hydrateComponents() only discovers/re-hydrates elements matching
     [data-rubikx-component] (both its initial pass and its MutationObserver),
     so dropping it silently stops loadDynamicNav from ever firing at all
     (no API call). It also opts into Ru5's own full-nav-width mega-dropdown
     CSS though, which isn't wanted here — data-mega-contained is an extra,
     Ru8-only attribute on the same <nav> purely to out-specificity those
     rules (adds one more attribute selector than the originals, so these
     win regardless of stylesheet order) and force the narrow, anchored
     sizing back. */
  nav[data-rubikx-component="DynamicCategoryNav"][data-mega-contained] [data-cat-nav][data-mega] { position: relative !important; }
  nav[data-rubikx-component="DynamicCategoryNav"][data-mega-contained] [data-cat-nav][data-mega]:hover [data-cat-dropdown] { left: 0 !important; right: auto !important; width: auto !important; min-width: 200px !important; border-radius: 8px !important; }
  ${data.showDynamicCategories ? renderMegaFitCss('Ru8-Navbar') : ''}
  ${staticCategoriesRow?.css ?? ''}
  @media (max-width: 1024px) {
    [data-ru8-desktop-top] { display: none !important; }
    [data-ru8-desktop-nav] { display: none !important; }
    [data-ru8-mobile-bar] { display: flex !important; }
  }
  @media (min-width: 1025px) {
    [data-ru8-mobile-drawer] { transform: translateX(-100%) !important; }
    [data-ru8-mobile-overlay] { display: none !important; }
  }
  </style>`

  // data-on-mount="loadDynamicNav" reuses Ru5-Dynamic-Navbar's exact
  // auto-generated-row mechanism (same handler, same [data-ru5-desktop-
  // items]/[data-ru5-mobile-items] contract it hardcodes) rather than a
  // single wrapped "Categories" link — one top-level category becomes one
  // nav item, same as Ru5. data-rubikx-component="DynamicCategoryNav" MUST
  // stay — hydrateComponents() only ever discovers/re-hydrates elements
  // matching [data-rubikx-component] (see the comment on it in
  // responsiveStyle above), so dropping it stops loadDynamicNav from firing
  // at all. data-mega-contained is this file's own attribute, read by
  // nothing but the CSS override above, that cancels the full-nav-width
  // mega-dropdown styling that attribute would otherwise also opt into.
  // No data-max-categories: "Edit Categories" replaces the limit, so the
  // live row shows every category.
  const dynamicNavHydrationAttrs = staticCategoriesRow
    ? staticCategoriesRow.hydrationAttrs
    : data.showDynamicCategories
      ? ` data-rubikx-component="DynamicCategoryNav" data-mega-contained="true" data-on-mount="loadDynamicNav" data-link-color="${data.linkColor}" data-font-size="${data.linkFontSize}" data-font-weight="${data.linkFontWeight}" data-padding-x="${data.paddingX}"`
      : ''

  return `<section data-component-title="Ru8-Navbar" data-headless-categories="true" data-component-props="${encodeURIComponent(JSON.stringify(data))}" style="${sectionStyle}">
${responsiveStyle}
<nav style="${navStyle}"${dynamicNavHydrationAttrs}>
  ${topRow}
  ${navRow}
  ${mobileBar}
  ${mobileDrawer}
  ${mobileOverlay}
</nav>
</section>`
}

// ─── Ru6-Hamburger-Navbar ───────────────────────────────────────────────────
// A hamburger-first navbar: the hamburger menu (Home + the live category
// tree) is the ONLY nav-link access at every screen width, not just a mobile
// fallback — logo stays centered, hamburger left, search/cart/profile right,
// at all widths. Categories load the same way Ru5-Dynamic-Navbar's mobile
// panel does (loadDynamicNav), reusing its data-ru5-mobile-items contract —
// only Home is hand-authored, everything else comes from the live category
// tree. Search and Profile are self-contained icon-swap dropdowns/popups;
// Profile's Log In/Register are plain configurable links, not wired to the
// real AuthState system (see loadAuthState in rubikx-hydration.client.ts,
// which only ever shows a single sign-in link when logged out — supporting
// a two-option dropdown there would be a much bigger, shared-behavior change
// affecting every other navbar block that already uses it).


export interface Ru6HamburgerNavbarData extends BalanceBadgesData, CurrencySelectorData {
  fontFamily: string

  logoUrl: string
  brandName: string
  logoWidth: number
  brandFontSize: number
  brandFontWeight: string
  brandFont: string

  homeLabel: string
  homeHref: string
  // Standalone "Categories" row inside the menu panel — a second,
  // independent way to show categories alongside the auto-generated list
  // below (both can be on at once).
  dynamicCategoriesFloating: boolean
  dynamicCategoriesInline: boolean
  showDynamicCategories: boolean
  maxCategories: number
  menuLinks: { label: string; url: string; newTab?: boolean }[]
  linkColor: string
  linkFontSize: number
  linkFontWeight: string
  linkFont: string

  showSearch: boolean
  searchPlaceholder: string

  showCart: boolean
  cartUrl: string
  cartLabel: string

  showProfile: boolean
  profileLabel: string
  profileLinks: { label: string; url: string; newTab?: boolean }[]

  bgColor: string
  textColor: string
  paddingY: number
  paddingX: number
  sticky: boolean
}

export const ru6HamburgerNavbarDefaults: Ru6HamburgerNavbarData = {
  fontFamily: '',

  logoUrl: '',
  brandName: 'Your Logo',
  logoWidth: 160,
  brandFontSize: 20,
  brandFontWeight: '700',
  brandFont: '',

  homeLabel: 'Home',
  homeHref: '/',
  dynamicCategoriesFloating: false,
  dynamicCategoriesInline: false,
  showDynamicCategories: true,
  maxCategories: 20,
  menuLinks: [{ label: 'Home', url: '/', newTab: false }],
  linkColor: '#000000',
  linkFontSize: 15,
  linkFontWeight: '500',
  linkFont: '',

  showSearch: true,
  searchPlaceholder: 'Search',

  showCart: true,
  ...balanceBadgesDefaults,
  ...currencySelectorDefaults,
  cartUrl: '/cart',
  cartLabel: 'Cart',

  showProfile: true,
  profileLabel: 'Profile',
  profileLinks: [{ label: 'Log In', url: '/login' }],

  bgColor: '#1e2a63',
  textColor: '#ffffff',
  paddingY: 16,
  paddingX: 24,
  sticky: false,
}

export const ru6HamburgerNavbarFields: FieldConfig[] = [
  { key: '_h_font', label: 'Font', type: 'header' },
  fontField('fontFamily', 'Font Family'),

  { key: '_h_logo', label: 'Logo', type: 'header' },
  { key: 'logoUrl', label: 'Logo Image', type: 'image', noAspectRatio: true },
  { key: 'brandName', label: 'Brand Name (shown if no logo image)', type: 'text', placeholder: 'e.g. Your Logo' },
  { key: 'logoWidth', label: 'Logo Width (px)', type: 'number', placeholder: '160' },
  { key: 'brandFontSize', label: 'Brand Font Size (px)', type: 'number', placeholder: '20' },
  { key: 'brandFontWeight', label: 'Brand Font Weight', type: 'select', options: ['400', '500', '600', '700', '800'] },
  fontField('brandFont', 'Brand Font'),

  { key: '_h_nav', label: 'Hamburger Menu', type: 'header' },
  { key: 'homeLabel', label: 'Home Link Label', type: 'text', placeholder: 'Home' },
  { key: 'homeHref', label: 'Home Link URL', type: 'url', placeholder: '/' },
  {
    key: 'menuLinks', label: 'Menu Links', type: 'list',
    listFields: [
      { key: 'label', label: 'Label', type: 'text' },
      { key: 'url', label: 'URL', type: 'url' },
      { key: 'newTab', label: 'Open in New Tab', type: 'toggle', default: false },
    ],
  },
  { key: 'dynamicCategoriesFloating', label: 'Standalone "Categories" Row (Floating)', type: 'toggle', siteSpecific: true, cloneValue: false },
  { key: 'dynamicCategoriesInline', label: 'Standalone "Categories" Row (Inline)', type: 'toggle', siteSpecific: true, cloneValue: false },
  { key: 'showDynamicCategories', label: 'Show Categories from Store', type: 'toggle', siteSpecific: true, cloneValue: false },
  { key: 'linkColor', label: 'Menu Link Colour', type: 'color' },
  { key: 'linkFontSize', label: 'Menu Link Font Size (px)', type: 'number', placeholder: '15' },
  { key: 'linkFontWeight', label: 'Menu Link Font Weight', type: 'select', options: ['400', '500', '600', '700'] },
  fontField('linkFont', 'Menu Link Font'),

  { key: '_h_search', label: 'Search', type: 'header' },
  { key: 'showSearch', label: 'Show Search Icon', type: 'toggle' },
  { key: 'searchPlaceholder', label: 'Search Placeholder', type: 'text', placeholder: 'Search' },

  { key: '_h_cart', label: 'Cart', type: 'header' },
  { key: 'showCart', label: 'Show Cart', type: 'toggle' },
  ...balanceBadgesFields,
  ...currencySelectorFields,
  { key: 'cartUrl', label: 'Cart URL', type: 'url', placeholder: '/cart' },
  { key: 'cartLabel', label: 'Cart Label', type: 'text', placeholder: 'Cart' },

  { key: '_h_profile', label: 'Profile', type: 'header' },
  { key: 'showProfile', label: 'Show Profile Dropdown', type: 'toggle' },
  { key: 'profileLabel', label: 'Profile Label', type: 'text', placeholder: 'Profile' },
  {
    key: 'profileLinks', label: 'Profile Links', type: 'list',
    listFields: [
      { key: 'label', label: 'Label', type: 'text' },
      { key: 'url', label: 'URL', type: 'url' },
      { key: 'newTab', label: 'Open in New Tab', type: 'toggle', default: false },
    ],
  },

  { key: '_h_style', label: 'Style', type: 'header' },
  { key: 'bgColor', label: 'Background Colour', type: 'color' },
  { key: 'textColor', label: 'Text/Icon Colour', type: 'color' },
  { key: 'paddingY', label: 'Vertical Padding (px)', type: 'number', placeholder: '16' },
  { key: 'paddingX', label: 'Horizontal Padding (px)', type: 'number', placeholder: '24' },
  { key: 'sticky', label: 'Sticky Navbar (stays fixed while scrolling)', type: 'toggle' },
]

// Filled (solid) cart/user icons — the shared icon() helper only ships the
// heroicons OUTLINE set, so these are hand-added the same way Ru1-Footer's
// filled/outline icon pair was, using currentColor so they follow textColor.
const ru6IconCartFilled = (size: number) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" width="${size}" height="${size}"><path d="M2.25 2.25a.75.75 0 0 0 0 1.5h1.386c.17 0 .318.114.362.278l2.558 9.592a3.752 3.752 0 0 0-2.806 3.63c0 .414.336.75.75.75h15.75a.75.75 0 0 0 0-1.5H5.378A2.25 2.25 0 0 1 7.5 15h11.218a.75.75 0 0 0 .674-.421 60.358 60.358 0 0 0 2.96-7.228.75.75 0 0 0-.525-.965A60.864 60.864 0 0 0 5.68 4.509l-.232-.867A1.875 1.875 0 0 0 3.636 2.25H2.25ZM3.75 20.25a1.5 1.5 0 1 1 3 0 1.5 1.5 0 0 1-3 0ZM16.5 20.25a1.5 1.5 0 1 1 3 0 1.5 1.5 0 0 1-3 0Z"/></svg>`
const ru6IconUserFilled = (size: number) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" width="${size}" height="${size}"><path fill-rule="evenodd" clip-rule="evenodd" d="M7.5 6a4.5 4.5 0 1 1 9 0 4.5 4.5 0 0 1-9 0ZM3.751 20.105a8.25 8.25 0 0 1 16.498 0 .75.75 0 0 1-.437.695A18.683 18.683 0 0 1 12 22.5c-2.786 0-5.433-.608-7.812-1.7a.75.75 0 0 1-.437-.695Z"/></svg>`

export function renderRu6HamburgerNavbar(data: Ru6HamburgerNavbarData): string {
  const logoInner = data.logoUrl
    ? `<img src="${data.logoUrl}" alt="${data.brandName}" style="width:${data.logoWidth}px;max-width:100%;height:auto;display:block;" />`
    : `<span style="font-size:${data.brandFontSize}px;font-weight:${data.brandFontWeight};color:${data.textColor};${fontCss(data.brandFont, data.fontFamily)}">${data.brandName}</span>`
  const logoEl = `<a href="${data.homeHref}" style="text-decoration:none;color:inherit;display:flex;align-items:center;min-width:0;">${logoInner}</a>`

  // Hamburger: icon-swaps bars -> X (same technique Ru4 already uses for its
  // own search toggle) and opens a single dropdown panel underneath it.
  // stopImmediatePropagation (not just stopPropagation) — the page-builder
  // library attaches its own click listener to every element inside a block
  // section for click-to-select (PageBuilderService.handleElementClick),
  // which preventDefaults/stopPropagates and kicks off an autosave cycle on
  // every click regardless of target. That listener lives on this SAME
  // element, so plain stopPropagation (which only blocks bubbling to
  // ancestors) doesn't stop it — only stopImmediatePropagation, called
  // before it runs, keeps this toggle from being fought/undone by the
  // builder's own selection handling.
  const menuToggleScript = `event.stopImmediatePropagation();(function(btn){var sec=btn.closest('section');var panel=sec.querySelector('[data-ru6-menu-panel]');var caret=sec.querySelector('[data-ru6-menu-caret]');var overlay=sec.querySelector('[data-ru6-menu-overlay]');var bars=btn.querySelector('[data-icon-bars]');var x=btn.querySelector('[data-icon-x]');var open=panel.style.display==='block';panel.style.display=open?'none':'block';if(caret)caret.style.display=open?'none':'block';if(overlay)overlay.style.display=open?'none':'block';if(bars)bars.style.display=open?'inline-flex':'none';if(x)x.style.display=open?'none':'inline-flex';})(this);`
  // Clicking anywhere outside the open panel closes it — same transparent
  // full-page overlay idiom already used for the search popup.
  const menuCloseScript = `event.stopImmediatePropagation();(function(el){var sec=el.closest('section');var panel=sec.querySelector('[data-ru6-menu-panel]');var caret=sec.querySelector('[data-ru6-menu-caret]');var btn=sec.querySelector('[data-ru6-menu-toggle]');panel.style.display='none';if(caret)caret.style.display='none';el.style.display='none';var bars=btn.querySelector('[data-icon-bars]');var x=btn.querySelector('[data-icon-x]');if(bars)bars.style.display='inline-flex';if(x)x.style.display='none';})(this);`
  const hamburgerEl = `<button type="button" data-ru6-menu-toggle onclick="${menuToggleScript}" style="background:none;border:none;cursor:pointer;padding:0;display:inline-flex;align-items:center;flex-shrink:0;">
    <span data-icon-bars style="display:inline-flex;"><svg width="28" height="28" fill="none" viewBox="0 0 24 24" stroke="${data.textColor}" stroke-width="2.5"><path stroke-linecap="round" stroke-linejoin="round" d="M4 6h16M4 12h16M4 18h16"/></svg></span>
    <span data-icon-x style="display:none;">${icon('xMark', { size: 28, stroke: data.textColor, strokeWidth: '2.5' })}</span>
  </button>`

  // Items container reuses Ru5-Dynamic-Navbar's data-ru5-mobile-items marker
  // deliberately — loadDynamicNav renders that one as a stacked/accordion
  // vertical list (vs. data-ru5-desktop-items' horizontal mega-dropdown row),
  // which is the only layout this single-panel design ever needs, at every
  // screen width.
  const menuPlaceholder = `<span style="display:block;padding:6px 0;color:#9ca3af;font-size:13px;font-style:italic;">⟳ Loading categories…</span>`
  const menuItemsEl = data.showDynamicCategories !== false
    ? `<div data-ru5-mobile-items style="display:flex;flex-direction:column;">${menuPlaceholder}</div>`
    : ''
  // data-rubikx-component is required, not just decorative — the global
  // hydration sweep in rubikx-hydration.client.ts only ever queries for
  // `[data-rubikx-component]` and reads data-on-mount off whatever it
  // finds that way; an element with data-on-mount but no
  // data-rubikx-component is invisible to it and its handler never runs
  // (silently — no error, which is exactly why this was hard to spot).
  // "DynamicCategoryNav" matches Ru5-Dynamic-Navbar's own value since
  // that's also what scopes the shared mega-dropdown CSS in the hydration
  // plugin, even though this panel only ever uses the inline/vertical path.
  const menuHydrationAttrs = data.showDynamicCategories !== false
    ? `data-rubikx-component="DynamicCategoryNav" data-on-mount="loadDynamicNav" data-max-categories="${data.maxCategories}" data-link-color="${data.linkColor}" data-font-size="${data.linkFontSize}" data-font-weight="${data.linkFontWeight}"`
    : ''
  const homeLinkStyle = `color:${data.linkColor};font-size:${data.linkFontSize}px;font-weight:${data.linkFontWeight};text-decoration:none;${fontCss(data.linkFont, data.fontFamily)}`
  const renderMenuLink = (l: { label: string; url: string; newTab?: boolean }) =>
    `<a href="${l.url}" style="display:block;padding:0.65rem 0;${homeLinkStyle}"${l.newTab ? ' target="_blank" rel="noopener noreferrer"' : ''}>${l.label}</a>`
  const menuLinksHtml = (data.menuLinks ?? []).map(renderMenuLink).join('')

  // Standalone "Categories" row — unscoped, shows the whole tree, same
  // mechanism Ru1-Navbar/Ru4-Navbar use. The menu panel is always a white
  // box, so data.linkColor (already dark by default) works directly here —
  // no separate dropdown text colour needed, unlike navbars where the
  // trigger sits on a dark bar.
  const dynamicCategoriesRow = (data.dynamicCategoriesFloating || data.dynamicCategoriesInline)
    ? `<div
        data-rubikx-component='CategoryNav'
        data-on-mount='loadCategories'
        data-max-items='20'
        data-label='Categories'
        data-link-color='${data.linkColor}'
        data-font-size='${data.linkFontSize}'
        data-font-weight='${data.linkFontWeight}'
        data-category-dropdown-style='${data.dynamicCategoriesInline ? 'inline' : 'floating'}'
        style='position:relative;display:block;' data-cat-nav='true'
      >
        <a style='display:block;padding:0.65rem 0;${homeLinkStyle}cursor:pointer;'>Categories ▾</a>
        <div data-cat-dropdown='true' style='display:none;position:absolute;top:100%;left:0;background:#fff;min-width:200px;box-shadow:0 4px 12px rgba(0,0,0,0.1);border-radius:8px;padding:8px 0;z-index:100;margin-top:-2px;padding-top:4px;'>
          <span style='display:block;padding:8px 16px;color:#999;font-size:12px;font-style:italic;'>⟳ Load Categories</span>
        </div>
      </div>`
    : ''

  // On mobile, Cart/Profile relocate INTO the hamburger panel entirely
  // (not just losing their text labels) — this renders plain Cart/profile
  // link rows matching the Home link's styling, hidden by default and only
  // shown by the responsive <style> below at phone widths, while the
  // top-bar cartEl/profileEl hide there instead.
  const profileLinksHtml = (data.profileLinks ?? [])
    .map(l => `<a href="${l.url}" style="display:block;padding:0.65rem 0;${homeLinkStyle}"${l.newTab ? ' target="_blank" rel="noopener noreferrer"' : ''}>${l.label}</a>`)
    .join('')
  const balanceMobileEl = renderBalanceBadges(data, 'compact')
  const mobileMenuExtras = (data.showCart || data.showProfile || balanceMobileEl)
    ? `<div data-ru6-menu-mobile-extra style="display:none;margin-top:0.5rem;padding-top:0.5rem;border-top:1px solid #e5e7eb;">
        ${balanceMobileEl ? `<div style="padding:0.65rem 0;">${balanceMobileEl}</div>` : ''}
        ${data.showCart ? `<a href="${data.cartUrl}" style="display:block;padding:0.65rem 0;${homeLinkStyle}">${data.cartLabel}</a>` : ''}
        ${data.showProfile ? profileLinksHtml : ''}
      </div>`
    : ''

  // A big box, but NOT full-width — capped at 500px so the rest of the
  // page (hero image, content below) stays visible on desktop, per the
  // reference design. width:100% up to that cap means it naturally fills
  // ~the whole screen on phones (where the viewport itself is under
  // 500px) without needing a separate mobile-specific width rule. A small
  // caret triangle sits just above it, near the hamburger, as a visual
  // pointer back to the button that opened it.
  const menuPanel = `<div data-ru6-menu-panel ${menuHydrationAttrs} style="display:none;position:absolute;top:100%;left:0;width:100%;max-width:500px;background:#fff;box-shadow:0 12px 24px rgba(0,0,0,0.12);padding:1.25rem min(${data.paddingX}px,5vw) 1.5rem;z-index:9999;">
    ${menuLinksHtml}
    ${dynamicCategoriesRow}
    ${menuItemsEl}
    ${mobileMenuExtras}
  </div>
  <div data-ru6-menu-caret style="display:none;position:absolute;top:100%;left:min(${data.paddingX}px,5vw);width:0;height:0;border-left:8px solid transparent;border-right:8px solid transparent;border-bottom:8px solid #ffffff;z-index:10000;pointer-events:none;"></div>
  <div data-ru6-menu-overlay onclick="${menuCloseScript}" style="display:none;position:fixed;inset:0;z-index:9998;background:transparent;"></div>`

  // Underline-on-hover for both the hardcoded Home link and every
  // dynamically-loaded category link — the category links are injected by
  // loadDynamicNav's own JS (renderCategoryTreeInline), not by this
  // template, so their hover state has to be a real CSS rule rather than
  // an inline style; targeting any <a> inside the panel covers both.
  const menuLinkHoverStyle = `<style>
  [data-ru6-menu-panel] a:hover { text-decoration: underline; }
</style>`

  // Search: icon-swap toggle (same idiom as the hamburger) opening a popup
  // that's centered on the WHOLE navbar — not anchored under the search
  // icon itself — so it lands over the logo's position, matching the
  // reference design. It slides down/fades in (opacity+translateY, not
  // display:none, so the transition can actually animate) and a full-page
  // transparent overlay closes it again on any outside click, same pattern
  // as the mobile drawer's data-mobile-overlay elsewhere in this file.
  const searchToggleScript = `event.stopImmediatePropagation();(function(btn){var sec=btn.closest('section');var pop=sec.querySelector('[data-ru6-search-popup]');var overlay=sec.querySelector('[data-ru6-search-overlay]');var s=btn.querySelector('[data-icon-search]');var x=btn.querySelector('[data-icon-search-x]');var open=pop.getAttribute('data-open')==='true';var next=!open;pop.setAttribute('data-open',String(next));pop.style.opacity=next?'1':'0';pop.style.transform=next?'translateY(0)':'translateY(-10px)';pop.style.pointerEvents=next?'auto':'none';if(overlay)overlay.style.display=next?'block':'none';if(s)s.style.display=next?'none':'inline-flex';if(x)x.style.display=next?'inline-flex':'none';if(next){var inp=pop.querySelector('input');if(inp)setTimeout(function(){inp.focus()},220);}})(this);`
  const searchToggleEl = data.showSearch
    ? `<button type="button" data-ru6-search-toggle onclick="${searchToggleScript}" style="background:none;border:none;cursor:pointer;padding:0;display:inline-flex;align-items:center;flex-shrink:0;">
        <span data-icon-search style="display:inline-flex;">${icon('magnifyingGlass', { size: 26, stroke: data.textColor })}</span>
        <span data-icon-search-x style="display:none;">${icon('xMark', { size: 26, stroke: data.textColor })}</span>
      </button>`
    : ''
  const searchCloseScript = `event.stopImmediatePropagation();(function(el){var sec=el.closest('section');var pop=sec.querySelector('[data-ru6-search-popup]');var btn=sec.querySelector('[data-ru6-search-toggle]');pop.setAttribute('data-open','false');pop.style.opacity='0';pop.style.transform='translateY(-10px)';pop.style.pointerEvents='none';el.style.display='none';var s=btn.querySelector('[data-icon-search]');var x=btn.querySelector('[data-icon-search-x]');if(s)s.style.display='inline-flex';if(x)x.style.display='none';})(this);`
  const searchAnchor = data.showSearch
    ? `<div style="position:absolute;top:100%;left:50%;transform:translateX(-50%);margin-top:0.5rem;z-index:9999;">
        <div data-ru6-search-popup data-open="false" style="opacity:0;transform:translateY(-10px);pointer-events:none;transition:opacity 0.22s ease, transform 0.22s ease;background:#fff;border-radius:8px;box-shadow:0 12px 24px rgba(0,0,0,0.16);padding:0.75rem;width:min(420px,90vw);">
          <div style="display:flex;align-items:center;gap:0.5rem;border:1px solid #d1d5db;border-radius:6px;padding:0.5rem 0.75rem;">
            <input type="text" placeholder="${data.searchPlaceholder}" data-rubikx-component="SearchBar" data-on-mount="loadSearch" style="border:none;outline:none;background:transparent;font-size:0.9rem;width:100%;color:#111827;" />
            ${icon('magnifyingGlass', { size: 18, stroke: '#6b7280' })}
          </div>
        </div>
      </div>
      <div data-ru6-search-overlay onclick="${searchCloseScript}" style="display:none;position:fixed;inset:0;z-index:9998;background:transparent;"></div>`
    : ''

  // data-ru6-label on the text spans lets the responsive <style> below hide
  // just the wording on small screens (icons/dropdowns stay fully
  // functional, tap targets don't shrink) instead of squeezing three
  // labeled controls into a cramped third of a phone-width screen.
  const balanceEl = renderBalanceBadges(data)
  const cartEl = data.showCart
    ? `<span data-ru6-cart data-rubikx-component="CartBadge" data-on-mount="loadCartCount" data-cart-url="${data.cartUrl}" data-text-color="${data.textColor}" style="position:relative;display:inline-flex;flex-shrink:0;">
        <a href="${data.cartUrl}" style="color:${data.textColor};display:inline-flex;align-items:center;gap:0.375rem;text-decoration:none;font-size:0.9rem;font-weight:500;white-space:nowrap;${fontCss(undefined, data.fontFamily)}">${ru6IconCartFilled(24)}<span data-ru6-label>${data.cartLabel}</span></a>
      </span>`
    : ''

  // Profile: self-contained static dropdown (same pattern as Ru3-Mega-
  // Header's Account button) — see the block-level comment above for why
  // this isn't wired into the real AuthState system.
  // See menuToggleScript's comment above for why stopImmediatePropagation
  // (not stopPropagation) is required here too.
  // Chevron lives in its own span (data-ru6-chevron) purely so it can be
  // rotated independently on open/close, with a transition for a smooth
  // flip instead of an instant flip. Padding is a modest, symmetric value —
  // an earlier much larger right-side padding pushed this button's visible
  // content well short of the row's true right edge, which is what made
  // Search/Cart look shifted left relative to the container (they were
  // correctly flush right — this button's own trailing whitespace was the
  // illusion).
  const profileToggleScript = `event.stopImmediatePropagation();(function(btn){var d=btn.nextElementSibling;var chev=btn.querySelector('[data-ru6-chevron]');var open=d.style.display==='block';document.querySelectorAll('[data-ru6-profile-drop]').forEach(function(x){x.style.display='none'});document.querySelectorAll('[data-ru6-chevron]').forEach(function(c){c.style.transform='rotate(0deg)'});d.style.display=open?'none':'block';if(chev)chev.style.transform=open?'rotate(0deg)':'rotate(180deg)';})(this);`
  const profileEl = data.showProfile
    ? `<div data-ru6-profile style="position:relative;flex-shrink:0;">
        <button type="button" data-ru6-profile-btn onclick="${profileToggleScript}" style="display:flex;align-items:center;gap:0.5rem;background:none;border:none;border-radius:6px;padding:0.4rem 0.5rem;cursor:pointer;color:${data.textColor};font-size:1.125rem;font-weight:500;white-space:nowrap;${fontCss(undefined, data.fontFamily)}">
          ${ru6IconUserFilled(24)}<span data-ru6-label>${data.profileLabel}</span><span data-ru6-chevron style="display:inline-flex;transition:transform 0.2s ease;">${icon('chevronDown', { size: 15, strokeWidth: '4' })}</span>
        </button>
        <div data-ru6-profile-drop style="display:none;position:absolute;top:calc(100% + 8px);right:0;background:#fff;border-radius:8px;box-shadow:0 4px 12px rgba(0,0,0,0.12);min-width:160px;z-index:9999;padding:6px 0;">
          ${(data.profileLinks ?? []).map(l => `<a href="${l.url}" style="display:block;padding:8px 16px;font-size:14px;font-weight:500;color:#1f2937;text-decoration:none;"${l.newTab ? ' target="_blank" rel="noopener noreferrer"' : ''}>${l.label}</a>`).join('')}
        </div>
      </div>`
    : ''

  const sectionStyle = `width:100%;display:block;${fontCss(undefined, data.fontFamily)}${data.sticky ? 'position:sticky;top:0;z-index:9999;' : ''}`

  // Below 640px: drop the Cart/Profile text labels (icons + dropdowns stay
  // fully functional — tap targets don't shrink, just the wording), tighten
  // the right-hand group's gap and the Profile button's padding to match,
  // cap the logo's width so a generously-sized configured logo can't crowd
  // out the hamburger/icons on a phone screen, and only THERE (not at
  // normal/desktop widths) cap horizontal padding too — a large configured
  // value should apply in full everywhere except a phone-width screen,
  // where it could otherwise eat most of the available width.
  // Cart/Profile fully relocate into the hamburger panel below 640px —
  // hidden from the top bar entirely (not just their text labels) — and
  // the matching rows inside [data-ru6-menu-panel] (hidden by default)
  // switch on there instead.
  const responsiveStyle = `<style>
  @media (max-width: 640px) {
    [data-ru6-navbar] { padding-left: min(${data.paddingX}px, 5vw); padding-right: min(${data.paddingX}px, 5vw); }
    [data-ru6-navbar] [data-ru6-right] { gap: 0.6rem; }
    [data-ru6-navbar] [data-ru6-cart],
    [data-ru6-navbar] [data-ru6-profile],
    [data-ru6-navbar] [data-ru6-right] [data-rubikx-component="BalanceBadges"] { display: none !important; }
    [data-ru6-navbar] [data-ru6-menu-mobile-extra] { display: block !important; }
    [data-ru6-navbar] [data-ru6-logo] img,
    [data-ru6-navbar] [data-ru6-logo] span { max-width: 38vw; }
  }
</style>`

  // 3-column grid with minmax(0,1fr) (not a bare 1fr) so each zone can
  // actually shrink at narrow widths instead of overflowing — the same fix
  // applied retroactively to Ru1-Navbar's desktop grid, built in here from
  // the start.
  return `<section data-component-title="Ru6-Hamburger-Navbar" data-headless-categories="true" data-component-props="${encodeURIComponent(JSON.stringify(data))}" style="${sectionStyle}background:${data.bgColor};">
${responsiveStyle}
${menuLinkHoverStyle}
<nav data-ru6-navbar style="position:relative;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr) minmax(0,1fr);align-items:center;gap:1rem;max-width:90rem;margin:0 auto;padding:${data.paddingY}px ${data.paddingX}px;">
  <div style="display:flex;align-items:center;justify-content:flex-start;gap:1rem;min-width:0;">
    ${hamburgerEl}
  </div>
  <div data-ru6-logo style="display:flex;align-items:center;justify-content:center;min-width:0;">
    ${logoEl}
  </div>
  <div data-ru6-right style="display:flex;align-items:center;justify-content:flex-end;gap:1.25rem;min-width:0;">
    ${searchToggleEl}
    ${renderCurrencySelector(data)}
    ${balanceEl}
    ${cartEl}
    ${profileEl}
  </div>
  ${menuPanel}
  ${searchAnchor}
</nav>
</section>`
}

// ─── Ru7-Navbar ──────────────────────────────────────────────────────────────
// Two-row navbar: a thin dark utility bar (Sign In, AuthState-aware) on top,
// and a white main bar underneath holding the logo, nav links, search and
// cart. Nav links collapse into a hamburger dropdown below 640px — same
// icon-swap + dropdown-panel technique as Ru6-Hamburger-Navbar's own menu
// (menuToggleScript/menuCloseScript there), just scoped to data-ru7-* here so
// the two blocks never collide when both sit on the same page. Search toggles
// a full-width in-flow row directly under the main bar (not a floating
// popup) — same icon-swap on the toggle button, different reveal.


export interface Ru7NavbarData extends BalanceBadgesData, CurrencySelectorData {
  fontFamily: string
  logoFont: string
  linkFont: string
  buttonFont: string

  logoUrl: string
  logoAlt: string
  brandName: string
  logoWidth: number
  logoAlign: string
  brandFontSize: number
  brandFontWeight: string

  navAlign: string
  navLinks: { label: string; url: string; newTab?: boolean; position?: 'Before Categories' | 'After Categories' }[]
  // Standalone "Categories" trigger + auto-generated categories row — two
  // independent ways to show categories, same mechanisms every other
  // navbar in this file uses (both can be on at once).
  dynamicCategoriesFloating: boolean
  dynamicCategoriesInline: boolean
  showDynamicCategories: boolean
  // Not editable any more ("Edit Categories" replaces it); kept optional only
  // so previously saved blocks stay type-valid.
  maxCategories?: number
  // "Edit Categories" box — see renderStaticCategoriesRow.
  categoryOverrides: CategoryOverride[]
  // Text colour used INSIDE the white dropdown popups — kept separate from
  // linkColor below, which colours the nav bar's own trigger text.
  categoryDropdownTextColor: string
  linkColor: string
  linkFontSize: number
  linkFontWeight: string

  showSearch: boolean
  searchPlaceholder: string
  searchIconColor: string

  showCart: boolean
  cartUrl: string
  cartIconColor: string
  balancePosition: string

  showTopBar: boolean
  showAnnouncement: boolean
  announcementText: string
  showSignIn: boolean
  signInLabel: string
  signInUrl: string
  topBarBgColor: string
  topBarTextColor: string
  topBarPaddingY: number
  topBarPaddingX: number

  mainBarBgColor: string
  mainBarPaddingY: number
  mainBarPaddingX: number

  sticky: boolean
}

export const ru7NavbarDefaults: Ru7NavbarData = {
  fontFamily: '',
  logoFont: '',
  linkFont: '',
  buttonFont: '',

  logoUrl: '',
  logoAlt: 'Your Logo',
  brandName: 'Your Logo',
  logoWidth: 140,
  logoAlign: 'left',
  brandFontSize: 22,
  brandFontWeight: '700',

  navAlign: 'right',
  navLinks: [{ label: 'Shop', url: '/shop' }],
  dynamicCategoriesFloating: false,
  dynamicCategoriesInline: false,
  showDynamicCategories: false,
  categoryOverrides: [],
  categoryDropdownTextColor: '#111827',
  linkColor: '#111827',
  linkFontSize: 15,
  linkFontWeight: '600',

  showSearch: true,
  searchPlaceholder: 'Search',
  searchIconColor: '#111827',

  showCart: true,
  ...balanceBadgesDefaults,
  ...currencySelectorDefaults,
  cartUrl: '/cart',
  cartIconColor: '#111827',
  balancePosition: 'Main Bar',

  showTopBar: true,
  showAnnouncement: false,
  announcementText: 'Free shipping on orders over $50',
  showSignIn: true,
  signInLabel: 'Sign In',
  signInUrl: '/login',
  topBarBgColor: '#000000',
  topBarTextColor: '#ffffff',
  topBarPaddingY: 10,
  topBarPaddingX: 32,

  mainBarBgColor: '#ffffff',
  mainBarPaddingY: 20,
  mainBarPaddingX: 32,

  sticky: false,
}

export const ru7NavbarFields: FieldConfig[] = [
  { key: '_h_font', label: 'Font', type: 'header' },
  fontField('fontFamily', 'Font Family'),

  { key: '_h_logo', label: 'Logo', type: 'header' },
  { key: 'logoUrl', label: 'Logo Image', type: 'image', noAspectRatio: true },
  { key: 'logoAlt', label: 'Logo Alt Text', type: 'text', placeholder: 'Your Logo' },
  { key: 'brandName', label: 'Brand Name (shown if no logo image)', type: 'text', placeholder: 'Your Logo' },
  { key: 'logoWidth', label: 'Logo Width (px)', type: 'number', unit: 'px', step: 4, placeholder: '140' },
  { key: 'logoAlign', label: 'Logo Position', type: 'select', options: ['left', 'center', 'right'] },
  { key: 'brandFontSize', label: 'Brand Font Size (px)', type: 'number', unit: 'px', step: 1, placeholder: '22' },
  { key: 'brandFontWeight', label: 'Brand Font Weight', type: 'select', options: ['400', '500', '600', '700', '800'] },
  fontField('logoFont', 'Logo Font'),

  { key: '_h_topbar', label: 'Top Bar', type: 'header' },
  { key: 'showTopBar', label: 'Show Top Bar', type: 'toggle' },
  { key: 'showAnnouncement', label: 'Show Announcement Text', type: 'toggle' },
  { key: 'announcementText', label: 'Announcement Text', type: 'textarea', placeholder: 'Free shipping on orders over $50', visibleIf: (d: any) => d.showAnnouncement === true },
  { key: 'showSignIn', label: 'Show Sign In', type: 'toggle' },
  { key: 'signInLabel', label: 'Sign In Label', type: 'text', placeholder: 'Sign In' },
  { key: 'signInUrl', label: 'Sign In URL', type: 'url', placeholder: '/login' },
  { key: 'topBarBgColor', label: 'Top Bar Background', type: 'color' },
  { key: 'topBarTextColor', label: 'Top Bar Text Colour', type: 'color' },
  { key: 'topBarPaddingY', label: 'Top Bar Vertical Padding (px)', type: 'number', unit: 'px', step: 2, placeholder: '10' },
  { key: 'topBarPaddingX', label: 'Top Bar Horizontal Padding (px)', type: 'number', unit: 'px', step: 4, placeholder: '32' },

  { key: '_h_nav', label: 'Navigation', type: 'header' },
  {
    key: 'navLinks', label: 'Nav Links', type: 'list',
    listFields: [
      { key: 'label', label: 'Label', type: 'text' },
      { key: 'url', label: 'URL', type: 'url' },
      { key: 'newTab', label: 'Open in New Tab', type: 'toggle', default: false },
      { key: 'position', label: 'Position', type: 'select', options: ['Before Categories', 'After Categories'],
        default: 'Before Categories', placeholder: 'Where this link appears relative to categories' },
    ],
  },
  { key: 'navAlign', label: 'Links/Categories Position', type: 'select', options: ['left', 'center', 'right'] },
  { key: 'dynamicCategoriesFloating', label: 'Dynamic Categories (Floating)', type: 'toggle', siteSpecific: true, cloneValue: false },
  { key: 'dynamicCategoriesInline', label: 'Dynamic Categories (Inline)', type: 'toggle', siteSpecific: true, cloneValue: false },
  { key: 'showDynamicCategories', label: 'Show Categories Row (one item per category)', type: 'toggle', siteSpecific: true, cloneValue: false },
  categoryPickerField(),
  { key: 'categoryDropdownTextColor', label: 'Category Dropdown Text Colour', type: 'color',
    placeholder: 'Text colour inside the white "Categories" dropdown popup — keep this dark regardless of Link Colour below' },
  { key: 'linkColor', label: 'Link Colour', type: 'color' },
  { key: 'linkFontSize', label: 'Link Font Size (px)', type: 'number', unit: 'px', step: 1, placeholder: '15' },
  { key: 'linkFontWeight', label: 'Link Font Weight', type: 'select', options: ['400', '500', '600', '700', '800'] },
  fontField('linkFont', 'Link Font'),

  { key: '_h_search', label: 'Search', type: 'header' },
  { key: 'showSearch', label: 'Show Search', type: 'toggle' },
  { key: 'searchPlaceholder', label: 'Search Placeholder', type: 'text', placeholder: 'Search' },
  { key: 'searchIconColor', label: 'Search Icon Colour', type: 'color' },

  { key: '_h_cart', label: 'Cart', type: 'header' },
  { key: 'showCart', label: 'Show Cart', type: 'toggle' },
  ...balanceBadgesFields,
  ...currencySelectorFields,
  { key: 'balancePosition', label: 'Balance Badges Position', type: 'select',
    options: ['Main Bar', 'Top Bar'],
    placeholder: 'Main Bar = beside the cart icon; Top Bar = beside Sign In',
    visibleIf: (d: any) => d.balanceBadges !== 'off' },
  { key: 'cartUrl', label: 'Cart URL', type: 'url', placeholder: '/cart' },
  { key: 'cartIconColor', label: 'Cart Icon Colour', type: 'color' },

  { key: '_h_style', label: 'Style', type: 'header' },
  { key: 'mainBarBgColor', label: 'Main Bar Background', type: 'color' },
  { key: 'mainBarPaddingY', label: 'Main Bar Vertical Padding (px)', type: 'number', unit: 'px', step: 2, placeholder: '20' },
  { key: 'mainBarPaddingX', label: 'Main Bar Horizontal Padding (px)', type: 'number', unit: 'px', step: 4, placeholder: '32' },
  { key: 'sticky', label: 'Sticky Navbar (stays fixed while scrolling)', type: 'toggle' },
]

export function renderRu7Navbar(data: Ru7NavbarData): string {
  const logoInner = data.logoUrl
    ? `<img src="${productImageSrc(data.logoUrl)}" alt="${data.logoAlt ?? ''}" style="width:${data.logoWidth}px;max-width:100%;height:auto;display:block;" />`
    : `<span style="font-size:${data.brandFontSize}px;font-weight:${data.brandFontWeight};color:#111827;${fontCss(data.logoFont, data.fontFamily)}">${data.brandName}</span>`
  const logoEl = `<a href="/" style="text-decoration:none;color:inherit;display:flex;align-items:center;min-width:0;flex-shrink:0;">${logoInner}</a>`

  const linkStyle = `color:${data.linkColor};font-size:${data.linkFontSize}px;font-weight:${data.linkFontWeight};text-decoration:none;${fontCss(data.linkFont, data.fontFamily)}`
  const renderNavLink = (l: { label: string; url: string; newTab?: boolean }) =>
    `<a href="${l.url}" style="${linkStyle}"${l.newTab ? ' target="_blank" rel="noopener noreferrer"' : ''}>${l.label}</a>`
  // Links marked 'After Categories' render after both category mechanisms below;
  // everything else (undefined/'Before Categories') keeps its original pre-categories spot.
  const beforeNavLinks = (data.navLinks ?? []).filter(l => l.position !== 'After Categories')
  const afterNavLinks  = (data.navLinks ?? []).filter(l => l.position === 'After Categories')
  const navLinksHtml = beforeNavLinks.map(renderNavLink).join('')
  const navLinksAfterHtml = afterNavLinks.map(renderNavLink).join('')
  // Standalone "Categories" trigger — unscoped, shows the whole tree, same
  // mechanism Ru1-Navbar/Ru4-Navbar use.
  const dynamicPlaceholder = (data.dynamicCategoriesFloating || data.dynamicCategoriesInline)
    ? `<div
        data-rubikx-component='CategoryNav'
        data-on-mount='loadCategories'
        data-max-items='20'
        data-label='Categories'
        data-link-color='${data.categoryDropdownTextColor ?? '#111827'}'
        data-font-size='${data.linkFontSize}'
        data-font-weight='${data.linkFontWeight}'
        data-category-dropdown-style='${data.dynamicCategoriesInline ? 'inline' : 'floating'}'
        style='position:relative;display:inline-block;' data-cat-nav='true'
      >
        <a style='${linkStyle}cursor:pointer;'>Categories ▾</a>
        <div data-cat-dropdown='true' style='display:none;position:absolute;top:100%;left:0;background:#fff;min-width:200px;box-shadow:0 4px 12px rgba(0,0,0,0.1);border-radius:8px;padding:8px 0;z-index:100;margin-top:-2px;padding-top:4px;'>
          <span style='display:block;padding:8px 16px;color:#999;font-size:12px;font-style:italic;'>⟳ Load Categories</span>
        </div>
      </div>`
    : ''

  // Second, independent way to show categories — one nav item PER top-level
  // category, auto-built by loadDynamicNav (same handler Ru5-Dynamic-Navbar
  // uses). Can be on at the same time as the "Categories" dropdown above.
  // paddingX comes from mainBarPaddingX — this navbar has no plain paddingX field.
  // "Edit Categories" box used → static row of exactly the checked
  // categories (renderStaticCategoriesRow); otherwise the live row, every
  // category (no Max Categories limit).
  const dynamicCategoriesRow = renderStaticCategoriesRow(data, {
    enabled: !!data.showDynamicCategories, gap: '1.75rem', paddingX: data.mainBarPaddingX, fallbackColor: '#111827', headless: true,
  }) ?? renderDynamicCategoriesRow({ ...data, paddingX: data.mainBarPaddingX }, '1.75rem', '#111827', { unlimited: true })
  const { desktopEl: dynamicCategoriesRowEl, mobileEl: dynamicCategoriesMobileEl } = dynamicCategoriesRow

  const desktopLinksEl = (navLinksHtml || navLinksAfterHtml || dynamicPlaceholder || dynamicCategoriesRowEl)
    ? `<nav data-ru7-desktop-links style="display:flex;align-items:center;gap:1.75rem;">${navLinksHtml}${dynamicPlaceholder}${dynamicCategoriesRowEl}${navLinksAfterHtml}</nav>`
    : ''

  // Sign In: static link + hidden AuthState shell, same coexistence pattern
  // as Ru1-Navbar's own buttons — loadAuthState (rubikx-hydration.client.ts)
  // hides every [data-auth-signin-btn] and reveals the shell once it knows
  // the visitor is logged in, or does the reverse if the auth check fails.
  const signInEl = data.showSignIn
    ? `<a href="${data.signInUrl}" data-auth-signin-btn="true" style="color:${data.topBarTextColor};font-size:0.8125rem;font-weight:600;text-decoration:none;white-space:nowrap;${fontCss(data.buttonFont, data.fontFamily)}">${data.signInLabel}</a>
       <span data-rubikx-component="AuthState" data-on-mount="loadAuthState" data-sign-in-url="${data.signInUrl}" data-profile-url="/me/personal" data-text-color="${data.topBarTextColor}" style="position:relative;display:none;align-items:center;flex-shrink:0;"></span>`
    : ''
  const announcementEl = (data.showAnnouncement && data.announcementText)
    ? `<div data-ru7-announcement style="color:${data.topBarTextColor};font-size:0.8125rem;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;${fontCss(data.buttonFont, data.fontFamily)}">${data.announcementText}</div>`
    : ''
  // Balance badges (gift card / budget) can live beside Sign In in the Top
  // Bar instead of their usual spot next to the cart icon — built once here,
  // then gated into whichever container `balancePosition` points at. The
  // Top Bar is slimmer than the Main Bar, so it gets the 'compact' size
  // (smaller icon + pill) the same way the mobile drawer copy below does.
  // Mobile has no separate top bar, so the drawer's own compact copy below
  // stays unconditional regardless of this setting.
  const balanceEl = renderBalanceBadges(data, data.balancePosition === 'Top Bar' ? 'compact' : 'default', '').replace(
    'data-rubikx-component="BalanceBadges"',
    'data-rubikx-component="BalanceBadges" data-ru7-header-balance',
  )
  const balanceInTopBar = data.balancePosition === 'Top Bar' ? balanceEl : ''
  const balanceInMainBar = data.balancePosition === 'Top Bar' ? '' : balanceEl
  // Thin divider between the balance badges and Sign In — same idea as
  // searchCartDividerEl below, but colored off topBarTextColor (with opacity)
  // so it stays visible on both dark and light Top Bar backgrounds.
  const topBarBalanceDividerEl = (balanceInTopBar && signInEl)
    ? `<span data-ru7-topbar-divider style="width:1px;height:16px;background:${data.topBarTextColor};opacity:0.3;display:inline-block;flex-shrink:0;"></span>`
    : ''
  // Three equal-thirds zones (same `flex:1;min-width:0` trick the main bar's
  // zone() helper uses) so the center zone's midpoint is the true center of
  // the whole bar — not just the leftover space before the right cluster,
  // which shifts left as the cluster (balance badges + divider + sign in)
  // gets wider. The left zone is an empty mirror of the right zone's share;
  // its own content (none) doesn't matter, only that it reserves the same
  // 1/3 width so the center zone's text-align (set by the rich text editor)
  // lands exactly where it visually should — e.g. dead center, above a
  // center-aligned logo in the main bar below.
  const topBarEl = data.showTopBar !== false
    ? `<div data-ru7-topbar style="background:${data.topBarBgColor};padding:${data.topBarPaddingY}px min(${data.topBarPaddingX}px,6vw);display:flex;align-items:center;gap:1rem;">
        <div style="flex:1;min-width:0;"></div>
        <div style="flex:1;min-width:0;overflow:hidden;">${announcementEl}</div>
        <div style="display:flex;align-items:center;gap:1rem;flex:1;min-width:0;justify-content:flex-end;">${balanceInTopBar}${topBarBalanceDividerEl}${signInEl}</div>
      </div>`
    : ''

  // Hamburger opens a full-height, left-anchored slide-in drawer — same
  // data-*-mobile-drawer/-overlay + translateX idiom as Ru5-Dynamic-Navbar's
  // own mobile menu, just scoped to data-ru7-* so the two blocks never
  // collide when both sit on the same page. Same stopImmediatePropagation
  // rationale as Ru6-Hamburger-Navbar's own menuToggleScript: the page
  // builder's own click-to-select listener lives on this same element and
  // would otherwise fight/undo this toggle.
  const hamburgerToggleScript = `event.stopImmediatePropagation();(function(btn){var sec=btn.closest('section');var d=sec.querySelector('[data-ru7-mobile-drawer]');var o=sec.querySelector('[data-ru7-mobile-overlay]');if(d)d.style.transform='translateX(0)';if(o)o.style.display='block';document.body.style.overflow='hidden';})(this);`
  const hamburgerCloseScript = `event.stopImmediatePropagation();(function(el){var sec=el.closest('section');var d=sec.querySelector('[data-ru7-mobile-drawer]');var o=sec.querySelector('[data-ru7-mobile-overlay]');if(d)d.style.transform='translateX(-100%)';if(o)o.style.display='none';document.body.style.overflow='';})(this);`

  // Mobile menu panel: search stays a bordered "button" field; nav links
  // (e.g. Shop) render as plain borderless text rows, same look as the old
  // desktop links, just stacked; a divider line separates them from Sign In,
  // which gets the bordered "button" treatment since it's the panel's one
  // real call-to-action. This is the mobile-only stand-in for the main
  // row's search-icon-toggle and the top bar's Sign In link, both of which
  // get hidden at this breakpoint (see responsiveStyle) so they aren't
  // duplicated on screen.
  const mobileBtnStyle = `display:block;width:100%;box-sizing:border-box;text-align:left;background:transparent;border:1px solid #e5e7eb;border-radius:8px;padding:0.65rem 1rem;margin-bottom:0.5rem;${linkStyle}`
  const mobileLinkStyle = `display:block;padding:0.6rem 0.25rem;${linkStyle}`

  const cartEl = data.showCart
    ? (() => {
        const cartColor = data.cartIconColor || data.linkColor
        return `<span data-ru7-cart data-rubikx-component="CartBadge" data-on-mount="loadCartCount" data-cart-url="${data.cartUrl}" data-text-color="${cartColor}" style="position:relative;display:inline-flex;flex-shrink:0;">
        <a href="${data.cartUrl}" style="color:${cartColor};display:inline-flex;">${icon('shoppingCart', { size: 22, stroke: cartColor })}</a>
      </span>`
      })()
    : ''

  // Centering the logo makes the main bar's left/right zones true equal
  // thirds (see cols/zone below) — too narrow on mobile to also fit the
  // cart icon beside the hamburger, so in that case the inline cart icon is
  // hidden there (see responsiveStyle) and this button takes its place in
  // the drawer instead. Left/right-aligned logos keep the cart icon inline.
  const isCenterLogo = (data.logoAlign || 'left') === 'center'
  const mobileCartEl = (isCenterLogo && data.showCart)
    ? `<a href="${data.cartUrl}" style="${mobileBtnStyle}display:flex;align-items:center;justify-content:center;gap:0.5rem;">${icon('shoppingCart', { size: 18, stroke: data.cartIconColor || data.linkColor })}Cart</a>`
    : ''

  const mobileSearchEl = data.showSearch
    ? `<div style="display:flex;align-items:center;gap:0.5rem;background:transparent;border:1px solid #e5e7eb;border-radius:8px;padding:0.65rem 1rem;margin-bottom:0.5rem;">
        ${icon('magnifyingGlass', { size: 18, stroke: '#9ca3af' })}
        <input type="text" placeholder="${data.searchPlaceholder}" data-rubikx-component="SearchBar" data-on-mount="loadSearch" style="border:none;outline:none;background:transparent;font-size:0.9rem;width:100%;color:#111827;" />
      </div>`
    : ''
  const mobileNavLinksHtml = (data.navLinks ?? [])
    .map(l => `<a href="${l.url}" style="${mobileLinkStyle}"${l.newTab ? ' target="_blank" rel="noopener noreferrer"' : ''}>${l.label}</a>`)
    .join('')
  // Reuses data-auth-signin-btn — loadAuthState already hides every element
  // with that attribute site-wide once the visitor turns out to be logged
  // in, so this button and the top bar's own Sign In link stay in sync
  // without a second AuthState shell.
  const mobileSignInEl = data.showSignIn
    ? `<a href="${data.signInUrl}" data-auth-signin-btn="true" style="${mobileBtnStyle}text-align:center;border-radius:10px;">${data.signInLabel}</a>`
    : ''
  const mobileDividerEl = ((data.navLinks ?? []).length || data.showSearch) && data.showSignIn
    ? `<div style="height:1px;background:#e5e7eb;margin:0.25rem 0 0.75rem;"></div>`
    : ''

  const showMobileMenu = !!((data.navLinks ?? []).length || data.showSearch || data.showSignIn || dynamicPlaceholder || data.showDynamicCategories)
  const hamburgerEl = showMobileMenu
    ? `<button type="button" data-ru7-menu-toggle onclick="${hamburgerToggleScript}" style="display:none;background:none;border:none;cursor:pointer;padding:0;align-items:center;flex-shrink:0;">
        <svg width="24" height="24" fill="none" viewBox="0 0 24 24" stroke="${data.linkColor}" stroke-width="2.5"><path stroke-linecap="round" stroke-linejoin="round" d="M4 6h16M4 12h16M4 18h16"/></svg>
      </button>
      <div data-ru7-mobile-drawer style="position:fixed;top:0;left:0;width:320px;max-width:85vw;height:100vh;background:#fff;z-index:99999;transform:translateX(-100%);transition:transform 0.3s ease;box-shadow:4px 0 24px rgba(0,0,0,0.15);overflow-y:auto;padding:1.5rem;box-sizing:border-box;">
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:1.25rem;">
          ${logoEl}
          <button type="button" onclick="${hamburgerCloseScript}" style="background:none;border:none;cursor:pointer;padding:0.25rem;display:flex;align-items:center;">
            ${icon('xMark', { size: 24, stroke: data.linkColor })}
          </button>
        </div>
        ${renderBalanceBadges(data, 'compact', 'margin-bottom:1rem;')}
        ${mobileSearchEl}
        ${mobileNavLinksHtml}
        ${(data.dynamicCategoriesFloating || data.dynamicCategoriesInline) ? `<a style="${mobileLinkStyle}cursor:pointer;">Categories ▾</a>` : ''}
        ${dynamicCategoriesMobileEl}
        ${mobileDividerEl}
        ${mobileCartEl}
        ${mobileSignInEl}
      </div>
      <div data-ru7-mobile-overlay onclick="${hamburgerCloseScript}" style="display:none;position:fixed;inset:0;background:rgba(0,0,0,0.5);z-index:99998;"></div>`
    : ''

  // Search: expands into a full-width row directly under the main bar (not
  // a floating popup) — same icon-swap (search icon -> X) as the toggle
  // button, but the search field itself is a normal in-flow block that
  // pushes whatever's below it down, spanning the same horizontal padding
  // as the main bar above it.
  const searchToggleScript = `event.stopImmediatePropagation();(function(btn){var sec=btn.closest('section');var row=sec.querySelector('[data-ru7-search-row]');var s=btn.querySelector('[data-icon-search]');var x=btn.querySelector('[data-icon-search-x]');var open=row.style.display==='block';row.style.display=open?'none':'block';if(s)s.style.display=open?'inline-flex':'none';if(x)x.style.display=open?'none':'inline-flex';if(!open){var inp=row.querySelector('input');if(inp)setTimeout(function(){inp.focus()},50);}})(this);`
  const searchToggleEl = data.showSearch
    ? `<button type="button" data-ru7-search-toggle onclick="${searchToggleScript}" style="background:none;border:none;cursor:pointer;padding:0;display:inline-flex;align-items:center;flex-shrink:0;">
        <span data-icon-search style="display:inline-flex;">${icon('magnifyingGlass', { size: 22, stroke: data.searchIconColor || data.linkColor })}</span>
        <span data-icon-search-x style="display:none;">${icon('xMark', { size: 22, stroke: data.searchIconColor || data.linkColor })}</span>
      </button>`
    : ''
  const searchRow = data.showSearch
    ? `<div data-ru7-search-row style="display:none;border-top:1px solid #e5e7eb;background:${data.mainBarBgColor};padding:0.75rem min(${data.mainBarPaddingX}px,6vw);box-sizing:border-box;">
        <div style="display:flex;align-items:center;gap:0.5rem;border:1px solid #d1d5db;border-radius:6px;padding:0.5rem 0.875rem;">
          ${icon('magnifyingGlass', { size: 18, stroke: '#9ca3af' })}
          <input type="text" placeholder="${data.searchPlaceholder}" data-rubikx-component="SearchBar" data-on-mount="loadSearch" style="border:none;outline:none;background:transparent;font-size:0.9rem;width:100%;color:#111827;" />
        </div>
      </div>`
    : ''

  // Thin divider between the search and cart icons — only shown when both
  // are actually present, otherwise it'd be a lone floating line.
  const searchCartDividerEl = (data.showSearch && data.showCart)
    ? `<span data-ru7-search-cart-divider style="width:1px;height:20px;background:#d1d5db;display:inline-block;flex-shrink:0;"></span>`
    : ''

  const sectionStyle = `width:100%;display:block;${fontCss(undefined, data.fontFamily)}${data.sticky ? 'position:sticky;top:0;z-index:9999;' : ''}`

  // Below 640px: text nav links, the search icon-toggle and the top bar's
  // Sign In link all give way to the hamburger button/panel (which carries
  // its own button-styled search field, nav links and Sign In — see
  // mobileSearchEl/mobileNavLinksHtml/mobileSignInEl above), and the logo's
  // own max-width is capped so a generously configured logo can't crowd out
  // the hamburger/icons on a phone screen. The cart icon is scoped to
  // data-ru7-not-home (set by homePageScript below) so it only shows on
  // mobile when the visitor is actually on the home page. With a centered
  // logo, the main bar's left/right zones become true equal thirds (see
  // cols/zone below) — too narrow for both the cart icon and the hamburger
  // on a phone, so the inline cart icon is hidden here instead and
  // mobileCartEl (above) stands in for it inside the drawer.
  const { css: dynamicCategoriesRowCss } = dynamicCategoriesRow

  const responsiveStyle = (showMobileMenu || dynamicCategoriesRowCss)
    ? `<style>
  ${dynamicCategoriesRowCss}
  ${dynamicCategoriesRowCss ? renderMegaFitCss('Ru7-Navbar') : ''}
  @media (max-width: 640px) {
    [data-ru7-desktop-links] { display: none !important; }
    [data-ru7-menu-toggle] { display: inline-flex !important; }
    [data-ru7-search-toggle] { display: none !important; }
    [data-ru7-search-row] { display: none !important; }
    [data-ru7-topbar] [data-auth-signin-btn] { display: none !important; }
    [data-ru7-main] [data-ru7-logo] img,
    [data-ru7-main] [data-ru7-logo] span { max-width: 40vw; }
    [data-ru7-not-home] [data-ru7-cart] { display: none !important; }
    [data-ru7-header-balance] { display: none !important; }
    ${isCenterLogo
      ? '[data-ru7-main] [data-ru7-cart] { display: none !important; }'
      : '[data-ru7-main] [data-ru7-cart] { order: -1; }'}
    [data-ru7-menu-toggle] { order: 1; }
    [data-ru7-search-cart-divider] { display: none !important; }
    /* Top Bar: the empty left mirror zone (kept for true desktop centering)
       just wastes space on mobile, where the right zone's content is mostly
       hidden anyway (Sign In text / balance badges above) — collapse it and
       let the announcement take the freed-up room instead of the fixed 1/3
       it's confined to on desktop, and let it wrap instead of truncating so
       the full text is always visible. The right zone keeps only its real
       content's width (not a forced equal third), so Sign In's icon/link
       isn't squeezed or clipped alongside it. */
    [data-ru7-topbar-left] { display: none !important; }
    [data-ru7-topbar-center] { flex: 1 1 auto !important; }
    [data-ru7-topbar-right] { flex: 0 0 auto !important; }
    [data-ru7-announcement] { white-space: normal !important; overflow: visible !important; text-overflow: clip !important; }
  }
  /* The drawer's open/closed state lives purely in an inline style the
     hamburger's onclick sets — nothing else ever resets it. Without this,
     opening it at mobile width then resizing to desktop leaves it slid open
     (and the dimmed overlay up) with no CSS touching it. */
  @media (min-width: 641px) {
    [data-ru7-mobile-drawer] { transform: translateX(-100%) !important; }
    [data-ru7-mobile-overlay] { display: none !important; }
  }
</style>`
    : ''

  // Marks the section as "not home" so responsiveStyle above can hide the
  // cart icon on mobile everywhere except the home page.
  const homePageScript = `<script>(function(){var sec=document.currentScript.closest('section');if(location.pathname!=='/')sec.setAttribute('data-ru7-not-home','true');})()</script>`

  const { hydrationAttrs: dynamicNavHydrationAttrs } = dynamicCategoriesRow

  // Logo / nav-links (+ categories) each independently placed into a left /
  // center / right zone, same `put`-into-`cols` pattern as Ru1-Navbar's
  // logoAlign+navLinksAlign. Action icons (hamburger, search, balance, cart)
  // always stay grouped in the right zone regardless of alignment choices,
  // so mobile's `order:-1`/`order:1` tricks on [data-ru7-cart]/
  // [data-ru7-menu-toggle] keep working (they reorder siblings within this
  // same flex group).
  const logoZoneEl = `<div data-ru7-logo style="display:flex;align-items:center;min-width:0;">${logoEl}</div>`
  const actionsEl = `<div data-ru7-actions style="display:flex;align-items:center;gap:1.75rem;min-width:0;">${hamburgerEl}${searchToggleEl}${searchCartDividerEl}${renderCurrencySelector(data)}${balanceInMainBar}${cartEl}</div>`

  const cols: Record<'left' | 'center' | 'right', string[]> = { left: [], center: [], right: [] }
  const put = (zoneKey: string, el: string) => { if (el && zoneKey in cols) cols[zoneKey as 'left' | 'center' | 'right'].push(el) }
  put(data.logoAlign || 'left', logoZoneEl)
  put(data.navAlign || 'right', desktopLinksEl)
  cols.right.push(actionsEl)

  const zone = (items: string[], justify: string) =>
    `<div style="display:flex;align-items:center;gap:1.75rem;justify-content:${justify};min-width:0;flex:1;">${items.join('')}</div>`

  return `<section data-component-title="Ru7-Navbar" data-headless-categories="true" data-component-props="${encodeURIComponent(JSON.stringify(data))}" style="${sectionStyle}">
${responsiveStyle}
${homePageScript}
${topBarEl}
<nav data-ru7-main${dynamicNavHydrationAttrs} style="position:relative;background:${data.mainBarBgColor};padding:${data.mainBarPaddingY}px min(${data.mainBarPaddingX}px,6vw);display:flex;align-items:center;gap:1rem;">
  ${zone(cols.left, 'flex-start')}
  ${zone(cols.center, 'center')}
  ${zone(cols.right, 'flex-end')}
</nav>
${searchRow}
</section>`
}


// ─── Shared contact-form field shape ───────────────────────────────────────────
// Used by Ru1-Form, Ru2-Form, and Ru3-Form + Banner. `name` is the technical
// key the field submits under (matches what Odoo's contact-form backend
// expects, e.g. 'reply_to' for email, 'note' for the message) — free text so
// any number of custom fields can be added, not just the standard set.
// `sequence` is never stored on the field itself (see withFieldSequence below)
// — it's always derived from array position at output time, so reordering or
// inserting a field in the middle never leaves a stale number behind.
export interface ContactFormFieldItem {
  name: string
  label: string
  field_type: string
  is_required: boolean
  default_value: string
  values: string
  // Optional — only shown for the 'file' field type (see
  // contactFormFieldListConfig). Left unset for every other type.
  button_bg_color?: string
}

// No technical "Field Name" input — the admin only ever sees the Field
// Label; the technical submit key is derived from it (see
// slugifyContactFieldName below), so there's nothing to leave blank.
// `values` doubles as the comma-separated option list for 'select' and
// 'checkbox'. `default_value` doubles as the upload button's label for
// 'file' — shown as a distinctly-labeled field only for that type so it
// doesn't get mistaken for a checkbox/dropdown default.
export const contactFormFieldListConfig: FieldConfig[] = [
  { key: 'label', label: 'Field Label', type: 'text', placeholder: 'e.g. Your Name' },
  {
    key: 'field_type', label: 'Field Type', type: 'select',
    options: ['text', 'tel', 'number', 'email', 'textarea', 'select', 'checkbox', 'file'],
    optionLabels: {
      tel: 'Phone Number',
      number: 'Number Stepper',
      select: 'Dropdown',
      checkbox: 'Checkboxes (Multiple)',
      file: 'Image Upload',
    },
  },
  { key: 'is_required', label: 'Required', type: 'toggle' },
  { key: 'default_value', label: 'Default Value', type: 'text', visibleIf: (item) => item.field_type !== 'file' },
  { key: 'default_value', label: 'Upload Button Text', type: 'text', placeholder: 'e.g. Choose Photo', visibleIf: (item) => item.field_type === 'file' },
  { key: 'button_bg_color', label: 'Upload Button Background Color', type: 'color', visibleIf: (item) => item.field_type === 'file' },
  { key: 'values', label: 'Options (comma-separated)', type: 'text', visibleIf: (item) => item.field_type === 'select' || item.field_type === 'checkbox' },
]

// The admin never types a technical key — it's always derived from the
// Field Label. Callers fall back to the field's own `name` first so
// existing saved pages (and the default fields below, which use Odoo's
// expected keys like 'reply_to') keep their exact technical key.
function slugifyContactFieldName(label: string): string {
  return (label ?? '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '') || 'field'
}

// Two fields can end up with the same resolved name — two left unlabeled
// (both fall back to 'field'), or two labels that happen to slugify
// identically. Left alone, their submitted values would silently collide
// under one key. Only the first occurrence keeps its name; every repeat
// gets a numeric suffix.
function dedupeContactFieldNames<T extends { name: string }>(fields: T[]): T[] {
  const seen = new Map<string, number>()
  return fields.map((f) => {
    const count = seen.get(f.name) ?? 0
    seen.set(f.name, count + 1)
    return count === 0 ? f : { ...f, name: `${f.name}_${count + 1}` }
  })
}

// Renders a 'checkbox' field's option group. Native HTML has no "at least
// one of these" constraint — putting `required` on every checkbox would
// wrongly demand ALL of them be checked. Instead each box starts out
// required only while none are pre-checked, and toggles every box's
// `required` off as soon as any one in the group gets checked (and back on
// if the group empties out again), so the browser's own validation UI
// still fires correctly on submit.
function renderCheckboxGroup(f: ContactFormFieldItem, req: string, optionLabelStyle: string): string {
  const opts = (f.values ?? '').split(',').map(v => v.trim()).filter(Boolean)
  const checked = (f.default_value ?? '').split(',').map(v => v.trim()).filter(Boolean)
  const perBoxReq = (req && checked.length === 0) ? ' required' : ''
  const onchange = req
    ? ` onchange="var g=this.closest('[data-cbgroup]').querySelectorAll('input[type=checkbox]'),any=Array.prototype.some.call(g,function(c){return c.checked});Array.prototype.forEach.call(g,function(c){c.required=!any});"`
    : ''
  return `<div data-cbgroup="true" style="display:flex;flex-direction:column;gap:0.5rem;">${opts.map(o => `<label style="${optionLabelStyle}"><input type="checkbox" name="${f.name}[]" value="${o}"${checked.includes(o) ? ' checked' : ''}${perBoxReq}${onchange} />${o}</label>`).join('')}</div>`
}

// Renders a 'file' field as a styled button plus a single sibling <span>
// that shows the selected file's name once chosen. One shared
// implementation for all three forms so this can't drift or end up
// duplicated between them — the span is filled in by the file input's own
// onchange, reading the name straight off the File object.
function renderFileUploadButton(f: ContactFormFieldItem, req: string, id: string | null, submitBgColor: string, buttonStyle: string, fileNameTextColor: string): string {
  const buttonLabel = f.default_value || 'Upload Image'
  const buttonBg = f.button_bg_color || submitBgColor
  const idAttr = id ? ` id="${id}"` : ''
  return `<span style="display:inline-flex;align-items:center;gap:0.75rem;flex-wrap:wrap;">
    <label style="position:relative;${buttonStyle}background:${buttonBg};">${buttonLabel}<input type="file"${idAttr} name="${f.name}" data-field-name="${f.name}" accept="image/*" style="${VISUALLY_HIDDEN_FILE_INPUT_STYLE}"${req} onchange="var s=this.closest('label').nextElementSibling;if(s)s.textContent=this.files&amp;&amp;this.files[0]?this.files[0].name:'';" /></label>
    <span style="font-size:0.875rem;color:${fileNameTextColor};"></span>
  </span>`
}

// Computes each field's `sequence` from its current array position right
// before serializing to data-component-props — the one place this output
// gets built, so "add/remove/reorder a field" always produces correct
// sequence numbers with nothing to keep in sync by hand.
export function withFieldSequence<T extends { fields?: ContactFormFieldItem[] }>(data: T): T & { fields: (ContactFormFieldItem & { sequence: number })[] } {
  return { ...data, fields: (data.fields ?? []).map((f, i) => ({ sequence: i + 1, ...f })) }
}

// Visually hides the 'file' field type's native <input> while keeping it
// focusable and part of constraint validation. `display:none` would strip
// both — per the HTML spec an element with no layout box is barred from
// constraint validation, so a "Required" image-upload field would silently
// never be enforced, and it drops out of the tab order entirely.
const VISUALLY_HIDDEN_FILE_INPUT_STYLE = 'position:absolute;opacity:0;width:1px;height:1px;overflow:hidden;'

export interface Ru1FormData {
  title: string
  description: string
  addressLine1: string
  addressLine2: string
  phone: string
  email: string
  submitLabel: string
  submitBgColor: string
  submitAlign: string
  submitFromEmail: string
  submitToEmail: string
  socials: Array<{ href: string }>
  columnOrder: string[]
  showInfo: boolean
  showForm: boolean
  singleBlockAlign: string
  fontFamily: string
  titleFont: string
  descriptionFont: string
  buttonFont: string
  fields: ContactFormFieldItem[]
}

export const ru1FormDefaults: Ru1FormData = {
  title: 'Get in touch',
  description: "We'd love to hear from you. Whether you have questions about our services, need expert guidance, or want to discuss a new project, our team is here to help. Fill out the form, and we'll get back to you as soon as possible.",
  addressLine1: '123 Main Street, Suite 100',
  addressLine2: 'New York, NY 10001',
  phone: '+1 (555) 000-0000',
  email: 'hello@example.com',
  submitLabel: 'Send message',
  submitBgColor: '#4f46e5',
  submitAlign: 'right',
  submitFromEmail: '',
  submitToEmail: '',
  socials: [],
  columnOrder: ['info', 'form'],
  showInfo: true,
  showForm: true,
  singleBlockAlign: 'center',
  fontFamily: '',
  titleFont: '',
  descriptionFont: '',
  buttonFont: '',
  fields: [
    { name: 'first_name', label: 'First name', field_type: 'text', is_required: true, default_value: '', values: '' },
    { name: 'last_name', label: 'Last name', field_type: 'text', is_required: true, default_value: '', values: '' },
    { name: 'reply_to', label: 'Email', field_type: 'email', is_required: true, default_value: '', values: '' },
    { name: 'phone', label: 'Phone number', field_type: 'tel', is_required: false, default_value: '', values: '' },
    { name: 'note', label: 'Message', field_type: 'textarea', is_required: true, default_value: '', values: '' },
  ],
}

export const ru1FormFields: FieldConfig[] = [
  { key: '_h_font', label: 'Font', type: 'header' },
  fontField('fontFamily', 'Font Family'),

  { key: 'title',       label: 'Section Title',      type: 'text',   placeholder: 'e.g. Get in touch'         },
  fontField('titleFont', 'Title Font'),
  { key: 'description', label: 'Description',        type: 'textarea',   placeholder: 'Short intro paragraph…'   },
  fontField('descriptionFont', 'Description Font'),
  { key: 'addressLine1',label: 'Address Line 1',     type: 'text',   placeholder: 'Street address'            },
  { key: 'addressLine2',label: 'Address Line 2',     type: 'text',   placeholder: 'City, State ZIP'           },
  { key: 'phone',       label: 'Phone Number',       type: 'text',   placeholder: 'Your phone number'         },
  { key: 'email',       label: 'Email Address',      type: 'text',   placeholder: 'Your email address'        },
  { key: 'submitLabel', label: 'Submit Button Text', type: 'text',   placeholder: 'Send message'              },
  { key: 'submitBgColor', label: 'Submit Button Colour', type: 'color'                                        },
  { key: 'submitAlign',   label: 'Submit Button Align',  type: 'select', options: ['left', 'center', 'right'] },
  { key: 'submitFromEmail', label: 'Email From', type: 'text', placeholder: 'e.g. noreply@yourstore.com' },
  { key: 'submitToEmail', label: 'Email To', type: 'text', placeholder: 'e.g. sales@yourstore.com' },
  fontField('buttonFont', 'Button Font'),
  {
    key: 'socials', label: 'Social Links', type: 'list',
    listFields: [
      { key: 'href', label: 'URL', type: 'url', placeholder: 'Paste your social media URL' },
    ],
  },
  { key: '_h_fields', label: 'Form Fields', type: 'header' },
  { key: 'fields', label: 'Form Fields', type: 'list', listFields: contactFormFieldListConfig },
  { key: 'columnOrder', label: 'Column Order', type: 'column-order' },
  { key: '_h_blocks', label: 'Blocks', type: 'header' },
  { key: 'showInfo', label: 'Show "Get in Touch" Block', type: 'toggle' },
  { key: 'showForm', label: 'Show Form Block', type: 'toggle' },
  { key: 'singleBlockAlign', label: 'Single Block Alignment', type: 'select', options: ['left', 'center', 'right'] },
]

const iconBuilding = `<svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" style="height:28px;width:24px;flex-shrink:0;color:#9ca3af;" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M2.25 21h19.5m-18-18v18m10.5-18v18m6-13.5V21M6.75 6.75h.75m-.75 3h.75m-.75 3h.75m3-6h.75m-.75 3h.75m-.75 3h.75M6.75 21v-3.375c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125V21M3 3h12m-.75 4.5H21m-3.75 3.75h.008v.008h-.008v-.008Zm0 3h.008v.008h-.008v-.008Zm0 3h.008v.008h-.008v-.008Z"/></svg>`
const iconPhone   = `<svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" style="height:28px;width:24px;flex-shrink:0;color:#9ca3af;" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M2.25 6.75c0 8.284 6.716 15 15 15h2.25a2.25 2.25 0 0 0 2.25-2.25v-1.372c0-.516-.351-.966-.852-1.091l-4.423-1.106c-.44-.11-.902.055-1.173.417l-.97 1.293c-.282.376-.769.542-1.21.38a12.035 12.035 0 0 1-7.143-7.143c-.162-.441.004-.928.38-1.21l1.293-.97c.363-.271.527-.734.417-1.173L6.963 3.102a1.125 1.125 0 0 0-1.091-.852H4.5A2.25 2.25 0 0 0 2.25 6.75Z"/></svg>`
const iconEnvelope = `<svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" style="height:28px;width:24px;flex-shrink:0;color:#9ca3af;" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M21.75 6.75v10.5a2.25 2.25 0 0 1-2.25 2.25h-15a2.25 2.25 0 0 1-2.25-2.25V6.75m19.5 0A2.25 2.25 0 0 0 19.5 4.5h-15a2.25 2.25 0 0 0-2.25 2.25m19.5 0v.243a2.25 2.25 0 0 1-1.07 1.916l-7.5 4.615a2.25 2.25 0 0 1-2.36 0L3.32 8.91a2.25 2.25 0 0 1-1.07-1.916V6.75"/></svg>`

// Compact (18px) variants for single-line info rows (Ru3 contact-form info
// panel) — same Heroicons-outline style as the three above, just sized down
// since that panel's rows sit tighter than Ru1-Form's spaced-out column.
const iconLocationPinSm = `<svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" style="height:18px;width:18px;flex-shrink:0;color:#9ca3af;" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M15 10.5a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z"/><path stroke-linecap="round" stroke-linejoin="round" d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1 1 15 0Z"/></svg>`
const iconPersonSm = `<svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" style="height:18px;width:18px;flex-shrink:0;color:#9ca3af;" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M15.75 6a3.75 3.75 0 1 1-7.5 0 3.75 3.75 0 0 1 7.5 0ZM4.501 20.118a7.5 7.5 0 0 1 14.998 0A17.933 17.933 0 0 1 12 21.75c-2.676 0-5.216-.584-7.499-1.632Z"/></svg>`
const iconPhoneSm = `<svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" style="height:18px;width:18px;flex-shrink:0;color:#9ca3af;" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M2.25 6.75c0 8.284 6.716 15 15 15h2.25a2.25 2.25 0 0 0 2.25-2.25v-1.372c0-.516-.351-.966-.852-1.091l-4.423-1.106c-.44-.11-.902.055-1.173.417l-.97 1.293c-.282.376-.769.542-1.21.38a12.035 12.035 0 0 1-7.143-7.143c-.162-.441.004-.928.38-1.21l1.293-.97c.363-.271.527-.734.417-1.173L6.963 3.102a1.125 1.125 0 0 0-1.091-.852H4.5A2.25 2.25 0 0 0 2.25 6.75Z"/></svg>`
const iconEnvelopeSm = `<svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" style="height:18px;width:18px;flex-shrink:0;color:#9ca3af;" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M21.75 6.75v10.5a2.25 2.25 0 0 1-2.25 2.25h-15a2.25 2.25 0 0 1-2.25-2.25V6.75m19.5 0A2.25 2.25 0 0 0 19.5 4.5h-15a2.25 2.25 0 0 0-2.25 2.25m19.5 0v.243a2.25 2.25 0 0 1-1.07 1.916l-7.5 4.615a2.25 2.25 0 0 1-2.36 0L3.32 8.91a2.25 2.25 0 0 1-1.07-1.916V6.75"/></svg>`
const iconBuildingSm = `<svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" style="height:18px;width:18px;flex-shrink:0;color:#9ca3af;" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M2.25 21h19.5m-18-18v18m10.5-18v18m6-13.5V21M6.75 6.75h.75m-.75 3h.75m-.75 3h.75m3-6h.75m-.75 3h.75m-.75 3h.75M6.75 21v-3.375c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125V21M3 3h12m-.75 4.5H21m-3.75 3.75h.008v.008h-.008v-.008Zm0 3h.008v.008h-.008v-.008Zm0 3h.008v.008h-.008v-.008Z"/></svg>`

// Solid (filled) counterparts — same info-panel icon choices, Heroicons
// 20/solid style (fill instead of stroke). This is the default icon style
// (infoIconStyle: 'filled'); the outline set above is the alternative.
const iconLocationPinFilled = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" style="height:18px;width:18px;flex-shrink:0;color:#9ca3af;" aria-hidden="true"><path fill-rule="evenodd" d="M9.69 18.933a.75.75 0 0 0 .582.025l.018-.008.006-.003a12.253 12.253 0 0 0 1.746-1.068 12.13 12.13 0 0 0 3.24-3.283 8.14 8.14 0 0 0 1.719-4.833 6.5 6.5 0 1 0-13 0 8.14 8.14 0 0 0 1.719 4.833 12.13 12.13 0 0 0 3.24 3.283 12.26 12.26 0 0 0 1.746 1.068l.006.003.018.008ZM10 8.75a1.75 1.75 0 1 0 0-3.5 1.75 1.75 0 0 0 0 3.5Z" clip-rule="evenodd"/></svg>`
const iconPersonFilled = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" style="height:18px;width:18px;flex-shrink:0;color:#9ca3af;" aria-hidden="true"><path d="M10 8a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM3.465 14.493a1.23 1.23 0 0 0 .41 1.412A9.957 9.957 0 0 0 10 18c2.31 0 4.438-.784 6.131-2.1.43-.333.604-.903.408-1.41a7.002 7.002 0 0 0-13.074.003Z"/></svg>`
const iconPhoneFilled = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" style="height:18px;width:18px;flex-shrink:0;color:#9ca3af;" aria-hidden="true"><path fill-rule="evenodd" d="M2 3.5A1.5 1.5 0 0 1 3.5 2h1.148a1.5 1.5 0 0 1 1.465 1.175l.716 3.223a1.5 1.5 0 0 1-.94 1.703l-.756.279c-.484.18-.724.635-.632 1.15a15.075 15.075 0 0 0 5.923 5.923c.515.092.97-.148 1.15-.632l.279-.756a1.5 1.5 0 0 1 1.703-.94l3.223.716A1.5 1.5 0 0 1 18 15.352V16.5a1.5 1.5 0 0 1-1.5 1.5H15c-1.149 0-2.263-.15-3.326-.43A13.022 13.022 0 0 1 2.43 8.326 13.019 13.019 0 0 1 2 5V3.5Z" clip-rule="evenodd"/></svg>`
const iconEnvelopeFilled = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" style="height:18px;width:18px;flex-shrink:0;color:#9ca3af;" aria-hidden="true"><path d="M3 4a2 2 0 0 0-2 2v.161l8.441 4.221a1.25 1.25 0 0 0 1.118 0L19 6.162V6a2 2 0 0 0-2-2H3Z"/><path d="m19 8.839-7.77 3.885a2.75 2.75 0 0 1-2.46 0L1 8.839V14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V8.839Z"/></svg>`
const iconBuildingFilled = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" style="height:18px;width:18px;flex-shrink:0;color:#9ca3af;" aria-hidden="true"><path fill-rule="evenodd" d="M4 16.5v-13h-.25a.75.75 0 0 1 0-1.5h12.5a.75.75 0 0 1 0 1.5H16v13h.25a.75.75 0 0 1 0 1.5h-3.5a.75.75 0 0 1-.75-.75v-2.5a1 1 0 0 0-1-1h-1a1 1 0 0 0-1 1v2.5a.75.75 0 0 1-.75.75h-3.5a.75.75 0 0 1 0-1.5H4Zm3-11a.75.75 0 0 1 .75-.75h.5a.75.75 0 0 1 0 1.5h-.5A.75.75 0 0 1 7 5.5Zm.75 2.25a.75.75 0 0 0 0 1.5h.5a.75.75 0 0 0 0-1.5h-.5ZM7 10.5a.75.75 0 0 1 .75-.75h.5a.75.75 0 0 1 0 1.5h-.5a.75.75 0 0 1-.75-.75Zm4.25-5a.75.75 0 0 0 0 1.5h.5a.75.75 0 0 0 0-1.5h-.5Zm-.75 3a.75.75 0 0 1 .75-.75h.5a.75.75 0 0 1 0 1.5h-.5a.75.75 0 0 1-.75-.75Zm.75 2.25a.75.75 0 0 0 0 1.5h.5a.75.75 0 0 0 0-1.5h-.5Z" clip-rule="evenodd"/></svg>`


const inputStyle = 'display:block;width:100%;box-sizing:border-box;border-radius:6px;background:#fff;padding:0.5rem 0.875rem;font-size:1rem;color:#111827;outline:1px solid #d1d5db;outline-offset:-1px;'

export function renderRu1Form(data: Ru1FormData): string {
  const phoneHref = `tel:${data.phone.replace(/\s/g, '')}`
  const emailHref = `mailto:${data.email}`
  const btnStyle  = `display:inline-block;border-radius:6px;padding:0.625rem 0.875rem;font-size:0.875rem;font-weight:600;color:#fff;background:${data.submitBgColor};border:none;cursor:pointer;${fontCss(data.buttonFont, data.fontFamily)}`
  const alignMap: Record<string, string> = { left: 'flex-start', center: 'center', right: 'flex-end' }
  const btnJustify = alignMap[data.submitAlign ?? 'right'] ?? 'flex-end'
  const sectionFontStyle = fontCss(undefined, data.fontFamily)

  const responsiveStyle = `<style>
  @media(max-width:900px){
    [data-ru1form-grid]{grid-template-columns:1fr!important;}
    [data-ru1form-inner]{margin-left:0!important;}
    [data-ru1form-single]{max-width:100%!important;}
  }
  @media(max-width:560px){
    [data-ru1form-fields]{grid-template-columns:1fr!important;}
    [data-ru1form-info]{padding-left:1.5rem!important;padding-right:1.5rem!important;}
    [data-ru1form-formcol]{padding-left:1.5rem!important;padding-right:1.5rem!important;}
  }
</style>`

  // Build social icons row — auto-detect platform & brand colour from URL
  const socialIcons = (data.socials ?? []).map(s => socialIconHtml(s.href)).filter(Boolean)
  const socialRow = socialIcons.length
    ? `<div style="display:flex;gap:12px;flex-wrap:wrap;margin-top:2rem;">${socialIcons.join('')}</div>`
    : ''

  const infoCol = `<div data-ru1form-info="true" style="position:relative;padding:6rem 2rem 5rem;overflow:hidden;background:#f3f4f6;">
      <h2 style="font-size:2.25rem;font-weight:600;color:#111827;margin:0 0 1.5rem;${fontCss(data.titleFont, data.fontFamily)}">${data.title}</h2>
      <p style="font-size:1.125rem;line-height:2;color:#4b5563;margin:0 0 2.5rem;${fontCss(data.descriptionFont, data.fontFamily)}">${data.description}</p>
      <dl style="display:flex;flex-direction:column;gap:1rem;font-size:1rem;line-height:1.75;color:#4b5563;">
        <div style="display:flex;gap:1rem;align-items:flex-start;">
          <dt style="flex:none;">${iconBuilding}</dt>
          <dd style="margin:0;">${data.addressLine1}<br/>${data.addressLine2}</dd>
        </div>
        <div style="display:flex;gap:1rem;align-items:flex-start;">
          <dt style="flex:none;">${iconPhone}</dt>
          <dd style="margin:0;"><a href="${phoneHref}" style="color:inherit;text-decoration:none;">${data.phone}</a></dd>
        </div>
        <div style="display:flex;gap:1rem;align-items:flex-start;">
          <dt style="flex:none;">${iconEnvelope}</dt>
          <dd style="margin:0;"><a href="${emailHref}" style="color:inherit;text-decoration:none;">${data.email}</a></dd>
        </div>
      </dl>
      ${socialRow}
    </div>`

  // Fields render from data.fields — falls back to the block's own defaults
  // for pages saved before this list existed (data.fields undefined/empty).
  // `name` is always resolved here (falling back to a slug of the label)
  // rather than left to admin input — see slugifyContactFieldName above.
  const ru1Fields = dedupeContactFieldNames(((data.fields && data.fields.length) ? data.fields : ru1FormDefaults.fields)
    .map(f => ({ ...f, name: f.name || slugifyContactFieldName(f.label) })))
  const ru1FieldsHtml = ru1Fields.map((f) => {
    const req = f.is_required ? ' required' : ''
    const value = f.default_value ? ` value="${f.default_value}"` : ''
    const fullWidth = ['textarea', 'select', 'checkbox', 'file'].includes(f.field_type) ? 'grid-column:1/-1;' : ''
    let control: string
    if (f.field_type === 'textarea') {
      control = `<textarea id="ru1-${f.name}" name="${f.name}" data-field-name="${f.name}" rows="4" style="${inputStyle}resize:vertical;"${req}>${f.default_value ?? ''}</textarea>`
    } else if (f.field_type === 'select') {
      const opts = (f.values ?? '').split(',').map(v => v.trim()).filter(Boolean)
      control = `<select id="ru1-${f.name}" name="${f.name}" data-field-name="${f.name}" style="${inputStyle}"${req}>${opts.map(o => `<option value="${o}">${o}</option>`).join('')}</select>`
    } else if (f.field_type === 'checkbox') {
      control = renderCheckboxGroup(f, req, 'display:flex;align-items:center;gap:0.5rem;font-size:0.9375rem;color:#111827;font-weight:400;')
    } else if (f.field_type === 'file') {
      control = renderFileUploadButton(f, req, `ru1-${f.name}`, data.submitBgColor, 'display:inline-flex;align-items:center;border-radius:6px;padding:0.625rem 1.25rem;font-size:0.875rem;font-weight:600;color:#fff;cursor:pointer;', '#111827')
    } else {
      control = `<input type="${f.field_type || 'text'}" id="ru1-${f.name}" name="${f.name}" data-field-name="${f.name}" style="${inputStyle}"${value}${req} />`
    }
    // A checkbox group has no single control to point a `for` at — a plain
    // <span> avoids a dangling label reference that focuses nothing.
    const fieldLabelHtml = f.field_type === 'checkbox'
      ? `<span style="display:block;font-size:0.875rem;font-weight:600;color:#111827;margin-bottom:0.625rem;">${f.label}</span>`
      : `<label for="ru1-${f.name}" style="display:block;font-size:0.875rem;font-weight:600;color:#111827;margin-bottom:0.625rem;">${f.label}</label>`
    return `<div style="${fullWidth}">
            ${fieldLabelHtml}
            ${control}
          </div>`
  }).join('')

  const formCol = `<div data-ru1form-formcol="true" style="padding:5rem 2rem 6rem;">
      <form data-ru1form-inner="true" enctype="multipart/form-data" style="max-width:100%;margin-left:3.5rem;">
        <input type="hidden" name="email_from" value="${data.submitFromEmail ?? ''}" />
        <input type="hidden" name="email_to" value="${data.submitToEmail ?? ''}" />
        <div data-ru1form-fields="true" style="display:grid;grid-template-columns:1fr 1fr;gap:1.5rem 2rem;">
          ${ru1FieldsHtml}
        </div>
        <div style="margin-top:2rem;display:flex;justify-content:${btnJustify};">
          <button type="submit" style="${btnStyle}">${data.submitLabel}</button>
        </div>
      </form>
    </div>`

  const showInfo = data.showInfo !== false
  const showForm = data.showForm !== false
  const dataForProps = withFieldSequence({ ...data, fields: ru1Fields })

  if (showInfo && showForm) {
    const colMap: Record<string, string> = { info: infoCol, form: formCol }
    const order = data.columnOrder ?? ['info', 'form']
    const orderedCols = order.map(k => colMap[k] ?? '').join('\n    ')
    return `<section data-component-title="Ru1-Form" data-component-props="${encodeURIComponent(JSON.stringify(dataForProps))}" style="position:relative;background:#fff;${sectionFontStyle}">
${responsiveStyle}
  <div data-ru1form-grid="true" style="margin:0 auto;max-width:80rem;display:grid;grid-template-columns:1fr 1fr;">
    ${orderedCols}
  </div>
</section>`
  }

  if (showInfo || showForm) {
    const singleCol = showInfo ? infoCol : formCol
    const alignMap: Record<string, string> = { left: '0 auto 0 0', center: '0 auto', right: '0 0 0 auto' }
    const margin = alignMap[data.singleBlockAlign ?? 'center'] ?? '0 auto'
    return `<section data-component-title="Ru1-Form" data-component-props="${encodeURIComponent(JSON.stringify(dataForProps))}" style="position:relative;background:#fff;${sectionFontStyle}">
${responsiveStyle}
  <div style="margin:0 auto;max-width:80rem;">
    <div data-ru1form-single="true" style="max-width:50%;margin:${margin};">${singleCol}</div>
  </div>
</section>`
  }

  return `<section data-component-title="Ru1-Form" data-component-props="${encodeURIComponent(JSON.stringify(dataForProps))}" style="position:relative;background:#fff;min-height:4rem;${sectionFontStyle}"></section>`
}

// ─── Ru2-Form ─────────────────────────────────────────────────────────────────


export interface Ru2FormInfoItem {
  icon: string
  label: string
  value: string
}

export interface Ru2FormData {
  panelBgColor: string
  panelTextColor: string
  accentColor: string
  eyebrow: string
  title: string
  description: string
  infoItems: Ru2FormInfoItem[]
  showSocials: boolean
  socials: Array<{ href: string }>
  showInfo: boolean
  showForm: boolean
  singleBlockAlign: string
  formBgColor: string
  formTitle: string
  formSubtitle: string
  showSubjectField: boolean
  subjectOptions: string
  submitLabel: string
  submitBgColor: string
  submitTextColor: string
  submitAlign: string
  submitFromEmail: string
  submitToEmail: string
  inputBorderColor: string
  labelColor: string
  paddingY: number
  paddingX: number
  fontFamily: string
  eyebrowFont: string
  titleFont: string
  descriptionFont: string
  infoLabelFont: string
  infoValueFont: string
  formTitleFont: string
  formSubtitleFont: string
  buttonFont: string
  fields: ContactFormFieldItem[]
}

export const ru2FormDefaults: Ru2FormData = {
  panelBgColor: '#111827',
  panelTextColor: '#ffffff',
  accentColor: '#6366f1',
  eyebrow: 'Get in Touch',
  title: "Let's Start a Conversation",
  description: "Have a question about your order, need help with your store, or want to explore a custom solution? We're here for you.",
  infoItems: [
    { icon: '📧', label: 'Email', value: 'support@yourstore.com' },
    { icon: '📞', label: 'Phone', value: '+1 (800) 000-0000' },
    { icon: '🕐', label: 'Hours', value: 'Mon–Fri, 9am–6pm EST' },
  ],
  showSocials: false,
  socials: [],
  showInfo: true,
  showForm: true,
  singleBlockAlign: 'center',
  formBgColor: '#ffffff',
  formTitle: 'Send us a message',
  formSubtitle: "We'll get back to you within 24 hours.",
  showSubjectField: true,
  subjectOptions: 'Order Inquiry,Product Question,Returns & Exchanges,Custom Branding,Other',
  submitLabel: 'Send Message →',
  submitBgColor: '#6366f1',
  submitTextColor: '#ffffff',
  submitAlign: 'right',
  submitFromEmail: '',
  submitToEmail: '',
  inputBorderColor: '#e5e7eb',
  labelColor: '#374151',
  paddingY: 64,
  paddingX: 48,
  fontFamily: '',
  eyebrowFont: '',
  titleFont: '',
  descriptionFont: '',
  infoLabelFont: '',
  infoValueFont: '',
  formTitleFont: '',
  formSubtitleFont: '',
  buttonFont: '',
  fields: [
    { name: 'first_name', label: 'First Name', field_type: 'text', is_required: true, default_value: '', values: '' },
    { name: 'last_name', label: 'Last Name', field_type: 'text', is_required: true, default_value: '', values: '' },
    { name: 'reply_to', label: 'Email Address', field_type: 'email', is_required: true, default_value: '', values: '' },
    { name: 'subject', label: 'Subject', field_type: 'select', is_required: false, default_value: '', values: 'Order Inquiry,Product Question,Returns & Exchanges,Custom Branding,Other' },
    { name: 'note', label: 'Message', field_type: 'textarea', is_required: true, default_value: '', values: '' },
  ],
}

export const ru2FormFields: FieldConfig[] = [
  { key: '_h_font', label: 'Font', type: 'header' },
  fontField('fontFamily', 'Font Family'),

  { key: '_h_panel', label: 'Info Panel', type: 'header' },
  { key: 'panelBgColor', label: 'Panel Background', type: 'color' },
  { key: 'panelTextColor', label: 'Panel Text Colour', type: 'color' },
  { key: 'accentColor', label: 'Accent Colour', type: 'color' },
  { key: 'eyebrow', label: 'Eyebrow Text', type: 'text', placeholder: 'e.g. Get in Touch' },
  fontField('eyebrowFont', 'Eyebrow Font'),
  { key: 'title', label: 'Title', type: 'text', placeholder: "e.g. Let's Start a Conversation" },
  fontField('titleFont', 'Title Font'),
  { key: 'description', label: 'Description', type: 'textarea', placeholder: 'Short intro paragraph' },
  fontField('descriptionFont', 'Description Font'),
  {
    key: 'infoItems', label: 'Info Items', type: 'list',
    listFields: [
      { key: 'icon', label: 'Icon (emoji)', type: 'text', placeholder: 'e.g. 📧' },
      { key: 'label', label: 'Label', type: 'text', placeholder: 'e.g. Email' },
      { key: 'value', label: 'Value', type: 'text', placeholder: 'e.g. support@yourstore.com' },
    ],
  },
  fontField('infoLabelFont', 'Info Label Font'),
  fontField('infoValueFont', 'Info Value Font'),
  { key: 'showSocials', label: 'Show Social Links', type: 'toggle' },
  {
    key: 'socials', label: 'Social Links', type: 'list',
    listFields: [
      { key: 'href', label: 'URL', type: 'url', placeholder: 'Paste your social media URL' },
    ],
  },

  { key: '_h_form', label: 'Form', type: 'header' },
  { key: 'formBgColor', label: 'Form Background', type: 'color' },
  { key: 'formTitle', label: 'Form Title', type: 'text', placeholder: 'e.g. Send us a message' },
  fontField('formTitleFont', 'Form Title Font'),
  { key: 'formSubtitle', label: 'Form Subtitle', type: 'text', placeholder: "e.g. We'll get back to you within 24 hours." },
  fontField('formSubtitleFont', 'Form Subtitle Font'),
  { key: '_h_fields', label: 'Form Fields', type: 'header' },
  { key: 'fields', label: 'Form Fields', type: 'list', listFields: contactFormFieldListConfig },
  { key: 'submitLabel', label: 'Submit Button Text', type: 'text', placeholder: 'Send Message' },
  { key: 'submitBgColor', label: 'Submit Button Background', type: 'color' },
  { key: 'submitTextColor', label: 'Submit Button Text Colour', type: 'color' },
  { key: 'submitAlign', label: 'Submit Button Align', type: 'select', options: ['left', 'center', 'right'] },
  { key: 'submitFromEmail', label: 'Email From', type: 'text', placeholder: 'e.g. noreply@yourstore.com' },
  { key: 'submitToEmail', label: 'Email To', type: 'text', placeholder: 'e.g. sales@yourstore.com' },
  fontField('buttonFont', 'Button Font'),
  { key: 'inputBorderColor', label: 'Input Border Colour', type: 'color' },
  { key: 'labelColor', label: 'Label Colour', type: 'color' },

  { key: '_h_layout', label: 'Layout', type: 'header' },
  { key: 'paddingY', label: 'Vertical Padding (px)', type: 'number', placeholder: '64' },
  { key: 'paddingX', label: 'Horizontal Padding (px)', type: 'number', placeholder: '48' },
  { key: '_h_blocks', label: 'Blocks', type: 'header' },
  { key: 'showInfo', label: 'Show Info Panel', type: 'toggle' },
  { key: 'showForm', label: 'Show Form', type: 'toggle' },
  { key: 'singleBlockAlign', label: 'Single Block Alignment', type: 'select', options: ['left', 'center', 'right'] },
]

export function renderRu2Form(data: Ru2FormData): string {
  const inputStyle = `display:block;width:100%;box-sizing:border-box;border-radius:8px;background:#fff;padding:10px 14px;font-size:14px;color:#111827;border:1.5px solid ${data.inputBorderColor};outline:none;`
  const alignMap: Record<string, string> = { left: 'flex-start', center: 'center', right: 'flex-end' }
  const btnJustify = alignMap[data.submitAlign ?? 'right'] ?? 'flex-end'
  const sectionFontStyle = fontCss(undefined, data.fontFamily)

  const responsiveStyle = `<style>
  @media(max-width:900px){
    [data-ru2form-grid]{grid-template-columns:1fr!important;}
  }
  @media(max-width:560px){
    [data-ru2form-fields]{grid-template-columns:1fr!important;}
    [data-ru2form-panel]{padding-left:28px!important;padding-right:28px!important;}
  }
</style>`

  const socialIcons = (data.socials ?? []).map(s => socialIconHtml(s.href)).filter(Boolean)
  const socialRow = data.showSocials && socialIcons.length
    ? `<div style="display:flex;gap:12px;flex-wrap:wrap;margin-top:2rem;">${socialIcons.join('')}</div>`
    : ''

  const infoItemsHtml = (data.infoItems ?? []).map(item => `
    <div style="display:flex;align-items:flex-start;gap:14px;">
      <div style="width:40px;height:40px;border-radius:10px;background:rgba(255,255,255,0.08);border:1px solid rgba(255,255,255,0.12);display:flex;align-items:center;justify-content:center;font-size:18px;flex-shrink:0;">${item.icon}</div>
      <div>
        <div style="font-size:11px;font-weight:600;color:${data.accentColor};text-transform:uppercase;letter-spacing:0.1em;margin-bottom:3px;${fontCss(data.infoLabelFont, data.fontFamily)}">${item.label}</div>
        <div style="font-size:14px;color:rgba(255,255,255,0.8);font-weight:500;${fontCss(data.infoValueFont, data.fontFamily)}">${item.value}</div>
      </div>
    </div>`).join('')

  const infoPanel = `<div data-ru2form-panel="true" style="background:${data.panelBgColor};padding:${data.paddingY}px ${data.paddingX}px;display:flex;flex-direction:column;justify-content:space-between;">
    <div>
      <div style="font-size:11px;font-weight:700;color:${data.accentColor};letter-spacing:0.18em;text-transform:uppercase;margin-bottom:16px;${fontCss(data.eyebrowFont, data.fontFamily)}">${data.eyebrow}</div>
      <h2 style="font-size:32px;font-weight:800;color:${data.panelTextColor};line-height:1.15;margin:0 0 16px;letter-spacing:-0.5px;${fontCss(data.titleFont, data.fontFamily)}">${data.title}</h2>
      <p style="font-size:14px;color:rgba(255,255,255,0.5);line-height:1.8;margin:0 0 40px;${fontCss(data.descriptionFont, data.fontFamily)}">${data.description}</p>
      <div style="display:flex;flex-direction:column;gap:20px;">${infoItemsHtml}</div>
    </div>
    ${socialRow}
  </div>`

  // Fields render from data.fields — falls back to the block's own defaults
  // for pages saved before this list existed (data.fields undefined/empty).
  // `name` is always resolved here (falling back to a slug of the label)
  // rather than left to admin input — see slugifyContactFieldName above.
  const ru2Fields = dedupeContactFieldNames(((data.fields && data.fields.length) ? data.fields : ru2FormDefaults.fields)
    .map(f => ({ ...f, name: f.name || slugifyContactFieldName(f.label) })))
  const ru2FieldsHtml = ru2Fields.map((f) => {
    const req = f.is_required ? ' required' : ''
    const value = f.default_value ? ` value="${f.default_value}"` : ''
    const fullWidth = ['textarea', 'select', 'checkbox', 'file'].includes(f.field_type) ? 'grid-column:1/-1;' : ''
    let control: string
    if (f.field_type === 'textarea') {
      control = `<textarea name="${f.name}" data-field-name="${f.name}" rows="4" placeholder="${f.label}" style="${inputStyle}resize:vertical;height:120px;"${req}>${f.default_value ?? ''}</textarea>`
    } else if (f.field_type === 'select') {
      const opts = (f.values ?? '').split(',').map(v => v.trim()).filter(Boolean)
      control = `<select name="${f.name}" data-field-name="${f.name}" style="${inputStyle}appearance:none;cursor:pointer;"${req}>${opts.map(o => `<option value="${o}">${o}</option>`).join('')}</select>`
    } else if (f.field_type === 'checkbox') {
      control = renderCheckboxGroup(f, req, `display:flex;align-items:center;gap:8px;font-size:14px;color:${data.labelColor};font-weight:400;`)
    } else if (f.field_type === 'file') {
      control = renderFileUploadButton(f, req, null, data.submitBgColor, `display:inline-flex;align-items:center;border-radius:8px;padding:10px 20px;font-size:14px;font-weight:700;color:${data.submitTextColor};cursor:pointer;`, data.labelColor)
    } else {
      control = `<input type="${f.field_type || 'text'}" name="${f.name}" data-field-name="${f.name}" placeholder="${f.label}" style="${inputStyle}"${value}${req}/>`
    }
    return `<div style="margin-bottom:16px;${fullWidth}">
        <label style="display:block;font-size:12px;font-weight:600;color:${data.labelColor};margin-bottom:6px;">${f.label}</label>
        ${control}
      </div>`
  }).join('')

  const formPanel = `<form data-ru2form-panel="true" enctype="multipart/form-data" style="background:${data.formBgColor};padding:${data.paddingY}px ${data.paddingX}px;">
    <input type="hidden" name="email_from" value="${data.submitFromEmail ?? ''}" />
    <input type="hidden" name="email_to" value="${data.submitToEmail ?? ''}" />
    <div style="margin-bottom:28px;">
      <h3 style="font-size:22px;font-weight:700;color:#111827;margin:0 0 6px;${fontCss(data.formTitleFont, data.fontFamily)}">${data.formTitle}</h3>
      <p style="font-size:14px;color:#9ca3af;margin:0;${fontCss(data.formSubtitleFont, data.fontFamily)}">${data.formSubtitle}</p>
    </div>
    <div data-ru2form-fields="true" style="display:grid;grid-template-columns:1fr 1fr;gap:0 16px;">
      ${ru2FieldsHtml}
    </div>
    <div style="display:flex;justify-content:${btnJustify};">
      <button type="submit" style="background:${data.submitBgColor};color:${data.submitTextColor};border:none;border-radius:8px;padding:12px 28px;font-size:14px;font-weight:700;cursor:pointer;letter-spacing:0.02em;${fontCss(data.buttonFont, data.fontFamily)}">${data.submitLabel}</button>
    </div>
  </form>`

  const showInfo = data.showInfo !== false
  const showForm = data.showForm !== false
  const dataForProps = withFieldSequence({ ...data, fields: ru2Fields })

  if (showInfo && showForm) {
    return `<section data-component-title="Ru2-Form" data-component-props="${encodeURIComponent(JSON.stringify(dataForProps))}" style="overflow:hidden;${sectionFontStyle}">
${responsiveStyle}
  <div data-ru2form-grid="true" style="display:grid;grid-template-columns:1fr 1.4fr;">
    ${infoPanel}
    ${formPanel}
  </div>
</section>`
  }

  const singleCol = showInfo ? infoPanel : formPanel
  const singleAlignMap: Record<string, string> = { left: '0 auto 0 0', center: '0 auto', right: '0 0 0 auto' }
  const margin = singleAlignMap[data.singleBlockAlign ?? 'center'] ?? '0 auto'

  return `<section data-component-title="Ru2-Form" data-component-props="${encodeURIComponent(JSON.stringify(dataForProps))}" style="background:${showInfo ? data.panelBgColor : data.formBgColor};${sectionFontStyle}">
${responsiveStyle}
  <div style="max-width:80rem;margin:${margin};">
    ${singleCol}
  </div>
</section>`
}

// ─── Ru3-Form + Banner ────────────────────────────────────────────────────────
// Banner (colour or background image + aspect ratio) + breadcrumb + page title
// — same header pattern as Ru2-FAQ+Banner — paired with a single-column
// contact form (Name, Phone, Email, Subject, Question) and a submit button
// whose width (full/auto) and horizontal alignment are configurable.




export type Ru3FormBannerFieldItem = ContactFormFieldItem

// Split into two independent pieces — Ru3-Banner and Ru3-Contact-Form — so
// either can be added/removed/reordered on its own (e.g. to put a Text
// block between them). Ru3FormBannerData is kept as the union of both
// shapes purely for the original combined "Ru3-Form + Banner" block, which
// stays untouched below so already-published pages using it don't need any
// migration; it shares the exact same rendering code as the two new blocks
// via buildRu3BannerHtml/buildRu3ContactFormHtml.
export interface Ru3BannerData {
  fontFamily: string

  bannerBgColor: string
  bannerImage: string
  bannerImageAspectRatio: string
  // Focal point (0-100, default 50/50 = center) and zoom (100-300, default
  // 100 = no zoom) for bannerImage — set via the ImageFocalPointField
  // control in the sidebar (field.focalPoint, see useBlockRegistry.ts).
  bannerImageFocalX: number
  bannerImageFocalY: number
  bannerImageZoom: number
  bannerTitle: string
  bannerTitleColor: string
  bannerTitleAlign: string
  bannerHeight: number
  bannerTitleFont: string

  showBreadcrumb: boolean
  breadcrumbHomeHref: string
  breadcrumbLabel: string
  breadcrumbColor: string
}

// One row of the info panel beside the form — `icon` picks which of the
// fixed icon glyphs to show (mapped in buildRu3ContactFormHtml), `value` is
// the free-text line next to it (e.g. "yourcompany@gmail.com").
export interface Ru3ContactInfoItem {
  icon: string
  value: string
  // Optional caption shown before the value (e.g. "Location:"). Colored by
  // the shared infoLabelColor below, not per-row.
  label?: string
}

export interface Ru3ContactFormData {
  fontFamily: string

  showPageTitle: boolean
  pageTitle: string
  pageTitleColor: string
  pageTitleFont: string

  showContactMessage: boolean
  contactMessage: string
  contactMessageAlign: string

  sectionBgColor: string
  // Form area wrapper (the <div> around the form row), all in rem:
  // max-width, then padding top / left+right / bottom. margin:0 auto and
  // box-sizing:border-box are fixed. Defaults 90 / 1 / 2 / 0.
  formWrapperMaxWidth: number
  formWrapperPaddingTop: number
  formWrapperPaddingX: number
  formWrapperPaddingBottom: number
  // Replaced by the formWrapper* fields above; no longer rendered. Kept
  // optional only so previously saved blocks stay type-valid.
  paddingY?: number
  paddingX?: number
  formMaxWidth: number
  formAlign: string

  labelColor: string
  labelFont: string
  requiredColor: string
  inputBorderColor: string
  inputBgColor: string
  inputTextColor: string
  inputRadius: number

  submitLabel: string
  submitBgColor: string
  submitTextColor: string
  submitWidthMode: string
  submitAlign: string
  submitRadius: number
  buttonFont: string
  submitFromEmail: string
  submitToEmail: string

  // Fields — user-editable list, so any number of fields can be added/removed/reordered
  fields: Ru3FormBannerFieldItem[]

  // Info panel beside the form — every row is independently optional (an
  // empty/removed value is filtered out at render time, see
  // buildRu3ContactFormHtml), so hiding one just lets the rows below it move
  // up rather than leaving a gap.
  showInfoPanel: boolean
  infoPanelTitle: string
  infoPanelTitleColor: string
  infoPanelTitleFont: string
  infoPanelTitleWeight: string
  infoPanelTitleSize: number
  infoTextColor: string
  // Shared color and font weight for every row's label caption (not per-row).
  infoLabelColor: string
  infoLabelWeight: string
  // Applies to every row's icon at once (not per-row) — 'filled' (solid) or
  // 'outline'.
  infoIconStyle: string
  infoItems: Ru3ContactInfoItem[]
}

export interface Ru3FormBannerData extends Ru3BannerData, Ru3ContactFormData {}

export const ru3BannerDefaults: Ru3BannerData = {
  fontFamily: '',

  bannerBgColor: '#0f1b2d',
  bannerImage: '',
  bannerImageAspectRatio: 'Auto',
  bannerImageFocalX: 50,
  bannerImageFocalY: 50,
  bannerImageZoom: 100,
  bannerTitle: 'Contact Us',
  bannerTitleColor: '#ffffff',
  bannerTitleAlign: 'left',
  bannerHeight: 200,
  bannerTitleFont: '',

  showBreadcrumb: true,
  breadcrumbHomeHref: '/',
  breadcrumbLabel: 'Contact Us',
  breadcrumbColor: '#6b7280',
}

export const ru3ContactFormDefaults: Ru3ContactFormData = {
  fontFamily: '',

  showPageTitle: true,
  pageTitle: 'Contact Us',
  pageTitleColor: '#0a1e5e',
  pageTitleFont: '',

  showContactMessage: true,
  contactMessage: `<p><strong>Have a Question or Need Assistance?</strong></p><p>We're here to help. Complete the form below and our team will review your request and get back to you as soon as possible.</p><p>We're happy to assist you and look forward to hearing from you.</p>`,
  contactMessageAlign: 'left',

  sectionBgColor: '#ffffff',
  formWrapperMaxWidth: 90,
  formWrapperPaddingTop: 1,
  formWrapperPaddingX: 2,
  formWrapperPaddingBottom: 0,
  formMaxWidth: 640,
  formAlign: 'left',

  labelColor: '#0a1e5e',
  labelFont: '',
  requiredColor: '#dc2626',
  inputBorderColor: '#d1d5db',
  inputBgColor: '#ffffff',
  inputTextColor: '#111827',
  inputRadius: 4,

  submitLabel: 'Submit',
  submitBgColor: '#0a1e5e',
  submitTextColor: '#ffffff',
  submitWidthMode: 'full',
  submitAlign: 'center',
  submitRadius: 4,
  buttonFont: '',
  submitFromEmail: '',
  submitToEmail: '',

  fields: [
    { name: 'name', label: 'Your Name', field_type: 'text', is_required: true, default_value: '', values: '' },
    { name: 'phone', label: 'Phone Number', field_type: 'tel', is_required: false, default_value: '', values: '' },
    { name: 'reply_to', label: 'Email', field_type: 'email', is_required: true, default_value: '', values: '' },
    { name: 'subject', label: 'Subject', field_type: 'text', is_required: true, default_value: '', values: '' },
    { name: 'note', label: 'Your Question', field_type: 'textarea', is_required: true, default_value: '', values: '' },
  ],

  showInfoPanel: true,
  infoPanelTitle: 'Your Company Name',
  infoPanelTitleColor: '#0a1e5e',
  infoPanelTitleFont: '',
  infoPanelTitleWeight: '700',
  infoPanelTitleSize: 20,
  infoTextColor: '#374151',
  infoLabelColor: '#0a1e5e',
  infoLabelWeight: '500',
  infoIconStyle: 'filled',
  infoItems: [
    { icon: 'location', value: 'Your City, Country' },
    { icon: 'email', value: 'yourcompany@gmail.com' },
    { icon: 'person', value: 'Contact: Your Name' },
  ],
}

export const ru3FormBannerDefaults: Ru3FormBannerData = {
  ...ru3BannerDefaults,
  ...ru3ContactFormDefaults,
  // Spread copies `fields`/`infoItems` by reference — clone both so this
  // object never shares a mutable array with ru3ContactFormDefaults.
  fields: [...ru3ContactFormDefaults.fields],
  infoItems: [...ru3ContactFormDefaults.infoItems],
}

export const ru3BannerFields: FieldConfig[] = [
  { key: '_h_font', label: 'Font', type: 'header' },
  fontField('fontFamily', 'Font Family'),

  { key: '_h_banner', label: 'Banner', type: 'header' },
  { key: 'bannerBgColor', label: 'Banner Background', type: 'color' },
  { key: 'bannerImage', label: 'Banner Image (URL)', type: 'image', focalPoint: true },
  { key: 'bannerImageAspectRatio', label: 'Banner Image Aspect Ratio', type: 'select', options: ['Auto', 'Wide (16:9)', 'Standard (4:3)', 'Square (1:1)', 'Tall (3:4)', 'Cinematic (21:9)'] },
  { key: 'bannerTitle', label: 'Banner Title', type: 'text', placeholder: 'e.g. Contact Us' },
  { key: 'bannerTitleColor', label: 'Banner Title Colour', type: 'color' },
  { key: 'bannerTitleAlign', label: 'Banner Title Alignment', type: 'select', options: ['left', 'center', 'right'] },
  { key: 'bannerHeight', label: 'Banner Height', type: 'number', unit: 'px', step: 10, placeholder: '200' },
  fontField('bannerTitleFont', 'Banner Title Font'),

  { key: '_h_breadcrumb', label: 'Breadcrumb', type: 'header' },
  { key: 'showBreadcrumb', label: 'Show Breadcrumb', type: 'toggle' },
  { key: 'breadcrumbHomeHref', label: 'Home Link URL', type: 'url', placeholder: '/' },
  { key: 'breadcrumbLabel', label: 'Current Page Label', type: 'text', placeholder: 'e.g. Contact Us' },
  { key: 'breadcrumbColor', label: 'Breadcrumb Colour', type: 'color' },
]

export const ru3ContactFormFields: FieldConfig[] = [
  { key: '_h_font', label: 'Font', type: 'header' },
  fontField('fontFamily', 'Font Family'),

  { key: '_h_pagetitle', label: 'Page Title', type: 'header' },
  { key: 'showPageTitle', label: 'Show Page Title', type: 'toggle' },
  { key: 'pageTitle', label: 'Page Title Text', type: 'text', placeholder: 'e.g. Contact Us' },
  { key: 'pageTitleColor', label: 'Page Title Colour', type: 'color' },
  fontField('pageTitleFont', 'Page Title Font'),

  { key: '_h_contactmessage', label: 'Contact Message', type: 'header' },
  { key: 'showContactMessage', label: 'Show Contact Message', type: 'toggle', default: true },
  { key: 'contactMessage', label: 'Contact Message', type: 'textarea' },
  { key: 'contactMessageAlign', label: 'Contact Message Alignment', type: 'select', options: ['left', 'center', 'right'] },

  { key: '_h_layout', label: 'Form Layout', type: 'header' },
  { key: 'sectionBgColor', label: 'Section Background', type: 'color' },
  { key: 'formWrapperMaxWidth', label: 'Form Area Max Width', type: 'number', unit: 'rem', step: 1, placeholder: '90' },
  { key: 'formWrapperPaddingTop', label: 'Form Area Top Padding', type: 'number', unit: 'rem', step: 0.25, placeholder: '1' },
  { key: 'formWrapperPaddingX', label: 'Form Area Side Padding', type: 'number', unit: 'rem', step: 0.25, placeholder: '2' },
  { key: 'formWrapperPaddingBottom', label: 'Form Area Bottom Padding', type: 'number', unit: 'rem', step: 0.25, placeholder: '0' },
  { key: 'formMaxWidth', label: 'Form Max Width', type: 'number', unit: 'px', step: 20, placeholder: '640' },
  { key: 'formAlign', label: 'Form Alignment', type: 'select', options: ['left', 'center', 'right'] },

  { key: '_h_fieldstyle', label: 'Field Style', type: 'header' },
  { key: 'labelColor', label: 'Label Colour', type: 'color' },
  fontField('labelFont', 'Label Font'),
  { key: 'requiredColor', label: 'Required Asterisk Colour', type: 'color' },
  { key: 'inputBorderColor', label: 'Input Border Colour', type: 'color' },
  { key: 'inputBgColor', label: 'Input Background', type: 'color' },
  { key: 'inputTextColor', label: 'Input Text Colour', type: 'color' },
  { key: 'inputRadius', label: 'Input Corner Radius', type: 'number', unit: 'px', step: 1, placeholder: '4' },

  { key: '_h_submit', label: 'Submit Button', type: 'header' },
  { key: 'submitLabel', label: 'Button Text', type: 'text', placeholder: 'e.g. Submit' },
  { key: 'submitBgColor', label: 'Button Background', type: 'color' },
  { key: 'submitTextColor', label: 'Button Text Colour', type: 'color' },
  { key: 'submitWidthMode', label: 'Button Width', type: 'select', options: ['full', 'auto'] },
  { key: 'submitAlign', label: 'Button Alignment', type: 'select', options: ['left', 'center', 'right'], visibleIf: (d) => d.submitWidthMode === 'auto' },
  { key: 'submitRadius', label: 'Button Corner Radius', type: 'number', unit: 'px', step: 1, placeholder: '4' },
  fontField('buttonFont', 'Button Font'),
  { key: 'submitFromEmail', label: 'Email From', type: 'text', placeholder: 'e.g. noreply@yourstore.com' },
  { key: 'submitToEmail', label: 'Email To', type: 'text', placeholder: 'e.g. sales@yourstore.com' },

  // Placed at the bottom of the panel — layout/style are set up first, then
  // the actual fields are added/edited/reordered last.
  { key: '_h_fields', label: 'Form Fields', type: 'header' },
  { key: 'fields', label: 'Form Fields', type: 'list', listFields: contactFormFieldListConfig },

  { key: '_h_infopanel', label: 'Info Panel', type: 'header' },
  { key: 'showInfoPanel', label: 'Show Info Panel', type: 'toggle' },
  { key: 'infoPanelTitle', label: 'Info Panel Title', type: 'text', placeholder: 'e.g. Your Company Name' },
  { key: 'infoPanelTitleColor', label: 'Info Panel Title Colour', type: 'color' },
  fontField('infoPanelTitleFont', 'Info Panel Title Font'),
  { key: 'infoPanelTitleWeight', label: 'Info Panel Title Weight', type: 'select', options: ['400', '500', '600', '700', '800'] },
  { key: 'infoPanelTitleSize', label: 'Info Panel Title Size', type: 'number', unit: 'px', step: 1, placeholder: '20' },
  { key: 'infoTextColor', label: 'Info Text Colour', type: 'color' },
  { key: 'infoLabelColor', label: 'Info Label Colour', type: 'color' },
  { key: 'infoLabelWeight', label: 'Info Label Weight', type: 'select', options: ['400', '500', '600', '700', '800'] },
  { key: 'infoIconStyle', label: 'Icon Style', type: 'select', options: ['filled', 'outline'] },
  {
    key: 'infoItems', label: 'Info Rows', type: 'list',
    listFields: [
      { key: 'icon', label: 'Icon', type: 'select',
        options: ['location', 'email', 'phone', 'person', 'building'],
        optionLabels: { location: 'Location', email: 'Email', phone: 'Phone', person: 'Person', building: 'Building' } },
      { key: 'label', label: 'Label Text (Optional)', type: 'text', placeholder: 'e.g. Location:' },
      { key: 'value', label: 'Text', type: 'text', placeholder: 'e.g. yourcompany@gmail.com' },
    ],
  },
]

export const ru3FormBannerFields: FieldConfig[] = [
  { key: '_h_font', label: 'Font', type: 'header' },
  fontField('fontFamily', 'Font Family'),

  { key: '_h_banner', label: 'Banner', type: 'header' },
  { key: 'bannerBgColor', label: 'Banner Background', type: 'color' },
  { key: 'bannerImage', label: 'Banner Image (URL)', type: 'image', focalPoint: true },
  { key: 'bannerImageAspectRatio', label: 'Banner Image Aspect Ratio', type: 'select', options: ['Auto', 'Wide (16:9)', 'Standard (4:3)', 'Square (1:1)', 'Tall (3:4)', 'Cinematic (21:9)'] },
  { key: 'bannerTitle', label: 'Banner Title', type: 'text', placeholder: 'e.g. Contact Us' },
  { key: 'bannerTitleColor', label: 'Banner Title Colour', type: 'color' },
  { key: 'bannerTitleAlign', label: 'Banner Title Alignment', type: 'select', options: ['left', 'center', 'right'] },
  { key: 'bannerHeight', label: 'Banner Height', type: 'number', unit: 'px', step: 10, placeholder: '200' },
  fontField('bannerTitleFont', 'Banner Title Font'),

  { key: '_h_breadcrumb', label: 'Breadcrumb', type: 'header' },
  { key: 'showBreadcrumb', label: 'Show Breadcrumb', type: 'toggle' },
  { key: 'breadcrumbHomeHref', label: 'Home Link URL', type: 'url', placeholder: '/' },
  { key: 'breadcrumbLabel', label: 'Current Page Label', type: 'text', placeholder: 'e.g. Contact Us' },
  { key: 'breadcrumbColor', label: 'Breadcrumb Colour', type: 'color' },

  { key: '_h_pagetitle', label: 'Page Title', type: 'header' },
  { key: 'showPageTitle', label: 'Show Page Title', type: 'toggle' },
  { key: 'pageTitle', label: 'Page Title Text', type: 'text', placeholder: 'e.g. Contact Us' },
  { key: 'pageTitleColor', label: 'Page Title Colour', type: 'color' },
  fontField('pageTitleFont', 'Page Title Font'),

  { key: '_h_contactmessage', label: 'Contact Message', type: 'header' },
  { key: 'showContactMessage', label: 'Show Contact Message', type: 'toggle', default: true },
  { key: 'contactMessage', label: 'Contact Message', type: 'textarea' },

  { key: '_h_layout', label: 'Form Layout', type: 'header' },
  { key: 'sectionBgColor', label: 'Section Background', type: 'color' },
  { key: 'formWrapperMaxWidth', label: 'Form Area Max Width', type: 'number', unit: 'rem', step: 1, placeholder: '90' },
  { key: 'formWrapperPaddingTop', label: 'Form Area Top Padding', type: 'number', unit: 'rem', step: 0.25, placeholder: '1' },
  { key: 'formWrapperPaddingX', label: 'Form Area Side Padding', type: 'number', unit: 'rem', step: 0.25, placeholder: '2' },
  { key: 'formWrapperPaddingBottom', label: 'Form Area Bottom Padding', type: 'number', unit: 'rem', step: 0.25, placeholder: '0' },
  { key: 'formMaxWidth', label: 'Form Max Width', type: 'number', unit: 'px', step: 20, placeholder: '640' },
  { key: 'formAlign', label: 'Form Alignment', type: 'select', options: ['left', 'center', 'right'] },

  { key: '_h_fieldstyle', label: 'Field Style', type: 'header' },
  { key: 'labelColor', label: 'Label Colour', type: 'color' },
  fontField('labelFont', 'Label Font'),
  { key: 'requiredColor', label: 'Required Asterisk Colour', type: 'color' },
  { key: 'inputBorderColor', label: 'Input Border Colour', type: 'color' },
  { key: 'inputBgColor', label: 'Input Background', type: 'color' },
  { key: 'inputTextColor', label: 'Input Text Colour', type: 'color' },
  { key: 'inputRadius', label: 'Input Corner Radius', type: 'number', unit: 'px', step: 1, placeholder: '4' },

  { key: '_h_submit', label: 'Submit Button', type: 'header' },
  { key: 'submitLabel', label: 'Button Text', type: 'text', placeholder: 'e.g. Submit' },
  { key: 'submitBgColor', label: 'Button Background', type: 'color' },
  { key: 'submitTextColor', label: 'Button Text Colour', type: 'color' },
  { key: 'submitWidthMode', label: 'Button Width', type: 'select', options: ['full', 'auto'] },
  { key: 'submitAlign', label: 'Button Alignment', type: 'select', options: ['left', 'center', 'right'], visibleIf: (d) => d.submitWidthMode === 'auto' },
  { key: 'submitRadius', label: 'Button Corner Radius', type: 'number', unit: 'px', step: 1, placeholder: '4' },
  fontField('buttonFont', 'Button Font'),
  { key: 'submitFromEmail', label: 'Email From', type: 'text', placeholder: 'e.g. noreply@yourstore.com' },
  { key: 'submitToEmail', label: 'Email To', type: 'text', placeholder: 'e.g. sales@yourstore.com' },

  // Placed at the bottom of the panel — banner/layout/style are set up first,
  // then the actual fields are added/edited/reordered last.
  { key: '_h_fields', label: 'Form Fields', type: 'header' },
  { key: 'fields', label: 'Form Fields', type: 'list', listFields: contactFormFieldListConfig },

  { key: '_h_infopanel', label: 'Info Panel', type: 'header' },
  { key: 'showInfoPanel', label: 'Show Info Panel', type: 'toggle' },
  { key: 'infoPanelTitle', label: 'Info Panel Title', type: 'text', placeholder: 'e.g. Your Company Name' },
  { key: 'infoPanelTitleColor', label: 'Info Panel Title Colour', type: 'color' },
  fontField('infoPanelTitleFont', 'Info Panel Title Font'),
  { key: 'infoPanelTitleWeight', label: 'Info Panel Title Weight', type: 'select', options: ['400', '500', '600', '700', '800'] },
  { key: 'infoPanelTitleSize', label: 'Info Panel Title Size', type: 'number', unit: 'px', step: 1, placeholder: '20' },
  { key: 'infoTextColor', label: 'Info Text Colour', type: 'color' },
  { key: 'infoLabelColor', label: 'Info Label Colour', type: 'color' },
  { key: 'infoLabelWeight', label: 'Info Label Weight', type: 'select', options: ['400', '500', '600', '700', '800'] },
  { key: 'infoIconStyle', label: 'Icon Style', type: 'select', options: ['filled', 'outline'] },
  {
    key: 'infoItems', label: 'Info Rows', type: 'list',
    listFields: [
      { key: 'icon', label: 'Icon', type: 'select',
        options: ['location', 'email', 'phone', 'person', 'building'],
        optionLabels: { location: 'Location', email: 'Email', phone: 'Phone', person: 'Person', building: 'Building' } },
      { key: 'label', label: 'Label Text (Optional)', type: 'text', placeholder: 'e.g. Location:' },
      { key: 'value', label: 'Text', type: 'text', placeholder: 'e.g. yourcompany@gmail.com' },
    ],
  },
]

// Returns just the banner + breadcrumb + page title markup (no <section>
// wrapper) — shared by the standalone Ru3-Banner block and the combined
// Ru3-Form + Banner block so they can never render this differently.
function buildRu3BannerHtml(data: Ru3BannerData): string {
  const bannerAlignMap: Record<string, string> = { left: 'flex-start', center: 'center', right: 'flex-end' }
  const bannerItems = bannerAlignMap[data.bannerTitleAlign] ?? 'flex-start'
  const bannerTextAlign = data.bannerTitleAlign ?? 'left'

  const bannerImg = productImageSrc(data.bannerImage)
  const aspectRatioMap: Record<string, string> = {
    'Wide (16:9)':      'aspect-ratio:16/9;',
    'Standard (4:3)':   'aspect-ratio:4/3;',
    'Square (1:1)':     'aspect-ratio:1/1;',
    'Tall (3:4)':       'aspect-ratio:3/4;',
    'Cinematic (21:9)': 'aspect-ratio:21/9;',
  }
  const bannerAspect = (data.bannerImageAspectRatio && data.bannerImageAspectRatio !== 'Auto')
    ? (aspectRatioMap[data.bannerImageAspectRatio] ?? '')
    : ''

  // Focal point (0-100, default 50/50 = center) and zoom (default 100 = no
  // zoom) — set via the ImageFocalPointField control, see useBlockRegistry.ts.
  const focalX = Number.isFinite(data.bannerImageFocalX) ? data.bannerImageFocalX : 50
  const focalY = Number.isFinite(data.bannerImageFocalY) ? data.bannerImageFocalY : 50
  const zoom = Number.isFinite(data.bannerImageZoom) && data.bannerImageZoom > 0 ? data.bannerImageZoom : 100
  // An <img> (not a CSS background) so zoom can scale from the chosen focal
  // point via transform — background-size has no equivalent for "zoom in
  // past cover, centered on a point".
  const bannerImageHtml = bannerImg
    ? `<img src="${bannerImg}" alt="" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:${focalX}% ${focalY}%;transform:scale(${zoom / 100});transform-origin:${focalX}% ${focalY}%;" />`
    : ''

  const breadcrumbHtml = data.showBreadcrumb !== false
    ? `<nav style="max-width:100rem;margin:0 auto;padding:1.25rem 2rem 0;display:flex;align-items:center;gap:0.5rem;font-size:0.875rem;color:${data.breadcrumbColor};">
        <a href="${data.breadcrumbHomeHref}" aria-label="Home" style="display:inline-flex;color:${data.breadcrumbColor};text-decoration:none;">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none"><path d="M3 10.5 12 3l9 7.5M5 9.5V20a1 1 0 0 0 1 1h4v-6h4v6h4a1 1 0 0 0 1-1V9.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>
        </a>
        <span style="opacity:0.6;">&rsaquo;</span>
        <span>${data.breadcrumbLabel}</span>
      </nav>`
    : ''

  return `<div style="position:relative;overflow:hidden;background:${data.bannerBgColor};${bannerAspect}min-height:${data.bannerHeight}px;box-sizing:border-box;">
    ${bannerImageHtml}
    <div style="position:absolute;inset:0;padding:2.5rem 0;display:flex;flex-direction:column;justify-content:flex-end;box-sizing:border-box;">
      <div style="max-width:90rem;margin:0 auto;padding:0 2rem;display:flex;flex-direction:column;align-items:${bannerItems};text-align:${bannerTextAlign};width:100%;box-sizing:border-box;">
        <h2 style="font-size:min(2.75rem,9vw);font-weight:800;color:${data.bannerTitleColor};margin:0;line-height:1.1;${fontCss(data.bannerTitleFont, data.fontFamily)}">${data.bannerTitle}</h2>
      </div>
    </div>
  </div>
  ${breadcrumbHtml}`
}

// Returns just the form-layout wrapper + <form> markup (no <section>
// wrapper), plus the fields resolved for data-component-props — shared by
// the standalone Ru3-Contact-Form block and the combined Ru3-Form + Banner
// block so they can never render or serialize this differently.
function buildRu3ContactFormHtml(data: Ru3ContactFormData): { html: string; resolvedFields: Ru3FormBannerFieldItem[] } {
  const inputStyle = `display:block;width:100%;box-sizing:border-box;border-radius:${data.inputRadius ?? 4}px;background:${data.inputBgColor};padding:0.625rem 0.875rem;font-size:0.9375rem;color:${data.inputTextColor};border:1px solid ${data.inputBorderColor};outline:none;`
  const labelStyle = `display:block;font-size:0.875rem;font-weight:600;color:${data.labelColor};margin-bottom:0.5rem;${fontCss(data.labelFont, data.fontFamily)}`

  // Fields render from data.fields — falls back to the block's own defaults
  // for pages saved before the new field shape (name/field_type/is_required/
  // default_value/values) existed. `name` is always resolved here (falling
  // back to a slug of the label) rather than left to admin input — see
  // slugifyContactFieldName above.
  const resolvedFields = dedupeContactFieldNames(((data.fields && data.fields.length) ? data.fields : ru3ContactFormDefaults.fields)
    .map(f => ({ ...f, name: f.name || slugifyContactFieldName(f.label) })))
  const fieldsHtml = resolvedFields.map((f) => {
    const requiredMark = f.is_required ? ` <span style="color:${data.requiredColor};">*</span>` : ''
    const req = f.is_required ? ' required' : ''
    const value = f.default_value ? ` value="${f.default_value}"` : ''
    let control: string
    if (f.field_type === 'textarea') {
      control = `<textarea name="${f.name}" data-field-name="${f.name}" rows="4" style="${inputStyle}resize:vertical;"${req}>${f.default_value ?? ''}</textarea>`
    } else if (f.field_type === 'select') {
      const opts = (f.values ?? '').split(',').map(v => v.trim()).filter(Boolean)
      control = `<select name="${f.name}" data-field-name="${f.name}" style="${inputStyle}"${req}>${opts.map(o => `<option value="${o}">${o}</option>`).join('')}</select>`
    } else if (f.field_type === 'checkbox') {
      control = renderCheckboxGroup(f, req, `display:flex;align-items:center;gap:0.5rem;font-size:0.9375rem;color:${data.inputTextColor};font-weight:400;`)
    } else if (f.field_type === 'file') {
      control = renderFileUploadButton(f, req, null, data.submitBgColor, `display:inline-flex;align-items:center;border-radius:${data.inputRadius ?? 4}px;padding:0.625rem 1.25rem;font-size:0.9375rem;font-weight:600;color:${data.submitTextColor};cursor:pointer;`, data.inputTextColor)
    } else {
      control = `<input type="${f.field_type || 'text'}" name="${f.name}" data-field-name="${f.name}" style="${inputStyle}"${value}${req} />`
    }
    return `<div style="margin-bottom:1.25rem;">
      <label style="${labelStyle}">${f.label}${requiredMark}</label>
      ${control}
    </div>`
  }).join('')

  const isFullWidth = (data.submitWidthMode ?? 'full') === 'full'
  const submitJustifyMap: Record<string, string> = { left: 'flex-start', center: 'center', right: 'flex-end' }
  const submitWrapperStyle = isFullWidth
    ? 'display:block;'
    : `display:flex;justify-content:${submitJustifyMap[data.submitAlign ?? 'center'] ?? 'center'};`
  const submitBtnStyle = `background:${data.submitBgColor};color:${data.submitTextColor};border:none;border-radius:${data.submitRadius ?? 4}px;padding:0.75rem 1.5rem;font-size:0.9375rem;font-weight:600;cursor:pointer;${isFullWidth ? 'width:100%;' : ''}${fontCss(data.buttonFont, data.fontFamily)}`

  const alignMarginMap: Record<string, string> = { left: '0 auto 0 0', center: '0 auto', right: '0 0 0 auto' }
  // This margin used to sit on the <form> itself (a single-column layout had
  // nothing else to align) — now that a second column can sit beside it, it
  // moves onto the row wrapper below so left/center/right still aligns the
  // form+info-panel pair as one unit instead of just the form.
  const formRowMargin = alignMarginMap[data.formAlign ?? 'left'] ?? '0 auto 0 0'

  // Info panel beside the form — every row is independently optional: a row
  // with no text is dropped entirely (not just hidden) so the rows below it
  // shift up with no gap left behind, and the whole panel disappears if
  // there's nothing left to show or it's toggled off.
  const infoIconMapOutline: Record<string, string> = {
    location: iconLocationPinSm,
    email: iconEnvelopeSm,
    phone: iconPhoneSm,
    person: iconPersonSm,
    building: iconBuildingSm,
  }
  const infoIconMapFilled: Record<string, string> = {
    location: iconLocationPinFilled,
    email: iconEnvelopeFilled,
    phone: iconPhoneFilled,
    person: iconPersonFilled,
    building: iconBuildingFilled,
  }
  const infoIconMap = (data.infoIconStyle ?? 'filled') === 'outline' ? infoIconMapOutline : infoIconMapFilled
  const infoRows = ((data.infoItems && data.infoItems.length) ? data.infoItems : ru3ContactFormDefaults.infoItems)
    .filter(item => item.value)
  const infoItemsHtml = infoRows.map(item => {
    const icon = infoIconMap[item.icon] ?? infoIconMap.location
    const valueHtml = item.icon === 'email'
      ? `<a href="mailto:${item.value}" style="color:inherit;text-decoration:none;">${item.value}</a>`
      : item.value
    const labelHtml = item.label
      ? `<span style="color:${data.infoLabelColor ?? data.infoTextColor};font-weight:${data.infoLabelWeight ?? '500'};">${item.label}</span>`
      : ''
    return `<div style="display:flex;flex-direction:column;gap:0.25rem;">
      ${labelHtml}
      <div style="display:flex;align-items:flex-start;gap:0.75rem;">
        <span style="flex:none;display:inline-flex;margin-top:0.125rem;">${icon}</span>
        <span>${valueHtml}</span>
      </div>
    </div>`
  }).join('')

  const infoPanelHtml = data.showInfoPanel !== false && (data.infoPanelTitle || infoItemsHtml)
    ? `<div data-ru3form-info="true" style="flex:1 1 260px;max-width:360px;min-width:220px;display:flex;flex-direction:column;gap:1rem;">
      ${data.infoPanelTitle ? `<h3 style="margin:0;font-size:${data.infoPanelTitleSize ?? 20}px;font-weight:${data.infoPanelTitleWeight ?? '700'};color:${data.infoPanelTitleColor};${fontCss(data.infoPanelTitleFont, data.fontFamily)}">${data.infoPanelTitle}</h3>` : ''}
      <div style="display:flex;flex-direction:column;gap:0.875rem;font-size:0.9375rem;line-height:1.6;color:${data.infoTextColor};">
        ${infoItemsHtml}
      </div>
    </div>`
    : ''

  // email_from/email_to are NOT added to data.fields — they already exist as
  // real hidden <input>s in the <form> below, which any form submission
  // (native submit, FormData, Odoo's form handling) picks up on its own.
  // Duplicating them into this metadata array made a downstream renderer
  // that walks `fields` show a visible "Email From"/"Email To" label for
  // every entry regardless of field_type.
  // Title + message share the form wrapper's max-width so all three stay
  // left-aligned with each other at any viewport width.
  const ru3MaxWidthRem = typeof data.formWrapperMaxWidth === 'number' && Number.isFinite(data.formWrapperMaxWidth) ? data.formWrapperMaxWidth : 90
  const contactMessageHtml = data.showContactMessage !== false && data.contactMessage
    ? `<div style="max-width:${ru3MaxWidthRem}rem;margin:0 auto;padding:1rem 2rem 0;box-sizing:border-box;font-size:1rem;line-height:1.7;color:#374151;text-align:${data.contactMessageAlign || 'left'};">${data.contactMessage}</div>`
    : ''

  const pageTitleHtml = data.showPageTitle !== false
    ? `<h1 style="max-width:${ru3MaxWidthRem}rem;margin:0 auto;padding:1rem 2rem 0;box-sizing:border-box;font-size:min(2.25rem,7vw);font-weight:700;color:${data.pageTitleColor};${fontCss(data.pageTitleFont, data.fontFamily)}">${data.pageTitle}</h1>`
    : ''

  // The form row below uses flex-wrap:nowrap so the info panel stays beside
  // the form above 900px (both shrink to fit; the panel keeps min-width
  // 220px) instead of wrapping under the submit button. The 900px media
  // rule still stacks them on mobile.
  //
  // Form area wrapper — values from the "Form Layout" panel (rem). remOr
  // falls back to the defaults for blocks saved before these fields
  // existed; 0 is a valid value, so it's not treated as missing.
  const remOr = (v: unknown, d: number) => (typeof v === 'number' && Number.isFinite(v) ? v : d)
  const wrapperStyle = [
    `max-width:${remOr(data.formWrapperMaxWidth, 90)}rem`,
    'margin:0 auto',
    `padding:${remOr(data.formWrapperPaddingTop, 1)}rem ${remOr(data.formWrapperPaddingX, 2)}rem ${remOr(data.formWrapperPaddingBottom, 0)}rem`,
    'box-sizing:border-box',
  ].join(';')

  const html = `${pageTitleHtml}${contactMessageHtml}<div style="${wrapperStyle};">
    <style>@media(max-width:900px){[data-ru3form-row]{flex-direction:column!important;}[data-ru3form-info]{max-width:100%!important;}}</style>
    <div data-ru3form-row="true" style="display:flex;align-items:flex-start;gap:10rem;flex-wrap:nowrap;width:100%;max-width:${(data.formMaxWidth ?? 640) + (infoPanelHtml ? 520 : 0)}px;margin:${formRowMargin};box-sizing:border-box;">
      <form enctype="multipart/form-data" style="flex:1 1 ${data.formMaxWidth ?? 640}px;max-width:${data.formMaxWidth ?? 640}px;box-sizing:border-box;">
        <input type="hidden" name="email_from" value="${data.submitFromEmail ?? ''}" />
        <input type="hidden" name="email_to" value="${data.submitToEmail ?? ''}" />
        ${fieldsHtml}
        <div style="${submitWrapperStyle}margin-top:0.5rem;">
          <button type="submit" style="${submitBtnStyle}">${data.submitLabel}</button>
        </div>
      </form>
      ${infoPanelHtml}
    </div>
  </div>`

  return { html, resolvedFields }
}

export function renderRu3Banner(data: Ru3BannerData): string {
  return `<section data-component-title="Ru3-Banner" data-component-props="${encodeURIComponent(JSON.stringify(data))}" style="${fontCss(undefined, data.fontFamily)}">
  ${buildRu3BannerHtml(data)}
</section>`
}

export function renderRu3ContactForm(data: Ru3ContactFormData): string {
  const { html, resolvedFields } = buildRu3ContactFormHtml(data)
  const dataForProps = withFieldSequence({ ...data, fields: resolvedFields })
  return `<section data-component-title="Ru3-Contact-Form" data-component-props="${encodeURIComponent(JSON.stringify(dataForProps))}" style="background:${data.sectionBgColor};${fontCss(undefined, data.fontFamily)}">
  ${html}
</section>`
}

export function renderRu3FormBanner(data: Ru3FormBannerData): string {
  const { html: formHtml, resolvedFields } = buildRu3ContactFormHtml(data)
  const dataForProps = withFieldSequence({ ...data, fields: resolvedFields })
  return `<section data-component-title="Ru3-Form + Banner" data-component-props="${encodeURIComponent(JSON.stringify(dataForProps))}" style="background:${data.sectionBgColor};${fontCss(undefined, data.fontFamily)}">
  ${buildRu3BannerHtml(data)}
  ${formHtml}
</section>`
}

// ─── Ru1-Footer ───────────────────────────────────────────────────────────────


export interface Ru1FooterData {
  usefulLinks: { label: string; url: string; newTab?: boolean }[]
  aboutText: string
  contactEmail: string
  contactPhone: string
  contactUsLabel: string
  contactUsUrl: string
  connectNotes: { position: 'top' | 'above_contact_us' | 'above_email' | 'above_phone' | 'bottom'; text: string }[]
  showConnectIcons: boolean
  connectIconColor: string
  connectIconStyle: 'outline' | 'filled'
  showSocials: boolean
  socials: { href: string }[]
  copyright: string
  copyrightAlign: string
  bgColor: string
  textColor: string
  linkColor: string
  headingColor: string
  columnOrder: string[]
  showUsefulLinks: boolean
  showAboutUs: boolean
  showConnectWithUs: boolean
  aboutAlign: 'left' | 'center' | 'right'
  aboutMode: 'text' | 'logo'
  aboutLogoUrl: string
  aboutLogoWidth: number
  aboutLogoHeight: number
  borderStyle: string
  borderWidth: number
  borderColor: string
  paddingY: number
  paddingX: number
  fontFamily: string
  headingFont: string
  bodyFont: string
  copyrightFont: string
  headingFontSize: number
  textFontSize: number
}

export const ru1FooterDefaults: Ru1FooterData = {
  usefulLinks: [
    { label: 'Home',       url: '/'        },
    { label: 'Shop',       url: '/shop'    },
    { label: 'About Us',   url: '/aboutus'   },
    { label: 'Contact Us', url: '/contactus' },
  ],
  aboutText: 'This site is for employees to order branded apparel and accessories.',
  contactEmail: 'support@yourdomain.com',
  contactPhone: '+1 000-000-0000',
  contactUsLabel: 'Contact us',
  contactUsUrl: '/contactus',
  connectNotes: [],
  showConnectIcons: false,
  connectIconColor: '',
  connectIconStyle: 'outline',
  showSocials: true,
  socials: [],
  copyright: '© Your Store. All rights reserved.',
  copyrightAlign: 'center',
  bgColor: '#ffffff',
  textColor: '#374151',
  linkColor: '#111827',
  headingColor: '#111827',
  columnOrder: ['links', 'about', 'contact'],
  showUsefulLinks: true,
  showAboutUs: true,
  showConnectWithUs: true,
  aboutAlign: 'left',
  aboutMode: 'text',
  aboutLogoUrl: '',
  aboutLogoWidth: 120,
  aboutLogoHeight: 40,
  borderStyle: 'none',
  borderWidth: 1,
  borderColor: '#e5e7eb',
  paddingY: 48,
  paddingX: 16,
  fontFamily: '',
  headingFont: '',
  bodyFont: '',
  copyrightFont: '',
  headingFontSize: 12,
  textFontSize: 14,
}

export const ru1FooterFields: FieldConfig[] = [
  { key: '_h_font', label: 'Font', type: 'header' },
  fontField('fontFamily', 'Font Family'),

  { key: '_h_content', label: 'Content', type: 'header' },
  {
    key: 'usefulLinks', label: 'Useful Links', type: 'list',
    listFields: [
      { key: 'label', label: 'Label', type: 'text' },
      { key: 'url',   label: 'URL',   type: 'url'  },
      { key: 'newTab', label: 'Open in New Tab', type: 'toggle', default: false },
    ],
  },
  { key: 'contactUsLabel', label: 'Contact Us Label', type: 'text' },
  { key: 'contactUsUrl', label: 'Contact Us URL', type: 'url' },
  { key: 'contactEmail', label: 'Contact Email',      type: 'text'   },
  { key: 'contactPhone', label: 'Contact Phone',      type: 'text'   },
  {
    key: 'connectNotes', label: 'Connect With Us — Custom Text', type: 'list',
    listFields: [
      {
        key: 'position', label: 'Position', type: 'select',
        options: ['top', 'above_contact_us', 'above_email', 'above_phone', 'bottom'],
        optionLabels: {
          top: 'Top of column',
          above_contact_us: 'Above "Contact Us" link',
          above_email: 'Above email',
          above_phone: 'Above phone',
          bottom: 'Bottom of column',
        },
      },
      { key: 'text', label: 'Text', type: 'textarea', placeholder: 'Add your text' },
    ],
  },
  { key: 'showConnectIcons', label: 'Show Icons', type: 'toggle' },
  { key: 'connectIconColor', label: 'Icon Color', type: 'color', visibleIf: (d: any) => d.showConnectIcons === true },
  { key: 'connectIconStyle', label: 'Icon Style', type: 'select', options: ['outline', 'filled'], visibleIf: (d: any) => d.showConnectIcons === true },
  { key: 'copyright',    label: 'Copyright',          type: 'textarea'   },
  { key: 'copyrightAlign', label: 'Align Text', type: 'select', options: ['left', 'center', 'right'] },
  fontField('headingFont', 'Heading Font'),
  fontField('bodyFont', 'Body Font'),
  fontField('copyrightFont', 'Copyright Font'),

  { key: '_h_socials', label: 'Social Icons', type: 'header' },
  { key: 'showSocials', label: 'Show Social Icons', type: 'toggle' },
  {
    key: 'socials', label: 'Social Links', type: 'list',
    listFields: [
      { key: 'href', label: 'URL', type: 'url', placeholder: 'Paste your social media URL' },
    ],
  },

  { key: '_h_columns', label: 'Columns', type: 'header' },
  { key: 'columnOrder', label: 'Column Order', type: 'column-order' },
  { key: 'showUsefulLinks', label: 'Show Useful Links', type: 'toggle' },
  { key: 'showAboutUs', label: 'Show About Us', type: 'toggle' },
  { key: 'showConnectWithUs', label: 'Show Connect with Us', type: 'toggle' },

  { key: '_h_about', label: 'About Us Content', type: 'header' },
  { key: 'aboutMode', label: 'Content Type', type: 'select', options: ['text', 'logo'] },
  { key: 'aboutAlign', label: 'About Us Alignment', type: 'select', options: ['left', 'center', 'right'] },
  { key: 'aboutText',    label: 'About Text',        type: 'textarea'   },
  { key: 'aboutLogoUrl', label: 'Logo', type: 'image', noAspectRatio: true },
  { key: 'aboutLogoWidth', label: 'Logo Width', type: 'number', unit: 'px', step: 4, placeholder: '120' },
  { key: 'aboutLogoHeight', label: 'Logo Height', type: 'number', unit: 'px', step: 4, placeholder: '40' },

  { key: '_h_style', label: 'Style', type: 'header' },
  { key: 'bgColor',      label: 'Background Color',   type: 'color'  },
  { key: 'textColor',    label: 'Text Color',          type: 'color'  },
  { key: 'linkColor',    label: 'Link Color',          type: 'color'  },
  { key: 'headingColor', label: 'Heading Color',       type: 'color'  },
  { key: 'borderStyle',  label: 'Border Style',        type: 'select', options: ['none', 'solid', 'dashed', 'dotted'] },
  { key: 'borderWidth',  label: 'Border Width',        type: 'number', unit: 'px', step: 1, placeholder: '1' },
  { key: 'borderColor',  label: 'Border Color',        type: 'color'  },

  { key: '_h_layout', label: 'Layout', type: 'header' },
  { key: 'paddingY',     label: 'Vertical Padding',   type: 'number', unit: 'px', step: 4, placeholder: '48' },
  { key: 'paddingX',     label: 'Horizontal Padding', type: 'number', unit: 'px', step: 4, placeholder: '16' },

  { key: '_h_textsize', label: 'Text Size', type: 'header' },
  { key: 'headingFontSize', label: 'Heading Text Size', type: 'number', unit: 'px', step: 1, placeholder: '12' },
  { key: 'textFontSize', label: 'Body Text Size', type: 'number', unit: 'px', step: 1, placeholder: '14' },
]

const ru1lFooterIconStyle = 'height:16px;width:16px;flex-shrink:0;'
const ru1lFooterIconChatOutline = `<svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" style="${ru1lFooterIconStyle}" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M8.625 12a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Zm0 0H8.25m4.125 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Zm0 0H12m4.125 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Zm0 0h-.375M21 12c0 4.556-4.03 8.25-9 8.25a9.764 9.764 0 0 1-2.555-.337A5.972 5.972 0 0 1 5.41 20.97a5.969 5.969 0 0 1-.474-.065 4.48 4.48 0 0 0 .978-2.025c.09-.457-.133-.901-.467-1.226C3.93 16.178 3 14.189 3 12c0-4.556 4.03-8.25 9-8.25s9 3.694 9 8.25Z"/></svg>`
const ru1lFooterIconEnvelopeOutline = `<svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" style="${ru1lFooterIconStyle}" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M21.75 6.75v10.5a2.25 2.25 0 0 1-2.25 2.25h-15a2.25 2.25 0 0 1-2.25-2.25V6.75m19.5 0A2.25 2.25 0 0 0 19.5 4.5h-15a2.25 2.25 0 0 0-2.25 2.25m19.5 0v.243a2.25 2.25 0 0 1-1.07 1.916l-7.5 4.615a2.25 2.25 0 0 1-2.36 0L3.32 8.91a2.25 2.25 0 0 1-1.07-1.916V6.75"/></svg>`
const ru1lFooterIconPhoneOutline = `<svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" style="${ru1lFooterIconStyle}" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M2.25 6.75c0 8.284 6.716 15 15 15h2.25a2.25 2.25 0 0 0 2.25-2.25v-1.372c0-.516-.351-.966-.852-1.091l-4.423-1.106c-.44-.11-.902.055-1.173.417l-.97 1.293c-.282.376-.769.542-1.21.38a12.035 12.035 0 0 1-7.143-7.143c-.162-.441.004-.928.38-1.21l1.293-.97c.363-.271.527-.734.417-1.173L6.963 3.102a1.125 1.125 0 0 0-1.091-.852H4.5A2.25 2.25 0 0 0 2.25 6.75Z"/></svg>`
const ru1lFooterIconChatFilled = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" style="${ru1lFooterIconStyle}" aria-hidden="true"><path fill-rule="evenodd" clip-rule="evenodd" d="M4.804 21.644A6.707 6.707 0 0 0 6 21.75a6.721 6.721 0 0 0 3.583-1.029c.774.182 1.584.279 2.417.279 5.322 0 9.75-3.97 9.75-9 0-5.03-4.428-9-9.75-9s-9.75 3.97-9.75 9c0 2.409 1.025 4.587 2.674 6.192.232.226.277.428.254.543a3.73 3.73 0 0 1-.814 1.686.75.75 0 0 0 .44 1.223ZM8.25 10.875a1.125 1.125 0 1 0 0 2.25 1.125 1.125 0 0 0 0-2.25ZM10.875 12a1.125 1.125 0 1 1 2.25 0 1.125 1.125 0 0 1-2.25 0Zm4.125-1.125a1.125 1.125 0 1 0 0 2.25 1.125 1.125 0 0 0 0-2.25Z"/></svg>`
const ru1lFooterIconEnvelopeFilled = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" style="${ru1lFooterIconStyle}" aria-hidden="true"><path d="M1.5 8.67v8.58a3 3 0 0 0 3 3h15a3 3 0 0 0 3-3V8.67l-8.928 5.493a3 3 0 0 1-3.144 0L1.5 8.67Z"/><path d="M22.5 6.908V6.75a3 3 0 0 0-3-3h-15a3 3 0 0 0-3 3v.158l9.714 5.978a1.5 1.5 0 0 0 1.572 0L22.5 6.908Z"/></svg>`
const ru1lFooterIconPhoneFilled = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" style="${ru1lFooterIconStyle}" aria-hidden="true"><path fill-rule="evenodd" clip-rule="evenodd" d="M1.5 4.5a3 3 0 0 1 3-3h1.372c.86 0 1.61.586 1.819 1.42l1.105 4.423a1.875 1.875 0 0 1-.694 1.955l-1.293.97c-.135.101-.164.249-.126.352a11.285 11.285 0 0 0 6.697 6.697c.103.038.25.009.352-.126l.97-1.293a1.875 1.875 0 0 1 1.955-.694l4.423 1.105c.834.209 1.42.959 1.42 1.82V19.5a3 3 0 0 1-3 3h-2.25C8.552 22.5 1.5 15.448 1.5 6.75V4.5Z"/></svg>`

export function renderRu1Footer(data: Ru1FooterData): string {
  const bg      = data.bgColor      || '#ffffff'
  const text    = data.textColor    || '#374151'
  const link    = data.linkColor    || '#111827'
  const heading = data.headingColor || '#111827'
  const borderTop = (data.borderStyle && data.borderStyle !== 'none')
    ? `border-top:${data.borderWidth ?? 1}px ${data.borderStyle} ${data.borderColor || '#e5e7eb'};`
    : ''

  const headingFontSize = data.headingFontSize || 12
  const textFontSize = data.textFontSize || 14
  const hStyle = `font-size:${headingFontSize}px;font-weight:600;text-transform:uppercase;letter-spacing:0.1em;color:${heading};margin-bottom:16px;${fontCss(data.headingFont, data.fontFamily)}`
  const pStyle = `font-size:${textFontSize}px;color:${text};line-height:1.6;${fontCss(data.bodyFont, data.fontFamily)}`
  const aStyle = `font-size:${textFontSize}px;color:${link};text-decoration:none;${fontCss(data.bodyFont, data.fontFamily)}`

  const linksCol = `<div style="max-width:320px;">
        <h3 style="${hStyle}">Useful Links</h3>
        <ul style="list-style:none;padding:0;margin:0;display:flex;flex-direction:column;gap:4px;">
          ${(data.usefulLinks ?? []).map(l => `<li style="list-style:none;"><a href="${l.url}" style="${aStyle}"${l.newTab ? ' target="_blank" rel="noopener noreferrer"' : ''}>${l.label}</a></li>`).join('\n          ')}
        </ul>
      </div>`
  const aboutCol = data.aboutMode === 'logo'
    ? `<div style="width:100%;text-align:${data.aboutAlign || 'left'};">
        <img src="${data.aboutLogoUrl}" alt="Logo" style="width:${data.aboutLogoWidth}px;height:${data.aboutLogoHeight}px;object-fit:contain;display:inline-block;vertical-align:top;" />
      </div>`
    : `<div style="width:100%;text-align:${data.aboutAlign || 'left'};">
        <h3 style="${hStyle}">About Us</h3>
        <p data-field-key="aboutText" style="${pStyle}white-space:pre-line;">${data.aboutText}</p>
      </div>`
  const socialIcons = (data.socials ?? []).map(s => socialIconHtml(s.href)).filter(Boolean)
  const socialRow = data.showSocials !== false && socialIcons.length
    ? `<div style="display:flex;gap:12px;flex-wrap:wrap;margin-top:20px;">${socialIcons.join('')}</div>`
    : ''
  const connectIconsOn = data.showConnectIcons === true
  const connectIconColor = data.connectIconColor || link
  const connectIcons = data.connectIconStyle === 'filled'
    ? { chat: ru1lFooterIconChatFilled, envelope: ru1lFooterIconEnvelopeFilled, phone: ru1lFooterIconPhoneFilled }
    : { chat: ru1lFooterIconChatOutline, envelope: ru1lFooterIconEnvelopeOutline, phone: ru1lFooterIconPhoneOutline }
  const connectRow = (iconSvg: string, href: string, label: string) =>
    label?.trim()
      ? `<li style="list-style:none;display:flex;align-items:center;gap:8px;">${connectIconsOn ? `<span style="color:${connectIconColor};display:inline-flex;">${iconSvg}</span>` : ''}<a href="${href}" style="${aStyle}">${label}</a></li>`
      : ''
  // Merchant-authored freeform text pinned to one of five anchors around the
  // three fixed rows, rendered as plain (non-link) lines, e.g. "Contact: Jane Doe".
  const notesFor = (pos: string) =>
    (data.connectNotes ?? [])
      .filter(n => (n.position || 'top') === pos)
      .map(n => n.text?.trim() ? `<li style="list-style:none;${pStyle}">${n.text}</li>` : '')
      .join('')
  const contactCol = `<div style="max-width:320px;">
        <h3 style="${hStyle}">Connect with Us</h3>
        <ul style="list-style:none;padding:0;margin:0;display:flex;flex-direction:column;gap:4px;">
          ${notesFor('top')}
          ${notesFor('above_contact_us')}
          ${connectRow(connectIcons.chat, data.contactUsUrl, data.contactUsLabel)}
          ${notesFor('above_email')}
          ${connectRow(connectIcons.envelope, `mailto:${data.contactEmail}`, data.contactEmail)}
          ${notesFor('above_phone')}
          ${connectRow(connectIcons.phone, `tel:${data.contactPhone}`, data.contactPhone)}
          ${notesFor('bottom')}
        </ul>
        ${socialRow}
      </div>`

  const colMap: Record<string, string> = {
    links: data.showUsefulLinks !== false ? linksCol : '',
    about: data.showAboutUs !== false ? aboutCol : '',
    contact: data.showConnectWithUs !== false ? contactCol : '',
  }
  const slotJustify = ['flex-start', 'center', 'flex-end']
  const activeColumnOrder = data.columnOrder ?? ['links', 'about', 'contact']
  const orderedCols = activeColumnOrder
    .map((k, i) => `<div style="display:flex;justify-content:${slotJustify[i] ?? 'flex-start'};">${colMap[k] ?? ''}</div>`)
    .join('\n      ')
  // "about" carries a full paragraph while the other two are short link lists,
  // so it gets a wider grid track (2fr vs 1fr) — tied to which column holds
  // the About Us content, not its position, so this still works if columns
  // are reordered.
  const footerGridTemplate = activeColumnOrder
    .map(k => `minmax(0,${k === 'about' ? 2 : 1}fr)`)
    .join(' ')

  const sectionFontStyle = fontCss(undefined, data.fontFamily)
  return `<section data-component-title="Ru1-Footer" data-component-props="${encodeURIComponent(JSON.stringify(data))}"${sectionFontStyle ? ` style="${sectionFontStyle}"` : ''}>
<style>
  @media(max-width:768px){
    [data-ru1l-footer]{padding-left:24px!important;padding-right:24px!important;}
    [data-ru1l-footer-grid]{grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:32px 24px!important;}
  }
  @media(max-width:480px){
    [data-ru1l-footer-grid]{grid-template-columns:minmax(0,1fr)!important;}
    [data-ru1l-footer-grid]>div{justify-content:flex-start!important;}
  }
</style>
<footer data-ru1l-footer="true" style="background-color:${bg};color:${text};padding:${data.paddingY}px ${data.paddingX}px;${borderTop}">
  <div style="width:100%;max-width:1280px;margin:0 auto;box-sizing:border-box;">
    <div data-ru1l-footer-grid="true" style="display:grid;grid-template-columns:${footerGridTemplate};gap:32px;padding-bottom:40px;align-items:start;">
      ${orderedCols}
    </div>
    <div style="border-top:1px solid ${data.borderColor || '#e5e7eb'};padding-top:24px;text-align:${data.copyrightAlign || 'center'};">
      <p data-field-key="copyright" style="font-size:14px;color:${text};opacity:0.6;${fontCss(data.copyrightFont, data.fontFamily)}">${data.copyright}</p>
    </div>
  </div>
</footer>
</section>`
}

// ─── Ru2-Footer ───────────────────────────────────────────────────────────────


export interface Ru2FooterData {
  copyright: string
  socials: { href: string }[]
  iconPosition: string
  bgColor: string
  textColor: string
  paddingY: number
  paddingX: number
  fontFamily: string
  copyrightFont: string
}

export const ru2FooterDefaults: Ru2FooterData = {
  copyright: '© 2026 Your Company, Inc. All rights reserved.',
  socials: [],
  iconPosition: 'right',
  bgColor: '#ffffff',
  textColor: '#000000',
  paddingY: 20,
  paddingX: 32,
  fontFamily: '',
  copyrightFont: '',
}

export const ru2FooterFields: FieldConfig[] = [
  { key: '_h_font', label: 'Font', type: 'header' },
  fontField('fontFamily', 'Font Family'),


  { key: '_h_content', label: 'Content', type: 'header' },
  { key: 'copyright', label: 'Copyright Text', type: 'text', placeholder: '© 2026 Your Company, Inc.' },
  fontField('copyrightFont', 'Copyright Font'),

  { key: '_h_social', label: 'Social Links', type: 'header' },
  {
    key: 'socials', label: 'Social Links', type: 'list',
    listFields: [
      { key: 'href', label: 'URL', type: 'url', placeholder: 'https://instagram.com/...' },
    ],
  },
  { key: 'iconPosition', label: 'Icon Position', type: 'select', options: ['left', 'center', 'right'] },

  { key: '_h_style', label: 'Style', type: 'header' },
  { key: 'bgColor',   label: 'Background Color', type: 'color' },
  { key: 'textColor', label: 'Text Color',        type: 'color' },

  { key: '_h_layout', label: 'Layout', type: 'header' },
  { key: 'paddingY',  label: 'Vertical Padding',  type: 'number', placeholder: '20' },
  { key: 'paddingX',  label: 'Horizontal Padding', type: 'number', placeholder: '32' },
]

export function renderRu2Footer(data: Ru2FooterData): string {
  const icons = (data.socials ?? []).map(s => socialIconHtml(s.href, 20)).filter(Boolean)
  const iconsHtml = icons.length
    ? `<div style="display:flex;gap:10px;align-items:center;flex-shrink:0;">${icons.join('')}</div>`
    : ''

  const pos = data.iconPosition ?? 'right'
  const copyrightStyle = `margin:0;font-size:13px;opacity:0.6;${fontCss(data.copyrightFont, data.fontFamily)}`
  let innerHtml: string
  if (pos === 'center') {
    innerHtml = `<div style="display:flex;flex-direction:column;align-items:center;gap:12px;width:100%;">
      ${iconsHtml}
      <p style="${copyrightStyle}">${data.copyright}</p>
    </div>`
  } else if (pos === 'left') {
    innerHtml = `<div style="display:flex;align-items:center;justify-content:space-between;width:100%;gap:16px;">
      ${iconsHtml}
      <p style="${copyrightStyle}">${data.copyright}</p>
    </div>`
  } else {
    innerHtml = `<div style="display:flex;align-items:center;justify-content:space-between;width:100%;gap:16px;">
      <p style="${copyrightStyle}">${data.copyright}</p>
      ${iconsHtml}
    </div>`
  }

  const sectionFontStyle = fontCss(undefined, data.fontFamily)
  return `<section data-component-title="Ru2-Footer" data-component-props="${encodeURIComponent(JSON.stringify(data))}"${sectionFontStyle ? ` style="${sectionFontStyle}"` : ''}>
<footer style="background-color:${data.bgColor};color:${data.textColor};padding:${data.paddingY ?? 20}px ${data.paddingX ?? 32}px;box-sizing:border-box;">
  <div style="max-width:1280px;margin:0 auto;">
    ${innerHtml}
  </div>
</footer>
</section>`
}

// ─── Ru3-Footer ──────────────────────────────────────────────────────────────
// Logo + brand name, tagline, a link list and an optional "Connect with Us"
// label sit top-left; social icons are independently positionable anywhere
// in a 9-zone grid (absolute inside the footer); a huge low-opacity brand
// watermark anchors the bottom. Every piece of copy (brand name included) is
// a plain configurable field — nothing is hardcoded to any one brand.


export interface Ru3FooterLink {
  label: string
  url: string
}

export interface Ru3FooterSocial {
  href: string
}

// 9-zone anchor grid for the social icons block — same left/middle/right ×
// up/centre/(base) naming as a standard background-position picker. Applied
// as position:absolute against the footer's own position:relative box, so
// icons can sit anywhere independent of where the logo/links content flows.
export const RU3_FOOTER_SOCIAL_POSITIONS: Record<string, string> = {
  'Left':          'left:2rem;bottom:2rem;',
  'Centre':        'left:50%;bottom:2rem;transform:translateX(-50%);',
  'Right':         'right:2rem;bottom:2rem;',
  'Left Up':       'left:2rem;top:2rem;',
  'Middle Up':     'left:50%;top:2rem;transform:translateX(-50%);',
  'Right Up':      'right:2rem;top:2rem;',
  'Left Centre':   'left:2rem;top:50%;transform:translateY(-50%);',
  'Middle Centre': 'left:50%;top:50%;transform:translate(-50%,-50%);',
  'Right Centre':  'right:2rem;top:50%;transform:translateY(-50%);',
}

export interface Ru3FooterData {
  fontFamily: string

  logoUrl: string
  logoAlt: string
  logoWidth: number
  logoHeight: number
  logoAlign: 'left' | 'center' | 'right'

  tagline: string

  links: Ru3FooterLink[]

  showConnectWithUs: boolean
  connectLabel: string
  connectAlign: 'left' | 'center' | 'right'
  contactEmail: string
  contactPhone: string

  showSocials: boolean
  socials: Ru3FooterSocial[]
  socialPosition: string

  watermarkText: string
  watermarkFontSize: number
  watermarkOpacity: number
  watermarkColor: string

  bgColor: string
  taglineColor: string
  linkColor: string
  connectColor: string

  minHeight: number
  paddingY: number
  paddingX: number

  taglineFont: string
  linkFont: string
  connectFont: string
  watermarkFont: string
}

export const ru3FooterDefaults: Ru3FooterData = {
  fontFamily: '',

  logoUrl: '',
  logoAlt: 'Your Logo',
  logoWidth: 28,
  logoHeight: 28,
  logoAlign: 'left',

  tagline: 'A short line about who you are and what you build.',

  links: [
    { label: 'Privacy Policy', url: '/privacy-policy' },
    { label: 'FAQ', url: '/faq' },
    { label: 'Terms and Conditions', url: '/terms-and-conditions' },
  ],

  showConnectWithUs: false,
  connectLabel: 'Connect with Us',
  connectAlign: 'left',
  contactEmail: 'support@yourdomain.com',
  contactPhone: '+1 000-000-0000',

  showSocials: false,
  socials: [],
  socialPosition: 'Right Up',

  watermarkText: 'YOUR BRAND',
  watermarkFontSize: 160,
  watermarkOpacity: 8,
  watermarkColor: '#ffffff',

  bgColor: '#474526',
  taglineColor: '#d8d6c4',
  linkColor: '#eceadf',
  connectColor: '#f5f5f0',

  minHeight: 420,
  paddingY: 64,
  paddingX: 32,

  taglineFont: '',
  linkFont: '',
  connectFont: '',
  watermarkFont: '',
}

export const ru3FooterFields: FieldConfig[] = [
  { key: '_h_font', label: 'Font', type: 'header' },
  fontField('fontFamily', 'Font Family'),

  { key: '_h_logo', label: 'Logo', type: 'header' },
  { key: 'logoUrl',    label: 'Logo', type: 'image', noAspectRatio: true },
  { key: 'logoAlt',    label: 'Logo Alt Text', type: 'text', placeholder: 'Your Logo' },
  { key: 'logoWidth',  label: 'Logo Width',  type: 'number', unit: 'px', step: 2, placeholder: '28' },
  { key: 'logoHeight', label: 'Logo Height', type: 'number', unit: 'px', step: 2, placeholder: '28' },
  { key: 'logoAlign',  label: 'Logo Alignment', type: 'select', options: ['left', 'center', 'right'] },

  { key: '_h_tagline', label: 'Tagline', type: 'header' },
  { key: 'tagline', label: 'Tagline', type: 'textarea', placeholder: 'A short line about who you are…' },
  fontField('taglineFont', 'Tagline Font'),

  { key: '_h_links', label: 'Links', type: 'header' },
  {
    key: 'links', label: 'Footer Links', type: 'list',
    listFields: [
      { key: 'label', label: 'Label', type: 'text' },
      { key: 'url',   label: 'URL',   type: 'url'  },
    ],
  },
  fontField('linkFont', 'Link Font'),

  { key: '_h_connect', label: 'Connect With Us', type: 'header' },
  { key: 'showConnectWithUs', label: 'Show Connect with Us', type: 'toggle' },
  { key: 'connectLabel', label: 'Label Text', type: 'text', placeholder: 'Connect with Us' },
  { key: 'connectAlign', label: 'Alignment', type: 'select', options: ['left', 'center', 'right'] },
  { key: 'contactEmail', label: 'Contact Email', type: 'text', placeholder: 'support@yourdomain.com' },
  { key: 'contactPhone', label: 'Contact Phone', type: 'text', placeholder: '+1 000-000-0000' },
  fontField('connectFont', 'Connect Label Font'),

  { key: '_h_socials', label: 'Social Icons', type: 'header' },
  { key: 'showSocials', label: 'Show Social Icons', type: 'toggle' },
  {
    key: 'socials', label: 'Social Links', type: 'list',
    listFields: [
      { key: 'href', label: 'URL', type: 'url', placeholder: 'Paste your social media URL' },
    ],
  },
  { key: 'socialPosition', label: 'Icon Position', type: 'select', options: Object.keys(RU3_FOOTER_SOCIAL_POSITIONS) },

  { key: '_h_watermark', label: 'Watermark', type: 'header' },
  { key: 'watermarkText',      label: 'Watermark Text',    type: 'text',  placeholder: 'e.g. YOUR BRAND' },
  { key: 'watermarkFontSize',  label: 'Watermark Size',    type: 'number', unit: 'px', step: 4, placeholder: '160' },
  { key: 'watermarkOpacity',   label: 'Watermark Opacity (0–100)', type: 'number', step: 1, placeholder: '8' },
  { key: 'watermarkColor',     label: 'Watermark Colour',  type: 'color' },
  fontField('watermarkFont', 'Watermark Font'),

  { key: '_h_style', label: 'Style', type: 'header' },
  { key: 'bgColor',      label: 'Background Colour',   type: 'color' },
  { key: 'taglineColor', label: 'Tagline Colour',      type: 'color' },
  { key: 'linkColor',    label: 'Link Colour',         type: 'color' },
  { key: 'connectColor', label: 'Connect Label Colour', type: 'color' },

  { key: '_h_layout', label: 'Layout', type: 'header' },
  { key: 'minHeight', label: 'Minimum Height', type: 'number', unit: 'px', step: 8, placeholder: '420' },
  { key: 'paddingY',  label: 'Vertical Padding',   type: 'number', unit: 'px', step: 4, placeholder: '64' },
  { key: 'paddingX',  label: 'Horizontal Padding', type: 'number', unit: 'px', step: 4, placeholder: '32' },
]

export function renderRu3Footer(data: Ru3FooterData): string {
  // With no logo uploaded yet, show the alt text as clean styled text instead
  // of an actual <img> — a real <img> with no src just renders the browser's
  // tiny, cramped "broken image" icon, which looks like an error rather than
  // a placeholder. Once a real URL is set, it renders as a normal image.
  const logoHtml = data.logoUrl
    ? `<img src="${productImageSrc(data.logoUrl)}" alt="${data.logoAlt ?? ''}" style="width:${data.logoWidth}px;height:${data.logoHeight}px;object-fit:contain;flex-shrink:0;" />`
    : `<span style="color:#ffffff;font-size:1.15rem;font-weight:700;">${data.logoAlt ?? ''}</span>`

  // font-weight 500 (not 600) — these are links, not headings/values, so they
  // shouldn't compete visually with the actual bold text on the page. The
  // ru3-footer-link class (styled once below) adds the hover underline that
  // inline styles can't express via a :hover pseudo-class.
  const linksHtml = (data.links ?? []).map((l) =>
    `<li style="list-style:none;"><a href="${l.url}" class="ru3-footer-link" style="color:${data.linkColor};text-decoration:none;font-size:0.9rem;font-weight:500;${fontCss(data.linkFont, data.fontFamily)}">${l.label}</a></li>`
  ).join('')

  // A sibling of the tagline/links column in a flex row (see the row wrapper
  // in the return below), so this sits parallel to the links — on the right
  // by default, since it's the row's second item and the row justifies
  // space-between. connectAlign only controls text alignment *within* this
  // column, not which side of the row it's on.
  const connectHtml = data.showConnectWithUs !== false
    ? `<div style="text-align:${data.connectAlign ?? 'left'};">
        <span style="color:${data.connectColor};font-weight:700;font-size:0.85rem;letter-spacing:0.06em;text-transform:uppercase;${fontCss(data.connectFont, data.fontFamily)}">${data.connectLabel}</span>
        <div style="margin-top:0.75rem;display:flex;flex-direction:column;gap:6px;">
          ${data.contactEmail ? `<a href="mailto:${data.contactEmail}" class="ru3-footer-link" style="color:${data.linkColor};text-decoration:none;font-size:0.9rem;font-weight:500;${fontCss(data.linkFont, data.fontFamily)}">${data.contactEmail}</a>` : ''}
          ${data.contactPhone ? `<a href="tel:${data.contactPhone}" class="ru3-footer-link" style="color:${data.linkColor};text-decoration:none;font-size:0.9rem;font-weight:500;${fontCss(data.linkFont, data.fontFamily)}">${data.contactPhone}</a>` : ''}
        </div>
      </div>`
    : ''

  const socialIcons = (data.socials ?? []).map((s) => socialIconHtml(s.href)).filter(Boolean)
  const socialPositionStyle = RU3_FOOTER_SOCIAL_POSITIONS[data.socialPosition] ?? RU3_FOOTER_SOCIAL_POSITIONS['Right Up']
  const socialsHtml = data.showSocials !== false && socialIcons.length
    ? `<div style="position:absolute;display:flex;gap:12px;flex-wrap:wrap;z-index:2;${socialPositionStyle}">${socialIcons.join('')}</div>`
    : ''

  const watermarkOpacity = Math.min(100, Math.max(0, data.watermarkOpacity ?? 8)) / 100

  return `<section data-component-title="Ru3-Footer" data-component-props="${encodeURIComponent(JSON.stringify(data))}" style="${fontCss(undefined, data.fontFamily)}">
<style>
  .ru3-footer-link:hover{text-decoration:underline;}
  @media(max-width:640px){[data-ru3-footer-row]{flex-direction:column;}}
</style>
<footer style="position:relative;overflow:hidden;box-sizing:border-box;background:${data.bgColor};min-height:${data.minHeight}px;padding:${data.paddingY}px min(${data.paddingX}px,6vw);display:flex;flex-direction:column;">
  <div style="position:relative;z-index:1;width:100%;max-width:1280px;margin:0 auto;">
    <div style="text-align:${data.logoAlign ?? 'left'};"><div style="display:inline-flex;align-items:center;">${logoHtml}</div></div>
    <div data-ru3-footer-row="true" style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:flex-start;gap:2rem;">
      <div style="text-align:left;">
        <p style="margin:0.85rem 0 0;color:${data.taglineColor};font-size:0.9rem;line-height:1.5;max-width:28rem;white-space:pre-line;${fontCss(data.taglineFont, data.fontFamily)}">${data.tagline}</p>
        <ul style="list-style:none;margin:1.25rem 0 0;padding:0;display:flex;flex-direction:column;gap:6px;">
          ${linksHtml}
        </ul>
      </div>
      ${connectHtml}
    </div>
  </div>

  ${socialsHtml}

  <div aria-hidden="true" style="pointer-events:none;user-select:none;margin-top:auto;width:100%;overflow:hidden;text-align:center;">
    <span style="display:inline-block;color:${data.watermarkColor};opacity:${watermarkOpacity};font-size:min(${data.watermarkFontSize}px,22vw);font-weight:800;letter-spacing:-0.02em;line-height:1;white-space:nowrap;${fontCss(data.watermarkFont, data.fontFamily)}">${data.watermarkText}</span>
  </div>
</footer>
</section>`
}

// ─── Ru4-Footer ──────────────────────────────────────────────────────────────
// Single-row footer bar: logo (image + wordmark) on one side, an inline link
// list in the middle, and a free-text snippet (e.g. a copyright/event line)
// on the other. No columns/categories — everything lives in one flex row
// that wraps to a centered stack on narrow screens.


export interface Ru4FooterLink {
  label: string
  url: string
}

export interface Ru4FooterData {
  fontFamily: string

  logoUrl: string
  logoHref: string
  logoText: string
  logoWidth: number
  logoHeight: number

  links: Ru4FooterLink[]
  linksAlign: 'left' | 'center' | 'right'
  linksFontWeight: string

  rightText: string
  rightTextUrl: string
  rightTextAlign: 'left' | 'center' | 'right'

  logoAlign: 'left' | 'center' | 'right'
  itemsAlign: 'top' | 'center' | 'bottom'
  minHeight: number
  paddingY: number
  paddingX: number

  bgColor: string
  textColor: string
  linkColor: string

  textFont: string
  linkFont: string
}

export const ru4FooterDefaults: Ru4FooterData = {
  fontFamily: '',

  logoUrl: '',
  logoHref: '/',
  logoText: 'Your Brand',
  logoWidth: 32,
  logoHeight: 32,

  links: [
    { label: 'Terms and Conditions', url: '/terms-and-conditions' },
    { label: 'Privacy Policy', url: '/privacy-policy' },
    { label: 'FAQs', url: '/faq' },
  ],

  rightText: '© 2026 Your Company, Inc.',
  rightTextUrl: '',
  rightTextAlign: 'right',

  logoAlign: 'left',
  linksAlign: 'center',
  linksFontWeight: '500',
  itemsAlign: 'center',
  minHeight: 64,
  paddingY: 16,
  paddingX: 32,

  bgColor: '#1d4ed8',
  textColor: '#ffffff',
  linkColor: '#e5e9ff',

  textFont: '',
  linkFont: '',
}

export const ru4FooterFields: FieldConfig[] = [
  { key: '_h_font', label: 'Font', type: 'header' },
  fontField('fontFamily', 'Font Family'),

  { key: '_h_logo', label: 'Logo', type: 'header' },
  { key: 'logoUrl',   label: 'Logo Image', type: 'image', noAspectRatio: true },
  { key: 'logoText',  label: 'Logo Text (shown if no Logo Image)',  type: 'text', placeholder: 'Your Brand' },
  { key: 'logoHref',  label: 'Logo Link',  type: 'url', placeholder: '/' },
  { key: 'logoWidth',  label: 'Logo Width',  type: 'number', unit: 'px', step: 2, placeholder: '32' },
  { key: 'logoHeight', label: 'Logo Height', type: 'number', unit: 'px', step: 2, placeholder: '32' },
  { key: 'logoAlign',  label: 'Logo Position', type: 'select', options: ['left', 'center', 'right'] },
  fontField('textFont', 'Logo & Right Text Font'),

  { key: '_h_links', label: 'Links', type: 'header' },
  {
    key: 'links', label: 'Footer Links', type: 'list',
    listFields: [
      { key: 'label', label: 'Label', type: 'text' },
      { key: 'url',   label: 'URL',   type: 'url'  },
    ],
  },
  { key: 'linksAlign', label: 'Links Position', type: 'select', options: ['left', 'center', 'right'] },
  { key: 'linksFontWeight', label: 'Links Font Weight', type: 'select', options: ['300', '400', '500', '600', '700', '800'] },
  fontField('linkFont', 'Link Font'),

  { key: '_h_right', label: 'Copy Right text', type: 'header' },
  { key: 'rightText',    label: 'Text', type: 'text', placeholder: '© 2026 Your Company, Inc.' },
  { key: 'rightTextUrl', label: 'Link (optional)', type: 'url', placeholder: 'https://…' },
  { key: 'rightTextAlign', label: 'Right Text Position', type: 'select', options: ['left', 'center', 'right'] },

  { key: '_h_style', label: 'Style', type: 'header' },
  { key: 'bgColor',   label: 'Background Color', type: 'color' },
  { key: 'textColor', label: 'Text Color',        type: 'color' },
  { key: 'linkColor', label: 'Link Color',        type: 'color' },

  { key: '_h_layout', label: 'Layout', type: 'header' },
  { key: 'itemsAlign', label: 'Vertical Alignment', type: 'select', options: ['top', 'center', 'bottom'] },
  { key: 'minHeight', label: 'Minimum Height',    type: 'number', unit: 'px', step: 4, placeholder: '64' },
  { key: 'paddingY',  label: 'Vertical Padding',   type: 'number', unit: 'px', step: 4, placeholder: '16' },
  { key: 'paddingX',  label: 'Horizontal Padding', type: 'number', unit: 'px', step: 4, placeholder: '32' },
]

export function renderRu4Footer(data: Ru4FooterData): string {
  const itemsAlignMap: Record<string, string> = { top: 'flex-start', center: 'center', bottom: 'flex-end' }
  const verticalAlign = itemsAlignMap[data.itemsAlign] ?? 'center'
  const justifyMap: Record<string, string> = { left: 'flex-start', center: 'center', right: 'flex-end' }

  const logoInner = data.logoUrl
    ? `<img src="${productImageSrc(data.logoUrl)}" alt="${data.logoText ?? ''}" style="width:${data.logoWidth}px;height:${data.logoHeight}px;object-fit:contain;flex-shrink:0;" />`
    : (data.logoText
        ? `<span style="color:${data.textColor};font-size:1.1rem;font-weight:700;white-space:nowrap;${fontCss(data.textFont, data.fontFamily)}">${data.logoText}</span>`
        : '')
  const logoHtml = data.logoHref
    ? `<a href="${data.logoHref}" style="display:inline-flex;align-items:center;gap:10px;text-decoration:none;flex-shrink:0;">${logoInner}</a>`
    : `<div style="display:inline-flex;align-items:center;gap:10px;flex-shrink:0;">${logoInner}</div>`

  const linksHtml = (data.links ?? []).map((l) =>
    `<a href="${l.url}" class="ru4-footer-link" style="color:${data.linkColor};text-decoration:none;font-size:0.9rem;font-weight:${data.linksFontWeight || '500'};white-space:nowrap;${fontCss(data.linkFont, data.fontFamily)}">${l.label}</a>`
  ).join('')
  const linksWrap = linksHtml
    ? `<div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:${justifyMap[data.linksAlign] ?? 'center'};gap:24px;">${linksHtml}</div>`
    : ''

  const rightInner = `<span style="color:${data.textColor};font-size:0.85rem;opacity:0.9;white-space:nowrap;${fontCss(data.textFont, data.fontFamily)}">${data.rightText}</span>`
  const rightHtml = data.rightText
    ? (data.rightTextUrl
        ? `<a href="${data.rightTextUrl}" style="text-decoration:none;flex-shrink:0;">${rightInner}</a>`
        : `<div style="flex-shrink:0;">${rightInner}</div>`)
    : ''

  // Each item (logo/links/right text) picks its own column — left/center/right —
  // independently, instead of relying on a single row-level justify-content.
  const cols: Record<string, string[]> = { left: [], center: [], right: [] }
  const put = (zone: string, el: string) => { if (el && zone in cols) cols[zone].push(el) }
  put(data.logoAlign, logoHtml)
  put(data.linksAlign, linksWrap)
  put(data.rightTextAlign, rightHtml)

  // Left/right zones shrink to fit their content (so two items sharing a zone,
  // e.g. links + right text both set to "right", sit inline in that order
  // instead of each being squeezed into an equal-width column and wrapping).
  // The center zone absorbs the remaining space and centers within it.
  const zone = (items: string[], justify: string, grow: string) =>
    `<div data-ru4-zone="true" style="display:flex;flex-wrap:nowrap;align-items:${verticalAlign};justify-content:${justify};gap:16px;flex:${grow};min-width:0;">${items.join('')}</div>`

  return `<section data-component-title="Ru4-Footer" data-component-props="${encodeURIComponent(JSON.stringify(data))}" style="${fontCss(undefined, data.fontFamily)}">
<style>
  .ru4-footer-link:hover{text-decoration:underline;}
  @media(max-width:768px){
    [data-ru4-footer-row]{flex-direction:column;gap:16px!important;}
    [data-ru4-footer-row] [data-ru4-zone]{flex:1 1 auto!important;flex-wrap:wrap!important;justify-content:center!important;text-align:center;width:100%;}
  }
</style>
<footer style="box-sizing:border-box;background:${data.bgColor};min-height:${data.minHeight}px;padding:${data.paddingY}px ${data.paddingX}px;display:flex;align-items:center;">
  <div data-ru4-footer-row="true" style="width:100%;display:flex;flex-wrap:wrap;align-items:${verticalAlign};gap:24px;">
    ${zone(cols.left, 'flex-start', '0 0 auto')}
    ${zone(cols.center, 'center', '1 1 auto')}
    ${zone(cols.right, 'flex-end', '0 0 auto')}
  </div>
</footer>
</section>`
}

// ─── Ru5-Footer ──────────────────────────────────────────────────────────────
// Stacked, centered footer: logo row, then a link row, then a copyright line
// (and an optional social icons row) — each row independently alignable
// left/center/right, matching a minimal single-column footer layout.


export interface Ru5FooterLink {
  label: string
  url: string
}

export interface Ru5FooterSocial {
  href: string
}

export interface Ru5FooterData {
  fontFamily: string

  logoUrl: string
  logoAlt: string
  logoHref: string
  logoWidth: number
  logoHeight: number
  logoAlign: 'left' | 'center' | 'right'

  links: Ru5FooterLink[]
  linksAlign: 'left' | 'center' | 'right'
  linkColor: string
  linkFont: string

  showSocials: boolean
  socials: Ru5FooterSocial[]
  socialAlign: 'left' | 'center' | 'right'
  socialIconSize: number

  copyrightText: string
  copyrightAlign: 'left' | 'center' | 'right'
  copyrightColor: string
  copyrightFont: string

  bgColor: string
  gap: number
  paddingY: number
  paddingX: number
}

export const ru5FooterDefaults: Ru5FooterData = {
  fontFamily: '',

  logoUrl: '',
  logoAlt: 'Your Logo',
  logoHref: '/',
  logoWidth: 140,
  logoHeight: 44,
  logoAlign: 'center',

  links: [
    { label: 'Terms and Conditions', url: '/terms-and-conditions' },
    { label: 'Privacy Policy', url: '/privacy-policy' },
    { label: 'FAQs', url: '/faq' },
  ],
  linksAlign: 'center',
  linkColor: '#ffffff',
  linkFont: '',

  showSocials: false,
  socials: [],
  socialAlign: 'center',
  socialIconSize: 24,

  copyrightText: '© 2026 Your Company. All Rights Reserved.',
  copyrightAlign: 'center',
  copyrightColor: '#9ca3af',
  copyrightFont: '',

  bgColor: '#000000',
  gap: 24,
  paddingY: 48,
  paddingX: 32,
}

export const ru5FooterFields: FieldConfig[] = [
  { key: '_h_font', label: 'Font', type: 'header' },
  fontField('fontFamily', 'Font Family'),

  { key: '_h_logo', label: 'Logo', type: 'header' },
  { key: 'logoUrl',    label: 'Logo Image', type: 'image', noAspectRatio: true },
  { key: 'logoAlt',    label: 'Logo Alt Text', type: 'text', placeholder: 'Your Logo' },
  { key: 'logoHref',   label: 'Logo Link', type: 'url', placeholder: '/' },
  { key: 'logoWidth',  label: 'Logo Width',  type: 'number', unit: 'px', step: 4, placeholder: '140' },
  { key: 'logoHeight', label: 'Logo Height', type: 'number', unit: 'px', step: 4, placeholder: '44' },
  { key: 'logoAlign',  label: 'Logo Alignment', type: 'align' },

  { key: '_h_links', label: 'Links', type: 'header' },
  {
    key: 'links', label: 'Footer Links', type: 'list',
    listFields: [
      { key: 'label', label: 'Label', type: 'text' },
      { key: 'url',   label: 'URL',   type: 'url'  },
    ],
  },
  { key: 'linksAlign', label: 'Links Alignment', type: 'align' },
  { key: 'linkColor',  label: 'Link Colour', type: 'color' },
  fontField('linkFont', 'Link Font'),

  { key: '_h_socials', label: 'Social Icons', type: 'header' },
  { key: 'showSocials', label: 'Show Social Icons', type: 'toggle' },
  {
    key: 'socials', label: 'Social Links', type: 'list',
    listFields: [
      { key: 'href', label: 'URL', type: 'url', placeholder: 'Paste your social media URL' },
    ],
  },
  { key: 'socialAlign',    label: 'Social Icons Alignment', type: 'align', visibleIf: (d) => d.showSocials !== false },
  { key: 'socialIconSize', label: 'Social Icon Size', type: 'number', unit: 'px', step: 2, placeholder: '24', visibleIf: (d) => d.showSocials !== false },

  { key: '_h_copyright', label: 'Copyright', type: 'header' },
  { key: 'copyrightText',  label: 'Copyright Text', type: 'text', placeholder: '© 2026 Your Company. All Rights Reserved.' },
  { key: 'copyrightAlign', label: 'Copyright Alignment', type: 'align' },
  { key: 'copyrightColor', label: 'Copyright Colour', type: 'color' },
  fontField('copyrightFont', 'Copyright Font'),

  { key: '_h_style', label: 'Style', type: 'header' },
  { key: 'bgColor',   label: 'Background Colour', type: 'color' },
  { key: 'gap',       label: 'Row Gap',           type: 'number', unit: 'px', step: 4, placeholder: '24' },
  { key: 'paddingY',  label: 'Vertical Padding',   type: 'number', unit: 'px', step: 4, placeholder: '48' },
  { key: 'paddingX',  label: 'Horizontal Padding', type: 'number', unit: 'px', step: 4, placeholder: '32' },
]

export function renderRu5Footer(data: Ru5FooterData): string {
  const justifyMap: Record<string, string> = { left: 'flex-start', center: 'center', right: 'flex-end' }

  const logoInner = data.logoUrl
    ? `<img data-ru5-logo src="${productImageSrc(data.logoUrl)}" alt="${data.logoAlt ?? ''}" style="width:${data.logoWidth}px;height:${data.logoHeight}px;object-fit:contain;flex-shrink:0;max-width:100%;" />`
    : `<span style="color:#ffffff;font-size:1.15rem;font-weight:700;${fontCss(undefined, data.fontFamily)}">${data.logoAlt ?? ''}</span>`
  const logoHtml = data.logoHref
    ? `<a href="${data.logoHref}" style="display:inline-flex;align-items:center;text-decoration:none;">${logoInner}</a>`
    : `<div style="display:inline-flex;align-items:center;">${logoInner}</div>`
  const logoRow = `<div style="display:flex;justify-content:${justifyMap[data.logoAlign ?? 'center'] ?? 'center'};">${logoHtml}</div>`

  const linksHtml = (data.links ?? []).map((l) =>
    `<a href="${l.url}" class="ru5-footer-link" style="color:${data.linkColor};text-decoration:none;font-size:0.95rem;font-weight:500;white-space:nowrap;${fontCss(data.linkFont, data.fontFamily)}">${l.label}</a>`
  ).join('')
  const linksRow = linksHtml
    ? `<div data-ru5-links style="display:flex;flex-wrap:wrap;justify-content:${justifyMap[data.linksAlign ?? 'center'] ?? 'center'};align-items:center;gap:1.5rem;">${linksHtml}</div>`
    : ''

  const socialIcons = (data.socials ?? []).map((s) => socialIconHtml(s.href, data.socialIconSize ?? 24)).filter(Boolean)
  const socialsRow = data.showSocials !== false && socialIcons.length
    ? `<div style="display:flex;flex-wrap:wrap;justify-content:${justifyMap[data.socialAlign ?? 'center'] ?? 'center'};align-items:center;gap:12px;">${socialIcons.join('')}</div>`
    : ''

  const copyrightRow = data.copyrightText
    ? `<div data-ru5-copyright style="text-align:${data.copyrightAlign ?? 'center'};color:${data.copyrightColor};font-size:0.85rem;${fontCss(data.copyrightFont, data.fontFamily)}">${data.copyrightText}</div>`
    : ''

  return `<section data-component-title="Ru5-Footer" data-component-props="${encodeURIComponent(JSON.stringify(data))}" style="${fontCss(undefined, data.fontFamily)}">
<style>
  .ru5-footer-link:hover{text-decoration:underline;}
  @media(max-width:640px){
    [data-ru5-footer-inner]{gap:16px!important;}
    [data-ru5-links]{gap:1rem!important;}
    [data-ru5-links] a{font-size:0.85rem!important;}
    [data-ru5-copyright]{font-size:0.8rem!important;}
  }
  @media(max-width:420px){
    [data-ru5-footer-inner]{gap:12px!important;}
    [data-ru5-logo]{width:auto!important;max-width:70%!important;height:auto!important;}
    [data-ru5-links]{gap:0.65rem 1rem!important;justify-content:center!important;}
    [data-ru5-copyright]{text-align:center!important;font-size:0.75rem!important;}
  }
</style>
<footer style="box-sizing:border-box;background:${data.bgColor};padding:${data.paddingY}px min(${data.paddingX}px,6vw);">
  <div data-ru5-footer-inner style="width:100%;max-width:1280px;margin:0 auto;display:flex;flex-direction:column;gap:${data.gap ?? 24}px;">
    ${logoRow}
    ${linksRow}
    ${socialsRow}
    ${copyrightRow}
  </div>
</footer>
</section>`
}

// ─── Ru6-Footer ──────────────────────────────────────────────────────────────
// Two-band footer: a top row with a logo on the left and a single CTA button
// on the right, and a darker bottom row holding the copyright line.


export interface Ru6FooterData {
  fontFamily: string

  logoUrl: string
  logoAlt: string
  logoHref: string
  logoWidth: number
  logoHeight: number

  buttonText: string
  buttonUrl: string
  buttonNewTab: boolean
  buttonBgColor: string
  buttonTextColor: string
  buttonBorderRadius: number
  buttonFont: string

  copyrightText: string
  copyrightColor: string
  copyrightFont: string

  topBgColor: string
  bottomBgColor: string
  paddingX: number
  topPaddingY: number
  bottomPaddingY: number
}

export const ru6FooterDefaults: Ru6FooterData = {
  fontFamily: '',

  logoUrl: '',
  logoAlt: 'Your Logo',
  logoHref: '/',
  logoWidth: 160,
  logoHeight: 40,

  buttonText: 'Get in touch',
  buttonUrl: '/contactus',
  buttonNewTab: false,
  buttonBgColor: '#f2c14e',
  buttonTextColor: '#1b2430',
  buttonBorderRadius: 4,
  buttonFont: '',

  copyrightText: '© 2026 Your Company. All rights reserved.',
  copyrightColor: '#9ca3af',
  copyrightFont: '',

  topBgColor: '#1b2430',
  bottomBgColor: '#12161d',
  paddingX: 32,
  topPaddingY: 20,
  bottomPaddingY: 16,
}

export const ru6FooterFields: FieldConfig[] = [
  { key: '_h_font', label: 'Font', type: 'header' },
  fontField('fontFamily', 'Font Family'),

  { key: '_h_logo', label: 'Logo', type: 'header' },
  { key: 'logoUrl',    label: 'Logo Image', type: 'image', noAspectRatio: true },
  { key: 'logoAlt',    label: 'Logo Alt Text (shown if no image)', type: 'text', placeholder: 'Your Logo' },
  { key: 'logoHref',   label: 'Logo Link', type: 'url', placeholder: '/' },
  { key: 'logoWidth',  label: 'Logo Width',  type: 'number', unit: 'px', step: 4, placeholder: '160' },
  { key: 'logoHeight', label: 'Logo Height', type: 'number', unit: 'px', step: 4, placeholder: '40' },

  { key: '_h_button', label: 'Button', type: 'header' },
  { key: 'buttonText',   label: 'Button Text', type: 'text', placeholder: 'Get in touch' },
  { key: 'buttonUrl',    label: 'Button Link', type: 'url', placeholder: '/contactus' },
  { key: 'buttonNewTab', label: 'Open in New Tab', type: 'toggle', default: false },
  { key: 'buttonBgColor',      label: 'Button Background',      type: 'color' },
  { key: 'buttonTextColor',    label: 'Button Text Color',      type: 'color' },
  { key: 'buttonBorderRadius', label: 'Button Border Radius',   type: 'number', unit: 'px', step: 1, placeholder: '4' },
  fontField('buttonFont', 'Button Font'),

  { key: '_h_copyright', label: 'Copyright', type: 'header' },
  { key: 'copyrightText',  label: 'Copyright Text', type: 'text', placeholder: '© 2026 Your Company. All rights reserved.' },
  { key: 'copyrightColor', label: 'Copyright Color', type: 'color' },
  fontField('copyrightFont', 'Copyright Font'),

  { key: '_h_style', label: 'Style', type: 'header' },
  { key: 'topBgColor',     label: 'Top Row Background',           type: 'color' },
  { key: 'bottomBgColor',  label: 'Bottom Row Background',        type: 'color' },
  { key: 'paddingX',       label: 'Horizontal Padding',           type: 'number', unit: 'px', step: 4, placeholder: '32' },
  { key: 'topPaddingY',    label: 'Top Row Vertical Padding',     type: 'number', unit: 'px', step: 4, placeholder: '20' },
  { key: 'bottomPaddingY', label: 'Bottom Row Vertical Padding',  type: 'number', unit: 'px', step: 4, placeholder: '16' },
]

export function renderRu6Footer(data: Ru6FooterData): string {
  const logoInner = data.logoUrl
    ? `<img src="${productImageSrc(data.logoUrl)}" alt="${data.logoAlt ?? ''}" style="width:${data.logoWidth}px;height:${data.logoHeight}px;object-fit:contain;flex-shrink:0;max-width:100%;" />`
    : `<span style="color:#ffffff;font-size:1.1rem;font-weight:700;${fontCss(undefined, data.fontFamily)}">${data.logoAlt ?? ''}</span>`
  const logoHtml = data.logoHref
    ? `<a href="${data.logoHref}" style="display:inline-flex;align-items:center;text-decoration:none;">${logoInner}</a>`
    : `<div style="display:inline-flex;align-items:center;">${logoInner}</div>`

  const buttonHtml = data.buttonText
    ? `<a href="${data.buttonUrl}" style="display:inline-block;padding:0.75rem 1.75rem;border-radius:${data.buttonBorderRadius ?? 4}px;background:${data.buttonBgColor};color:${data.buttonTextColor};text-decoration:none;font-size:0.95rem;font-weight:600;white-space:nowrap;${fontCss(data.buttonFont, data.fontFamily)}"${data.buttonNewTab ? ' target="_blank" rel="noopener noreferrer"' : ''}>${data.buttonText}</a>`
    : ''

  return `<section data-component-title="Ru6-Footer" data-component-props="${encodeURIComponent(JSON.stringify(data))}" style="${fontCss(undefined, data.fontFamily)}">
<style>
  @media(max-width:640px){
    [data-ru6-footer-top]{flex-direction:column;align-items:flex-start!important;gap:16px!important;}
  }
</style>
<footer style="box-sizing:border-box;">
  <div data-ru6-footer-top style="background:${data.topBgColor};padding:${data.topPaddingY}px min(${data.paddingX}px,6vw);display:flex;align-items:center;justify-content:space-between;gap:24px;flex-wrap:wrap;">
    ${logoHtml}
    ${buttonHtml}
  </div>
  <div style="background:${data.bottomBgColor};padding:${data.bottomPaddingY}px min(${data.paddingX}px,6vw);">
    <p style="margin:0;font-size:0.875rem;color:${data.copyrightColor};${fontCss(data.copyrightFont, data.fontFamily)}">${data.copyrightText}</p>
  </div>
</footer>
</section>`
}

// ─── Ru7-Footer ──────────────────────────────────────────────────────────────


export interface Ru7FooterData {
  logoUrl: string
  logoAlt: string
  logoWidth: number
  logoHeight: number
  logoBoxBg: string
  logoBoxPadding: number
  logoBoxRadius: number
  contentAlign: 'left' | 'center' | 'right'
  addressText: string
  addressColor: string
  copyrightText: string
  copyrightAlign: 'left' | 'center' | 'right'
  copyrightColor: string
  bgColor: string
  paddingY: number
  paddingX: number
  gap: number
  fontFamily: string
  addressFont: string
  copyrightFont: string
}

export const ru7FooterDefaults: Ru7FooterData = {
  logoUrl: '',
  logoAlt: 'Logo',
  logoWidth: 130,
  logoHeight: 70,
  logoBoxBg: '#ffffff',
  logoBoxPadding: 16,
  logoBoxRadius: 0,
  contentAlign: 'left',
  addressText: '40 W. Gregson Avenue<br>Salt Lake City, Utah 84115',
  addressColor: '#e5e7eb',
  copyrightText: '© All Rights Reserved',
  copyrightAlign: 'center',
  copyrightColor: '#e5e7eb',
  bgColor: '#161b4d',
  paddingY: 48,
  paddingX: 32,
  gap: 24,
  fontFamily: '',
  addressFont: '',
  copyrightFont: '',
}

export const ru7FooterFields: FieldConfig[] = [
  { key: '_h_font', label: 'Font', type: 'header' },
  fontField('fontFamily', 'Font Family'),

  { key: '_h_logo', label: 'Logo', type: 'header' },
  { key: 'logoUrl', label: 'Logo Image', type: 'image', noAspectRatio: true },
  { key: 'logoAlt', label: 'Logo Alt Text', type: 'text' },
  { key: 'logoWidth', label: 'Logo Box Width', type: 'number', unit: 'px', step: 4, placeholder: '130' },
  { key: 'logoHeight', label: 'Logo Box Height', type: 'number', unit: 'px', step: 4, placeholder: '70' },
  { key: 'logoBoxBg', label: 'Logo Box Background', type: 'color' },
  { key: 'logoBoxPadding', label: 'Logo Box Padding', type: 'number', unit: 'px', step: 2, placeholder: '16' },
  { key: 'logoBoxRadius', label: 'Logo Box Border Radius', type: 'number', unit: 'px', step: 2, placeholder: '0' },
  { key: 'contentAlign', label: 'Logo & Address Align', type: 'select', options: ['left', 'center', 'right'], pairedContentKeys: ['addressText'] },

  { key: '_h_address', label: 'Address', type: 'header' },
  { key: 'addressText', label: 'Address Text', type: 'textarea' },
  { key: 'addressColor', label: 'Address Text Color', type: 'color' },
  fontField('addressFont', 'Address Font'),

  { key: '_h_copyright', label: 'Copyright', type: 'header' },
  { key: 'copyrightText', label: 'Copyright Text', type: 'textarea' },
  { key: 'copyrightAlign', label: 'Copyright Align', type: 'select', options: ['left', 'center', 'right'] },
  { key: 'copyrightColor', label: 'Copyright Color', type: 'color' },
  fontField('copyrightFont', 'Copyright Font'),

  { key: '_h_style', label: 'Style', type: 'header' },
  { key: 'bgColor', label: 'Background Color', type: 'color' },
  { key: 'paddingY', label: 'Vertical Padding', type: 'number', unit: 'px', step: 4, placeholder: '48' },
  { key: 'paddingX', label: 'Horizontal Padding', type: 'number', unit: 'px', step: 4, placeholder: '32' },
  { key: 'gap', label: 'Section Gap', type: 'number', unit: 'px', step: 4, placeholder: '24' },
]

export function renderRu7Footer(data: Ru7FooterData): string {
  // Generic "photo" placeholder icon (Heroicons v2 outline), shown until a
  // real logo is uploaded — fixed dark grey, not editor-configurable, since
  // an uploaded raster/vector logo itself can't be recolored through CSS
  // anyway once one is set.
  const placeholderIcon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#1f2937" stroke-width="1.5" style="width:60%;height:60%;">
        <path stroke-linecap="round" stroke-linejoin="round" d="M2.25 15.75l5.159-5.159a2.25 2.25 0 013.182 0l5.159 5.159m-1.5-1.5l1.409-1.409a2.25 2.25 0 013.182 0l2.909 2.909m-18 3.75h16.5a1.5 1.5 0 001.5-1.5V6a1.5 1.5 0 00-1.5-1.5H3.75A1.5 1.5 0 002.25 6v12a1.5 1.5 0 001.5 1.5zm10.5-11.25h.008v.008h-.008V8.25zm.375 0a.375.375 0 11-.75 0 .375.375 0 01.75 0z" />
      </svg>`
  const logoInner = data.logoUrl
    ? `<img src="${productImageSrc(data.logoUrl)}" alt="${data.logoAlt ?? ''}" style="width:100%;height:100%;object-fit:contain;display:block;" />`
    : placeholderIcon
  const logoBox = `<div data-ru7-logo-box style="display:inline-flex;align-items:center;justify-content:center;background:${data.logoBoxBg || '#ffffff'};padding:${data.logoBoxPadding ?? 16}px;border-radius:${data.logoBoxRadius ?? 0}px;overflow:hidden;box-sizing:border-box;width:${data.logoWidth}px;height:${data.logoHeight}px;max-width:100%;">${logoInner}</div>`
  const alignMap: Record<string, string> = { left: 'flex-start', center: 'center', right: 'flex-end' }
  const contentAlign = alignMap[data.contentAlign] || 'flex-start'

  return `<section data-component-title="Ru7-Footer" data-component-props="${encodeURIComponent(JSON.stringify(data))}" style="${fontCss(undefined, data.fontFamily)}">
<style>
  @media(max-width:420px){
    [data-ru7-logo-box]{width:${Math.round((data.logoWidth || 130) * 0.75)}px!important;height:${Math.round((data.logoHeight || 70) * 0.75)}px!important;}
  }
</style>
<footer data-ru7-footer="true" style="box-sizing:border-box;background:${data.bgColor || '#161b4d'};padding:${data.paddingY ?? 48}px min(${data.paddingX ?? 32}px,8vw);">
  <div style="width:100%;max-width:1280px;margin:0 auto;box-sizing:border-box;">
    <div style="display:flex;flex-direction:column;align-items:${contentAlign};gap:${data.gap ?? 24}px;">
      ${logoBox}
      <div data-field-key="addressText" style="color:${data.addressColor || '#e5e7eb'};font-size:0.95rem;line-height:1.6;text-align:${data.contentAlign || 'left'};${fontCss(data.addressFont, data.fontFamily)}">${data.addressText}</div>
    </div>
    <div style="border-top:1px solid rgba(255,255,255,0.15);margin-top:${data.gap ?? 24}px;padding-top:24px;text-align:${data.copyrightAlign || 'center'};">
      <p data-field-key="copyrightText" style="margin:0;font-size:0.85rem;color:${data.copyrightColor || '#e5e7eb'};${fontCss(data.copyrightFont, data.fontFamily)}">${data.copyrightText}</p>
    </div>
  </div>
</footer>
</section>`
}

// ─── Ru1-About ───────────────────────────────────────────────────────────────


export interface Ru1AboutData {
  sectionBgColor: string
  title: string
  titleColor: string
  titleAlign: string
  titleWeight: string
  description: string
  descriptionAlign: string
  ctaHref: string
  showCta: boolean
  ctaLabel: string
  ctaBgColor: string
  ctaAlign: string
  buttonAnimation: string
  image: string
  imageOpacity: number
  imageAspectRatio: string
  showStats: boolean
  statsBgColor: string
  statsIconColor: string
  stats: Array<{ value: string; label: string }>
  fontFamily: string
  titleFont: string
  descriptionFont: string
  buttonFont: string
  statValueFont: string
  statLabelFont: string
}

export const ru1AboutDefaults: Ru1AboutData = {
  sectionBgColor: '#f3f4f6',
  title: 'About Us',
  titleColor: '#111827',
  titleAlign: 'center',
  titleWeight: 'Semibold',
  description: 'Our achievement story stands as a powerful testament to teamwork and perseverance. United, we have faced challenges, celebrated victories, and woven a narrative of growth and success.',
  descriptionAlign: 'center',
  ctaHref: '#',
  showCta: true,
  ctaLabel: 'Contact Us',
  ctaBgColor: '#4f46e5',
  ctaAlign: 'center',
  buttonAnimation: 'Lift up',
  image: 'https://cdn.flyonui.com/fy-assets/blocks/marketing-ui/about/about-9.png',
  imageOpacity: 100,
  imageAspectRatio: 'Wide (16:9)',
  showStats: true,
  statsBgColor: '#ffffff',
  statsIconColor: '#7c3aed',
  stats: [
    { value: '20+', label: 'Years of Experience' },
    { value: '70+', label: 'Successful Projects' },
    { value: '500+', label: 'Customer Reviews' },
    { value: '25', label: 'Achieve Awards' },
  ],
  fontFamily: '',
  titleFont: '',
  descriptionFont: '',
  buttonFont: '',
  statValueFont: '',
  statLabelFont: '',
}

export const ru1AboutFields: FieldConfig[] = [
  { key: '_h_font', label: 'Font', type: 'header' },
  fontField('fontFamily', 'Font Family'),


  { key: '_h_style', label: 'Style', type: 'header' },
  { key: 'sectionBgColor',  label: 'Section Background',    type: 'color' },

  { key: '_h_content', label: 'Content', type: 'header' },
  { key: 'title',           label: 'Section Title',         type: 'text',   placeholder: 'e.g. About Us' },
  { key: 'titleColor',      label: 'Title Colour',          type: 'color' },
  { key: 'titleAlign',      label: 'Title Alignment',       type: 'select', options: ['left', 'center', 'right'] },
  { key: 'titleWeight',     label: 'Title Weight',          type: 'select', options: ['Normal', 'Medium', 'Semibold', 'Bold', 'Extrabold'] },
  fontField('titleFont', 'Title Font'),
  { key: 'description',     label: 'Description',           type: 'textarea',   placeholder: 'Short intro paragraph…' },
  { key: 'descriptionAlign',label: 'Description Alignment', type: 'select', options: ['left', 'center', 'right'] },
  fontField('descriptionFont', 'Description Font'),

  { key: '_h_button', label: 'Button', type: 'header' },
  { key: 'ctaHref',         label: 'Button URL',            type: 'url',    placeholder: 'https://...' },
  { key: 'ctaLabel',        label: 'Button Text',           type: 'text',   placeholder: 'e.g. Contact Us' },
  { key: 'showCta',         label: 'Show Button',           type: 'toggle' },
  { key: 'ctaBgColor',        label: 'Button Colour',       type: 'color' },
  { key: 'ctaAlign',          label: 'Button Alignment',    type: 'select', options: ['left', 'center', 'right'] },
  { key: 'buttonAnimation',   label: 'Button Hover Effect', type: 'select', options: ['None', 'Lift up', 'Grow bigger', 'Glow'] },
  fontField('buttonFont', 'Button Font'),

  { key: '_h_image', label: 'Image', type: 'header' },
  { key: 'image',             label: 'Cover Image',         type: 'image' },
  { key: 'imageOpacity',     label: 'Image Opacity (0 = invisible, 100 = fully visible)', type: 'number', placeholder: '100', unit: '%' },

  { key: '_h_stats', label: 'Stats', type: 'header' },
  { key: 'showStats',      label: 'Show Stats Cards',      type: 'toggle' },
  { key: 'statsBgColor',   label: 'Stats Card Background', type: 'color' },
  { key: 'statsIconColor', label: 'Stats Icon Colour',     type: 'color' },
  fontField('statValueFont', 'Stat Value Font'),
  fontField('statLabelFont', 'Stat Label Font'),
  {
    key: 'stats',
    label: 'Stats',
    type: 'list',
    listFields: [
      { key: 'value', label: 'Value', type: 'text', placeholder: 'e.g. 20+' },
      { key: 'label', label: 'Label', type: 'text', placeholder: 'e.g. Years of Experience' },
    ],
  },
]

const statIcons = [
  `<svg width="33" height="32" viewBox="0 0 33 32" fill="none" xmlns="http://www.w3.org/2000/svg"><path fill-rule="evenodd" clip-rule="evenodd" d="M16.3013 1.6001H20.6159C22.7164 1.60007 24.4097 1.60004 25.7414 1.77213C27.1239 1.95079 28.2879 2.33299 29.2126 3.22162C30.137 4.11026 30.5346 5.22912 30.7206 6.55798C30.8996 7.8379 30.8996 9.4653 30.8996 11.4843V20.5043C30.8996 22.5233 30.8996 24.1507 30.7206 25.4307C30.5346 26.7595 30.137 27.8783 29.2126 28.767C28.2879 29.6556 27.1239 30.0378 25.7414 30.2164C24.4097 30.3886 22.7164 30.3886 20.6159 30.3886H6.01758V11.4843C6.01755 9.4653 6.01753 7.8379 6.19656 6.55798C6.38244 5.22912 6.78011 4.11026 7.70465 3.22162C8.62919 2.33299 9.79329 1.95079 11.1758 1.77213C12.5075 1.60004 14.2007 1.60007 16.3013 1.6001Z" fill="var(--color-primary)" fill-opacity="0.2"/><path d="M4.48162 6.80371C5.02138 6.67016 5.67024 6.66745 6.16962 6.69236C6.04966 7.95368 6.04968 9.54289 6.0497 11.5003V30.3849C5.95382 30.3779 5.86482 30.3676 5.77944 30.3531C3.8803 30.026 2.38587 28.0716 2.13584 25.5878C2.09949 25.2268 2.09955 24.8159 2.09962 24.2127L2.09963 10.9668C2.09963 9.20932 2.88685 7.19828 4.48162 6.80371Z" fill="var(--color-primary)"/><path fill-rule="evenodd" clip-rule="evenodd" d="M12.2452 8.01881C12.2602 8.01881 12.2751 8.01883 12.29 8.01883H15.3019C15.3168 8.01883 15.3317 8.01881 15.3467 8.01881C15.6139 8.01871 15.9028 8.0186 16.1466 8.05011C16.4323 8.08702 16.7972 8.18196 17.1042 8.47715C17.4114 8.77231 17.5101 9.12306 17.5485 9.39762C17.5813 9.63199 17.5812 9.90964 17.5812 10.1664C17.5812 10.1809 17.5812 10.1952 17.5812 10.2095V11.9308C17.5812 11.9451 17.5812 11.9595 17.5812 11.9739C17.5812 12.2307 17.5813 12.5083 17.5485 12.7427C17.5101 13.0173 17.4114 13.368 17.1042 13.6632C16.7972 13.9584 16.4323 14.0533 16.1466 14.0902C15.9028 14.1217 15.6139 14.1216 15.3467 14.1215C15.3317 14.1215 15.3168 14.1215 15.3019 14.1215H12.29C12.2751 14.1215 12.2602 14.1215 12.2452 14.1215C11.978 14.1216 11.6891 14.1217 11.4453 14.0902C11.1596 14.0533 10.7947 13.9584 10.4876 13.6632C10.1805 13.368 10.0817 13.0173 10.0433 12.7427C10.0105 12.5083 10.0107 12.2307 10.0108 11.9739C10.0108 11.9595 10.0108 11.9451 10.0108 11.9308V10.2095C10.0108 10.1952 10.0108 10.1808 10.0108 10.1664C10.0107 9.90964 10.0105 9.63199 10.0433 9.39762C10.0817 9.12306 10.1805 8.77231 10.4876 8.47715C10.7947 8.18196 11.1596 8.08702 11.4453 8.05011C11.6891 8.0186 11.978 8.01871 12.2452 8.01881Z" fill="var(--color-primary)"/><path fill-rule="evenodd" clip-rule="evenodd" d="M21.5312 9.06403C21.5312 8.45253 22.0469 7.95679 22.6833 7.95679H25.7553C26.3914 7.95679 26.9073 8.45253 26.9073 9.06403C26.9073 9.67555 26.3914 10.1713 25.7553 10.1713H22.6833C22.0469 10.1713 21.5312 9.67555 21.5312 9.06403Z" fill="var(--color-primary)"/><path fill-rule="evenodd" clip-rule="evenodd" d="M21.5312 13.0418C21.5312 12.4303 22.0469 11.9346 22.6833 11.9346H25.7553C26.3914 11.9346 26.9073 12.4303 26.9073 13.0418C26.9073 13.6533 26.3914 14.1491 25.7553 14.1491H22.6833C22.0469 14.1491 21.5312 13.6533 21.5312 13.0418Z" fill="var(--color-primary)"/><path fill-rule="evenodd" clip-rule="evenodd" d="M10.0107 18.947C10.0107 18.3355 10.5265 17.8398 11.1627 17.8398H25.7548C26.391 17.8398 26.9068 18.3355 26.9068 18.947C26.9068 19.5586 26.391 20.0542 25.7548 20.0542H11.1627C10.5265 20.0542 10.0107 19.5586 10.0107 18.947Z" fill="var(--color-primary)"/><path fill-rule="evenodd" clip-rule="evenodd" d="M10.0107 23.376C10.0107 22.7645 10.5265 22.2688 11.1627 22.2688H25.7548C26.391 22.2688 26.9068 22.7645 26.9068 23.376C26.9068 23.9875 26.391 24.4834 25.7548 24.4834H11.1627C10.5265 24.4834 10.0107 23.9875 10.0107 23.376Z" fill="var(--color-primary)"/></svg>`,
  `<svg width="33" height="32" viewBox="0 0 33 32" fill="none" xmlns="http://www.w3.org/2000/svg"><g clip-path="url(#clip0_10399_304346)"><path d="M12.8113 1.15372e-06H20.1892C20.5026 -1.66422e-05 20.7906 -3.29867e-05 21.0324 0.0167549C21.2924 0.0347947 21.5781 0.0758928 21.8684 0.19827C22.4957 0.462627 22.9941 0.969686 23.254 1.6079C23.3413 1.8225 23.3864 2.03462 23.4114 2.23597C24.1495 2.24587 24.7229 2.28333 25.2343 2.42272C27.1272 2.93882 28.606 4.44328 29.1132 6.36936C29.3008 7.08179 29.3005 7.91253 29.3002 9.12995V22.0352C29.3002 24.0706 29.3002 25.7114 29.1296 27.0016C28.9527 28.3414 28.574 29.4694 27.6935 30.3653C26.8128 31.2611 25.7042 31.6464 24.3876 31.8266C23.1192 32 21.5068 32 19.5061 32H13.4942C11.4937 32 9.88113 32 8.61289 31.8266C7.29617 31.6464 6.18751 31.2611 5.30698 30.3653C4.42647 29.4694 4.04775 28.3414 3.87073 27.0016C3.70021 25.7114 3.70025 24.0706 3.70026 22.0352L3.70023 9.12997C3.69985 7.91253 3.69957 7.08179 3.88719 6.36938C4.39444 4.44328 5.87309 2.93882 7.76615 2.42272C8.27749 2.28331 8.85085 2.24587 9.58897 2.23595C9.61397 2.03461 9.65919 1.8225 9.74655 1.6079C10.0064 0.969686 10.5047 0.462627 11.132 0.19827C11.4224 0.0758928 11.7081 0.0347947 11.968 0.0167549C12.2098 -3.29867e-05 12.4978 -1.66424e-05 12.8113 1.15372e-06Z" fill="var(--color-primary)" fill-opacity="0.2"/><path fill-rule="evenodd" clip-rule="evenodd" d="M11.7752 2.45764C11.8122 2.37007 11.8808 2.30026 11.9669 2.26265C11.9776 2.25986 12.0192 2.25079 12.1169 2.24401C12.2749 2.23303 12.4868 2.23242 12.8426 2.23242H20.1569C20.5128 2.23242 20.7246 2.23303 20.8827 2.24401C20.9804 2.25079 21.0219 2.25986 21.0326 2.26265C21.1187 2.30026 21.1873 2.37007 21.2243 2.45764C21.227 2.46858 21.236 2.51085 21.2427 2.61033C21.2534 2.77108 21.2541 2.98669 21.2541 3.34871C21.2541 3.71073 21.2534 3.92634 21.2427 4.08709C21.236 4.18655 21.227 4.22882 21.2243 4.23978C21.1873 4.32735 21.1187 4.39714 21.0326 4.43477C21.0219 4.43754 20.9804 4.44663 20.8827 4.45341C20.7246 4.46439 20.5128 4.46498 20.1569 4.46498H12.8426C12.4868 4.46498 12.2749 4.46439 12.1169 4.45341C12.0192 4.44663 11.9776 4.43754 11.9669 4.43477C11.8808 4.39714 11.8122 4.32735 11.7752 4.23978C11.7725 4.22884 11.7636 4.18657 11.7569 4.08709C11.7461 3.92634 11.7455 3.71073 11.7455 3.34871C11.7455 2.98669 11.7461 2.77108 11.7569 2.61033C11.7636 2.51085 11.7725 2.46858 11.7752 2.45764ZM10.2256 14.5218C10.2256 13.85 10.7604 13.3021 11.4242 13.3021H21.5753C22.2392 13.3021 22.774 13.85 22.774 14.5218C22.774 15.1937 22.2392 15.7416 21.5753 15.7416H11.4242C10.7604 15.7416 10.2256 15.1937 10.2256 14.5218ZM10.2256 20.4339C10.2256 19.7621 10.7604 19.2142 11.4242 19.2142H21.5753C22.2392 19.2142 22.774 19.7621 22.774 20.4339C22.774 21.1058 22.2392 21.6538 21.5753 21.6538H11.4242C10.7604 21.6538 10.2256 21.1058 10.2256 20.4339Z" fill="var(--color-primary)"/></g><defs><clipPath id="clip0_10399_304346"><rect width="32" height="32" fill="white" transform="translate(0.5)"/></clipPath></defs></svg>`,
  `<svg width="33" height="32" viewBox="0 0 33 32" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M15.777 1.67693C16.2533 1.57449 16.7458 1.57449 17.2222 1.67693C18.2817 1.90485 18.9665 2.74077 19.5034 3.62363C20.0466 4.51691 20.6182 5.77322 21.3204 7.31653L21.354 7.39047C21.8278 8.43194 21.9406 8.62269 22.0806 8.74709C22.1351 8.79555 22.1942 8.83872 22.2567 8.87599C22.4175 8.97165 22.6326 9.02063 23.7626 9.15256L24.0393 9.18485C25.6289 9.37042 26.9233 9.5215 27.8889 9.74909C28.8418 9.97368 29.8001 10.339 30.3535 11.2077C30.6743 11.7112 30.8609 12.2895 30.8953 12.8867C30.9546 13.9171 30.3927 14.7797 29.7529 15.5254C29.1046 16.2811 28.1455 17.1694 26.9678 18.2604L26.9114 18.3126C26.0318 19.1275 25.8786 19.3041 25.8046 19.4838C25.7674 19.5735 25.7418 19.6676 25.7281 19.7638C25.7006 19.9563 25.7425 20.187 26.0849 21.3403L26.1554 21.5779C26.7015 23.4177 27.1446 24.9095 27.3318 26.0607C27.5162 27.1945 27.5286 28.4012 26.7162 29.3081C26.511 29.5374 26.2762 29.7382 26.0183 29.9052C24.9982 30.5655 23.8175 30.3583 22.7361 29.9918C21.6383 29.6195 20.2478 28.938 18.5329 28.0979L18.0074 27.8404C16.9332 27.314 16.7183 27.2383 16.5186 27.2367L16.4918 27.2369C16.2921 27.2399 16.0778 27.3175 15.0077 27.8524L14.5348 28.0889C12.8028 28.955 11.399 29.6567 10.2908 30.0417C9.20024 30.4206 8.00708 30.6382 6.97612 29.9683C6.73189 29.8095 6.5085 29.6206 6.31124 29.4055C5.4785 28.4982 5.48604 27.2772 5.669 26.1303C5.85492 24.9649 6.29999 23.4518 6.84917 21.5847L6.9213 21.3395C7.26031 20.1868 7.30159 19.9564 7.2737 19.7641C7.25984 19.6686 7.23421 19.5751 7.19741 19.486C7.1233 19.3067 6.97037 19.1302 6.0918 18.3164L6.03546 18.2641C4.85594 17.1715 3.89552 16.2819 3.24637 15.5251C2.60575 14.7783 2.04337 13.9142 2.10412 12.8823C2.13908 12.2881 2.32471 11.7128 2.64325 11.2114C3.1965 10.3407 4.15586 9.97445 5.1101 9.74941C6.07703 9.52136 7.37335 9.37005 8.96543 9.18421L9.23652 9.15256C10.3666 9.02063 10.5816 8.97165 10.7424 8.87599C10.805 8.83872 10.864 8.79555 10.9186 8.74709C11.0586 8.62269 11.1713 8.43194 11.6451 7.39047L11.6787 7.31666C12.3809 5.77328 12.9525 4.51693 13.4957 3.62363C14.0327 2.74077 14.7174 1.90485 15.777 1.67693Z" fill="var(--color-primary)" fill-opacity="0.2"/></svg>`,
  `<svg width="32" height="32" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg"><path fill-rule="evenodd" clip-rule="evenodd" d="M27.281 19.6648C27.281 25.5919 22.4545 30.3968 16.5004 30.3968C10.5464 30.3968 5.71973 25.5919 5.71973 19.6648C5.71973 13.7377 10.5464 8.93286 16.5004 8.93286C22.4545 8.93286 27.281 13.7377 27.281 19.6648Z" fill="var(--color-primary)" fill-opacity="0.2"/><path d="M18.4258 7.43527C21.1365 7.85461 23.5578 9.14535 25.3915 11.0108C25.4296 10.9537 25.4687 10.895 25.509 10.8344L29.9243 4.20274C30.6866 3.05788 31.0677 2.48546 30.8298 2.04424C30.5919 1.60303 29.9019 1.60303 28.5223 1.60303H25.8261C24.0082 1.60303 23.0992 1.60303 22.3397 2.02085C21.5802 2.43868 21.0965 3.20482 20.1291 4.73709L18.4258 7.43527Z" fill="var(--color-primary)"/><path d="M7.62681 10.992C9.46465 9.13024 11.8892 7.84429 14.6024 7.43093L11.9124 3.17007C11.2968 2.19487 10.2209 1.60303 9.0639 1.60303H2.94211C2.27136 1.60303 1.87047 2.34632 2.24102 2.90288L7.5218 10.8344C7.55772 10.8884 7.5927 10.9409 7.62681 10.992Z" fill="var(--color-primary)"/><path d="M16.5004 15.0288C16.2816 15.0288 16.1489 15.323 15.8836 15.9115L15.7868 16.126C15.4037 16.9757 15.2121 17.4005 14.8529 17.6631C14.4937 17.9257 14.0291 17.9804 13.1 18.0898L12.8713 18.1169C12.248 18.1901 11.9364 18.2269 11.869 18.4306C11.8016 18.6345 12.0304 18.8482 12.4879 19.2759L12.5667 19.3495C13.3016 20.0364 13.6691 20.3799 13.7949 20.8375C13.9208 21.2951 13.7803 21.777 13.4993 22.7409L13.3798 23.1509C13.1939 23.7885 13.101 24.1073 13.2717 24.2482C13.4425 24.389 13.7399 24.2389 14.3347 23.9389L14.9876 23.6095C15.7299 23.2351 16.101 23.0479 16.5012 23.0463C16.9013 23.0447 17.2741 23.2289 18.0194 23.5973L18.6711 23.9196C19.2644 24.2129 19.561 24.3596 19.7305 24.2181C19.8999 24.0769 19.8068 23.7604 19.6207 23.1276L19.5081 22.7449C19.2239 21.7793 19.0818 21.2964 19.2074 20.8375C19.333 20.3786 19.7015 20.0343 20.4383 19.3455L20.5129 19.2759C20.9705 18.8482 21.1991 18.6345 21.1317 18.4306C21.0644 18.2269 20.7527 18.1901 20.1295 18.1169L19.9009 18.0898C18.9717 17.9804 18.5071 17.9257 18.1479 17.6631C17.7887 17.4005 17.5972 16.9757 17.214 16.126L17.1172 15.9115C16.8519 15.323 16.7193 15.0288 16.5004 15.0288Z" fill="var(--color-primary)"/></svg>`,
]

export function renderRu1About(data: Ru1AboutData): string {
  const imgSrc = productImageSrc(data.image)
  const ratio = data.imageAspectRatio ?? 'Wide (16:9)'
  const aspectMap: Record<string, string> = {
    'Auto':            '',
    'Wide (16:9)':     'aspect-ratio:16/9',
    'Standard (4:3)':  'aspect-ratio:4/3',
    'Square (1:1)':    'aspect-ratio:1/1',
    'Tall (3:4)':      'aspect-ratio:3/4',
    'Cinematic (21:9)':'aspect-ratio:21/9',
  }
  const aspectStyle = aspectMap[ratio] ?? 'aspect-ratio:16/9'
  const autoRatioAttr = (ratio === 'Auto' && imgSrc)
    ? ` onload="this.parentElement.style.aspectRatio=this.naturalWidth+'/'+this.naturalHeight"`
    : ''
  const imgOpacity = Math.min(100, Math.max(0, data.imageOpacity ?? 100)) / 100
  const weightMap: Record<string, string> = { Normal: '400', Medium: '500', Semibold: '600', Bold: '700', Extrabold: '800' }
  const fontWeight = weightMap[data.titleWeight] ?? '600'
  const alignMap: Record<string, string> = { left: 'flex-start', center: 'center', right: 'flex-end' }
  const ctaJustify = alignMap[data.ctaAlign] ?? 'center'
  const animMap: Record<string, { extra: string; over: string; out: string }> = {
    'None':        { extra: '', over: '', out: '' },
    'Lift up':     { extra: 'transition:transform 0.2s ease,box-shadow 0.2s ease;', over: "this.style.transform='translateY(-4px)';this.style.boxShadow='0 8px 20px rgba(0,0,0,0.18)'", out: "this.style.transform='translateY(0)';this.style.boxShadow='none'" },
    'Grow bigger': { extra: 'transition:transform 0.2s ease;', over: "this.style.transform='scale(1.07)'", out: "this.style.transform='scale(1)'" },
    'Glow':        { extra: 'transition:box-shadow 0.2s ease;', over: `this.style.boxShadow='0 0 20px 5px color-mix(in srgb, ${data.ctaBgColor} 60%, transparent)'`, out: "this.style.boxShadow='none'" },
  }
  const anim = animMap[data.buttonAnimation] ?? animMap['None']
  const hoverAttrs = anim.over ? ` onmouseover="${anim.over}" onmouseout="${anim.out}"` : ''
  const btnStyle = `display:inline-block;border-radius:6px;padding:0.625rem 1.25rem;font-size:0.875rem;font-weight:600;color:#fff;background:${data.ctaBgColor};border:none;cursor:pointer;text-decoration:none;${anim.extra}${fontCss(data.buttonFont, data.fontFamily)}`

  const iconColor = data.statsIconColor ?? '#7c3aed'
  const coloredIcons = statIcons.map(svg => svg.replace(/var\(--color-primary\)/g, iconColor))

  const statsHtml = (data.stats ?? []).map((stat, i) => {
    const icon = coloredIcons[i % coloredIcons.length]
    return `<div style="display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1rem;">
              ${icon}
              <div style="text-align:center;">
                <div style="font-size:1.875rem;font-weight:600;color:${iconColor};${fontCss(data.statValueFont, data.fontFamily)}">${stat.value}</div>
                <p style="color:#6b7280;margin:0.25rem 0 0;${fontCss(data.statLabelFont, data.fontFamily)}">${stat.label}</p>
              </div>
            </div>`
  }).join('\n            ')

  return `<section data-component-title="Ru1-About" data-component-props="${encodeURIComponent(JSON.stringify(data))}" style="background:${data.sectionBgColor};padding:4rem 0;${fontCss(undefined, data.fontFamily)}">
<style>
  @media(max-width:768px){
    [data-ru1about-imgwrap]{margin-bottom:0!important;}
    [data-ru1about-stats]{position:static!important;transform:none!important;bottom:auto!important;left:auto!important;margin-top:1.5rem!important;grid-template-columns:repeat(2,1fr)!important;white-space:normal!important;gap:1.5rem!important;padding:1.5rem!important;}
  }
</style>
  <div style="margin:0 auto;max-width:80rem;padding:0 2rem;">
    <div style="display:flex;flex-direction:column;gap:4rem;">
      <div style="display:flex;flex-direction:column;gap:1rem;">
        <h2 style="font-size:2.25rem;font-weight:${fontWeight};text-align:${data.titleAlign};color:${data.titleColor};margin:0 0 1rem;${fontCss(data.titleFont, data.fontFamily)}">${data.title}</h2>
        <p style="font-size:1.125rem;line-height:1.75;text-align:${data.descriptionAlign};color:#4b5563;margin:0 0 1.5rem;${fontCss(data.descriptionFont, data.fontFamily)}">${data.description}</p>
        ${data.showCta !== false ? `<div style='display:flex;justify-content:${ctaJustify};'>
          <a href='${data.ctaHref}' style='${btnStyle}'${hoverAttrs}>${data.ctaLabel ?? 'Contact Us'}</a>
        </div>` : ''}
      </div>
      <div data-ru1about-imgwrap="true" style="position:relative;width:100%;${aspectStyle};border-radius:0.75rem;${data.showStats !== false ? 'margin-bottom:6rem;' : ''}">
        <img src="${imgSrc}"${autoRatioAttr} style="width:100%;height:100%;object-fit:cover;border-radius:0.75rem;display:block;opacity:${imgOpacity};" />
        ${data.showStats !== false ? `<div data-ru1about-stats="true" style="position:absolute;bottom:-4rem;left:50%;transform:translateX(-50%);background:${data.statsBgColor};border:1px solid #e5e7eb;border-radius:0.75rem;display:grid;grid-template-columns:repeat(4,1fr);gap:2.5rem;padding:2rem 2.5rem;white-space:nowrap;">
            ${statsHtml}
        </div>` : ''}
      </div>
    </div>
  </div>
</section>`
}

// ─── Ru2-About ───────────────────────────────────────────────────────────────


export interface Ru2AboutTeamMember {
  imageUrl: string
  name: string
  role: string
}

export interface Ru2AboutValueItem {
  icon: string
  imageUrl: string
  title: string
  description: string
}

export interface Ru2AboutStatItem {
  value: string
  label: string
}

export interface Ru2AboutData {
  bgColor: string
  eyebrow: string
  eyebrowColor: string
  title: string
  titleColor: string
  titleFontSize: number
  titleFontWeight: string
  description: string
  descriptionColor: string
  stats: Ru2AboutStatItem[]
  statValueColor: string
  statLabelColor: string
  statCardBgColor: string
  showCta: boolean
  ctaLabel: string
  ctaHref: string
  ctaBgColor: string
  ctaTextColor: string
  imageSrc: string
  imageTag: string
  imageTagBgColor: string
  imageTagTextColor: string
  showHero: boolean
  showValues: boolean
  valuesBgColor: string
  valueTitleColor: string
  valueDescColor: string
  values: Ru2AboutValueItem[]
  showTeam: boolean
  teamBgColor: string
  teamEyebrow: string
  teamEyebrowColor: string
  teamTitle: string
  teamTitleColor: string
  teamMembers: Ru2AboutTeamMember[]
  paddingY: number
  paddingX: number
  fontFamily: string
  eyebrowFont: string
  titleFont: string
  descriptionFont: string
  statValueFont: string
  statLabelFont: string
  buttonFont: string
  valueTitleFont: string
  valueDescFont: string
  imageTagFont: string
  teamEyebrowFont: string
  teamTitleFont: string
  teamNameFont: string
  teamRoleFont: string
}

export const ru2AboutDefaults: Ru2AboutData = {
  bgColor: '#ffffff',
  eyebrow: 'Our Story',
  eyebrowColor: '#6366f1',
  title: 'Built by a Team That Gets It',
  titleColor: '#111827',
  titleFontSize: 40,
  titleFontWeight: '900',
  description: 'We started with one simple belief — branded gear should be easy to get, look great, and arrive fast. Today we power hundreds of company stores across the country.',
  descriptionColor: '#6b7280',
  stats: [
    { value: '500+', label: 'Products Available' },
    { value: '12K+', label: 'Teams Served' },
    { value: '48h', label: 'Avg Delivery' },
    { value: '98%', label: 'Satisfaction Rate' },
  ],
  statValueColor: '#111827',
  statLabelColor: '#9ca3af',
  statCardBgColor: '#f9fafb',
  showCta: true,
  ctaLabel: 'Learn More About Us',
  ctaHref: '/aboutus',
  ctaBgColor: '#111827',
  ctaTextColor: '#ffffff',
  imageSrc: '',
  imageTag: 'Since 2018',
  imageTagBgColor: '#f59e0b',
  imageTagTextColor: '#000000',
  showHero: true,
  showValues: true,
  valuesBgColor: '#111827',
  valueTitleColor: '#ffffff',
  valueDescColor: '#6b7280',
  values: [
    { icon: '⚡', imageUrl: '', title: 'Speed First', description: 'We built our entire operation around getting gear to your team as fast as possible — without compromising quality.' },
    { icon: '🎯', imageUrl: '', title: 'Brand Precision', description: 'Every logo, color, and stitch is reviewed before it ships. Your brand deserves to look exactly right.' },
    { icon: '🤝', imageUrl: '', title: 'Team First', description: 'We work alongside HR and operations teams to make the onboarding experience seamless for everyone.' },
  ],
  showTeam: true,
  teamBgColor: '#f9fafb',
  teamEyebrow: 'The People Behind It',
  teamEyebrowColor: '#6366f1',
  teamTitle: 'Meet the Team',
  teamTitleColor: '#111827',
  teamMembers: [
    { imageUrl: '', name: 'Alex Johnson', role: 'Founder & CEO' },
    { imageUrl: '', name: 'Sarah Kim', role: 'Head of Design' },
    { imageUrl: '', name: 'Marcus Lee', role: 'Operations Lead' },
    { imageUrl: '', name: 'Priya Patel', role: 'Customer Success' },
  ],
  paddingY: 64,
  paddingX: 48,
  fontFamily: '',
  eyebrowFont: '',
  titleFont: '',
  descriptionFont: '',
  statValueFont: '',
  statLabelFont: '',
  buttonFont: '',
  valueTitleFont: '',
  valueDescFont: '',
  imageTagFont: '',
  teamEyebrowFont: '',
  teamTitleFont: '',
  teamNameFont: '',
  teamRoleFont: '',
}

export const ru2AboutFields: FieldConfig[] = [
  { key: '_h_font', label: 'Font', type: 'header' },
  fontField('fontFamily', 'Font Family'),

  { key: '_h_visibility', label: 'Sections', type: 'header' },
  { key: 'showHero', label: 'Show Hero', type: 'toggle' },
  { key: 'showValues', label: 'Show Values Strip', type: 'toggle' },
  { key: 'showTeam', label: 'Show Team Section', type: 'toggle' },

  { key: '_h_section', label: 'Section', type: 'header' },
  { key: 'bgColor', label: 'Background Colour', type: 'color' },
  { key: 'paddingY', label: 'Vertical Padding (px)', type: 'number', placeholder: '64' },
  { key: 'paddingX', label: 'Horizontal Padding (px)', type: 'number', placeholder: '48' },

  { key: '_h_hero', label: 'Hero', type: 'header' },
  { key: 'eyebrow', label: 'Eyebrow Text', type: 'text', placeholder: 'e.g. Our Story' },
  { key: 'eyebrowColor', label: 'Eyebrow Colour', type: 'color' },
  fontField('eyebrowFont', 'Eyebrow Font'),
  { key: 'title', label: 'Title', type: 'text', placeholder: 'e.g. Built by a Team That Gets It' },
  { key: 'titleColor', label: 'Title Colour', type: 'color' },
  { key: 'titleFontSize', label: 'Title Size (px)', type: 'number', placeholder: '40' },
  { key: 'titleFontWeight', label: 'Title Weight', type: 'select', options: ['400', '500', '600', '700', '800', '900'] },
  fontField('titleFont', 'Title Font'),
  { key: 'description', label: 'Description', type: 'textarea', placeholder: 'Short intro paragraph' },
  { key: 'descriptionColor', label: 'Description Colour', type: 'color' },
  fontField('descriptionFont', 'Description Font'),
  { key: 'imageSrc', label: 'Image', type: 'image' },
  { key: 'imageTag', label: 'Image Tag Text', type: 'text', placeholder: 'e.g. Since 2018' },
  { key: 'imageTagBgColor', label: 'Image Tag Background', type: 'color' },
  { key: 'imageTagTextColor', label: 'Image Tag Text Colour', type: 'color' },
  fontField('imageTagFont', 'Image Tag Font'),

  { key: '_h_stats', label: 'Stats', type: 'header' },
  { key: 'statCardBgColor', label: 'Stat Card Background', type: 'color' },
  { key: 'statValueColor', label: 'Stat Value Colour', type: 'color' },
  { key: 'statLabelColor', label: 'Stat Label Colour', type: 'color' },
  fontField('statValueFont', 'Stat Value Font'),
  fontField('statLabelFont', 'Stat Label Font'),
  {
    key: 'stats', label: 'Stats', type: 'list',
    listFields: [
      { key: 'value', label: 'Value', type: 'text', placeholder: 'e.g. 500+' },
      { key: 'label', label: 'Label', type: 'text', placeholder: 'e.g. Products Available' },
    ],
  },

  { key: '_h_cta', label: 'CTA Button', type: 'header' },
  { key: 'showCta', label: 'Show CTA Button', type: 'toggle' },
  { key: 'ctaLabel', label: 'Button Label', type: 'text', placeholder: 'e.g. Learn More' },
  { key: 'ctaHref', label: 'Button URL', type: 'url', placeholder: '/aboutus' },
  { key: 'ctaBgColor', label: 'Button Background', type: 'color' },
  { key: 'ctaTextColor', label: 'Button Text Colour', type: 'color' },
  fontField('buttonFont', 'Button Font'),

  { key: '_h_values', label: 'Values Strip', type: 'header' },
  { key: 'valuesBgColor', label: 'Values Background', type: 'color' },
  { key: 'valueTitleColor', label: 'Value Title Colour', type: 'color' },
  { key: 'valueDescColor', label: 'Value Description Colour', type: 'color' },
  fontField('valueTitleFont', 'Value Title Font'),
  fontField('valueDescFont', 'Value Description Font'),
  {
    key: 'values', label: 'Values', type: 'list',
    listFields: [
      { key: 'icon', label: 'Icon (emoji)', type: 'text', placeholder: 'e.g. ⚡' },
      { key: 'imageUrl', label: 'Icon Image URL (overrides emoji)', type: 'image' },
      { key: 'title', label: 'Title', type: 'text', placeholder: 'e.g. Speed First' },
      { key: 'description', label: 'Description', type: 'textarea', placeholder: 'Short description' },
    ],
  },

  { key: '_h_team', label: 'Team Section', type: 'header' },
  { key: 'teamBgColor', label: 'Team Background', type: 'color' },
  { key: 'teamEyebrow', label: 'Team Eyebrow', type: 'text', placeholder: 'e.g. The People Behind It' },
  { key: 'teamEyebrowColor', label: 'Team Eyebrow Colour', type: 'color' },
  fontField('teamEyebrowFont', 'Team Eyebrow Font'),
  { key: 'teamTitle', label: 'Team Title', type: 'text', placeholder: 'e.g. Meet the Team' },
  { key: 'teamTitleColor', label: 'Team Title Colour', type: 'color' },
  fontField('teamTitleFont', 'Team Title Font'),
  fontField('teamNameFont', 'Team Member Name Font'),
  fontField('teamRoleFont', 'Team Member Role Font'),
  {
    key: 'teamMembers', label: 'Team Members', type: 'list',
    listFields: [
      { key: 'imageUrl', label: 'Photo URL', type: 'image' },
      { key: 'name', label: 'Name', type: 'text', placeholder: 'e.g. Alex Johnson' },
      { key: 'role', label: 'Role', type: 'text', placeholder: 'e.g. Founder & CEO' },
    ],
  },
]

export function renderRu2About(data: Ru2AboutData): string {
  const statsHtml = (data.stats ?? []).map(stat => `
    <div style="padding:20px;background:${data.statCardBgColor};border-radius:12px;border:1px solid #e5e7eb;">
      <div style="font-size:32px;font-weight:900;color:${data.statValueColor};letter-spacing:-1px;margin-bottom:4px;${fontCss(data.statValueFont, data.fontFamily)}">${stat.value}</div>
      <div style="font-size:12px;color:${data.statLabelColor};font-weight:500;${fontCss(data.statLabelFont, data.fontFamily)}">${stat.label}</div>
    </div>`).join('')

  const valuesHtml = (data.values ?? []).map(v => {
    const iconHtml = v.imageUrl
      ? `<img src="${v.imageUrl}" alt="${v.title}" style="width:40px;height:40px;object-fit:contain;margin-bottom:12px;display:block;"/>`
      : `<div style="font-size:28px;margin-bottom:12px;">${v.icon}</div>`
    return `
    <div>
      ${iconHtml}
      <div style="font-size:16px;font-weight:700;color:${data.valueTitleColor};margin-bottom:8px;${fontCss(data.valueTitleFont, data.fontFamily)}">${v.title}</div>
      <div style="font-size:13px;color:${data.valueDescColor};line-height:1.7;${fontCss(data.valueDescFont, data.fontFamily)}">${v.description}</div>
    </div>`
  }).join('')

  const teamHtml = (data.teamMembers ?? []).map(m => {
    const imgHtml = m.imageUrl
      ? `<img src="${m.imageUrl}" alt="${m.name}" style="width:100%;height:100%;object-fit:cover;display:block;"/>`
      : `<div style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;font-size:48px;background:#e5e7eb;">👤</div>`
    return `<div style="background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e5e7eb;">
      <div style="height:180px;overflow:hidden;">${imgHtml}</div>
      <div style="padding:16px;">
        <div style="font-size:15px;font-weight:700;color:#111827;margin-bottom:3px;${fontCss(data.teamNameFont, data.fontFamily)}">${m.name}</div>
        <div style="font-size:12px;color:${data.teamEyebrowColor};font-weight:600;${fontCss(data.teamRoleFont, data.fontFamily)}">${m.role}</div>
      </div>
    </div>`
  }).join('')

  const imageHtml = data.imageSrc
    ? `<img src="${data.imageSrc}" alt="${data.title}" style="width:100%;height:100%;object-fit:cover;display:block;border-radius:0;"/>`
    : `<div style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;color:#9ca3af;font-size:13px;background:#e5e7eb;">Add an image</div>`

  const heroSection = `<div data-ru2about-hero="true" style="display:grid;grid-template-columns:1fr 1fr;min-height:480px;">
    <div data-ru2about-heroimg="true" style="position:relative;overflow:hidden;">
      ${imageHtml}
      ${data.imageTag ? `<div style="position:absolute;bottom:24px;left:24px;background:${data.imageTagBgColor};color:${data.imageTagTextColor};font-size:11px;font-weight:700;padding:4px 12px;border-radius:4px;letter-spacing:0.1em;text-transform:uppercase;${fontCss(data.imageTagFont, data.fontFamily)}">${data.imageTag}</div>` : ''}
    </div>
    <div data-ru2about-pad="true" style="padding:${data.paddingY}px ${data.paddingX}px;display:flex;flex-direction:column;justify-content:center;background:${data.bgColor};">
      <div style="font-size:11px;font-weight:700;color:${data.eyebrowColor};letter-spacing:0.18em;text-transform:uppercase;margin-bottom:16px;${fontCss(data.eyebrowFont, data.fontFamily)}">${data.eyebrow}</div>
      <h2 style="font-size:${data.titleFontSize}px;font-weight:${data.titleFontWeight};color:${data.titleColor};line-height:1.1;letter-spacing:-1px;margin:0 0 20px;${fontCss(data.titleFont, data.fontFamily)}">${data.title}</h2>
      <p style="font-size:15px;color:${data.descriptionColor};line-height:1.8;margin:0 0 32px;${fontCss(data.descriptionFont, data.fontFamily)}">${data.description}</p>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-bottom:32px;">${statsHtml}</div>
      ${data.showCta !== false ? `<div><a href="${data.ctaHref}" style="display:inline-block;background:${data.ctaBgColor};color:${data.ctaTextColor};padding:14px 32px;border-radius:8px;font-size:14px;font-weight:700;text-decoration:none;${fontCss(data.buttonFont, data.fontFamily)}">${data.ctaLabel}</a></div>` : ''}
    </div>
  </div>`

  const valuesSection = data.showValues !== false ? `<div data-ru2about-values="true" data-ru2about-pad="true" style="background:${data.valuesBgColor};padding:${data.paddingY}px ${data.paddingX}px;display:grid;grid-template-columns:repeat(${Math.min(data.values?.length ?? 3, 4)},1fr);gap:32px;">${valuesHtml}</div>` : ''

  const teamSection = data.showTeam !== false ? `<div data-ru2about-pad="true" style="background:${data.teamBgColor};padding:${data.paddingY}px ${data.paddingX}px;">
    <div style="text-align:center;margin-bottom:40px;">
      <div style="font-size:11px;font-weight:700;color:${data.teamEyebrowColor};letter-spacing:0.18em;text-transform:uppercase;margin-bottom:12px;${fontCss(data.teamEyebrowFont, data.fontFamily)}">${data.teamEyebrow}</div>
      <div style="font-size:32px;font-weight:800;color:${data.teamTitleColor};letter-spacing:-0.5px;${fontCss(data.teamTitleFont, data.fontFamily)}">${data.teamTitle}</div>
    </div>
    <div data-ru2about-team="true" style="display:grid;grid-template-columns:repeat(${Math.min(data.teamMembers?.length ?? 4, 4)},1fr);gap:20px;">${teamHtml}</div>
  </div>` : ''

  const heroHtml = data.showHero !== false ? heroSection : ''

  return `<section data-component-title="Ru2-About" data-component-props="${encodeURIComponent(JSON.stringify(data))}" style="overflow:hidden;${fontCss(undefined, data.fontFamily)}">
<style>
  @media(max-width:860px){
    [data-ru2about-hero]{grid-template-columns:1fr!important;min-height:0!important;}
    [data-ru2about-heroimg]{height:300px!important;}
    [data-ru2about-values]{grid-template-columns:repeat(2,1fr)!important;}
    [data-ru2about-team]{grid-template-columns:repeat(2,1fr)!important;}
  }
  @media(max-width:560px){
    [data-ru2about-values]{grid-template-columns:1fr!important;}
    [data-ru2about-pad]{padding-left:24px!important;padding-right:24px!important;}
  }
</style>
  ${heroHtml}
  ${valuesSection}
  ${teamSection}
</section>`
}

// ─── Ru3-About + Banner ─────────────────────────────────────────────────────
// Three independently toggleable pieces:
//  - Breadcrumbs: the breadcrumb nav + a plain page-title heading, bundled
//    together as one unit. Always renders near the top, unaffected by Banner.
//  - Banner: a promotional image+heading card with two layouts —
//    "Inline Card" (default) sits in the body, right after the About Text
//    paragraph, forming a two-column row with it; "Top Hero" detaches from
//    that row and becomes a full-width colored/image hero bar above
//    Breadcrumbs instead.
//  - About Text: the paragraph body. Renders full width alone whenever
//    Banner isn't an Inline Card (hidden, or set to Top Hero); shares a
//    two-column row with the Banner card otherwise.


export interface Ru3AboutBannerData {
  fontFamily: string

  // Breadcrumbs (bundled with a plain page-title heading) — independent
  showBreadcrumb: boolean
  breadcrumbHomeHref: string
  breadcrumbLabel: string
  breadcrumbColor: string
  pageTitle: string
  pageTitleColor: string
  pageTitleAlign: string
  pageTitleFont: string

  // Banner (promotional card) — independent, two layouts
  showBanner: boolean
  bannerLayout: string
  // Top Hero style
  bannerTitle: string
  bannerTitleFont: string
  bannerBgColor: string
  bannerImage: string
  bannerTitleColor: string
  bannerTitleAlign: string
  bannerHeight: number
  // Inline Card style
  cardImage: string
  cardImageBgColor: string
  cardImageAspectRatio: string
  cardImageRadius: number

  // Body layout (shared by About Text and the Inline Card)
  sectionBgColor: string
  paddingY: number
  paddingX: number
  contentMaxWidth: number
  columnOrder: string[]

  // About Text — independent
  showAboutText: boolean
  aboutText: string
  aboutTextColor: string
  aboutTextFont: string
}

export const ru3AboutBannerDefaults: Ru3AboutBannerData = {
  fontFamily: '',

  showBreadcrumb: true,
  breadcrumbHomeHref: '/',
  breadcrumbLabel: 'About Us',
  breadcrumbColor: '#6b7280',
  pageTitle: 'About Us',
  pageTitleColor: '#111827',
  pageTitleAlign: 'left',
  pageTitleFont: '',

  showBanner: true,
  bannerLayout: 'Inline Card',
  bannerTitle: 'About Us',
  bannerTitleFont: '',
  bannerBgColor: '#0f1b2d',
  bannerImage: '',
  bannerTitleColor: '#ffffff',
  bannerTitleAlign: 'left',
  bannerHeight: 160,
  cardImage: '',
  cardImageBgColor: '#f3f4f6',
  cardImageAspectRatio: 'Square (1:1)',
  cardImageRadius: 12,

  sectionBgColor: '#ffffff',
  paddingY: 64,
  paddingX: 32,
  contentMaxWidth: 1450,
  columnOrder: ['text', 'banner'],

  showAboutText: true,
  aboutText: 'Write a short introduction about your company here — who you are, what you do, and why customers should trust you.\n\nAdd a second paragraph to expand on your mission, values, or history.',
  aboutTextColor: '#374151',
  aboutTextFont: '',
}

const _ru3ab_showBreadcrumb = (d: Record<string, any>) => d.showBreadcrumb !== false
const _ru3ab_showBanner = (d: Record<string, any>) => d.showBanner !== false
const _ru3ab_isTopHero = (d: Record<string, any>) => d.showBanner !== false && d.bannerLayout === 'Top Hero'
const _ru3ab_isInlineCard = (d: Record<string, any>) => d.showBanner !== false && d.bannerLayout !== 'Top Hero'
const _ru3ab_showAboutText = (d: Record<string, any>) => d.showAboutText !== false

const _ru3ab_aspectOptions = ['Auto', 'Wide (16:9)', 'Standard (4:3)', 'Square (1:1)', 'Tall (3:4)', 'Cinematic (21:9)']

export const ru3AboutBannerFields: FieldConfig[] = [
  { key: '_h_font', label: 'Font', type: 'header' },
  fontField('fontFamily', 'Font Family'),

  { key: '_h_breadcrumb', label: 'Breadcrumbs', type: 'header' },
  { key: 'showBreadcrumb', label: 'Show Breadcrumbs', type: 'toggle' },
  { key: 'breadcrumbHomeHref', label: 'Home Link', type: 'url', placeholder: '/', visibleIf: _ru3ab_showBreadcrumb },
  { key: 'breadcrumbLabel', label: 'Breadcrumb Label', type: 'text', placeholder: 'e.g. About Us', visibleIf: _ru3ab_showBreadcrumb },
  { key: 'breadcrumbColor', label: 'Breadcrumb Colour', type: 'color', visibleIf: _ru3ab_showBreadcrumb },
  { key: 'pageTitle', label: 'Page Title', type: 'text', placeholder: 'e.g. About Us', visibleIf: _ru3ab_showBreadcrumb },
  { key: 'pageTitleColor', label: 'Page Title Colour', type: 'color', visibleIf: _ru3ab_showBreadcrumb },
  { key: 'pageTitleAlign', label: 'Page Title Alignment', type: 'select', options: ['left', 'center', 'right'], visibleIf: _ru3ab_showBreadcrumb },
  { ...fontField('pageTitleFont', 'Page Title Font'), visibleIf: _ru3ab_showBreadcrumb },

  { key: '_h_banner', label: 'Banner', type: 'header' },
  { key: 'showBanner', label: 'Show Banner', type: 'toggle' },
  { key: 'bannerLayout', label: 'Banner Layout', type: 'select', options: ['Inline Card', 'Top Hero'], visibleIf: _ru3ab_showBanner },

  { key: '_h_banner_hero', label: 'Top Hero Style', type: 'header', visibleIf: _ru3ab_isTopHero },
  { key: 'bannerTitle', label: 'Hero Title', type: 'text', placeholder: 'e.g. About Us', visibleIf: _ru3ab_isTopHero },
  { ...fontField('bannerTitleFont', 'Hero Title Font'), visibleIf: _ru3ab_isTopHero },
  { key: 'bannerBgColor', label: 'Hero Background', type: 'color', visibleIf: _ru3ab_isTopHero },
  { key: 'bannerImage', label: 'Hero Image (URL)', type: 'image', visibleIf: _ru3ab_isTopHero },
  { key: 'bannerTitleColor', label: 'Hero Title Colour', type: 'color', visibleIf: _ru3ab_isTopHero },
  { key: 'bannerTitleAlign', label: 'Hero Title Alignment', type: 'select', options: ['left', 'center', 'right'], visibleIf: _ru3ab_isTopHero },
  { key: 'bannerHeight', label: 'Hero Height', type: 'number', unit: 'px', step: 10, placeholder: '160', visibleIf: _ru3ab_isTopHero },

  { key: '_h_banner_card', label: 'Inline Card Style', type: 'header', visibleIf: _ru3ab_isInlineCard },
  { key: 'cardImage', label: 'Card Image (URL)', type: 'image', visibleIf: _ru3ab_isInlineCard },
  { key: 'cardImageBgColor', label: 'Card Image Background', type: 'color', visibleIf: _ru3ab_isInlineCard },
  { key: 'cardImageAspectRatio', label: 'Card Image Aspect Ratio', type: 'select', options: _ru3ab_aspectOptions, visibleIf: _ru3ab_isInlineCard },
  { key: 'cardImageRadius', label: 'Card Image Border Radius (px)', type: 'number', placeholder: '12', visibleIf: _ru3ab_isInlineCard },

  { key: '_h_body', label: 'Body Layout', type: 'header' },
  { key: 'sectionBgColor', label: 'Section Background', type: 'color' },
  { key: 'paddingY', label: 'Vertical Padding (px)', type: 'number', placeholder: '64' },
  { key: 'paddingX', label: 'Horizontal Padding (px)', type: 'number', placeholder: '32' },
  { key: 'contentMaxWidth', label: 'Content Max Width (px)', type: 'number', step: 10, placeholder: '1450' },
  { key: 'columnOrder', label: 'Column Order', type: 'column-order', visibleIf: _ru3ab_isInlineCard },

  { key: '_h_about', label: 'About Text', type: 'header' },
  { key: 'showAboutText', label: 'Show About Text', type: 'toggle' },
  { key: 'aboutText', label: 'Text (one paragraph per line)', type: 'textarea', placeholder: 'Write about your company…', visibleIf: _ru3ab_showAboutText, plainTextarea: true },
  { key: 'aboutTextColor', label: 'Text Colour', type: 'color', visibleIf: _ru3ab_showAboutText },
  { ...fontField('aboutTextFont', 'Text Font'), visibleIf: _ru3ab_showAboutText },
]

export function renderRu3AboutBanner(data: Ru3AboutBannerData): string {
  const aspectRatioMap: Record<string, string> = {
    'Auto': '',
    'Wide (16:9)': 'aspect-ratio:16/9;',
    'Standard (4:3)': 'aspect-ratio:4/3;',
    'Square (1:1)': 'aspect-ratio:1/1;',
    'Tall (3:4)': 'aspect-ratio:3/4;',
    'Cinematic (21:9)': 'aspect-ratio:21/9;',
  }
  const maxWidth = data.contentMaxWidth ?? 1450
  const isTopHero = data.showBanner !== false && data.bannerLayout === 'Top Hero'
  const isInlineCard = data.showBanner !== false && !isTopHero

  const heroHtml = isTopHero ? (() => {
    const bannerAlignMap: Record<string, string> = { left: 'flex-start', center: 'center', right: 'flex-end' }
    const bannerImg = productImageSrc(data.bannerImage)
    const bannerBg = bannerImg
      ? `background:url('${bannerImg}') center/cover no-repeat;background-color:${data.bannerBgColor};`
      : `background:${data.bannerBgColor};`
    // The background image always fills via cover, so height is set exactly
    // (not min-height) — an aspect-ratio rule here would otherwise compute
    // its own height from the box's width and silently override whatever
    // Hero Height is set to.
    return `<div style="${bannerBg}height:${data.bannerHeight}px;padding:2.5rem 0;display:flex;flex-direction:column;justify-content:flex-end;box-sizing:border-box;">
      <div style="max-width:${maxWidth}px;margin:0 auto;padding:0 2rem;display:flex;flex-direction:column;align-items:${bannerAlignMap[data.bannerTitleAlign] ?? 'flex-start'};text-align:${data.bannerTitleAlign || 'left'};width:100%;box-sizing:border-box;">
        <h2 style="font-size:min(2.75rem,9vw);font-weight:800;color:${data.bannerTitleColor};margin:0;line-height:1.1;${fontCss(data.bannerTitleFont, data.fontFamily)}">${data.bannerTitle}</h2>
      </div>
    </div>`
  })() : ''

  // Breadcrumbs (nav + plain page title) is one bundled, independent unit —
  // always renders here, below the Top Hero if one is showing.
  const breadcrumbBlockHtml = data.showBreadcrumb !== false
    ? `<nav style="max-width:${maxWidth}px;margin:0 auto;padding:1.25rem 2rem 0;display:flex;align-items:center;gap:0.5rem;font-size:0.875rem;color:${data.breadcrumbColor};">
        <a href="${data.breadcrumbHomeHref || '/'}" aria-label="Home" style="display:inline-flex;color:${data.breadcrumbColor};text-decoration:none;">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none"><path d="M3 10.5 12 3l9 7.5M5 9.5V20a1 1 0 0 0 1 1h4v-6h4v6h4a1 1 0 0 0 1-1V9.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>
        </a>
        <span style="opacity:0.6;">&rsaquo;</span>
        <span>${data.breadcrumbLabel}</span>
      </nav>
      <h1 style="max-width:${maxWidth}px;margin:0 auto;padding:1rem 2rem 0;font-size:min(2.25rem,7vw);font-weight:700;text-align:${data.pageTitleAlign || 'left'};color:${data.pageTitleColor};${fontCss(data.pageTitleFont, data.fontFamily)}">${data.pageTitle}</h1>`
    : ''

  const cardHtml = isInlineCard ? (() => {
    const imgSrc = productImageSrc(data.cardImage)
    const imgAspect = aspectRatioMap[data.cardImageAspectRatio] || aspectRatioMap['Square (1:1)']
    return `<div style="width:100%;${imgAspect};border-radius:${data.cardImageRadius ?? 12}px;overflow:hidden;background:${data.cardImageBgColor || '#f3f4f6'};display:flex;align-items:center;justify-content:center;">
      ${imgSrc ? `<img src="${imgSrc}" alt="" style="width:100%;height:100%;object-fit:cover;display:block;" />` : ''}
    </div>`
  })() : ''

  const textHtml = data.showAboutText !== false ? (() => {
    const paragraphs = (data.aboutText ?? '').split('\n').map(p => p.trim()).filter(Boolean)
    return `<div style="display:flex;flex-direction:column;gap:1rem;">
      ${paragraphs.map(p => `<p style="margin:0;font-size:1rem;line-height:1.75;color:${data.aboutTextColor};${fontCss(data.aboutTextFont, data.fontFamily)}">${p}</p>`).join('')}
    </div>`
  })() : ''

  // Inline Card + About Text share a two-column row (reorderable via
  // columnOrder); if only one of them is showing, it takes the full width
  // alone instead of leaving an empty column.
  const bodyInnerHtml = (isInlineCard && data.showAboutText !== false)
    ? (() => {
        const colMap: Record<string, string> = { text: textHtml, banner: cardHtml }
        const order = data.columnOrder ?? ['text', 'banner']
        return `<div data-ru3ab-grid="true" style="display:grid;grid-template-columns:1fr 1fr;gap:3rem;align-items:start;">
      ${order.map(k => colMap[k] ?? '').join('')}
    </div>`
      })()
    : (isInlineCard ? cardHtml : textHtml)

  const bodyHtml = (isInlineCard || data.showAboutText !== false)
    ? `<div style="background:${data.sectionBgColor};">
      <div style="max-width:${maxWidth}px;margin:0 auto;padding:${data.paddingY ?? 64}px min(${data.paddingX ?? 32}px,6vw);">
        ${bodyInnerHtml}
      </div>
    </div>`
    : ''

  return `<section data-component-title="Ru3-About + Banner" data-component-props="${encodeURIComponent(JSON.stringify(data))}" style="${fontCss(undefined, data.fontFamily)}">
<style>
  @media(max-width:768px){[data-ru3ab-grid]{grid-template-columns:1fr!important;}}
</style>
  ${heroHtml}
  ${breadcrumbBlockHtml}
  ${bodyHtml}
</section>`
}

// ─── Ru4-About ───────────────────────────────────────────────────────────────
// Intro title + two rich-text paragraphs (inline bold/links authored via the
// same modal editor as the FAQ answer field — see EditorSidebar.client.vue),
// a divider, a reorderable-count grid of icon cards (each with its own
// rich-text description), and a contact highlight strip, finishing with a
// closing line. Every section is independently toggleable.


export interface Ru4AboutCardItem {
  icon: string
  iconBg: string
  title: string
  description: string
}

export interface Ru4AboutData {
  fontFamily: string

  sectionBgColor: string
  paddingY: number
  paddingX: number
  contentMaxWidth: number

  title: string
  titleColor: string
  titleFont: string
  description1: string
  description1Color: string
  description2: string
  description2Color: string
  descriptionFont: string

  showDivider: boolean
  dividerColor: string

  showCards: boolean
  cards: Ru4AboutCardItem[]
  cardTitleColor: string
  cardDescColor: string
  cardBorderColor: string
  cardTitleFont: string
  cardDescFont: string

  showContact: boolean
  contactBgColor: string
  contactLabel: string
  contactLabelColor: string
  contactEmail: string
  contactEmailColor: string
  contactText: string
  contactTextColor: string
  contactFont: string

  showClosingText: boolean
  closingText: string
  closingTextColor: string
}

export const ru4AboutDefaults: Ru4AboutData = {
  fontFamily: '',

  sectionBgColor: '#ffffff',
  paddingY: 48,
  paddingX: 32,
  contentMaxWidth: 900,

  title: 'About Our Company',
  titleColor: '#111827',
  titleFont: '',
  description1: 'Write an introduction paragraph about your company here — who you are, what you offer, and why customers should choose you.',
  description1Color: '#374151',
  description2: 'Add a second paragraph with more detail about your products, services, or values.',
  description2Color: '#6b7280',
  descriptionFont: '',

  showDivider: true,
  dividerColor: '#e5e7eb',

  showCards: true,
  cards: [
    { icon: '📝', iconBg: '#fef3e2', title: 'Card Title', description: 'Short description for this card — you can make a word <strong>bold</strong> for emphasis.' },
    { icon: '📄', iconBg: '#e0edfc', title: 'Card Title', description: 'Short description for this card — you can make a word <strong>bold</strong> for emphasis.' },
  ],
  cardTitleColor: '#111827',
  cardDescColor: '#6b7280',
  cardBorderColor: '#e5e7eb',
  cardTitleFont: '',
  cardDescFont: '',

  showContact: true,
  contactBgColor: '#f9fafb',
  contactLabel: 'CONTACT US',
  contactLabelColor: '#6b7280',
  contactEmail: 'you@example.com',
  contactEmailColor: '#2563eb',
  contactText: 'For questions, special requests, or any inquiries — we are here to help.',
  contactTextColor: '#374151',
  contactFont: '',

  showClosingText: true,
  closingText: 'Thank you for choosing us — we look forward to working with you.',
  closingTextColor: '#6b7280',
}

const _ru4a_showCards = (d: Record<string, any>) => d.showCards !== false
const _ru4a_showContact = (d: Record<string, any>) => d.showContact !== false
const _ru4a_showClosing = (d: Record<string, any>) => d.showClosingText !== false

export const ru4AboutFields: FieldConfig[] = [
  { key: '_h_font', label: 'Font', type: 'header' },
  fontField('fontFamily', 'Font Family'),

  { key: '_h_layout', label: 'Layout', type: 'header' },
  { key: 'sectionBgColor', label: 'Section Background', type: 'color' },
  { key: 'paddingY', label: 'Vertical Padding (px)', type: 'number', placeholder: '48' },
  { key: 'paddingX', label: 'Horizontal Padding (px)', type: 'number', placeholder: '32' },
  { key: 'contentMaxWidth', label: 'Content Max Width (px)', type: 'number', step: 10, placeholder: '900' },

  { key: '_h_intro', label: 'Intro', type: 'header' },
  { key: 'title', label: 'Title', type: 'text', placeholder: 'e.g. About Our Company' },
  { key: 'titleColor', label: 'Title Colour', type: 'color' },
  { ...fontField('titleFont', 'Title Font') },
  { key: 'description1', label: 'Paragraph 1', type: 'textarea', placeholder: 'Write about your company…' },
  { key: 'description1Color', label: 'Paragraph 1 Colour', type: 'color' },
  { key: 'description2', label: 'Paragraph 2', type: 'textarea', placeholder: 'Add more detail…' },
  { key: 'description2Color', label: 'Paragraph 2 Colour', type: 'color' },
  { ...fontField('descriptionFont', 'Paragraph Font') },

  { key: '_h_divider', label: 'Divider', type: 'header' },
  { key: 'showDivider', label: 'Show Divider', type: 'toggle' },
  { key: 'dividerColor', label: 'Divider Colour', type: 'color', visibleIf: (d) => d.showDivider !== false },

  { key: '_h_cards', label: 'Icon Cards', type: 'header' },
  { key: 'showCards', label: 'Show Icon Cards', type: 'toggle' },
  { key: 'cardTitleColor', label: 'Card Title Colour', type: 'color', visibleIf: _ru4a_showCards },
  { key: 'cardDescColor', label: 'Card Description Colour', type: 'color', visibleIf: _ru4a_showCards },
  { key: 'cardBorderColor', label: 'Card Border Colour', type: 'color', visibleIf: _ru4a_showCards },
  { ...fontField('cardTitleFont', 'Card Title Font'), visibleIf: _ru4a_showCards },
  { ...fontField('cardDescFont', 'Card Description Font'), visibleIf: _ru4a_showCards },
  {
    key: 'cards', label: 'Cards', type: 'list', visibleIf: _ru4a_showCards,
    listFields: [
      { key: 'icon', label: 'Icon (emoji)', type: 'text', placeholder: 'e.g. 📝' },
      { key: 'iconBg', label: 'Icon Background', type: 'color' },
      { key: 'title', label: 'Title', type: 'text', placeholder: 'e.g. Custom Orders' },
      { key: 'description', label: 'Description', type: 'textarea', placeholder: 'Short description…' },
    ],
  },

  { key: '_h_contact', label: 'Contact Strip', type: 'header' },
  { key: 'showContact', label: 'Show Contact Strip', type: 'toggle' },
  { key: 'contactBgColor', label: 'Background', type: 'color', visibleIf: _ru4a_showContact },
  { key: 'contactLabel', label: 'Label', type: 'text', placeholder: 'e.g. CONTACT US', visibleIf: _ru4a_showContact },
  { key: 'contactLabelColor', label: 'Label Colour', type: 'color', visibleIf: _ru4a_showContact },
  { key: 'contactEmail', label: 'Email', type: 'text', placeholder: 'e.g. you@example.com', visibleIf: _ru4a_showContact },
  { key: 'contactEmailColor', label: 'Email Colour', type: 'color', visibleIf: _ru4a_showContact },
  { key: 'contactText', label: 'Text', type: 'textarea', placeholder: 'e.g. For questions…', visibleIf: _ru4a_showContact },
  { key: 'contactTextColor', label: 'Text Colour', type: 'color', visibleIf: _ru4a_showContact },
  { ...fontField('contactFont', 'Font'), visibleIf: _ru4a_showContact },

  { key: '_h_closing', label: 'Closing Text', type: 'header' },
  { key: 'showClosingText', label: 'Show Closing Text', type: 'toggle' },
  { key: 'closingText', label: 'Text', type: 'textarea', placeholder: 'e.g. Thank you for choosing us…', visibleIf: _ru4a_showClosing },
  { key: 'closingTextColor', label: 'Text Colour', type: 'color', visibleIf: _ru4a_showClosing },
]

export function renderRu4About(data: Ru4AboutData): string {
  const maxWidth = data.contentMaxWidth ?? 900

  const introHtml = `
    <h2 style="margin:0 0 1.25rem;font-size:min(2rem,7vw);font-weight:800;color:${data.titleColor};${fontCss(data.titleFont, data.fontFamily)}">${data.title}</h2>
    ${data.description1 ? `<div style="margin:0 0 1rem;font-size:1rem;line-height:1.75;color:${data.description1Color};${fontCss(data.descriptionFont, data.fontFamily)}">${data.description1}</div>` : ''}
    ${data.description2 ? `<div style="margin:0;font-size:0.9375rem;line-height:1.75;color:${data.description2Color};${fontCss(data.descriptionFont, data.fontFamily)}">${data.description2}</div>` : ''}`

  const dividerHtml = data.showDivider !== false
    ? `<hr style="border:none;border-top:1px solid ${data.dividerColor};margin:2rem 0;" />`
    : ''

  const cardsHtml = data.showCards !== false ? (() => {
    const cards = data.cards ?? []
    if (!cards.length) return ''
    return `<div data-ru4a-cards="true" style="display:grid;grid-template-columns:repeat(${Math.min(cards.length, 2)},1fr);gap:1.25rem;margin-bottom:2rem;">
      ${cards.map(c => `<div style="border:1px solid ${data.cardBorderColor};border-radius:0.75rem;padding:1.5rem;">
        <div style="width:2.75rem;height:2.75rem;border-radius:0.625rem;background:${c.iconBg};display:flex;align-items:center;justify-content:center;font-size:1.25rem;margin-bottom:1rem;">${c.icon || ''}</div>
        <h3 style="margin:0 0 0.5rem;font-size:1.0625rem;font-weight:700;color:${data.cardTitleColor};${fontCss(data.cardTitleFont, data.fontFamily)}">${c.title}</h3>
        <div style="font-size:0.9375rem;line-height:1.7;color:${data.cardDescColor};${fontCss(data.cardDescFont, data.fontFamily)}">${c.description}</div>
      </div>`).join('')}
    </div>`
  })() : ''

  const contactHtml = data.showContact !== false
    ? `<div data-ru4a-contact="true" style="background:${data.contactBgColor};border-radius:0.75rem;padding:1.5rem;display:flex;gap:2rem;align-items:flex-start;margin-bottom:2rem;${fontCss(data.contactFont, data.fontFamily)}">
        <div style="flex-shrink:0;">
          <div style="font-size:0.75rem;font-weight:700;letter-spacing:0.05em;color:${data.contactLabelColor};margin-bottom:0.25rem;">${data.contactLabel}</div>
          <a href="mailto:${data.contactEmail}" style="font-size:0.9375rem;font-weight:700;color:${data.contactEmailColor};text-decoration:none;">${data.contactEmail}</a>
        </div>
        <p style="margin:0;font-size:0.9375rem;line-height:1.6;color:${data.contactTextColor};">${data.contactText}</p>
      </div>`
    : ''

  const closingHtml = data.showClosingText !== false && data.closingText
    ? `<p style="margin:0;font-size:0.9375rem;color:${data.closingTextColor};">${data.closingText}</p>`
    : ''

  return `<section data-component-title="Ru4-About" data-component-props="${encodeURIComponent(JSON.stringify(data))}" style="background:${data.sectionBgColor};${fontCss(undefined, data.fontFamily)}">
<style>
  @media(max-width:640px){
    [data-ru4a-cards]{grid-template-columns:1fr!important;}
    [data-ru4a-contact]{flex-direction:column!important;gap:0.75rem!important;}
  }
</style>
  <div style="max-width:${maxWidth}px;margin:0 auto;padding:${data.paddingY ?? 48}px min(${data.paddingX ?? 32}px,6vw);">
    ${introHtml}
    ${dividerHtml}
    ${cardsHtml}
    ${contactHtml}
    ${closingHtml}
  </div>
</section>`
}

// ─── Ru1-FAQ ─────────────────────────────────────────────────────────────────


export interface Ru1FaqData {
  sectionBgColor: string
  title: string
  titleColor: string
  titleAlign: string
  titleWeight: string
  subtitleText: string
  subtitleAfterLink: string
  subtitleLinkText: string
  subtitleLinkHref: string
  subtitleColor: string
  subtitleLinkColor: string
  subtitleAlign: string
  subtitleWeight: string
  questionColor: string
  answerColor: string
  iconColor: string
  dividerColor: string
  faqAlign: string
  faqs: Array<{ question: string; answer: string }>
  fontFamily: string
  titleFont: string
  subtitleFont: string
  questionFont: string
  answerFont: string
}

export const ru1FaqDefaults: Ru1FaqData = {
  sectionBgColor: '#ffffff',
  title: 'Frequently asked questions',
  titleColor: '#111827',
  titleAlign: 'left',
  titleWeight: 'Semibold',
  subtitleText: "Have a different question and can't find the answer you're looking for? Reach out to our support team by",
  subtitleAfterLink: "and we'll get back to you as soon as we can.",
  subtitleLinkText: 'sending us an email',
  subtitleLinkHref: '#',
  subtitleColor: '#4b5563',
  subtitleLinkColor: '#4f46e5',
  subtitleAlign: 'left',
  subtitleWeight: 'Normal',
  questionColor: '#111827',
  answerColor: '#4b5563',
  iconColor: '#111827',
  dividerColor: '#e5e7eb',
  faqAlign: 'left',
  faqs: [
    { question: 'What services do you provide?',           answer: 'We offer a range of solutions tailored to meet business needs, including consulting, development, design, and ongoing support services.' },
    { question: 'How can I get started with your services?', answer: 'You can get started by contacting our team through the inquiry form or scheduling a consultation. We will discuss your requirements and recommend the best solution.' },
    { question: 'Do you provide customized solutions?',    answer: 'Yes, we understand that every business is unique. Our team works closely with clients to deliver customized solutions that align with their goals and requirements.' },
    { question: 'How long does a typical project take?',   answer: 'Project timelines vary depending on scope, complexity, and requirements. After an initial consultation, we provide a detailed timeline and project roadmap.' },
    { question: 'Do you offer post-launch support?',       answer: 'Absolutely. We provide ongoing support, maintenance, and updates to ensure your solution remains secure, efficient, and up to date.' },
    { question: 'How can I contact your team?',            answer: 'You can reach us through our contact form, email, or phone. Our team is available to answer questions and assist you with any inquiries.' },
  ],
  fontFamily: '',
  titleFont: '',
  subtitleFont: '',
  questionFont: '',
  answerFont: '',
}

export const ru1FaqFields: FieldConfig[] = [
  { key: '_h_font', label: 'Font', type: 'header' },
  fontField('fontFamily', 'Font Family'),


  { key: '_h_style', label: 'Style', type: 'header' },
  { key: 'sectionBgColor', label: 'Section Background',   type: 'color' },

  { key: '_h_title', label: 'Title', type: 'header' },
  { key: 'title',          label: 'Section Title',        type: 'text',   placeholder: 'e.g. Frequently asked questions' },
  { key: 'titleColor',     label: 'Title Colour',         type: 'color' },
  { key: 'titleAlign',     label: 'Title Alignment',      type: 'select', options: ['left', 'center', 'right'] },
  { key: 'titleWeight',    label: 'Title Weight',         type: 'select', options: ['Normal', 'Medium', 'Semibold', 'Bold', 'Extrabold'] },
  fontField('titleFont', 'Title Font'),

  { key: '_h_subtitle', label: 'Subtitle', type: 'header' },
  { key: 'subtitleText',      label: 'Subtitle Text (before link)', type: 'textarea', placeholder: "Have a different question…" },
  { key: 'subtitleLinkText',  label: 'Subtitle Link Label',         type: 'text', placeholder: 'e.g. sending us an email' },
  { key: 'subtitleLinkHref',  label: 'Subtitle Link URL',           type: 'url',  placeholder: 'https://… or an email address' },
  { key: 'subtitleAfterLink', label: 'Subtitle Text (after link)',  type: 'textarea', placeholder: "and we'll get back to you…" },
  { key: 'subtitleColor',     label: 'Subtitle Text Colour',        type: 'color' },
  { key: 'subtitleLinkColor', label: 'Subtitle Link Colour',        type: 'color' },
  { key: 'subtitleAlign',     label: 'Subtitle Alignment',          type: 'select', options: ['left', 'center', 'right'] },
  { key: 'subtitleWeight',    label: 'Subtitle Weight',             type: 'select', options: ['Normal', 'Medium', 'Semibold', 'Bold', 'Extrabold'] },
  fontField('subtitleFont', 'Subtitle Font'),

  { key: '_h_faq_style', label: 'FAQ Style', type: 'header' },
  { key: 'questionColor',     label: 'Question Colour',             type: 'color' },
  fontField('questionFont', 'Question Font'),
  { key: 'answerColor',    label: 'Answer Colour',        type: 'color' },
  fontField('answerFont', 'Answer Font'),
  { key: 'iconColor',      label: 'Icon Colour (+/−)',    type: 'color' },
  { key: 'dividerColor',   label: 'Divider Line Colour',  type: 'color' },
  { key: 'faqAlign',       label: 'FAQ Items Alignment',  type: 'align' },

  { key: '_h_faq_items', label: 'FAQ Items', type: 'header' },
  {
    key: 'faqs', label: 'FAQ Items', type: 'list',
    listFields: [
      { key: 'question', label: 'Question', type: 'text', placeholder: 'e.g. What services do you provide?' },
      { key: 'answer',   label: 'Answer',   type: 'textarea', placeholder: 'e.g. We offer...' },
    ],
  },
]

// ─── Ru1-Banner ──────────────────────────────────────────────────────────────


export interface BannerData {
  imageUrl: string
  altText: string
  linkUrl: string
  aspectRatio: string
  extraHeight: number
  headline: string
  headlineFontWeight: string
  subheadline: string
  subheadlineFontWeight: string
  subheadlineColor: string
  textColor: string
  textAlign: string
  overlayColor: string
  overlayOpacity: number
  ctaText: string
  ctaUrl: string
  ctaBgColor: string
  ctaTextColor: string
  ctaOffsetY: number
  bgColor: string
  paddingY: number
  paddingX: number
  borderRadius: number
  fontFamily: string
  headlineFont: string
  subheadlineFont: string
  ctaFont: string
}

export const bannerDefaults: BannerData = {
  imageUrl: '',
  altText: 'Hero image',
  linkUrl: '',
  aspectRatio: '3.49/1',
  extraHeight: 0,
  headline: '',
  headlineFontWeight: '700',
  subheadline: '',
  subheadlineFontWeight: '400',
  subheadlineColor: '#000000',
  textColor: '#000000',
  textAlign: 'center',
  overlayColor: '#000000',
  overlayOpacity: 0,
  ctaText: '',
  ctaUrl: '',
  ctaBgColor: '#2563eb',
  ctaTextColor: '#ffffff',
  ctaOffsetY: 0,
  bgColor: '#394152',
  paddingY: 0,
  paddingX: 0,
  borderRadius: 0,
  fontFamily: '',
  headlineFont: '',
  subheadlineFont: '',
  ctaFont: '',
}

export const bannerFields: FieldConfig[] = [
  { key: '_h_font', label: 'Font', type: 'header' },
  fontField('fontFamily', 'Font Family'),

  { key: '_h_image', label: 'Image', type: 'header' },
  { key: 'imageUrl', label: 'Banner Image', type: 'image', noAspectRatio: true },
  { key: 'altText', label: 'Alt Text', type: 'text' },
  { key: 'linkUrl', label: 'Link URL', type: 'url' },
  { key: 'aspectRatio', label: 'Aspect Ratio', type: 'select', options: ['4/1', '3/1', '3.49/1', '16/9', '2/1', '4/3', '1/1'] },
  { key: 'extraHeight', label: 'Extra Height', type: 'number', unit: 'cm', step: 0.5, placeholder: '0' },

  { key: '_h_overlay', label: 'Overlay', type: 'header' },
  { key: 'overlayColor', label: 'Overlay Color', type: 'color' },
  { key: 'overlayOpacity', label: 'Overlay Opacity', type: 'number', unit: '%', step: 5, placeholder: '0' },

  { key: '_h_text', label: 'Text', type: 'header' },
  { key: 'headline', label: 'Headline', type: 'text' },
  { key: 'headlineFontWeight', label: 'Headline Weight', type: 'select', options: ['400', '500', '600', '700'] },
  fontField('headlineFont', 'Headline Font'),
  { key: 'textColor', label: 'Headline Color', type: 'color' },
  { key: 'subheadline', label: 'Subheadline', type: 'text' },
  { key: 'subheadlineFontWeight', label: 'Subheadline Weight', type: 'select', options: ['400', '500', '600', '700'] },
  fontField('subheadlineFont', 'Subheadline Font'),
  { key: 'subheadlineColor', label: 'Subheadline Color', type: 'color' },
  { key: 'textAlign', label: 'Text Alignment', type: 'select', options: ['left', 'center', 'right'] },

  { key: '_h_cta', label: 'CTA Button', type: 'header' },
  { key: 'ctaText', label: 'Button Text', type: 'text' },
  { key: 'ctaUrl', label: 'Button URL', type: 'url' },
  { key: 'ctaBgColor', label: 'Button Background', type: 'color' },
  { key: 'ctaTextColor', label: 'Button Text Color', type: 'color' },
  { key: 'ctaOffsetY', label: 'Button Vertical Position', type: 'number', unit: 'px', step: 4, placeholder: '0' },
  fontField('ctaFont', 'Button Font'),

  { key: '_h_layout', label: 'Layout', type: 'header' },
  { key: 'bgColor', label: 'Section Background', type: 'color' },
  { key: 'paddingY', label: 'Vertical Padding', type: 'number', unit: 'px', step: 4, placeholder: '32' },
  { key: 'paddingX', label: 'Horizontal Padding', type: 'number', unit: 'px', step: 4, placeholder: '24' },
  { key: 'borderRadius', label: 'Corner Radius', type: 'number', unit: 'px', step: 2, placeholder: '8' },
]

function hexToRgba(hex: string, opacity: number): string {
  const h = hex.replace('#', '')
  const full = h.length === 3 ? h.split('').map(c => c + c).join('') : h
  const r = parseInt(full.slice(0, 2), 16)
  const g = parseInt(full.slice(2, 4), 16)
  const b = parseInt(full.slice(4, 6), 16)
  return `rgba(${r},${g},${b},${opacity})`
}

// A double quote inside an admin-typed value (e.g. a title used as an image's
// alt text) closes the attribute early — everything after it then renders as
// visible stray text next to the element instead of staying inside the tag.
function escapeAttr(value: string): string {
  return String(value ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;')
}

// The rich text editor modal saves a contenteditable div's innerHTML, which
// browsers leave holding a stray tag (e.g. "<br>") after the user deletes
// all visible text — so an emptied field is still a truthy, non-empty
// string. Regex-stripped (no `document` — this runs at build/SSR time too)
// so callers can tell "no visible text" apart from "has HTML markup".
function isRichTextEmpty(html: string | undefined | null): boolean {
  if (!html) return true
  return html.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').trim().length === 0
}

export function bannerRatioPercent(ratio: string): number {
  const [w, h] = ratio.split('/').map(Number)
  return w > 0 && h > 0 ? (h / w) * 100 : 100
}

export function renderBanner(data: BannerData): string {
  const alignItems = data.textAlign === 'left' ? 'flex-start' : data.textAlign === 'right' ? 'flex-end' : 'center'
  const ratioPercent = bannerRatioPercent(data.aspectRatio)

  // A wide banner ratio (e.g. 3.49/1) left as-is would render as a thin strip
  // on a narrow screen, so the box grows taller, relative to its own width,
  // the narrower the viewport gets. Interpolated continuously with clamp()/
  // calc() instead of a fixed breakpoint, it scales smoothly for any screen
  // width rather than snapping at one cutoff.
  const mobileRatioPercent = Math.min(ratioPercent * 1.5, 150)
  const ratioDelta = mobileRatioPercent - ratioPercent
  const fluidRatio = ratioDelta > 0
    ? `clamp(${ratioPercent}%, calc(${ratioPercent}% + ${(ratioDelta / 70).toFixed(4)} * (90rem - 100vw)), ${mobileRatioPercent}%)`
    : `${ratioPercent}%`
  // extraHeight is an override, not an add-on: 0/unset keeps the responsive
  // ratio-driven box above; a nonzero value replaces it with a fixed height
  // in cm (same screen size everywhere, no fluid scaling) — mirrors how
  // Ru7-Hero-Category-Collection's cardHeight overrides its cardAspectRatio.
  const boxHeight = data.extraHeight ? `${data.extraHeight}cm` : fluidRatio

  const sectionStyle = [
    fontCss(undefined, data.fontFamily),
    `background:${data.bgColor}`,
    data.paddingY ? `padding-top:${data.paddingY}px;padding-bottom:${data.paddingY}px` : '',
    data.paddingX ? `padding-left:${data.paddingX}px;padding-right:${data.paddingX}px` : '',
    data.borderRadius ? `border-radius:${data.borderRadius}px` : '',
  ].filter(Boolean).join(';')

  const overlayDiv = `<div style="position:absolute;inset:0;background:${data.overlayColor};opacity:${(data.overlayOpacity / 100).toFixed(2)};pointer-events:none"></div>`

  const ctaBtn = data.ctaText
    ? `<a href="${data.ctaUrl}" style="display:inline-block;position:relative;top:${data.ctaOffsetY ?? 0}px;background:${data.ctaBgColor};color:${data.ctaTextColor};padding:clamp(0.4rem, 0.4rem + 0.4vw, 0.625rem) clamp(0.875rem, 0.8rem + 1.2vw, 1.5rem);border-radius:0.375rem;text-decoration:none;font-weight:600;font-size:clamp(0.8125rem, 0.75rem + 0.3vw, 1rem);margin-top:1rem;${fontCss(data.ctaFont, data.fontFamily)}">${data.ctaText}</a>`
    : ''

  const hasText = data.headline || data.subheadline || data.ctaText
  const textLayer = hasText
    ? `<div style="position:absolute;inset:0;display:flex;flex-direction:column;align-items:${alignItems};justify-content:center;padding:clamp(1rem, 1rem + 2vw, 2rem);text-align:${data.textAlign};color:${data.textColor}">
      ${data.headline ? `<h2 data-field-key="headline" style="font-size:clamp(1.25rem, 1rem + 2.2vw, 2.25rem);font-weight:${data.headlineFontWeight || '700'};margin:0;line-height:1.2;${fontCss(data.headlineFont, data.fontFamily)}">${data.headline}</h2>` : ''}
      ${data.subheadline ? `<p data-field-key="subheadline" style="font-size:clamp(0.875rem, 0.8rem + 0.7vw, 1.125rem);font-weight:${data.subheadlineFontWeight || '400'};color:${data.subheadlineColor || data.textColor};margin:0.5rem 0 0;${fontCss(data.subheadlineFont, data.fontFamily)}">${data.subheadline}</p>` : ''}
      ${ctaBtn}
    </div>`
    : ''

  const imgSrc = productImageSrc(data.imageUrl)
  const inner = `<div data-hero-box="true" style="position:relative;width:100%;height:0;padding-bottom:${boxHeight};overflow:hidden;">
    ${imgSrc ? `<img src="${escapeAttr(imgSrc)}" alt="${escapeAttr(data.altText)}" style="position:absolute;inset:0;width:100%;height:100%;object-fit:fill;display:block;" />` : `<div style="position:absolute;inset:0;background:#d1d5db;display:flex;align-items:center;justify-content:center;"><span style="color:#6b7280;font-size:14px;">Add an image</span></div>`}
    ${overlayDiv}
    ${textLayer}
  </div>`

  return `<section data-component-title="Ru1-Banner" data-component-props="${encodeURIComponent(JSON.stringify(data))}">
<div style="${sectionStyle}">
  ${data.linkUrl ? `<a href="${escapeAttr(data.linkUrl)}" style="display:block">${inner}</a>` : inner}
</div>
</section>`
}

// ─── Ru8-Featured-Brands ──────────────────────────────────────────────────────


export interface Ru8BrandItem {
  imageUrl: string
  url: string
}

export interface Ru8FeaturedBrandsData {
  bgColor: string
  paddingY: number
  title: string
  titleColor: string
  titleFontWeight: string
  subtitle: string
  subtitleColor: string
  subtitleFontWeight: string
  showCta: boolean
  ctaLabel: string
  ctaHref: string
  ctaStyle: string
  ctaBgColor: string
  ctaTextColor: string
  ctaFontWeight: string
  ctaBorderRadius: number
  logoHeight: number
  logoGap: number
  brands: Ru8BrandItem[]
  fontFamily: string
  titleFont: string
  subtitleFont: string
  buttonFont: string
}

export const ru8FeaturedBrandsDefaults: Ru8FeaturedBrandsData = {
  bgColor: '#1f9d55',
  paddingY: 64,
  title: 'Your Favorite Brands',
  titleColor: '#ffffff',
  titleFontWeight: '700',
  subtitle: 'Shop the brands you already know and trust—now customized to work for you.',
  subtitleColor: '#ffffff',
  subtitleFontWeight: '400',
  showCta: true,
  ctaLabel: 'Shop By Brand',
  ctaHref: '/shop',
  ctaStyle: 'filled',
  ctaBgColor: '#166534',
  ctaTextColor: '#ffffff',
  ctaFontWeight: '600',
  ctaBorderRadius: 24,
  logoHeight: 40,
  logoGap: 48,
  brands: [],
  fontFamily: '',
  titleFont: '',
  subtitleFont: '',
  buttonFont: '',
}

export const ru8FeaturedBrandsFields: FieldConfig[] = [
  { key: '_h_font', label: 'Font', type: 'header' },
  fontField('fontFamily', 'Font Family'),

  { key: '_h_section', label: 'Section', type: 'header' },
  { key: 'bgColor',  label: 'Background Colour', type: 'color' },
  { key: 'paddingY', label: 'Vertical Padding (px)', type: 'number', placeholder: '64' },

  { key: '_h_title', label: 'Title', type: 'header' },
  { key: 'title',      label: 'Title',        type: 'text', placeholder: 'e.g. Your Favorite Brands' },
  { key: 'titleColor', label: 'Title Colour', type: 'color' },
  { key: 'titleFontWeight', label: 'Title Weight', type: 'select', options: ['400', '500', '600', '700', '800', '900'] },
  fontField('titleFont', 'Title Font'),

  { key: '_h_subtitle', label: 'Subtitle', type: 'header' },
  { key: 'subtitle',      label: 'Subtitle',        type: 'text', placeholder: 'Short supporting line…' },
  { key: 'subtitleColor', label: 'Subtitle Colour', type: 'color' },
  { key: 'subtitleFontWeight', label: 'Subtitle Weight', type: 'select', options: ['400', '500', '600', '700', '800', '900'] },
  fontField('subtitleFont', 'Subtitle Font'),

  { key: '_h_cta', label: 'CTA Button', type: 'header' },
  { key: 'showCta',      label: 'Show Button',      type: 'toggle' },
  { key: 'ctaLabel',     label: 'Button Text',      type: 'text', placeholder: 'e.g. Shop By Brand' },
  { key: 'ctaHref',      label: 'Button URL',       type: 'url',  placeholder: '/shop' },
  { key: 'ctaStyle',     label: 'Button Style',     type: 'select', options: ['filled', 'outline'] },
  { key: 'ctaBgColor',   label: 'Button Background',  type: 'color' },
  { key: 'ctaTextColor', label: 'Button Text Colour', type: 'color' },
  { key: 'ctaFontWeight', label: 'Button Text Weight', type: 'select', options: ['400', '500', '600', '700', '800', '900'] },
  { key: 'ctaBorderRadius', label: 'Button Border Radius (px)', type: 'number', placeholder: '24' },
  fontField('buttonFont', 'Button Font'),

  { key: '_h_brands', label: 'Brands', type: 'header' },
  { key: 'logoHeight', label: 'Logo Height (px)', type: 'number', placeholder: '40' },
  { key: 'logoGap',    label: 'Logo Gap (px)',    type: 'number', placeholder: '48' },
  {
    key: 'brands', label: 'Brand Logos', type: 'list',
    listFields: [
      { key: 'imageUrl', label: 'Logo Image',       type: 'image', noAspectRatio: true },
      { key: 'url',      label: 'Link URL (optional)', type: 'url', placeholder: 'https://...' },
    ],
  },
]

export function renderRu8FeaturedBrands(data: Ru8FeaturedBrandsData): string {
  const ctaBtnStyle = data.ctaStyle === 'outline'
    ? `background:transparent;color:${data.ctaBgColor};border:2px solid ${data.ctaBgColor};`
    : `background:${data.ctaBgColor};color:${data.ctaTextColor};border:2px solid transparent;`

  const ctaHtml = data.showCta !== false
    ? `<a href="${data.ctaHref}" style="display:inline-block;margin-top:2rem;padding:0.75rem 2rem;${ctaBtnStyle}text-decoration:none;border-radius:${data.ctaBorderRadius ?? 999}px;font-size:1rem;font-weight:${data.ctaFontWeight ?? '600'};box-sizing:border-box;${fontCss(data.buttonFont, data.fontFamily)}">${data.ctaLabel}</a>`
    : ''

  const brands = data.brands ?? []
  const logosHtml = brands.length
    ? `<div style="display:flex;flex-wrap:wrap;justify-content:center;align-items:center;gap:${data.logoGap}px;margin-top:3rem;">
      ${brands.map((b) => {
        const src = productImageSrc(b.imageUrl)
        if (!src) return ''
        const img = `<img src="${src}" alt="" style="max-height:min(${data.logoHeight}px,15vw);width:auto;object-fit:contain;display:block;" />`
        return b.url
          ? `<a href="${b.url}" style="display:inline-flex;align-items:center;">${img}</a>`
          : img
      }).join('')}
    </div>`
    : ''

  return `<section data-component-title="Ru8-Featured-Brands" data-component-props="${encodeURIComponent(JSON.stringify(data))}" style="background:${data.bgColor};padding:min(${data.paddingY}px,10vw) 1rem;${fontCss(undefined, data.fontFamily)}">
  <div style="max-width:80rem;margin:0 auto;width:100%;display:flex;flex-direction:column;align-items:center;text-align:center;">
    <h2 data-field-key="title" style="font-size:min(2.5rem,8vw);font-weight:${data.titleFontWeight ?? '700'};color:${data.titleColor};margin:0;line-height:1.2;${fontCss(data.titleFont, data.fontFamily)}">${data.title}</h2>
    <p data-field-key="subtitle" style="font-size:min(1.125rem,4.5vw);font-weight:${data.subtitleFontWeight ?? '400'};color:${data.subtitleColor};margin:1rem 0 0;max-width:42rem;${fontCss(data.subtitleFont, data.fontFamily)}">${data.subtitle}</p>
    ${ctaHtml}
    ${logosHtml}
  </div>
</section>`
}

// ─── Ru9-Multi-Banner-Grid ─────────────────────────────────────────────────────


export interface Ru9BannerItem {
  imageUrl: string
  href: string
  // Per-tile overrides — 0 means "use the Grid Layout preset's default for
  // this slot". Width is a column count; Height is a px cap that switches
  // the image to object-fit:contain (still never cropped, only ever
  // letterboxed) so the two dimensions can be tuned independently.
  widthSpan: number
  heightPx: number
}

export type Ru9GridLayout = 'Tall + Wide + 2 Square' | '2x2 Equal' | '3-Column Equal' | '1 Wide Top + 3 Below'

export interface Ru9MultiBannerGridData {
  bgColor: string
  paddingY: number
  layout: Ru9GridLayout
  gap: number
  // Shape of ONE base grid unit (e.g. '1/1' = square). Every tile's box is
  // this ratio scaled by how many column/row units it spans, so the whole
  // grid reads as one consistent, compact rhythm — a Wide tile (2 units
  // across) is exactly twice as wide as a Normal tile at the same height,
  // never a mismatched one-off shape. Images fit inside via object-fit:
  // contain, so nothing is ever cropped — only ever letterboxed.
  cellRatio: string
  // Common height (px) applied to every banner tile at once. 0 = auto (use
  // cellRatio instead). A per-tile Height override still wins over this.
  cellHeight: number
  hoverAnimation: boolean
  hoverEffect: string
  hoverAmount: number
  banners: Ru9BannerItem[]
}

export const ru9MultiBannerGridDefaults: Ru9MultiBannerGridData = {
  bgColor: '#ffffff',
  paddingY: 32,
  layout: 'Tall + Wide + 2 Square',
  gap: 16,
  cellRatio: '1/1',
  // Pre-filled to roughly what a square cell naturally renders at inside the
  // default 3-column bento layout at typical desktop widths, so the field
  // starts already matching what's on screen — the admin then nudges it up
  // or down from there instead of starting from an empty "auto".
  cellHeight: 320,
  hoverAnimation: true,
  hoverEffect: 'Zoom In',
  hoverAmount: 4,
  banners: [
    { imageUrl: '', href: '/shop', widthSpan: 0, heightPx: 0 },
    { imageUrl: '', href: '/shop', widthSpan: 0, heightPx: 0 },
    { imageUrl: '', href: '/shop', widthSpan: 0, heightPx: 0 },
    { imageUrl: '', href: '/shop', widthSpan: 0, heightPx: 0 },
  ],
}

export const ru9MultiBannerGridFields: FieldConfig[] = [
  { key: '_h_section', label: 'Section', type: 'header' },
  { key: 'bgColor',  label: 'Background Colour', type: 'color' },
  { key: 'paddingY', label: 'Vertical Padding (px)', type: 'number', placeholder: '32' },

  { key: '_h_grid', label: 'Grid', type: 'header' },
  { key: 'layout', label: 'Grid Layout', type: 'select',
    options: ['Tall + Wide + 2 Square', '2x2 Equal', '3-Column Equal', '1 Wide Top + 3 Below'] },
  { key: 'gap', label: 'Grid Gap (px)', type: 'number', placeholder: '16' },
  { key: 'cellRatio', label: 'Grid Cell Shape', type: 'select',
    options: ['1/1', '4/3', '3/4', '16/9'],
    optionLabels: { '1/1': 'Square (compact)', '4/3': 'Landscape', '3/4': 'Portrait', '16/9': 'Wide' } },
  { key: 'cellHeight', label: 'Banner Height (px)', type: 'number', step: 10, placeholder: '320' },

  { key: '_h_hover', label: 'Hover', type: 'header' },
  { key: 'hoverAnimation', label: 'Enable Hover Animation', type: 'toggle' },
  { key: 'hoverEffect', label: 'Hover Effect', type: 'select',
    options: ['Lift Up', 'Drop Down', 'Slide Left', 'Slide Right', 'Pop Out', 'Zoom In', 'Glow', 'Tilt Left', 'Tilt Right'],
    visibleIf: (d) => d.hoverAnimation !== false },
  { key: 'hoverAmount', label: 'Hover Amount (px)', type: 'number', placeholder: '4',
    visibleIf: (d) => d.hoverAnimation !== false },

  { key: '_h_banners', label: 'Banners', type: 'header' },
  {
    key: 'banners', label: 'Banner Tiles', type: 'list',
    listFields: [
      { key: 'imageUrl',  label: 'Banner Image', type: 'image', noAspectRatio: true },
      { key: 'href',      label: 'Redirect URL', type: 'url', placeholder: '/shop' },
      { key: 'widthSpan', label: 'Width (columns, 0 = auto)', type: 'number', step: 1,  unit: 'col', placeholder: '0' },
      { key: 'heightPx',  label: 'Height (px, 0 = auto)',     type: 'number', step: 10, unit: 'px',  placeholder: '0' },
    ],
  },
]

// Same effect set/formula as Ru7-Hero-Category-Collection's _ru7HoverCSS.
function _ru9HoverCSS(effect: string, amount: number): string {
  switch (effect) {
    case 'Lift Up':     return `transform:translateY(-${amount}px)`
    case 'Drop Down':   return `transform:translateY(${amount}px)`
    case 'Slide Left':  return `transform:translateX(-${amount}px)`
    case 'Slide Right': return `transform:translateX(${amount}px)`
    case 'Pop Out':     return `transform:scale(${1 + amount / 100})`
    case 'Zoom In':     return `transform:scale(${1 + amount / 100});box-shadow:0 25px 50px rgba(0,0,0,0.15)`
    case 'Glow':        return `box-shadow:0 0 ${amount}px rgba(99,102,241,0.7)`
    case 'Tilt Left':   return `transform:rotate(-${amount}deg)`
    case 'Tilt Right':  return `transform:rotate(${amount}deg)`
    default:            return `transform:translateY(-${amount}px)`
  }
}

// Each preset fixes the desktop column count and a repeating per-slot column
// span (width only — height is never forced, see _ru9TileHtml). Tiles beyond
// the pattern length just cycle back to slot 0. 'Tall + Wide + 2 Square' is
// NOT built from this table — it uses a nested flex structure instead (see
// _ru9BentoGroupHtml) because a flat grid with pinned column-starts breaks
// (tiles overlap and visually "disappear" behind each other) the moment a
// per-tile Width override changes a neighbor's span.
const RU9_LAYOUTS: Record<Exclude<Ru9GridLayout, 'Tall + Wide + 2 Square'>, { columns: number; pattern: number[] }> = {
  '2x2 Equal':            { columns: 2, pattern: [1] },
  '3-Column Equal':       { columns: 3, pattern: [1] },
  '1 Wide Top + 3 Below': { columns: 3, pattern: [3, 1, 1, 1] },
}

// Scales the base "1 unit" cell ratio (e.g. '1/1') by how many column/row
// units a tile spans, e.g. base '1/1' + 2 columns wide → '2/1'. This is what
// keeps every tile in the grid reading as the same compact shape — a Wide
// tile is just N squares' worth of width at the same per-unit height.
function _ru9ScaleRatio(base: string, colUnits: number, rowUnits: number): string {
  const [w, h] = base.split('/').map(Number)
  if (!w || !h) return `${colUnits}/${rowUnits}`
  return `${w * colUnits}/${h * rowUnits}`
}

// cellAspect: a fixed 'W/H' ratio for a self-contained shape, or null to
// instead stretch to 100% of the parent cell (used only for the bento
// preset's left/tall tile, so its height exactly matches whatever height the
// right column (wide + gap + squares) naturally comes out to — perfect top
// AND bottom alignment by construction, rather than an approximated ratio).
// commonHeightPx: the section-wide "Banner Height" field, already scaled by
// the caller for however many row-units this specific tile represents. A
// per-tile Height override always wins over it.
function _ru9TileHtml(banner: Ru9BannerItem, extraStyle: string, cellAspect: string | null, commonHeightPx: number = 0): string {
  const src = productImageSrc(banner.imageUrl)
  // Independent height override: when set, the tile gets a fixed height
  // instead of the shared grid-cell ratio, and the image stretches to fill
  // it (object-fit:fill). Left at 0, the tile uses cellAspect and the image
  // fits inside via object-fit:contain — never cropped, only letterboxed.
  const fixedHeightPx = banner.heightPx > 0 ? banner.heightPx : commonHeightPx > 0 ? commonHeightPx : 0
  const useFixedHeight = fixedHeightPx > 0
  const shapeStyle = useFixedHeight ? `height:${fixedHeightPx}px;` : cellAspect ? `aspect-ratio:${cellAspect};` : `height:100%;`
  const tileStyle = `display:block;min-width:0;${shapeStyle}border-radius:8px;overflow:hidden;${extraStyle}`
  const imgStyle = useFixedHeight
    ? `display:block;width:100%;height:100%;object-fit:fill;transition:transform 300ms ease,box-shadow 300ms ease;`
    : `display:block;width:100%;height:100%;object-fit:contain;transition:transform 300ms ease,box-shadow 300ms ease;`
  const inner = src
    ? `<img src="${src}" alt="" style="${imgStyle}" />`
    : `<div style="width:100%;height:100%;background-color:#2d3748;border:2px dashed #4b5563;box-sizing:border-box;"></div>`

  return banner.href
    ? `<a data-ru9-tile href="${banner.href}" style="${tileStyle}">${inner}</a>`
    : `<div data-ru9-tile style="${tileStyle}">${inner}</div>`
}

// Left tile (tall) + right column (wide on top, 2 squares below it). Each
// side is its own flex container, so tiles can never overlap a neighbor —
// widening one square just shrinks the other, it never collides with the
// left tile the way pinned grid-column-starts did.
function _ru9BentoGroupHtml(group: Ru9BannerItem[], gap: number, cellRatio: string, cellHeight: number): string {
  const [left, wide, sq1, sq2] = group
  const leftFlex = left && left.widthSpan > 0 ? left.widthSpan : 1
  // With no common Banner Height set, align-items:stretch (the flex default,
  // relied on below) makes this cell — and the tall tile inside it, via
  // height:100% — exactly match the right column's natural height. Once a
  // common height IS set, the right column's own height becomes known
  // upfront (wide + gap + squares, all at cellHeight), so the tall tile can
  // just be given that same total directly instead of relying on stretch.
  const leftTileHeight = cellHeight > 0 ? cellHeight * 2 + gap : 0
  const leftHtml = left
    ? `<div data-ru9-cell style="flex:${leftFlex} 1 0%;min-width:0;">${_ru9TileHtml(left, 'width:100%;', null, leftTileHeight)}</div>`
    : ''

  const squares = [sq1, sq2].filter(Boolean) as Ru9BannerItem[]
  const squaresRow = squares.length
    ? `<div style="display:flex;gap:${gap}px;">${squares.map(sq => {
        const units = sq.widthSpan > 0 ? sq.widthSpan : 1
        return `<div data-ru9-cell style="flex:${units} 1 0%;min-width:0;">${_ru9TileHtml(sq, 'width:100%;', _ru9ScaleRatio(cellRatio, units, 1), cellHeight)}</div>`
      }).join('')}</div>`
    : ''
  const rightHtml = (wide || squaresRow)
    ? `<div data-ru9-cell style="flex:1 1 0%;min-width:0;display:flex;flex-direction:column;gap:${gap}px;">
        ${wide ? _ru9TileHtml(wide, 'width:100%;', _ru9ScaleRatio(cellRatio, 2, 1), cellHeight) : ''}
        ${squaresRow}
      </div>`
    : ''

  return `<div data-ru9-bento style="display:flex;gap:${gap}px;">${leftHtml}${rightHtml}</div>`
}

export function renderRu9MultiBannerGrid(data: Ru9MultiBannerGridData): string {
  const gap = data.gap ?? 16
  const cellRatio = data.cellRatio || '1/1'
  const cellHeight = data.cellHeight ?? 0
  const banners = data.banners ?? []

  const hoverCss = data.hoverAnimation !== false
    ? `[data-ru9-tile]:hover img{${_ru9HoverCSS(data.hoverEffect, data.hoverAmount)}}`
    : ''

  let gridHtml: string
  if (data.layout === 'Tall + Wide + 2 Square') {
    const groups: Ru9BannerItem[][] = []
    for (let i = 0; i < banners.length; i += 4) groups.push(banners.slice(i, i + 4))
    gridHtml = `<div style="display:flex;flex-direction:column;gap:${gap}px;">${groups.map(g => _ru9BentoGroupHtml(g, gap, cellRatio, cellHeight)).join('')}</div>`
  } else {
    const { columns, pattern } = RU9_LAYOUTS[data.layout] ?? RU9_LAYOUTS['3-Column Equal']
    const tilesHtml = banners.map((banner, idx) => {
      const colSpan = banner.widthSpan > 0 ? Math.min(banner.widthSpan, columns) : pattern[idx % pattern.length]
      const spanStyle = `width:100%;${colSpan > 1 ? `grid-column:span ${colSpan};` : ''}`
      return _ru9TileHtml(banner, spanStyle, _ru9ScaleRatio(cellRatio, colSpan, 1), cellHeight)
    }).join('')
    gridHtml = `<div data-ru9-grid style="display:grid;grid-template-columns:repeat(${columns},1fr);align-items:start;gap:${gap}px;">${tilesHtml}</div>`
  }

  return `<section data-component-title="Ru9-Multi-Banner-Grid" data-component-props="${encodeURIComponent(JSON.stringify(data))}" style="background:${data.bgColor};padding:${data.paddingY}px 1rem;">
<style>
  [data-ru9-tile]{position:relative;}
  [data-ru9-tile] img{will-change:transform;}
  ${hoverCss}
  @media(max-width:900px){[data-ru9-grid]{grid-template-columns:repeat(2,1fr)!important}[data-ru9-grid]>[data-ru9-tile]{grid-column:span 1!important;}[data-ru9-bento]{flex-wrap:wrap;}[data-ru9-bento]>[data-ru9-cell]{flex:1 1 100%!important;}}
  @media(max-width:560px){[data-ru9-grid]{grid-template-columns:1fr!important}}
</style>
  <div style="max-width:90rem;margin:0 auto;width:100%;">
    ${gridHtml}
  </div>
</section>`
}

// ─── Ru10-Shop-By-Category ─────────────────────────────────────────────────────


export interface Ru10CategoryItem {
  imageUrl: string
  name: string
  description?: string
}

export interface Ru10ShopByCategoryData {
  bgColor: string
  bgImageUrl: string
  overlayColor: string
  overlayOpacity: number
  paddingY: number
  paddingX: number
  fontFamily: string

  showTitle: boolean
  title: string
  titleAlign: string
  titleFontSize: number
  titleFontWeight: string
  titleColor: string
  titleFont: string

  showCta: boolean
  ctaLabel: string
  ctaHref: string
  ctaBgColor: string
  ctaTextColor: string
  ctaBorderRadius: number
  ctaFont: string

  categoryLayout: string
  maxCategories: number
  cardGap: number
  cardBorderRadius: number
  cardBorderColor: string
  cardBorderWidth: number
  cardAspectRatio: string
  cardObjectPosition: string
  categoryFontSize: number
  categoryFontWeight: string
  categoryColor: string
  categoryFont: string

  cardAnimation: boolean
  hoverEffect: string
  hoverAmount: number
  animationDuration: number

  displayLimit: string
  categories: Ru10CategoryItem[]
}

export const ru10ShopByCategoryDefaults: Ru10ShopByCategoryData = {
  bgColor: '#ffffff',
  bgImageUrl: '',
  overlayColor: '#000000',
  overlayOpacity: 0,
  paddingY: 48,
  paddingX: 32,
  fontFamily: '',

  showTitle: true,
  title: 'Shop by Category',
  titleAlign: 'left',
  titleFontSize: 28,
  titleFontWeight: '700',
  titleColor: '#111827',
  titleFont: '',

  showCta: true,
  ctaLabel: 'Browse all products →',
  ctaHref: '/shop',
  ctaBgColor: '#16a34a',
  ctaTextColor: '#ffffff',
  ctaBorderRadius: 999,
  ctaFont: '',

  categoryLayout: 'Wrap to Rows',
  maxCategories: 5,
  cardGap: 16,
  cardBorderRadius: 12,
  cardBorderColor: '#d1d5db',
  cardBorderWidth: 1,
  cardAspectRatio: '1 / 1',
  cardObjectPosition: 'top',
  categoryFontSize: 15,
  categoryFontWeight: '600',
  categoryColor: '#111827',
  categoryFont: '',

  cardAnimation: false,
  hoverEffect: 'Lift Up',
  hoverAmount: 6,
  animationDuration: 300,

  displayLimit: 'All',
  categories: [],
}

export const ru10ShopByCategoryFields: FieldConfig[] = [
  { key: '_h_font', label: 'Font', type: 'header' },
  fontField('fontFamily', 'Font Family'),

  { key: '_h_section', label: 'Section', type: 'header' },
  { key: 'bgImageUrl', label: 'Background Image', type: 'image', noAspectRatio: true },
  { key: 'bgColor', label: 'Background Colour (fallback / overlay base)', type: 'color' },
  { key: 'overlayColor', label: 'Overlay Colour', type: 'color' },
  { key: 'overlayOpacity', label: 'Overlay Opacity (%)', type: 'number', unit: '%', step: 5, placeholder: '0' },
  { key: 'paddingY', label: 'Vertical Padding (px)', type: 'number', placeholder: '48' },
  { key: 'paddingX', label: 'Horizontal Padding (px)', type: 'number', placeholder: '32' },

  { key: '_h_title', label: 'Title', type: 'header' },
  { key: 'showTitle', label: 'Show Title', type: 'toggle' },
  { key: 'title', label: 'Title', type: 'text', placeholder: 'e.g. Shop by Category' },
  { key: 'titleAlign', label: 'Title Alignment', type: 'align' },
  { key: 'titleFontSize', label: 'Title Size (px)', type: 'number', placeholder: '28' },
  { key: 'titleFontWeight', label: 'Title Weight', type: 'select', options: ['400', '500', '600', '700', '800', '900'] },
  { key: 'titleColor', label: 'Title Colour', type: 'color' },
  fontField('titleFont', 'Title Font'),

  { key: '_h_cta', label: 'CTA Button', type: 'header' },
  { key: 'showCta', label: 'Show CTA Button', type: 'toggle' },
  { key: 'ctaLabel', label: 'Button Text', type: 'text', placeholder: 'e.g. Browse all products →' },
  { key: 'ctaHref', label: 'Button URL', type: 'url', placeholder: '/shop' },
  { key: 'ctaBgColor', label: 'Button Background', type: 'color' },
  { key: 'ctaTextColor', label: 'Button Text Colour', type: 'color' },
  { key: 'ctaBorderRadius', label: 'Button Border Radius (px)', type: 'number', placeholder: '999' },
  fontField('ctaFont', 'Button Font'),

  { key: '_h_grid', label: 'Card Style', type: 'header' },
  { key: 'categoryLayout', label: 'Layout', type: 'select', options: ['Wrap to Rows', 'Horizontal Scroll'] },
  { key: 'maxCategories', label: 'Categories Per Row', type: 'number', placeholder: '5' },
  { key: 'cardGap', label: 'Card Gap (px)', type: 'number', placeholder: '16' },
  { key: 'cardBorderRadius', label: 'Card Border Radius (px)', type: 'number', placeholder: '12' },
  { key: 'cardBorderColor', label: 'Card Border Colour', type: 'color' },
  { key: 'cardBorderWidth', label: 'Card Border Thickness (px)', type: 'number', step: 1, placeholder: '1' },
  { key: 'cardAspectRatio', label: 'Card Image Aspect Ratio', type: 'select', options: ['1 / 1', '4 / 5', '3 / 4', '16 / 9'] },
  { key: 'cardObjectPosition', label: 'Image Position', type: 'select', options: ['top', 'center', 'bottom'] },
  { key: 'categoryFontSize', label: 'Category Name Size (px)', type: 'number', placeholder: '15' },
  { key: 'categoryFontWeight', label: 'Category Name Weight', type: 'select', options: ['400', '500', '600', '700', '800', '900'] },
  { key: 'categoryColor', label: 'Category Name Colour', type: 'color' },
  fontField('categoryFont', 'Category Name Font'),

  { key: '_h_animation', label: 'Hover Animation', type: 'header' },
  { key: 'cardAnimation', label: 'Enable Hover Animation', type: 'toggle' },
  { key: 'hoverEffect', label: 'Animation Type', type: 'select', options: ['Lift Up', 'Drop Down', 'Slide Left', 'Slide Right', 'Pop Out', 'Zoom In', 'Glow', 'Tilt Left', 'Tilt Right'], visibleIf: (d) => d.cardAnimation === true },
  { key: 'hoverAmount', label: 'Animation Amount', type: 'number', unit: 'px', step: 1, placeholder: '6', visibleIf: (d) => d.cardAnimation === true },
  { key: 'animationDuration', label: 'Animation Duration', type: 'number', unit: 'ms', step: 50, placeholder: '300', visibleIf: (d) => d.cardAnimation === true },

  { key: '_h_categories', label: 'Categories', type: 'header' },
  { key: 'syncRu10CategoriesFromApi', label: 'Sync Categories from API', type: 'button' },
  { key: 'displayLimit', label: 'Number of Categories to Show', type: 'select', options: ['All', ...Array.from({ length: 10 }, (_, i) => String(i + 1))] },
  {
    key: 'categories', label: 'Categories', type: 'list', siteSpecific: true,
    listFields: [
      { key: 'imageUrl', label: 'Image', type: 'image', noAspectRatio: true },
      { key: 'name', label: 'Category Name', type: 'text', placeholder: 'e.g. Apparel' },
      { key: 'description', label: 'Shop Page Banner Description (optional)', type: 'textarea', placeholder: 'Shown as a banner at the top of this category\'s Shop page. Leave blank to show no banner.' },
    ],
  },
]

// Categories are a static list, synced on-demand from /api/categories via the
// "Sync Categories from API" button — identical mechanism to
// Ru7-Hero-Category-Collection's syncRu7CategoriesFromApi (see
// EditorSidebar.client.vue), not a live per-page-load fetch. This keeps full
// per-card image/URL control and needs no client-side hydration handler.
//
// Cards are sized as a fixed fraction of the row (1 / maxCategories) via
// flexbox rather than a stretch-to-fill CSS grid, so syncing fewer categories
// than maxCategories (e.g. 2-3 instead of 5) keeps the cards the same
// compact size instead of blowing them up to fill the empty space — they
// just leave the row partially empty, left-aligned.
export function renderRu10ShopByCategory(data: Ru10ShopByCategoryData): string {
  const maxCategories = Number(data.maxCategories) || 5
  const gap = data.cardGap ?? 16

  // A background image switches this from the default left-title/right-button
  // row into a centered hero-style layout — title, button and the category
  // row all centered over the image, matching a banner-with-photo look
  // rather than a plain toolbar-style header.
  const bgImgSrc = productImageSrc(data.bgImageUrl)
  const hasBgImage = !!bgImgSrc

  const titleHtml = data.showTitle !== false && data.title
    ? `<h2 style="margin:0;font-size:min(${data.titleFontSize}px,7vw);font-weight:${data.titleFontWeight};color:${data.titleColor};text-align:${data.titleAlign || 'left'};${fontCss(data.titleFont, data.fontFamily)}">${data.title}</h2>`
    : ''

  const ctaHtml = data.showCta !== false
    ? `<a href="${data.ctaHref}" style="display:inline-block;flex-shrink:0;padding:0.7rem 1.5rem;background:${data.ctaBgColor};color:${data.ctaTextColor};border-radius:${data.ctaBorderRadius}px;text-decoration:none;font-size:0.875rem;font-weight:600;white-space:nowrap;${fontCss(data.ctaFont, data.fontFamily)}">${data.ctaLabel}</a>`
    : ''

  // The title sits in its own flex:1 wrapper (not directly as a shrink-wrapped
  // flex item) so titleAlign's text-align actually has spare room to center/
  // right-align within — text-align does nothing on a box that's already
  // exactly as wide as its own single-line text. The CTA button keeps its
  // own natural size and still lands flush right, same as before.
  const headerHtml = (titleHtml || ctaHtml)
    ? `<div style="display:flex;align-items:center;gap:1rem;flex-wrap:wrap;margin-bottom:24px;">
        <div style="flex:1;min-width:0;">${titleHtml}</div>
        ${ctaHtml}
      </div>`
    : ''

  const fallbackIcon = `<svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#9ca3af" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>`
  const fallbackBg = '#374151'

  // Before the admin ever clicks "Sync Categories from API", data.categories
  // is empty — show 5 placeholder cards (dark-grey fallback icon, generic
  // label) so the block isn't a blank strip in the builder. The moment a
  // sync happens, this placeholder set is fully replaced by whatever real
  // categories the company actually has.
  //
  // maxCategories is "categories per row", not a hard cap on how many show
  // in total — every synced category is rendered (nothing is ever silently
  // hidden just because a company has more categories than one row holds);
  // the grid's flex-wrap below carries the extras onto additional rows at
  // the same fixed per-card size instead of truncating or stretching.
  // "Number of Categories to Show" caps how many of the synced categories
  // actually render — independent of maxCategories (which is just the
  // per-row count). 'All' (the default) keeps every synced category, same
  // as before this field existed.
  const allRawCategories = Array.isArray(data.categories) ? data.categories : []
  const displayLimit = data.displayLimit && data.displayLimit !== 'All' ? Number(data.displayLimit) : null
  const rawCategories = displayLimit && displayLimit > 0 ? allRawCategories.slice(0, displayLimit) : allRawCategories
  const isPlaceholderSet = rawCategories.length === 0
  const categories = rawCategories.length > 0
    ? rawCategories
    : Array.from({ length: 5 }, () => ({ imageUrl: '', name: 'Category', description: '' }))

  // "Wrap to Rows" (default): extras beyond maxCategories flow onto additional
  // rows at the same fixed per-card size — see the responsive shrink rules
  // below, which reduce cards-per-row (not card count shown) on narrower
  // screens.
  // "Horizontal Scroll": extras never wrap or push the section taller —
  // the row becomes a swipeable/scrollable strip instead, and precisely
  // because there's always horizontal room to scroll into, card size stays
  // exactly as configured at every screen width (no responsive shrink rules
  // are emitted for this mode at all).
  const isSlider = data.categoryLayout === 'Horizontal Scroll'

  // Fixed per-card width: as if the row always held `maxCategories` cards —
  // this is what keeps fewer real categories compact instead of stretched.
  const cardBasis = (count: number) => `calc((100% - ${(count - 1) * gap}px) / ${count})`

  const cards = categories.map((cat) => {
    const name = cat.name || 'Category'
    const slug = name.trim().toLowerCase().replace(/\s+/g, '-')
    // No admin-entered URL any more — this slug-based link is only the
    // pre-hydration fallback. loadRu10CategoryLinks (rubikx-hydration.client.ts)
    // overwrites it on mount with the real category's live URL, matched by
    // name against /api/categories — same fetch-driven approach the navbar's
    // CategoryNav shell (loadCategories) already uses, so the link is never
    // stale or hand-typed.
    // The card's `description` is NOT carried in the link: it's published once
    // per site as the `category-banners` CMS entry (see publishPage() in
    // pages/index.vue), which the shop page looks up by this same category.
    const href = isPlaceholderSet ? '#' : (slug ? `/shop?category=${slug}` : '#')
    const imgSrc = productImageSrc(cat.imageUrl)
    const imageHtml = imgSrc
      ? `<img src="${imgSrc}" alt="${name}" style="width:100%;height:100%;object-fit:cover;object-position:${data.cardObjectPosition || 'top'};transition:transform 0.3s ease;will-change:transform;" />`
      : `<div style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;">${fallbackIcon}</div>`

    const cardSizeStyle = isSlider
      ? `flex:0 0 ${cardBasis(maxCategories)};max-width:${cardBasis(maxCategories)};scroll-snap-align:start;`
      : `flex:0 0 ${cardBasis(maxCategories)};max-width:${cardBasis(maxCategories)};`

    return `<a data-ru10-card data-cat-name="${isPlaceholderSet ? '' : name}" href="${href}" style="${cardSizeStyle}min-width:0;display:flex;flex-direction:column;align-items:center;gap:10px;text-decoration:none;">
      <div style="width:100%;aspect-ratio:${data.cardAspectRatio || '1 / 1'};border-radius:${data.cardBorderRadius}px;overflow:hidden;background:${fallbackBg};border:${data.cardBorderWidth ?? 1}px solid ${data.cardBorderColor || '#d1d5db'};">${imageHtml}</div>
      <p style="margin:0;width:100%;font-size:${data.categoryFontSize}px;font-weight:${data.categoryFontWeight};color:${data.categoryColor};text-align:center;overflow-wrap:break-word;${fontCss(data.categoryFont, data.fontFamily)}">${name}</p>
    </a>`
  }).join('')

  // Cards keep shrinking to fit as the viewport narrows: desktop shows the
  // full configured maxCategories per row, then progressively fewer per row
  // (capped, never stretched) down to 2-up on the smallest phones — same
  // fixed-basis-not-stretch approach as the base layout, just at a smaller
  // per-breakpoint count. Only applies in "Wrap to Rows" mode — the whole
  // point of "Horizontal Scroll" is that card size never has to change,
  // there's always room to scroll into instead.
  // capAt() is the row's actual capacity at a given tier — never more than
  // maxCategories even on the widest breakpoint bucket, so a low "Categories
  // Per Row" setting is still respected.
  const capAt = (tierCap: number) => Math.min(maxCategories, tierCap)
  const basisAt = (tierCap: number) => cardBasis(capAt(tierCap))

  // When the synced categories don't fill a full row (e.g. a company has 2-3
  // categories but "Categories Per Row" is 5), center the row instead of
  // leaving it left-hugged with empty space on the right — this is what makes
  // 2 categories sit together in the middle, 3 read as left/center/right, etc.
  // Only applies to a genuinely single row: once synced categories overflow
  // past maxCategories the existing left-aligned wrap (partially-empty
  // trailing row) is kept as-is, since justify-content applies per wrapped
  // line and centering a leftover partial line independently of the full
  // ones above it isn't what was asked for here.
  const fitsSingleRow = !isSlider && rawCategories.length > 0 && rawCategories.length <= maxCategories

  // A centered partial row also gets pulled apart a bit more than the tight
  // per-card gap used for a full row — e.g. 2 categories out of 5 leaves 3
  // "slots" of empty room, so give them noticeably more breathing space
  // instead of just nudging them together at the same snug gap (capped at 3
  // extra slots so it stays proportionate even when maxCategories is large).
  // This has to be recomputed per responsive tier (not just once for
  // desktop): each breakpoint caps the row at fewer cards (capAt above), so
  // the same real card count has less — or no — leftover room to spread into
  // once the row's own capacity has shrunk down to it. Reusing one gap value
  // everywhere would overflow the row on narrower screens, since basisAt()'s
  // card width is sized assuming only the plain per-card gap.
  const gapAt = (tierCap: number) => {
    if (!fitsSingleRow) return gap
    const cap = capAt(tierCap)
    if (rawCategories.length >= cap) return gap
    const leftover = Math.min(cap - rawCategories.length, 3)
    return gap + gap * leftover
  }
  const rowGap = gapAt(maxCategories)

  const styleRules = [
    // Hovering a card zooms its image in slightly — clipped to the card's
    // own rounded corners since the image sits inside an overflow:hidden
    // container, so it never spills outside the card.
    `[data-ru10-card]:hover img{transform:scale(1.08);}`,
    ...(isSlider
      ? []
      : [
          `@media(max-width:1024px){[data-ru10-grid]{gap:${gapAt(4)}px!important;}[data-ru10-grid] [data-ru10-card]{flex-basis:${basisAt(4)}!important;max-width:${basisAt(4)}!important;}}`,
          `@media(max-width:768px){[data-ru10-grid]{gap:${gapAt(3)}px!important;}[data-ru10-grid] [data-ru10-card]{flex-basis:${basisAt(3)}!important;max-width:${basisAt(3)}!important;}}`,
          `@media(max-width:480px){[data-ru10-grid]{gap:${gapAt(2)}px!important;}[data-ru10-grid] [data-ru10-card]{flex-basis:${basisAt(2)}!important;max-width:${basisAt(2)}!important;}}`,
        ]),
  ]

  // Hover animation — same effect set / formula as Ru7-Hero-Category-Collection.
  // When cardAnimation is on, the card itself transitions and the image-zoom
  // rule above is suppressed (the card-level effect takes over).
  const _ru10HoverCSS = (effect: string, amount: number): string => {
    switch (effect) {
      case 'Lift Up':     return `transform:translateY(-${amount}px)`
      case 'Drop Down':   return `transform:translateY(${amount}px)`
      case 'Slide Left':  return `transform:translateX(-${amount}px)`
      case 'Slide Right': return `transform:translateX(${amount}px)`
      case 'Pop Out':     return `transform:scale(${1 + amount / 100})`
      case 'Zoom In':     return `transform:scale(${1 + amount / 100});box-shadow:0 25px 50px rgba(0,0,0,0.15)`
      case 'Glow':        return `box-shadow:0 0 ${amount}px rgba(99,102,241,0.7)`
      case 'Tilt Left':   return `transform:rotate(-${amount}deg)`
      case 'Tilt Right':  return `transform:rotate(${amount}deg)`
      default:            return `transform:translateY(-${amount}px)`
    }
  }

  if (data.cardAnimation) {
    const dur = data.animationDuration ?? 300
    // Replace the default image-zoom with the card-level transition so both
    // don't fight each other — card moves, image stays still inside it.
    styleRules[0] = `[data-ru10-card]:hover img{transform:none;}`
    styleRules.push(`[data-ru10-card]{transition:transform ${dur}ms ease,box-shadow ${dur}ms ease}`)
    styleRules.push(`[data-ru10-card]:hover{${_ru10HoverCSS(data.hoverEffect ?? 'Lift Up', data.hoverAmount ?? 6)}}`)
  }

  // Responsive on every axis: horizontal/vertical padding both scale down
  // via vw-clamping (not just a fixed px value) so the section never keeps
  // oversized whitespace on narrow screens, and the background image always
  // fills the section (fixed center/cover — no separate position/size
  // fields to misconfigure) and re-crops naturally as the viewport changes —
  // no fixed section height is ever imposed, so it grows/shrinks with content.
  const sectionBgStyle = hasBgImage
    ? `background:url('${bgImgSrc}') center/cover no-repeat;background-color:${data.bgColor};position:relative;`
    : `background:${data.bgColor};`

  const overlayOpacity = Math.min(100, Math.max(0, data.overlayOpacity ?? 0)) / 100
  const overlayHtml = hasBgImage && overlayOpacity > 0
    ? `<div style="position:absolute;inset:0;background:${hexToRgba(data.overlayColor, overlayOpacity)};pointer-events:none;"></div>`
    : ''

  const gridStyle = isSlider
    ? `display:flex;flex-wrap:nowrap;overflow-x:auto;scroll-snap-type:x mandatory;-webkit-overflow-scrolling:touch;gap:${gap}px;padding-bottom:4px;`
    : `display:flex;flex-wrap:wrap;gap:${rowGap}px;${(hasBgImage || fitsSingleRow) ? 'justify-content:center;' : ''}`

  const innerHtml = `<div style="max-width:90rem;margin:0 auto;${hasBgImage ? 'position:relative;z-index:1;' : ''}">
    ${headerHtml}
    <div data-ru10-grid data-rubikx-component="Ru10ShopByCategory" data-on-mount="loadRu10CategoryLinks" style="${gridStyle}">
      ${cards}
    </div>
  </div>`

  return `<section data-component-title="Ru10-Shop-By-Category" data-component-props="${encodeURIComponent(JSON.stringify(data))}" style="${sectionBgStyle}padding:min(${data.paddingY}px,10vw) min(${data.paddingX}px,6vw);${fontCss(undefined, data.fontFamily)}">
  <style>${styleRules.join('')}</style>
  ${overlayHtml}
  ${innerHtml}
</section>`
}

// Ru1-FAQ subtitle link target: a plain email address ("support@acme.com")
// gets mailto: added so clicking it opens the visitor's mail app instead of
// being treated as a relative page path. Anything else (mailto:…, https://…,
// /contact, #) is returned unchanged.
function ru1FaqLinkHref(raw: string | undefined): string {
  const v = (raw ?? '').trim()
  return /^[^\s@\/:]+@[^\s@\/:]+\.[^\s@\/:]+$/.test(v) ? `mailto:${v}` : v
}

export function renderRu1Faq(data: Ru1FaqData): string {
  const weightMap: Record<string, string> = { Normal: '400', Medium: '500', Semibold: '600', Bold: '700', Extrabold: '800' }
  const fontWeight = weightMap[data.titleWeight] ?? '600'
  const subtitleWeight = weightMap[data.subtitleWeight] ?? '400'

  // Native <details>/<summary>: toggles with zero JavaScript, so it works on the
  // published page (where inline onclick is stripped and our hydration script
  // may not run) exactly as in the builder. +/− icon is CSS-driven.
  const faqStyle = `<style>
.ru1-faq-d>summary{list-style:none;}
.ru1-faq-d>summary::-webkit-details-marker{display:none;}
.ru1-faq-d .ru1-faq-icon::after{content:'+';}
.ru1-faq-d[open] .ru1-faq-icon::after{content:'\\2212';}
</style>`
  const faqAlign = data.faqAlign || 'left'
  const faqItems = (data.faqs ?? []).map((faq, faqIdx) => `
    <details class="ru1-faq-item ru1-faq-d" style="border-top:1px solid ${data.dividerColor};padding:1.5rem 0;">
      <summary style="display:flex;width:100%;align-items:flex-start;justify-content:space-between;cursor:pointer;padding:0;">
        <span data-field-key="question" data-list-key="faqs" data-list-index="${faqIdx}" style="flex:1;font-size:1rem;font-weight:600;line-height:1.75;color:${data.questionColor};text-align:${faqAlign};${fontCss(data.questionFont, data.fontFamily)}">${faq.question}</span>
        <span style="margin-left:1.5rem;display:flex;height:1.75rem;align-items:center;flex-shrink:0;">
          <span class="ru1-faq-icon" style="font-size:1.375rem;font-weight:300;color:${data.iconColor};line-height:1;user-select:none;"></span>
        </span>
      </summary>
      <div class="ru1-faq-ans" style="margin-top:0.5rem;padding-right:3rem;">
        <p data-field-key="answer" data-list-key="faqs" data-list-index="${faqIdx}" style="font-size:1rem;line-height:1.75;color:${data.answerColor};margin:0;text-align:${faqAlign};${fontCss(data.answerFont, data.fontFamily)}">${faq.answer}</p>
      </div>
    </details>`).join('\n')

  return `<section data-component-title="Ru1-FAQ" data-component-props="${encodeURIComponent(JSON.stringify(data))}" style="background:${data.sectionBgColor};padding:6rem 0;${fontCss(undefined, data.fontFamily)}">
  <div style="max-width:100rem;margin:0 auto;padding:min(4rem,10vw) min(2rem,6vw);box-sizing:border-box;width:100%;">
      <h2 style="font-size:min(2.5rem,7vw);font-weight:${fontWeight};letter-spacing:-0.025em;color:${data.titleColor};text-align:${data.titleAlign};margin:0 0 1.5rem;${fontCss(data.titleFont, data.fontFamily)}">${data.title}</h2>
      <p style="font-size:1rem;line-height:1.75;font-weight:${subtitleWeight};color:${data.subtitleColor};text-align:${data.subtitleAlign};margin:0 0 4rem;${fontCss(data.subtitleFont, data.fontFamily)}">${data.subtitleText} <a href="${ru1FaqLinkHref(data.subtitleLinkHref)}" style="font-weight:600;color:${data.subtitleLinkColor};text-decoration:none;" onmouseover="this.style.opacity='0.75'" onmouseout="this.style.opacity='1'">${data.subtitleLinkText}</a> ${data.subtitleAfterLink}</p>
      ${faqStyle}
      <div data-rubikx-component="FaqAccordion" data-on-mount="loadFaqAccordion" style="border-bottom:1px solid ${data.dividerColor};">
        ${faqItems}
      </div>
  </div>
</section>`
}

// ─── Ru2-FAQ+Banner ──────────────────────────────────────────────────────────
// Banner (colour or background image + aspect ratio) + breadcrumb + page title
// + a flat list of question dropdowns. Each question is a native <details>/
// <summary> that toggles on its own on the published page. Inside the builder
// (where the library intercepts clicks for block selection) the loadFaqAccordion
// hydration handler drives the toggle manually so it works there too.


export interface Ru2FaqBannerData {
  fontFamily: string
  bannerBgColor: string
  bannerImage: string
  bannerImageAspectRatio: string
  // Focal point (0-100, default 50/50 = center) and zoom (100-300, default
  // 100 = no zoom) for bannerImage — set via the ImageFocalPointField
  // control in the sidebar (field.focalPoint, see useBlockRegistry.ts).
  bannerImageFocalX: number
  bannerImageFocalY: number
  bannerImageZoom: number
  bannerTitle: string
  bannerTitleColor: string
  bannerTitleAlign: string
  bannerHeight: number
  bannerTitleFont: string
  showBreadcrumb: boolean
  breadcrumbHomeHref: string
  breadcrumbLabel: string
  breadcrumbColor: string
  showPageTitle: boolean
  pageTitle: string
  pageTitleColor: string
  pageTitleFont: string
  sectionBgColor: string
  contentPaddingX: number
  questionColor: string
  questionFont: string
  answerColor: string
  answerFont: string
  itemBgColor: string
  dividerColor: string
  chevronColor: string
  faqs: Array<{ question: string; answer: string }>
}

export const ru2FaqBannerDefaults: Ru2FaqBannerData = {
  fontFamily: '',
  bannerBgColor: '#0f1b2d',
  bannerImage: '',
  bannerImageAspectRatio: 'Auto',
  bannerImageFocalX: 50,
  bannerImageFocalY: 50,
  bannerImageZoom: 100,
  bannerTitle: 'Frequently Asked Questions',
  bannerTitleColor: '#ffffff',
  bannerTitleAlign: 'left',
  bannerHeight: 220,
  bannerTitleFont: '',
  showBreadcrumb: true,
  breadcrumbHomeHref: '/',
  breadcrumbLabel: 'Frequently Asked Questions',
  breadcrumbColor: '#6b7280',
  showPageTitle: true,
  pageTitle: 'Frequently Asked Questions',
  pageTitleColor: '#0a1e5e',
  pageTitleFont: '',
  sectionBgColor: '#ffffff',
  contentPaddingX: 32,
  questionColor: '#111827',
  questionFont: '',
  answerColor: '#374151',
  answerFont: '',
  itemBgColor: '#f5f6f8',
  dividerColor: '#e5e7eb',
  chevronColor: '#0a1e5e',
  faqs: [
    { question: 'What is the swag store?', answer: 'An online merchandise store for employees to purchase branded apparel and non-apparel gear, such as T-shirts, water bottles, notebooks and more.' },
    { question: 'Who can shop here?', answer: 'The store is available to all current employees. Sign in with your work account to start shopping.' },
    { question: 'What products are available?', answer: 'We stock a rotating range of apparel and accessories. New items are added regularly, so check back often.' },
    { question: 'How do I access the store?', answer: 'Use your company credentials to log in. If you have trouble signing in, contact your administrator.' },
    { question: 'How long does shipping take?', answer: 'Orders are typically processed within 2–3 business days and delivered within 5–7 business days.' },
    { question: 'What payment methods are accepted?', answer: 'We accept major credit cards, and payroll deduction where available.' },
  ],
}

export const ru2FaqBannerFields: FieldConfig[] = [
  { key: '_h_font', label: 'Font', type: 'header' },
  fontField('fontFamily', 'Font Family'),

  { key: '_h_banner', label: 'Banner', type: 'header' },
  { key: 'bannerBgColor',    label: 'Banner Background', type: 'color' },
  { key: 'bannerImage',      label: 'Banner Image (URL)', type: 'image', focalPoint: true },
  { key: 'bannerTitle',      label: 'Banner Title',      type: 'text', placeholder: 'e.g. Frequently Asked Questions' },
  { key: 'bannerTitleColor', label: 'Banner Title Colour', type: 'color' },
  { key: 'bannerTitleAlign', label: 'Banner Title Alignment', type: 'select', options: ['left', 'center', 'right'] },
  { key: 'bannerHeight',     label: 'Banner Height', type: 'number', unit: 'px', step: 10, placeholder: '220' },
  fontField('bannerTitleFont', 'Banner Title Font'),

  { key: '_h_breadcrumb', label: 'Breadcrumb', type: 'header' },
  { key: 'showBreadcrumb',     label: 'Show Breadcrumb',   type: 'toggle' },
  { key: 'breadcrumbHomeHref', label: 'Home Link URL',     type: 'url', placeholder: '/' },
  { key: 'breadcrumbLabel',    label: 'Current Page Label', type: 'text', placeholder: 'e.g. Frequently Asked Questions' },
  { key: 'breadcrumbColor',    label: 'Breadcrumb Colour', type: 'color' },

  { key: '_h_pagetitle', label: 'Page Title', type: 'header' },
  { key: 'showPageTitle',  label: 'Show Page Title',  type: 'toggle' },
  { key: 'pageTitle',      label: 'Page Title Text',  type: 'text', placeholder: 'e.g. Frequently Asked Questions' },
  { key: 'pageTitleColor', label: 'Page Title Colour', type: 'color' },
  fontField('pageTitleFont', 'Page Title Font'),

  { key: '_h_section', label: 'Section', type: 'header' },
  { key: 'sectionBgColor', label: 'Section Background', type: 'color' },
  { key: 'contentPaddingX', label: 'Breadcrumb/FAQ Side Padding (px)', type: 'number',
    placeholder: '32 — horizontal margin for breadcrumb, page title and FAQ list (banner unaffected)' },

  { key: '_h_accordion', label: 'Accordion & Colours', type: 'header' },
  { key: 'questionColor', label: 'Question Colour', type: 'color' },
  fontField('questionFont', 'Question Font'),
  { key: 'answerColor',   label: 'Answer Colour',   type: 'color' },
  fontField('answerFont', 'Answer Font'),
  { key: 'itemBgColor',   label: 'Answer Background', type: 'color' },
  { key: 'dividerColor',  label: 'Divider Line Colour', type: 'color' },
  { key: 'chevronColor',  label: 'Chevron Colour',   type: 'color' },

  { key: '_h_faqs', label: 'FAQ Items', type: 'header' },
  {
    key: 'faqs', label: 'FAQ Items', type: 'list',
    listFields: [
      { key: 'question', label: 'Question', type: 'text', placeholder: 'e.g. What is the swag store?' },
      { key: 'answer',   label: 'Answer',   type: 'textarea', placeholder: 'e.g. An online merchandise store…' },
    ],
  },
]

export function renderRu2FaqBanner(data: Ru2FaqBannerData): string {
  const bannerAlignMap: Record<string, string> = { left: 'flex-start', center: 'center', right: 'flex-end' }
  const bannerItems = bannerAlignMap[data.bannerTitleAlign] ?? 'flex-start'
  const bannerTextAlign = data.bannerTitleAlign ?? 'left'

  // Optional banner background image + aspect ratio (Auto = height from padding).
  const bannerImg = productImageSrc(data.bannerImage)
  const aspectRatioMap: Record<string, string> = {
    'Wide (16:9)':      'aspect-ratio:16/9;',
    'Standard (4:3)':   'aspect-ratio:4/3;',
    'Square (1:1)':     'aspect-ratio:1/1;',
    'Tall (3:4)':       'aspect-ratio:3/4;',
    'Cinematic (21:9)': 'aspect-ratio:21/9;',
  }
  const bannerAspect = (data.bannerImageAspectRatio && data.bannerImageAspectRatio !== 'Auto')
    ? (aspectRatioMap[data.bannerImageAspectRatio] ?? '')
    : ''

  // Focal point (0-100, default 50/50 = center) and zoom (default 100 = no
  // zoom) — set via the ImageFocalPointField control, see useBlockRegistry.ts.
  const focalX = Number.isFinite(data.bannerImageFocalX) ? data.bannerImageFocalX : 50
  const focalY = Number.isFinite(data.bannerImageFocalY) ? data.bannerImageFocalY : 50
  const zoom = Number.isFinite(data.bannerImageZoom) && data.bannerImageZoom > 0 ? data.bannerImageZoom : 100
  // An <img> (not a CSS background) so zoom can scale from the chosen focal
  // point via transform — background-size has no equivalent for "zoom in
  // past cover, centered on a point".
  const bannerImageHtml = bannerImg
    ? `<img src="${bannerImg}" alt="" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:${focalX}% ${focalY}%;transform:scale(${zoom / 100});transform-origin:${focalX}% ${focalY}%;" />`
    : ''

  const breadcrumbHtml = data.showBreadcrumb !== false
    ? `<nav style="max-width:80rem;margin:0 auto;padding:1.25rem ${data.contentPaddingX}px 0;display:flex;align-items:center;gap:0.5rem;font-size:0.875rem;color:${data.breadcrumbColor};">
        <a href="${data.breadcrumbHomeHref}" aria-label="Home" style="display:inline-flex;color:${data.breadcrumbColor};text-decoration:none;">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none"><path d="M3 10.5 12 3l9 7.5M5 9.5V20a1 1 0 0 0 1 1h4v-6h4v6h4a1 1 0 0 0 1-1V9.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>
        </a>
        <span style="opacity:0.6;">&rsaquo;</span>
        <span>${data.breadcrumbLabel}</span>
      </nav>`
    : ''

  const pageTitleHtml = data.showPageTitle !== false
    ? `<h2 style="max-width:80rem;margin:0 auto;padding:1rem ${data.contentPaddingX}px 0;font-size:min(2rem,6vw);font-weight:700;color:${data.pageTitleColor};${fontCss(data.pageTitleFont, data.fontFamily)}">${data.pageTitle}</h2>`
    : ''

  // Native <details>/<summary> dropdown per question — the browser toggles it
  // with zero JavaScript, so it works identically in the builder canvas and on
  // the published page (no hydration, no click-interception issues). A small
  // <style> block hides the default marker and rotates our chevron when open.
  const faqStyle = `<style>
.ru2-faqb-item>summary{list-style:none;}
.ru2-faqb-item>summary::-webkit-details-marker{display:none;}
.ru2-faqb-item[open] .ru2-faqb-chev{transform:rotate(180deg);}
</style>`
  const itemsHtml = (data.faqs ?? []).map((faq, faqIdx) => {
    return `
      <details class="ru2-faqb-item" style="border-top:1px solid ${data.dividerColor};">
        <summary style="display:flex;align-items:center;justify-content:space-between;gap:1.5rem;cursor:pointer;padding:1.25rem 0;">
          <span data-field-key="question" data-list-key="faqs" data-list-index="${faqIdx}" style="font-size:1rem;font-weight:700;line-height:1.5;color:${data.questionColor};${fontCss(data.questionFont, data.fontFamily)}">${faq.question}</span>
          <svg class="ru2-faqb-chev" width="20" height="20" viewBox="0 0 24 24" fill="none" style="flex-shrink:0;transition:transform 200ms ease;"><path d="M6 9l6 6 6-6" stroke="${data.chevronColor}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
        </summary>
        <div style="background:${data.itemBgColor};padding:1.25rem 1.5rem;margin-bottom:1rem;border-radius:4px;">
          <p data-field-key="answer" data-list-key="faqs" data-list-index="${faqIdx}" style="font-size:0.95rem;line-height:1.7;color:${data.answerColor};margin:0;${fontCss(data.answerFont, data.fontFamily)}">${faq.answer}</p>
        </div>
      </details>`
  }).join('')

  return `<section data-component-title="Ru2-FAQ+Banner" data-component-props="${encodeURIComponent(JSON.stringify(data))}" style="background:${data.sectionBgColor};${fontCss(undefined, data.fontFamily)}">
  ${faqStyle}
  <div style="position:relative;overflow:hidden;background:${data.bannerBgColor};${bannerAspect}min-height:${data.bannerHeight}px;box-sizing:border-box;">
    ${bannerImageHtml}
    <div style="position:absolute;inset:0;padding:2.5rem 0;display:flex;flex-direction:column;justify-content:flex-end;box-sizing:border-box;">
      <div style="max-width:80rem;margin:0 auto;padding:0 2rem;display:flex;flex-direction:column;align-items:${bannerItems};text-align:${bannerTextAlign};width:100%;box-sizing:border-box;">
        <h1 style="font-size:min(2.75rem,9vw);font-weight:800;color:${data.bannerTitleColor};margin:0;line-height:1.1;${fontCss(data.bannerTitleFont, data.fontFamily)}">${data.bannerTitle}</h1>
      </div>
    </div>
  </div>
  ${breadcrumbHtml}
  ${pageTitleHtml}
  <div style="max-width:80rem;margin:0 auto;padding:1.5rem ${data.contentPaddingX}px 4rem;">
    <div data-rubikx-component="FaqAccordion" data-on-mount="loadFaqAccordion" style="border-bottom:1px solid ${data.dividerColor};">
      ${itemsHtml}
    </div>
  </div>
</section>`
}

// ─── Ru3-FAQ ─────────────────────────────────────────────────────────────────
// Static, categorized FAQ list — category headings + a divider under each,
// with every answer always visible (no accordion, unlike Ru1-FAQ/
// Ru2-FAQ+Banner). `categories` is a true nested list (a list of category
// cards, each with its own inner list of Q&A rows) — supported by
// EditorSidebar.client.vue's nested-list branch. Adding a new category is
// "+ Add" on the outer list; adding another question to a specific category
// is "+ Add" on that category's own inner list — no shared/matched text, so
// there's nothing to typo or merge incorrectly. The optional banner strip at
// the top (showBanner, on by default) is part of this same block/section
// rather than a separate one.


export interface Ru3FaqQAItem {
  question: string
  answer: string
}

export interface Ru3FaqCategoryItem {
  categoryTitle: string
  faqs: Ru3FaqQAItem[]
}

export interface Ru3FaqData {
  fontFamily: string

  showBanner: boolean
  bannerBgColor: string
  bannerImage: string
  bannerImageAspectRatio: string
  // Focal point (0-100, default 50/50 = center) and zoom (100-300, default
  // 100 = no zoom) for bannerImage — set via the ImageFocalPointField
  // control in the sidebar (field.focalPoint, see useBlockRegistry.ts).
  bannerImageFocalX: number
  bannerImageFocalY: number
  bannerImageZoom: number
  bannerHeight: number
  bannerTitleAlign: string
  bannerTitle: string
  bannerTitleColor: string
  bannerTitleFont: string

  sectionBgColor: string

  title: string
  titleColor: string
  titleAlign: string
  titleFont: string

  subtitleText: string
  subtitleColor: string
  subtitleFont: string

  categoryColor: string
  categoryFont: string
  categoryDividerColor: string

  questionColor: string
  questionFont: string
  answerColor: string
  answerFont: string

  categories: Ru3FaqCategoryItem[]
}

export const ru3FaqDefaults: Ru3FaqData = {
  fontFamily: '',

  showBanner: true,
  bannerBgColor: '#0f1b2d',
  bannerImage: '',
  bannerImageAspectRatio: 'Auto',
  bannerImageFocalX: 50,
  bannerImageFocalY: 50,
  bannerImageZoom: 100,
  bannerHeight: 160,
  bannerTitleAlign: 'left',
  bannerTitle: 'Frequently Asked Questions',
  bannerTitleColor: '#ffffff',
  bannerTitleFont: '',

  sectionBgColor: '#ffffff',

  title: 'Frequently Asked Questions',
  titleColor: '#111827',
  titleAlign: 'left',
  titleFont: '',

  subtitleText: 'Quick answers about placing orders, shipping timelines, billing, and account support.',
  subtitleColor: '#6b7280',
  subtitleFont: '',

  categoryColor: '#111827',
  categoryFont: '',
  categoryDividerColor: '#a58a3a',

  questionColor: '#111827',
  questionFont: '',
  answerColor: '#374151',
  answerFont: '',

  categories: [
    {
      categoryTitle: 'Orders & Delivery',
      faqs: [
        { question: "What's the typical turnaround time before my order ships?", answer: "Standard orders typically leave our warehouse within 3 to 5 business days. Items that are custom-made or personalized may take a bit longer to produce before dispatch. Once your package is on its way, we'll email you a tracking link so you can follow its progress." },
        { question: 'Is it possible to modify or cancel an order once it has been submitted?', answer: "As long as production hasn't started yet, reach out to our team right away and we'll do our best to adjust or cancel it for you. Once a package has left our facility, though, we're no longer able to make changes." },
      ],
    },
    {
      categoryTitle: 'Payments & Pricing',
      faqs: [
        { question: 'Will I be charged anything on top of the listed product price?', answer: 'Shipping is calculated separately, and a minor handling fee may apply depending on your order. Any card processing charges are always shown upfront during checkout, before you confirm payment.' },
        { question: 'When does the charge for my order actually go through?', answer: 'Your card is charged as soon as the order is confirmed. Approved business accounts may instead be billed via a separate invoice under our standard payment terms.' },
      ],
    },
    {
      categoryTitle: 'Help & Account Access',
      faqs: [
        { question: 'How can I set up an account or invite a teammate to join ours?', answer: "Get in touch with our support team along with your organization's details, and we'll either create a new account or add a fresh login for your teammate." },
        { question: "Who should I contact for order questions or items I can't find on the site?", answer: 'Our support team is happy to help with questions about an existing order, or about products that may not currently be listed on the store.' },
        { question: 'Where can I get help with a technical issue on the website?', answer: 'If you run into login trouble, checkout errors, or anything else while browsing, our support team is ready to help you sort it out.' },
      ],
    },
  ],
}

export const ru3FaqFields: FieldConfig[] = [
  { key: '_h_font', label: 'Font', type: 'header' },
  fontField('fontFamily', 'Font Family'),

  { key: '_h_banner', label: 'Banner', type: 'header' },
  { key: 'showBanner', label: 'Show Banner', type: 'toggle', default: true },
  { key: 'bannerBgColor', label: 'Banner Background', type: 'color' },
  { key: 'bannerImage', label: 'Banner Image (URL)', type: 'image', focalPoint: true },
  { key: 'bannerImageAspectRatio', label: 'Banner Image Aspect Ratio', type: 'select', options: ['Auto', 'Wide (16:9)', 'Standard (4:3)', 'Square (1:1)', 'Tall (3:4)', 'Cinematic (21:9)'] },
  { key: 'bannerHeight', label: 'Banner Height', type: 'number', unit: 'px', step: 10, placeholder: '160' },
  { key: 'bannerTitleAlign', label: 'Banner Alignment', type: 'select', options: ['left', 'center', 'right'] },
  { key: 'bannerTitle', label: 'Banner Title Text', type: 'text', placeholder: 'e.g. Frequently Asked Questions' },
  { key: 'bannerTitleColor', label: 'Banner Title Colour', type: 'color' },
  fontField('bannerTitleFont', 'Banner Title Font'),

  { key: '_h_section', label: 'Section', type: 'header' },
  { key: 'sectionBgColor', label: 'Section Background', type: 'color' },

  { key: '_h_title', label: 'Title', type: 'header' },
  { key: 'title', label: 'Title Text', type: 'text', placeholder: 'e.g. Frequently Asked Questions' },
  { key: 'titleColor', label: 'Title Colour', type: 'color' },
  { key: 'titleAlign', label: 'Content Alignment', type: 'select', options: ['left', 'center', 'right'], pairedContentKeys: ['subtitleText'] },
  fontField('titleFont', 'Title Font'),

  { key: '_h_subtitle', label: 'Subtitle', type: 'header' },
  { key: 'subtitleText', label: 'Subtitle Text', type: 'textarea' },
  { key: 'subtitleColor', label: 'Subtitle Colour', type: 'color' },
  fontField('subtitleFont', 'Subtitle Font'),

  { key: '_h_category', label: 'Category Style', type: 'header' },
  { key: 'categoryColor', label: 'Category Heading Colour', type: 'color' },
  fontField('categoryFont', 'Category Font'),
  { key: 'categoryDividerColor', label: 'Category Divider Colour', type: 'color' },

  { key: '_h_qa', label: 'Question & Answer Style', type: 'header' },
  { key: 'questionColor', label: 'Question Colour', type: 'color' },
  fontField('questionFont', 'Question Font'),
  { key: 'answerColor', label: 'Answer Colour', type: 'color' },
  fontField('answerFont', 'Answer Font'),

  {
    key: 'categories', label: 'FAQs', type: 'list',
    listFields: [
      { key: 'categoryTitle', label: 'Category', type: 'text', placeholder: 'e.g. Ordering & Shipping' },
      {
        key: 'faqs', label: 'Questions', type: 'list',
        listFields: [
          { key: 'question', label: 'Question', type: 'text' },
          { key: 'answer', label: 'Answer', type: 'textarea' },
        ],
      },
    ],
  },
]

export function renderRu3Faq(data: Ru3FaqData): string {
  const categories = data.categories ?? []
  const contentAlign = data.titleAlign || 'left'
  const contentMarginMap: Record<string, string> = { left: '0 auto 0 0', center: '0 auto', right: '0 0 0 auto' }
  const contentMargin = contentMarginMap[contentAlign] ?? contentMarginMap.left
  const outerMaxWidth = contentAlign === 'left' ? '100rem' : '80rem'
  const contentMaxWidth = contentAlign === 'left' ? '100rem' : '56rem'

  const groupsHtml = categories.map(cat => `
    <div data-ru3-faq-category style="margin:0 0 2.5rem;">
      <h3 style="font-size:min(1.25rem,5vw);font-weight:700;color:${data.categoryColor};text-align:${contentAlign};margin:0 0 0.75rem;${fontCss(data.categoryFont, data.fontFamily)}">${cat.categoryTitle}</h3>
      <div style="height:2px;background:${data.categoryDividerColor};margin:0 0 1.25rem;"></div>
      <div data-ru3-faq-items style="display:flex;flex-direction:column;gap:1.25rem;">
        ${(cat.faqs ?? []).map(item => `
          <div>
            <p style="font-size:min(1rem,4.2vw);font-weight:700;color:${data.questionColor};text-align:${contentAlign};margin:0 0 0.375rem;${fontCss(data.questionFont, data.fontFamily)}">${item.question}</p>
            <p style="font-size:min(0.9375rem,4vw);line-height:1.7;color:${data.answerColor};text-align:${contentAlign};margin:0;${fontCss(data.answerFont, data.fontFamily)}">${item.answer}</p>
          </div>`).join('')}
      </div>
    </div>`).join('')

  const bannerHtml = data.showBanner !== false
    ? (() => {
        const alignMap: Record<string, string> = { left: 'flex-start', center: 'center', right: 'flex-end' }
        const items = alignMap[data.bannerTitleAlign] ?? 'flex-start'
        const textAlign = data.bannerTitleAlign || 'left'

        const bannerImg = productImageSrc(data.bannerImage)
        const aspectRatioMap: Record<string, string> = {
          'Wide (16:9)':      'aspect-ratio:16/9;',
          'Standard (4:3)':   'aspect-ratio:4/3;',
          'Square (1:1)':     'aspect-ratio:1/1;',
          'Tall (3:4)':       'aspect-ratio:3/4;',
          'Cinematic (21:9)': 'aspect-ratio:21/9;',
        }
        const bannerAspect = (data.bannerImageAspectRatio && data.bannerImageAspectRatio !== 'Auto')
          ? (aspectRatioMap[data.bannerImageAspectRatio] ?? '')
          : ''

        // Focal point (0-100, default 50/50 = center) and zoom (default 100 =
        // no zoom) — set via the ImageFocalPointField control, see
        // useBlockRegistry.ts.
        const focalX = Number.isFinite(data.bannerImageFocalX) ? data.bannerImageFocalX : 50
        const focalY = Number.isFinite(data.bannerImageFocalY) ? data.bannerImageFocalY : 50
        const zoom = Number.isFinite(data.bannerImageZoom) && data.bannerImageZoom > 0 ? data.bannerImageZoom : 100
        const bannerImageHtml = bannerImg
          ? `<img src="${bannerImg}" alt="" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:${focalX}% ${focalY}%;transform:scale(${zoom / 100});transform-origin:${focalX}% ${focalY}%;" />`
          : ''

        return `<div style="position:relative;overflow:hidden;background:${data.bannerBgColor};${bannerAspect}min-height:${data.bannerHeight}px;box-sizing:border-box;">
    ${bannerImageHtml}
    <div style="position:absolute;inset:0;padding:min(2.5rem,6vw) 0;display:flex;flex-direction:column;justify-content:center;box-sizing:border-box;">
      <div style="max-width:100rem;margin:0 auto;padding:0 min(2rem,6vw);display:flex;flex-direction:column;gap:0.75rem;align-items:${items};text-align:${textAlign};width:100%;box-sizing:border-box;">
        <h1 style="font-size:min(2.5rem,8vw);font-weight:800;color:${data.bannerTitleColor};margin:0;line-height:1.15;${fontCss(data.bannerTitleFont, data.fontFamily)}">${data.bannerTitle}</h1>
      </div>
    </div>
  </div>`
      })()
    : ''

  return `<section data-component-title="Ru3-FAQ" data-component-props="${encodeURIComponent(JSON.stringify(data))}" style="background:${data.sectionBgColor};${fontCss(undefined, data.fontFamily)}">
<style>
  @media(max-width:768px){
    [data-ru3-faq-outer]{padding:min(2.5rem,8vw) 1.25rem!important;}
    [data-ru3-faq-category]{margin:0 0 2rem!important;}
    [data-ru3-faq-items]{gap:1rem!important;}
  }
  @media(max-width:480px){
    [data-ru3-faq-outer]{padding:1.75rem 1rem!important;}
  }
</style>
  ${bannerHtml}
  <div data-ru3-faq-outer style="max-width:${outerMaxWidth};margin:0 auto;padding:min(4rem,10vw) min(2rem,6vw);box-sizing:border-box;width:100%;">
    <div style="max-width:${contentMaxWidth};margin:${contentMargin};width:100%;box-sizing:border-box;">
      <h2 style="font-size:min(2rem,7vw);font-weight:700;color:${data.titleColor};text-align:${contentAlign};margin:0 0 0.5rem;${fontCss(data.titleFont, data.fontFamily)}">${data.title}</h2>
      ${data.subtitleText ? `<p style="font-size:min(1rem,4.5vw);font-style:italic;color:${data.subtitleColor};text-align:${contentAlign};margin:0 0 2.5rem;${fontCss(data.subtitleFont, data.fontFamily)}">${data.subtitleText}</p>` : ''}
      ${groupsHtml}
    </div>
  </div>
</section>`
}

// ─── Ru2-Split-Banner-Collage ────────────────────────────────────────────────


export interface Ru2CollageImage {
  src: string
  alt: string
}

export interface Ru2SplitBannerCollageData {
  bgImage: string
  bgColor: string
  overlayColor: string
  overlayOpacity: number
  headlineMode: string
  headlineLogoUrl: string
  headlineLogoWidth: number
  title: string
  titleSize: number
  titleWeight: string
  titleColor: string
  titleLetterSpacing: number
  subtitle: string
  subtitleColor: string
  subtitleSize: number
  description: string
  textSide: string
  textAlign: string
  showCta: boolean
  ctaLabel: string
  ctaHref: string
  ctaBgColor: string
  ctaTextColor: string
  ctaBorderRadius: number
  ctaAlign: string
  paddingY: number
  splitRatio: string
  bgImageAspectRatio?: string
  collageGap: number
  collageBorderRadius: number
  collageImages: Ru2CollageImage[]
  fontFamily: string
  titleFont: string
  subtitleFont: string
  buttonFont: string
}

export const ru2SplitBannerCollageDefaults: Ru2SplitBannerCollageData = {
  bgImage: '',
  bgImageAspectRatio: 'Auto',
  bgColor: '#1f2937',
  overlayColor: '#000000',
  overlayOpacity: 30,
  headlineMode: 'text',
  headlineLogoUrl: '',
  headlineLogoWidth: 600,
  title: 'OUTFITTER',
  titleSize: 72,
  titleWeight: '800',
  titleColor: '#ffffff',
  titleLetterSpacing: 2,
  subtitle: '',
  subtitleColor: '#d1d5db',
  subtitleSize: 13,
  description: 'From the shop to the field to the weekend — discover a collection built for every moment.',
  textSide: 'left',
  textAlign: 'left',
  showCta: true,
  ctaLabel: 'Shop Now',
  ctaHref: '/shop',
  ctaBgColor: '#16a34a',
  ctaTextColor: '#ffffff',
  ctaBorderRadius: 6,
  ctaAlign: 'left',
  paddingY: 0,
  splitRatio: '50/50',
  collageGap: 6,
  collageBorderRadius: 16,
  collageImages: [
    { src: '', alt: 'Photo 1' },
    { src: '', alt: 'Photo 2' },
    { src: '', alt: 'Photo 3' },
    { src: '', alt: 'Photo 4' },
    { src: '', alt: 'Photo 5' },
    { src: '', alt: 'Photo 6' },
    { src: '', alt: 'Photo 7' },
  ],
  fontFamily: '',
  titleFont: '',
  subtitleFont: '',
  buttonFont: '',
}

export const ru2SplitBannerCollageFields: FieldConfig[] = [
  { key: '_h_font', label: 'Font', type: 'header' },
  fontField('fontFamily', 'Font Family'),

  { key: '_h_bg',    label: 'Background', type: 'header' },
  { key: 'bgImage',  label: 'Background Image',      type: 'image', placeholder: 'Paste URL' },
  { key: 'bgColor',  label: 'Background Colour',     type: 'color' },
  { key: 'overlayColor',   label: 'Overlay Colour',          type: 'color' },
  { key: 'overlayOpacity', label: 'Overlay Opacity (0–100)', type: 'number', placeholder: '30' },

  { key: '_h_title',          label: 'Title', type: 'header' },
  { key: 'headlineMode',      label: 'Headline Type', type: 'select', options: ['text', 'logo'], optionLabels: { text: 'Text', logo: 'Logo Image' } },
  { key: 'headlineLogoUrl',   label: 'Logo Image',      type: 'image',  noAspectRatio: true,                    visibleIf: (d) => d.headlineMode === 'logo' },
  { key: 'headlineLogoWidth', label: 'Logo Width (px)', type: 'number', placeholder: '600',                     visibleIf: (d) => d.headlineMode === 'logo' },
  { key: 'title',             label: 'Title',             type: 'text',   placeholder: 'e.g. OUTFITTER',         visibleIf: (d) => d.headlineMode !== 'logo' },
  { key: 'titleSize',         label: 'Title Size (px)',   type: 'number', placeholder: '72',                     visibleIf: (d) => d.headlineMode !== 'logo' },
  { key: 'titleWeight',       label: 'Title Weight',      type: 'select', options: ['400', '500', '600', '700', '800', '900'], visibleIf: (d) => d.headlineMode !== 'logo' },
  { key: 'titleColor',        label: 'Title Colour',      type: 'color',                                         visibleIf: (d) => d.headlineMode !== 'logo' },
  { key: 'titleLetterSpacing',label: 'Letter Spacing (px)', type: 'number', placeholder: '2',                   visibleIf: (d) => d.headlineMode !== 'logo' },
  fontField('titleFont', 'Title Font'),

  { key: '_h_subtitle',   label: 'Subtitle', type: 'header' },
  { key: 'subtitle',      label: 'Subtitle',          type: 'text',   placeholder: 'e.g. BRANDED APPAREL & GOODS' },
  { key: 'subtitleSize',  label: 'Subtitle Size (px)', type: 'number', placeholder: '13' },
  { key: 'subtitleColor', label: 'Subtitle Colour',   type: 'color' },
  fontField('subtitleFont', 'Subtitle Font'),

  { key: '_h_desc',     label: 'Description', type: 'header' },
  { key: 'description', label: 'Description', type: 'textarea', placeholder: 'Short paragraph…' },

  { key: '_h_cta',          label: 'CTA Button', type: 'header' },
  { key: 'showCta',         label: 'Show Button',        type: 'toggle' },
  { key: 'ctaLabel',        label: 'Button Text',        type: 'text',  placeholder: 'e.g. Shop Now' },
  { key: 'ctaHref',         label: 'Button URL',         type: 'url',   placeholder: '/shop' },
  { key: 'ctaBgColor',      label: 'Button Background',  type: 'color' },
  { key: 'ctaTextColor',    label: 'Button Text Colour', type: 'color' },
  { key: 'ctaBorderRadius', label: 'Button Radius (px)', type: 'number', placeholder: '6' },
  { key: 'ctaAlign',        label: 'Button Alignment',   type: 'select', options: ['left', 'center', 'right'] },
  fontField('buttonFont', 'Button Font'),

  { key: '_h_layout',  label: 'Layout', type: 'header' },
  { key: 'textSide',   label: 'Text Side',                     type: 'select', options: ['left', 'right'] },
  { key: 'textAlign',  label: 'Text Alignment',                type: 'select', options: ['left', 'center', 'right'] },
  { key: 'paddingY',   label: 'Vertical Padding (px)',         type: 'number', placeholder: '0' },
  { key: 'splitRatio', label: 'Split Ratio (text / collage)',  type: 'select', options: ['50/50', '55/45', '60/40', '40/60'] },

  { key: '_h_collage',          label: 'Collage', type: 'header' },
  { key: 'collageGap',          label: 'Gap between images (px)',   type: 'number', placeholder: '6' },
  { key: 'collageBorderRadius', label: 'Image Corner Radius (px)',  type: 'number', placeholder: '16' },
  {
    key: 'collageImages',
    label: 'Collage Images (7)',
    type: 'list',
    listFields: [
      { key: 'src', label: 'Image', type: 'image', noAspectRatio: true },
      { key: 'alt', label: 'Alt Text', type: 'text', placeholder: 'e.g. Person wearing polo shirt' },
    ],
  },
]

// ─── Ru1-Stats ───────────────────────────────────────────────────────────────


export interface Ru1StatItem {
  iconUrl: string
  value: string
  label: string
  description: string
}

export interface Ru1StatsData {
  bgColor: string
  paddingY: number
  paddingX: number
  cardBgColor: string
  cardBorderRadius: number
  cardBorderColor: string
  showBorder: boolean
  valueFontSize: number
  valueFontWeight: string
  valueColor: string
  labelFontSize: number
  labelColor: string
  descriptionColor: string
  iconSize: number
  layout: string
  textAlign: string
  items: Ru1StatItem[]
  fontFamily: string
  valueFont: string
  labelFont: string
  descriptionFont: string
}

export const ru1StatsDefaults: Ru1StatsData = {
  bgColor: '#ffffff',
  paddingY: 48,
  paddingX: 24,
  cardBgColor: '#f9fafb',
  cardBorderRadius: 12,
  cardBorderColor: '#e5e7eb',
  showBorder: true,
  valueFontSize: 36,
  valueFontWeight: '700',
  valueColor: '#111827',
  labelFontSize: 14,
  labelColor: '#6b7280',
  descriptionColor: '#9ca3af',
  iconSize: 36,
  layout: '4-columns',
  textAlign: 'left',
  items: [
    { iconUrl: '', value: '20+', label: 'Years of Experience', description: '' },
    { iconUrl: '', value: '70+', label: 'Successful Projects', description: '' },
    { iconUrl: '', value: '500+', label: 'Customer Reviews', description: '' },
    { iconUrl: '', value: '25', label: 'Awards Achieved', description: '' },
  ],
  fontFamily: '',
  valueFont: '',
  labelFont: '',
  descriptionFont: '',
}

export const ru1StatsFields: FieldConfig[] = [
  { key: '_h_font', label: 'Font', type: 'header' },
  fontField('fontFamily', 'Font Family'),

  { key: '_h_layout', label: 'Layout', type: 'header' },
  { key: 'layout', label: 'Columns', type: 'select', options: ['2-columns', '3-columns', '4-columns'] },
  { key: 'textAlign', label: 'Text Align', type: 'select', options: ['left', 'center', 'right'], pairedContentKeys: ['description'] },
  { key: 'paddingY', label: 'Vertical Padding (px)', type: 'number', placeholder: '48' },
  { key: 'paddingX', label: 'Horizontal Padding (px)', type: 'number', placeholder: '24' },

  { key: '_h_section', label: 'Section', type: 'header' },
  { key: 'bgColor', label: 'Background Colour', type: 'color' },

  { key: '_h_card', label: 'Card Style', type: 'header' },
  { key: 'cardBgColor', label: 'Card Background', type: 'color' },
  { key: 'cardBorderRadius', label: 'Card Radius (px)', type: 'number', placeholder: '12' },
  { key: 'showBorder', label: 'Show Border', type: 'toggle' },
  { key: 'cardBorderColor', label: 'Border Colour', type: 'color' },

  { key: '_h_value', label: 'Value', type: 'header' },
  { key: 'valueFontSize', label: 'Value Size (px)', type: 'number', placeholder: '36' },
  { key: 'valueFontWeight', label: 'Value Weight', type: 'select', options: ['400', '500', '600', '700', '800', '900'] },
  { key: 'valueColor', label: 'Value Colour', type: 'color' },
  fontField('valueFont', 'Value Font'),

  { key: '_h_label', label: 'Label & Description', type: 'header' },
  { key: 'labelFontSize', label: 'Label Size (px)', type: 'number', placeholder: '14' },
  { key: 'labelColor', label: 'Label Colour', type: 'color' },
  fontField('labelFont', 'Label Font'),
  { key: 'descriptionColor', label: 'Description Colour', type: 'color' },
  fontField('descriptionFont', 'Description Font'),
  { key: 'iconSize', label: 'Icon Size (px)', type: 'number', placeholder: '36' },

  {
    key: 'items',
    label: 'Stat Items',
    type: 'list',
    listFields: [
      { key: 'iconUrl', label: 'Icon URL', type: 'url', placeholder: 'https://example.com/icon.svg' },
      { key: 'value', label: 'Value', type: 'text', placeholder: 'e.g. 500+' },
      { key: 'label', label: 'Label', type: 'text', placeholder: 'e.g. Customer Reviews' },
      { key: 'description', label: 'Description', type: 'textarea', placeholder: 'Optional short description' },
    ],
  },
]

export function renderRu1Stats(data: Ru1StatsData): string {
  const colMap: Record<string, string> = {
    '2-columns': 'repeat(2, 1fr)',
    '3-columns': 'repeat(3, 1fr)',
    '4-columns': 'repeat(4, 1fr)',
  }
  const gridCols = colMap[data.layout ?? '4-columns'] ?? 'repeat(4, 1fr)'
  const borderStyle = data.showBorder ? `border:1px solid ${data.cardBorderColor};` : ''
  const alignMap: Record<string, string> = { left: 'flex-start', center: 'center', right: 'flex-end' }

  const cardsHtml = (data.items ?? []).map(item => {
    const iconHtml = item.iconUrl
      ? `<img src="${item.iconUrl}" alt="${item.label}" style="width:${data.iconSize}px;height:${data.iconSize}px;object-fit:contain;margin-bottom:12px;display:block;" />`
      : ''

    const descHtml = item.description
      ? `<p style="margin:4px 0 0;font-size:12px;color:${data.descriptionColor};line-height:1.5;${fontCss(data.descriptionFont, data.fontFamily)}">${item.description}</p>`
      : ''

    return `<div style="background:${data.cardBgColor};${borderStyle}border-radius:${data.cardBorderRadius}px;padding:28px 24px;display:flex;flex-direction:column;align-items:${alignMap[data.textAlign ?? 'left']};text-align:${data.textAlign ?? 'left'};">
      ${iconHtml}
      <div style="font-size:min(${data.valueFontSize}px,9vw);font-weight:${data.valueFontWeight};color:${data.valueColor};line-height:1.1;margin-bottom:6px;${fontCss(data.valueFont, data.fontFamily)}">${item.value}</div>
      <div style="font-size:${data.labelFontSize}px;color:${data.labelColor};font-weight:500;${fontCss(data.labelFont, data.fontFamily)}">${item.label}</div>
      ${descHtml}
    </div>`
  }).join('')

  return `<section data-component-title="Ru1-Stats" data-component-props="${encodeURIComponent(JSON.stringify(data))}" style="background:${data.bgColor};padding:min(${data.paddingY}px,10vw) min(${data.paddingX}px,6vw);${fontCss(undefined, data.fontFamily)}">
<style>
  @media(max-width:768px){[data-ru1-stats-grid]{grid-template-columns:repeat(2,1fr)!important}}
  @media(max-width:480px){[data-ru1-stats-grid]{grid-template-columns:1fr!important;gap:12px!important}}
</style>
  <div style="width:100%;max-width:1280px;margin:0 auto;">
    <div data-ru1-stats-grid="true" style="display:grid;grid-template-columns:${gridCols};gap:16px;">
      ${cardsHtml}
    </div>
  </div>
</section>`
}

// ─── Ru2-Split-Banner-Collage ────────────────────────────────────────────────

export function renderRu2SplitBannerCollage(data: Ru2SplitBannerCollageData): string {
  const imgSrc = productImageSrc(data.bgImage)
  const overlayOpacity = Math.min(100, Math.max(0, data.overlayOpacity ?? 30)) / 100

  const bgStyle = imgSrc
    ? `background-image:url('${imgSrc}');background-size:cover;background-position:center;background-repeat:no-repeat;background-color:${data.bgColor};`
    : `background-color:${data.bgColor};`

  const overlayShadow = (imgSrc && overlayOpacity > 0)
    ? `box-shadow:inset 0 0 0 9999px ${hexToRgba(data.overlayColor ?? '#000000', overlayOpacity)};`
    : ''

  const ratio = data.bgImageAspectRatio ?? 'Auto'
  const aspectRatioMap: Record<string, string> = {
    'Wide (16:9)':      'aspect-ratio:16/9;',
    'Standard (4:3)':   'aspect-ratio:4/3;',
    'Square (1:1)':     'aspect-ratio:1/1;',
    'Tall (3:4)':       'aspect-ratio:3/4;',
    'Cinematic (21:9)': 'aspect-ratio:21/9;',
  }
  // Auto = no aspect-ratio set, section height driven by collage content.
  // Specific ratios are applied directly via CSS — autoRatioScript is not used
  // here because scripts inside innerHTML replacements never execute in the builder.
  const aspectStyle = ratio !== 'Auto' ? (aspectRatioMap[ratio] ?? '') : ''

  const splitMap: Record<string, [string, string]> = {
    '50/50': ['1fr',     '1fr'  ],
    '55/45': ['1.22fr',  '1fr'  ],
    '60/40': ['1.5fr',   '1fr'  ],
    '40/60': ['0.67fr',  '1fr'  ],
  }
  const [textFr, collageFr] = splitMap[data.splitRatio ?? '50/50'] ?? ['1fr', '1fr']
  const gridCols = data.textSide === 'right'
    ? `${collageFr} ${textFr}`
    : `${textFr} ${collageFr}`

  const alignMap: Record<string, string> = { left: 'flex-start', center: 'center', right: 'flex-end' }
  const itemsAlign = alignMap[data.textAlign ?? 'left'] ?? 'flex-start'

  const py    = Math.max(data.paddingY ?? 0, 48)
  const gap   = data.collageGap ?? 6
  const radius = data.collageBorderRadius ?? 16

  const letterSpacing = data.titleLetterSpacing ? `letter-spacing:${data.titleLetterSpacing}px;` : ''

  const ctaAlignValue = alignMap[data.ctaAlign ?? 'left'] ?? 'flex-start'
  const ctaHtml = data.showCta !== false
    ? `<div style="display:flex;justify-content:${ctaAlignValue};width:100%;margin-top:2rem;"><a href="${data.ctaHref}" style="display:inline-block;padding:0.75rem 2rem;background:${data.ctaBgColor};color:${data.ctaTextColor};text-decoration:none;border-radius:${data.ctaBorderRadius ?? 6}px;font-size:1rem;font-weight:600;${fontCss(data.buttonFont, data.fontFamily)}">${data.ctaLabel}</a></div>`
    : ''

  // Headline: either a logo image or the text title — toggled by headlineMode.
  // When logo mode is active but no URL is set yet, show a placeholder box.
  const headlineHtml = (data.headlineMode === 'logo' && data.headlineLogoUrl)
    ? `<img src="${productImageSrc(data.headlineLogoUrl)}" alt="${data.title || 'Logo'}" style="width:${data.headlineLogoWidth ?? 600}px;max-width:100%;height:auto;display:block;margin-bottom:0.5rem;" />`
    : (data.headlineMode === 'logo')
      ? `<div style="width:${data.headlineLogoWidth ?? 600}px;height:60px;border:2px dashed #4b5563;border-radius:8px;display:flex;align-items:center;justify-content:center;margin-bottom:0.5rem;box-sizing:border-box;"><span style="color:#9ca3af;font-size:13px;">Upload logo above</span></div>`
      : `<h2 style="font-size:min(${data.titleSize ?? 72}px,11vw);font-weight:${data.titleWeight ?? '800'};color:${data.titleColor};margin:0 0 0.5rem;line-height:1;${letterSpacing}${fontCss(data.titleFont, data.fontFamily)}">${data.title}</h2>`

  const textCol = `<div style="padding:${py}px 3rem;display:flex;flex-direction:column;align-items:${itemsAlign};text-align:${data.textAlign ?? 'left'};align-self:center;">
    ${headlineHtml}
    ${data.subtitle ? `<p style="font-size:${data.subtitleSize ?? 13}px;font-weight:600;color:${data.subtitleColor};letter-spacing:0.14em;text-transform:uppercase;margin:0 0 1rem;${fontCss(data.subtitleFont, data.fontFamily)}">${data.subtitle}</p>` : ''}
    ${data.description ? `<div style="font-size:1rem;line-height:1.7;margin:0;max-width:36rem;">${data.description}</div>` : ''}
    ${ctaHtml}
  </div>`

  // 7 images in 3 flex columns:
  //   col0 (idx 0,3): tall images, equal height — anchor the outer edges
  //   col1 (idx 1,4,6): short→tall→mid — the staggered middle creates the mosaic rhythm
  //   col2 (idx 2,5): mirrors col0
  // Heights per slot: idx 1 (image 2) matches idx 6 (image 7) at 280px
  const staggerHeights = [320, 280, 320, 360, 330, 360, 280]
  const images = [...(data.collageImages ?? []), ...Array(7).fill({ src: '', alt: '' })].slice(0, 7)
  const hasAspectRatio = ratio !== 'Auto'

  const renderCollageImg = (idx: number) => {
    const src = productImageSrc(images[idx]?.src ?? '')
    const h = staggerHeights[idx] ?? 280
    const br = `${radius}px`
    // Both states are a single childless <div> — only CSS properties differ.
    // No structural DOM change when a URL is added, so the collage never re-layouts.
    // border-radius clips background-image natively (no overflow:hidden wrapper needed).
    // When a fixed aspect-ratio is set, use flex-grow weights so the mosaic scales to fill
    // the section height exactly. For Auto, use fixed pixel heights (content-driven).
    const sizeStyle = hasAspectRatio
      ? `flex:${h} 1 0;min-height:0;`
      : `height:${h}px;flex-shrink:0;`
    return src
      ? `<div data-rbx-idx="${idx}" style="width:100%;${sizeStyle}border-radius:${br};background-image:url('${src}');background-size:cover;background-position:center;background-repeat:no-repeat;"></div>`
      : `<div data-rbx-idx="${idx}" style="width:100%;${sizeStyle}border-radius:${br};background-color:#2d3748;border:2px dashed #4b5563;box-sizing:border-box;"></div>`
  }

  // Outer padding for the collage group: use paddingY for top/bottom, 2rem for left/right
  // so the 7-image mosaic has equal breathing room on all sides (centered within its column).
  const py2  = Math.max(data.paddingY ?? 0, 0)
  const collagePad = `${py2}px 2rem`

  // When a fixed aspect-ratio is set, propagate section height through the flex chain so
  // the collage fills exactly — sub-columns become flex containers with flex-grow images.
  // When Auto, use fixed pixel heights driven by content (no height cascade needed).
  const collageCol = hasAspectRatio
    ? `<div style="height:100%;box-sizing:border-box;padding:${collagePad};display:flex;flex-direction:column;">
        <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:${gap}px;flex:1;min-height:0;">
          <div style="display:flex;flex-direction:column;gap:${gap}px;min-height:0;">
            ${renderCollageImg(0)}
            ${renderCollageImg(3)}
          </div>
          <div style="display:flex;flex-direction:column;gap:${gap}px;min-height:0;">
            ${renderCollageImg(1)}
            ${renderCollageImg(4)}
            ${renderCollageImg(6)}
          </div>
          <div style="display:flex;flex-direction:column;gap:${gap}px;min-height:0;">
            ${renderCollageImg(2)}
            ${renderCollageImg(5)}
          </div>
        </div>
      </div>`
    : `<div style="padding:${collagePad};display:grid;grid-template-columns:1fr 1fr 1fr;gap:${gap}px;align-items:start;">
        <div style="display:flex;flex-direction:column;gap:${gap}px;">
          ${renderCollageImg(0)}
          ${renderCollageImg(3)}
        </div>
        <div style="display:flex;flex-direction:column;gap:${gap}px;">
          ${renderCollageImg(1)}
          ${renderCollageImg(4)}
          ${renderCollageImg(6)}
        </div>
        <div style="display:flex;flex-direction:column;gap:${gap}px;">
          ${renderCollageImg(2)}
          ${renderCollageImg(5)}
        </div>
      </div>`

  const leftCol  = data.textSide === 'right' ? collageCol : textCol
  const rightCol = data.textSide === 'right' ? textCol    : collageCol

  // On mobile: stack the text/collage split, release any fixed aspect-ratio (it
  // would clip the now-taller stacked content), and give the flex-grow collage
  // tiles a fixed height so they don't collapse once the height cascade is gone.
  const responsiveStyle = `<style>
  @media(max-width:820px){
    [data-ru2sbc-grid]{grid-template-columns:1fr!important;}
    [data-ru2sbc-section]{aspect-ratio:auto!important;}
    [data-ru2sbc-section] [data-rbx-idx]{flex:none!important;height:220px!important;min-height:0!important;}
  }
</style>`

  if (hasAspectRatio) {
    return `<section data-component-title="Ru2-Split-Banner-Collage" data-ru2sbc-section="true" data-component-props="${encodeURIComponent(JSON.stringify(data))}" style="${bgStyle}${aspectStyle}${overlayShadow}overflow:hidden;display:flex;align-items:stretch;${fontCss(undefined, data.fontFamily)}">
  ${responsiveStyle}
  <div style="width:100%;box-sizing:border-box;flex:1;min-height:0;display:flex;flex-direction:column;">
    <div data-ru2sbc-grid="true" style="display:grid;grid-template-columns:${gridCols};flex:1;min-height:0;align-items:stretch;">
      ${leftCol}
      ${rightCol}
    </div>
  </div>
</section>`
  }

  return `<section data-component-title="Ru2-Split-Banner-Collage" data-ru2sbc-section="true" data-component-props="${encodeURIComponent(JSON.stringify(data))}" style="${bgStyle}${aspectStyle}${overlayShadow}overflow:hidden;display:flex;align-items:center;${fontCss(undefined, data.fontFamily)}">
  ${responsiveStyle}
  <div style="width:100%;box-sizing:border-box;">
    <div data-ru2sbc-grid="true" style="display:grid;grid-template-columns:${gridCols};align-items:center;">
      ${leftCol}
      ${rightCol}
    </div>
  </div>
</section>`
}

// ─── Ru2-Stats ───────────────────────────────────────────────────────────────


export interface Ru2StatItem {
  value: string
  label: string
  description: string
}

export interface Ru2StatsData {
  bgColor: string
  cardBgColor: string
  cardBorderRadius: number
  cardBorderColor: string
  showBorder: boolean
  paddingY: number
  paddingX: number
  title: string
  titleFontSize: number
  titleFontWeight: string
  titleColor: string
  subtitle: string
  subtitleColor: string
  showCta1: boolean
  cta1Label: string
  cta1Href: string
  cta1BgColor: string
  cta1TextColor: string
  cta1BorderColor: string
  cta1Style: string
  showCta2: boolean
  cta2Label: string
  cta2Href: string
  cta2BgColor: string
  cta2TextColor: string
  cta2BorderColor: string
  cta2Style: string
  ctaBorderRadius: number
  valueFontSize: number
  valueFontWeight: string
  valueColor: string
  labelFontSize: number
  labelFontWeight: string
  labelColor: string
  descriptionFontSize: number
  descriptionColor: string
  dividerColor: string
  showDividers: boolean
  layout: string
  items: Ru2StatItem[]
  fontFamily: string
  titleFont: string
  subtitleFont: string
  buttonFont: string
  valueFont: string
  labelFont: string
  descriptionFont: string
}

export const ru2StatsDefaults: Ru2StatsData = {
  bgColor: '#f3f4f6',
  cardBgColor: '#ffffff',
  cardBorderRadius: 16,
  cardBorderColor: '#e5e7eb',
  showBorder: false,
  paddingY: 32,
  paddingX: 24,
  title: 'We only deliver results.',
  titleFontSize: 22,
  titleFontWeight: '700',
  titleColor: '#111827',
  subtitle: "We don't use excuses. We deliver outcomes.",
  subtitleColor: '#6b7280',
  showCta1: true,
  cta1Label: 'Demo',
  cta1Href: '/demo',
  cta1BgColor: '#ffffff',
  cta1TextColor: '#111827',
  cta1BorderColor: '#d1d5db',
  cta1Style: 'outline',
  showCta2: true,
  cta2Label: 'Get Started',
  cta2Href: '/signup',
  cta2BgColor: '#111827',
  cta2TextColor: '#ffffff',
  cta2BorderColor: '#111827',
  cta2Style: 'filled',
  ctaBorderRadius: 20,
  valueFontSize: 40,
  valueFontWeight: '700',
  valueColor: '#1f2937',
  labelFontSize: 13,
  labelFontWeight: '600',
  labelColor: '#374151',
  descriptionFontSize: 13,
  descriptionColor: '#6b7280',
  dividerColor: '#e5e7eb',
  showDividers: true,
  layout: '4-columns',
  items: [
    { value: '420%', label: 'More Speed', description: 'Faster delivery cycles across the board.' },
    { value: '21.2K', label: 'Total Ratings', description: 'From verified users worldwide.' },
    { value: '110X', label: 'Efficiency Level', description: 'Automation that scales with you.' },
    { value: '16M', label: 'Total Users', description: 'And growing every single day.' },
  ],
  fontFamily: '',
  titleFont: '',
  subtitleFont: '',
  buttonFont: '',
  valueFont: '',
  labelFont: '',
  descriptionFont: '',
}

export const ru2StatsFields: FieldConfig[] = [
  { key: '_h_font', label: 'Font', type: 'header' },
  fontField('fontFamily', 'Font Family'),

  { key: '_h_layout', label: 'Layout', type: 'header' },
  { key: 'layout', label: 'Columns', type: 'select', options: ['2-columns', '3-columns', '4-columns'] },
  { key: 'paddingY', label: 'Vertical Padding (px)', type: 'number', placeholder: '32' },
  { key: 'paddingX', label: 'Horizontal Padding (px)', type: 'number', placeholder: '24' },

  { key: '_h_section', label: 'Section', type: 'header' },
  { key: 'bgColor', label: 'Background Colour', type: 'color' },

  { key: '_h_card', label: 'Card Style', type: 'header' },
  { key: 'cardBgColor', label: 'Card Background', type: 'color' },
  { key: 'cardBorderRadius', label: 'Card Radius (px)', type: 'number', placeholder: '16' },
  { key: 'showBorder', label: 'Show Border', type: 'toggle' },
  { key: 'cardBorderColor', label: 'Border Colour', type: 'color' },

  { key: '_h_header', label: 'Title & Subtitle', type: 'header' },
  { key: 'title', label: 'Title', type: 'text', placeholder: 'e.g. We only deliver results.' },
  { key: 'titleFontSize', label: 'Title Size (px)', type: 'number', placeholder: '22' },
  { key: 'titleFontWeight', label: 'Title Weight', type: 'select', options: ['400', '500', '600', '700', '800'] },
  { key: 'titleColor', label: 'Title Colour', type: 'color' },
  fontField('titleFont', 'Title Font'),
  { key: 'subtitle', label: 'Subtitle', type: 'text', placeholder: 'Short supporting line' },
  { key: 'subtitleColor', label: 'Subtitle Colour', type: 'color' },
  fontField('subtitleFont', 'Subtitle Font'),

  { key: '_h_cta', label: 'CTA Buttons', type: 'header' },
  { key: 'showCta1', label: 'Show Button 1', type: 'toggle' },
  { key: 'cta1Label', label: 'Button 1 Label', type: 'text', placeholder: 'e.g. Demo' },
  { key: 'cta1Href', label: 'Button 1 URL', type: 'url', placeholder: '/demo' },
  { key: 'cta1Style', label: 'Button 1 Style', type: 'select', options: ['outline', 'filled'] },
  { key: 'cta1TextColor', label: 'Button 1 Text', type: 'color' },
  { key: 'cta1BgColor', label: 'Button 1 Background', type: 'color' },
  { key: 'cta1BorderColor', label: 'Button 1 Border', type: 'color' },
  { key: 'showCta2', label: 'Show Button 2', type: 'toggle' },
  { key: 'cta2Label', label: 'Button 2 Label', type: 'text', placeholder: 'e.g. Get Started' },
  { key: 'cta2Href', label: 'Button 2 URL', type: 'url', placeholder: '/signup' },
  { key: 'cta2Style', label: 'Button 2 Style', type: 'select', options: ['outline', 'filled'] },
  { key: 'cta2TextColor', label: 'Button 2 Text', type: 'color' },
  { key: 'cta2BgColor', label: 'Button 2 Background', type: 'color' },
  { key: 'cta2BorderColor', label: 'Button 2 Border', type: 'color' },
  { key: 'ctaBorderRadius', label: 'Button Radius (px)', type: 'number', placeholder: '20' },
  fontField('buttonFont', 'Button Font'),

  { key: '_h_stats', label: 'Stat Values', type: 'header' },
  { key: 'valueFontSize', label: 'Value Size (px)', type: 'number', placeholder: '40' },
  { key: 'valueFontWeight', label: 'Value Weight', type: 'select', options: ['400', '500', '600', '700', '800', '900'] },
  { key: 'valueColor', label: 'Value Colour', type: 'color' },
  fontField('valueFont', 'Value Font'),
  { key: 'labelFontSize', label: 'Label Size (px)', type: 'number', placeholder: '13' },
  { key: 'labelFontWeight', label: 'Label Weight', type: 'select', options: ['400', '500', '600', '700'] },
  { key: 'labelColor', label: 'Label Colour', type: 'color' },
  fontField('labelFont', 'Label Font'),
  { key: 'descriptionFontSize', label: 'Description Size (px)', type: 'number', placeholder: '13' },
  { key: 'descriptionColor', label: 'Description Colour', type: 'color' },
  fontField('descriptionFont', 'Description Font'),
  { key: 'showDividers', label: 'Show Dividers', type: 'toggle' },
  { key: 'dividerColor', label: 'Divider Colour', type: 'color' },

  {
    key: 'items',
    label: 'Stat Items',
    type: 'list',
    listFields: [
      { key: 'value', label: 'Value', type: 'text', placeholder: 'e.g. 420%' },
      { key: 'label', label: 'Label', type: 'text', placeholder: 'e.g. More Speed' },
      { key: 'description', label: 'Description', type: 'textarea', placeholder: 'Short supporting line' },
    ],
  },
]

export function renderRu2Stats(data: Ru2StatsData): string {
  const colMap: Record<string, string> = {
    '2-columns': 'repeat(2, 1fr)',
    '3-columns': 'repeat(3, 1fr)',
    '4-columns': 'repeat(4, 1fr)',
  }
  const gridCols = colMap[data.layout ?? '4-columns'] ?? 'repeat(4, 1fr)'
  const cardBorder = data.showBorder ? `border:1px solid ${data.cardBorderColor};` : ''

  const cta1Html = data.showCta1
    ? `<a href="${data.cta1Href}" style="display:inline-flex;align-items:center;gap:6px;padding:8px 16px;border-radius:${data.ctaBorderRadius}px;font-size:14px;font-weight:500;text-decoration:none;background:${data.cta1Style === 'filled' ? data.cta1BgColor : (data.cta1BgColor || 'transparent')};color:${data.cta1TextColor};border:1.5px solid ${data.cta1BorderColor};${fontCss(data.buttonFont, data.fontFamily)}">▷ ${data.cta1Label}</a>`
    : ''

  const cta2Html = data.showCta2
    ? `<a href="${data.cta2Href}" style="display:inline-block;padding:8px 20px;border-radius:${data.ctaBorderRadius}px;font-size:14px;font-weight:500;text-decoration:none;background:${data.cta2Style === 'filled' ? data.cta2BgColor : (data.cta2BgColor || 'transparent')};color:${data.cta2TextColor};border:1.5px solid ${data.cta2BorderColor};${fontCss(data.buttonFont, data.fontFamily)}">${data.cta2Label}</a>`
    : ''

  const statsHtml = (data.items ?? []).map((item, i) => {
    const divider = data.showDividers && i > 0
      ? `border-left:1px solid ${data.dividerColor};`
      : ''
    const descHtml = item.description
      ? `<p style="margin:6px 0 0;font-size:${data.descriptionFontSize}px;color:${data.descriptionColor};line-height:1.5;${fontCss(data.descriptionFont, data.fontFamily)}">${item.description}</p>`
      : ''
    return `<div style="${divider}padding:0 24px;">
      <div style="font-size:min(${data.valueFontSize}px,9vw);font-weight:${data.valueFontWeight};color:${data.valueColor};line-height:1.1;margin-bottom:4px;${fontCss(data.valueFont, data.fontFamily)}">${item.value}</div>
      <div style="font-size:${data.labelFontSize}px;font-weight:${data.labelFontWeight};color:${data.labelColor};margin-bottom:2px;${fontCss(data.labelFont, data.fontFamily)}">${item.label}</div>
      ${descHtml}
    </div>`
  }).join('')

  return `<section data-component-title="Ru2-Stats" data-component-props="${encodeURIComponent(JSON.stringify(data))}" style="background:${data.bgColor};padding:min(${data.paddingY}px,10vw) min(${data.paddingX}px,6vw);${fontCss(undefined, data.fontFamily)}">
<style>
  @media(max-width:768px){[data-ru2-stats-grid]{grid-template-columns:repeat(2,1fr)!important;gap:20px!important}[data-ru2-stats-grid]>div{border-left:none!important;padding:0 12px!important}[data-ru2-stats-card]{padding:24px!important}}
  @media(max-width:480px){[data-ru2-stats-grid]{grid-template-columns:1fr!important;gap:0!important}[data-ru2-stats-grid]>div{border-top:1px solid rgba(0,0,0,0.08);padding:20px 0 0!important}[data-ru2-stats-grid]>div:first-child{border-top:none!important;padding-top:0!important}[data-ru2-stats-card]{padding:20px!important}}
</style>
  <div style="width:100%;max-width:1280px;margin:0 auto;">
    <div data-ru2-stats-card="true" style="background:${data.cardBgColor};${cardBorder}border-radius:${data.cardBorderRadius}px;padding:32px;">
      <div style="display:flex;align-items:flex-start;justify-content:space-between;margin-bottom:28px;gap:16px;flex-wrap:wrap;">
        <div>
          <h3 style="margin:0 0 6px;font-size:min(${data.titleFontSize}px,8vw);font-weight:${data.titleFontWeight};color:${data.titleColor};line-height:1.3;${fontCss(data.titleFont, data.fontFamily)}">${data.title}</h3>
          ${data.subtitle ? `<p style="margin:0;font-size:14px;color:${data.subtitleColor};${fontCss(data.subtitleFont, data.fontFamily)}">${data.subtitle}</p>` : ''}
        </div>
        ${(cta1Html || cta2Html) ? `<div style="display:flex;align-items:center;gap:8px;flex-shrink:0;">${cta1Html}${cta2Html}</div>` : ''}
      </div>
      <div data-ru2-stats-grid="true" style="display:grid;grid-template-columns:${gridCols};gap:0;">
        ${statsHtml}
      </div>
    </div>
  </div>
</section>`
}

// ─── Ru3-Stats ───────────────────────────────────────────────────────────────


export interface Ru3StepItem {
  badgeType: string
  badgeText: string
  iconUrl: string
  title: string
  description: string
}

export interface Ru3StatsData {
  bgColor: string
  cardBgColor: string
  cardBorderRadius: number
  cardBorderColor: string
  showBorder: boolean
  paddingY: number
  paddingX: number
  showSectionTitle: boolean
  sectionTitle: string
  sectionTitleSize: number
  sectionTitleWeight: string
  sectionTitleColor: string
  sectionSubtitle: string
  sectionSubtitleColor: string
  badgeBgColor: string
  badgeTextColor: string
  badgeSize: number
  showSeparator: boolean
  separatorColor: string
  titleFontSize: number
  titleFontWeight: string
  titleColor: string
  descriptionFontSize: number
  descriptionColor: string
  items: Ru3StepItem[]
  fontFamily: string
  sectionTitleFont: string
  sectionSubtitleFont: string
  badgeFont: string
  titleFont: string
  descriptionFont: string
}

export const ru3StatsDefaults: Ru3StatsData = {
  bgColor: '#f9fafb',
  cardBgColor: '#ffffff',
  cardBorderRadius: 16,
  cardBorderColor: '#e5e7eb',
  showBorder: false,
  paddingY: 24,
  paddingX: 32,
  showSectionTitle: false,
  sectionTitle: 'How it works',
  sectionTitleSize: 28,
  sectionTitleWeight: '700',
  sectionTitleColor: '#111827',
  sectionSubtitle: '',
  sectionSubtitleColor: '#6b7280',
  badgeBgColor: '#ede9fe',
  badgeTextColor: '#7c3aed',
  badgeSize: 100,
  showSeparator: true,
  separatorColor: '#d1d5db',
  titleFontSize: 28,
  titleFontWeight: '700',
  titleColor: '#111827',
  descriptionFontSize: 18,
  descriptionColor: '#6b7280',
  items: [
    { badgeType: 'number', badgeText: '1', iconUrl: '', title: 'Pick your gear', description: 'Explore the lineup and find pieces that fit your style.' },
    { badgeType: 'number', badgeText: '2', iconUrl: '', title: 'Redeem your $50', description: 'Your launch allotment is already loaded.' },
    { badgeType: 'number', badgeText: '3', iconUrl: '', title: 'Ship it home', description: 'Fast free shipping straight to your door.' },
  ],
  fontFamily: '',
  sectionTitleFont: '',
  sectionSubtitleFont: '',
  badgeFont: 'Caveat, cursive',
  titleFont: '',
  descriptionFont: '',
}

export const ru3StatsFields: FieldConfig[] = [
  { key: '_h_font', label: 'Font', type: 'header' },
  fontField('fontFamily', 'Font Family'),

  { key: '_h_layout', label: 'Layout', type: 'header' },
  { key: 'paddingY', label: 'Vertical Padding (px)', type: 'number', placeholder: '24' },
  { key: 'paddingX', label: 'Horizontal Padding (px)', type: 'number', placeholder: '32' },

  { key: '_h_section', label: 'Section', type: 'header' },
  { key: 'bgColor', label: 'Background Colour', type: 'color' },
  { key: 'showSectionTitle', label: 'Show Section Title', type: 'toggle' },
  { key: 'sectionTitle', label: 'Section Title', type: 'text', placeholder: 'e.g. How it works' },
  { key: 'sectionTitleSize', label: 'Title Size (px)', type: 'number', placeholder: '28' },
  { key: 'sectionTitleWeight', label: 'Title Weight', type: 'select', options: ['400', '500', '600', '700', '800'] },
  { key: 'sectionTitleColor', label: 'Title Colour', type: 'color' },
  fontField('sectionTitleFont', 'Section Title Font'),
  { key: 'sectionSubtitle', label: 'Subtitle', type: 'text', placeholder: 'Optional supporting line' },
  { key: 'sectionSubtitleColor', label: 'Subtitle Colour', type: 'color' },
  fontField('sectionSubtitleFont', 'Section Subtitle Font'),

  { key: '_h_card', label: 'Card Style', type: 'header' },
  { key: 'cardBgColor', label: 'Card Background', type: 'color' },
  { key: 'cardBorderRadius', label: 'Card Radius (px)', type: 'number', placeholder: '16' },
  { key: 'showBorder', label: 'Show Border', type: 'toggle' },
  { key: 'cardBorderColor', label: 'Border Colour', type: 'color' },

  { key: '_h_badge', label: 'Badge', type: 'header' },
  { key: 'badgeBgColor', label: 'Badge Background', type: 'color' },
  { key: 'badgeTextColor', label: 'Badge Text / Icon Colour', type: 'color' },
  { key: 'badgeSize', label: 'Badge Size (px)', type: 'number', placeholder: '100' },
  fontField('badgeFont', 'Badge Font'),

  { key: '_h_separator', label: 'Separator', type: 'header' },
  { key: 'showSeparator', label: 'Show Separator', type: 'toggle' },
  { key: 'separatorColor', label: 'Separator Colour', type: 'color' },

  { key: '_h_text', label: 'Text Style', type: 'header' },
  { key: 'titleFontSize', label: 'Title Size (px)', type: 'number', placeholder: '28' },
  { key: 'titleFontWeight', label: 'Title Weight', type: 'select', options: ['400', '500', '600', '700', '800'] },
  { key: 'titleColor', label: 'Title Colour', type: 'color' },
  fontField('titleFont', 'Title Font'),
  { key: 'descriptionFontSize', label: 'Description Size (px)', type: 'number', placeholder: '18' },
  { key: 'descriptionColor', label: 'Description Colour', type: 'color' },
  fontField('descriptionFont', 'Description Font'),

  {
    key: 'items',
    label: 'Steps',
    type: 'list',
    listFields: [
      { key: 'badgeType', label: 'Badge Type', type: 'select', options: ['number', 'icon'] },
      { key: 'badgeText', label: 'Badge Number/Text', type: 'text', placeholder: 'e.g. 1' },
      { key: 'iconUrl', label: 'Icon URL (if badge type is icon)', type: 'url', placeholder: 'https://example.com/icon.svg' },
      { key: 'title', label: 'Title', type: 'text', placeholder: 'e.g. Pick your gear' },
      { key: 'description', label: 'Description', type: 'textarea', placeholder: 'Short supporting line' },
    ],
  },
]

export function renderRu3Stats(data: Ru3StatsData): string {
  const cardBorder = data.showBorder ? `border:1px solid ${data.cardBorderColor};` : ''
  const half = data.badgeSize / 2

  const sectionHeaderHtml = data.showSectionTitle
    ? `<div style="text-align:center;margin-bottom:24px;">
        <h2 style="margin:0 0 8px;font-size:min(${data.sectionTitleSize}px,9vw);font-weight:${data.sectionTitleWeight};color:${data.sectionTitleColor};line-height:1.3;${fontCss(data.sectionTitleFont, data.fontFamily)}">${data.sectionTitle}</h2>
        ${data.sectionSubtitle ? `<p style="margin:0;font-size:15px;color:${data.sectionSubtitleColor};${fontCss(data.sectionSubtitleFont, data.fontFamily)}">${data.sectionSubtitle}</p>` : ''}
      </div>`
    : ''

  const separatorHtml = data.showSeparator
    ? `<div data-ru3-stats-sep="true" style="flex-shrink:0;width:16px;height:16px;background:${data.separatorColor};transform:rotate(45deg);align-self:center;"></div>`
    : ''

  const itemsHtml = (data.items ?? []).map((item, i) => {
    const badgeInner = item.badgeType === 'icon' && item.iconUrl
      ? `<img src="${item.iconUrl}" style="width:${data.badgeSize * 0.5}px;height:${data.badgeSize * 0.5}px;object-fit:contain;" />`
      : `<span style="font-size:${data.badgeSize * 0.62}px;font-weight:700;color:${data.badgeTextColor};line-height:1;${fontCss(data.badgeFont, data.fontFamily)}">${item.badgeText}</span>`

    const stepHtml = `<div data-ru3-stats-item="true" style="display:flex;align-items:flex-start;gap:20px;flex:1;min-width:0;">
      <div data-ru3-stats-badge="true" style="flex-shrink:0;width:${data.badgeSize}px;height:${data.badgeSize}px;border-radius:${half}px;background:${data.badgeBgColor};display:flex;align-items:center;justify-content:center;box-shadow:0 8px 20px rgba(0,0,0,0.12);">
        ${badgeInner}
      </div>
      <div style="min-width:0;">
        <div data-ru3-stats-title="true" style="font-size:${data.titleFontSize}px;font-weight:${data.titleFontWeight};color:${data.titleColor};margin-bottom:10px;line-height:1.3;${fontCss(data.titleFont, data.fontFamily)}">${item.title}</div>
        <div style="font-size:${data.descriptionFontSize}px;color:${data.descriptionColor};line-height:1.6;${fontCss(data.descriptionFont, data.fontFamily)}">${item.description}</div>
      </div>
    </div>`

    const sep = i < (data.items.length - 1) ? separatorHtml : ''
    return stepHtml + sep
  }).join('')

  return `<section data-component-title="Ru3-Stats" data-component-props="${encodeURIComponent(JSON.stringify(data))}" style="background:${data.bgColor};padding:min(${data.paddingY}px,8vw) min(${data.paddingX}px,5vw);${fontCss(undefined, data.fontFamily)}">
<style>
  @media(max-width:900px){
    [data-ru3-stats-row]{gap:28px!important}
    [data-ru3-stats-badge]{width:82px!important;height:82px!important}
    [data-ru3-stats-badge] span{font-size:50px!important}
  }
  @media(max-width:768px){
    [data-ru3-stats-row]{flex-direction:column!important;align-items:stretch!important}
    [data-ru3-stats-sep]{display:none!important}
    [data-ru3-stats-item]{width:100%!important}
  }
  @media(max-width:600px){
    [data-ru3-stats-row]{padding:24px 20px!important;gap:24px!important}
    [data-ru3-stats-badge]{width:68px!important;height:68px!important}
    [data-ru3-stats-badge] span{font-size:42px!important}
    [data-ru3-stats-title]{font-size:22px!important}
  }
</style>
  <div style="width:100%;max-width:1400px;margin:0 auto;">
    ${sectionHeaderHtml}
    <div data-ru3-stats-row="true" style="background:${data.cardBgColor};${cardBorder}border-radius:${data.cardBorderRadius}px;padding:32px min(56px,6vw);display:flex;align-items:center;flex-wrap:wrap;gap:40px;">
      ${itemsHtml}
    </div>
  </div>
</section>`
}

// ─── Ru4-Stats ───────────────────────────────────────────────────────────────


export interface Ru4StatItem {
  value: string
  label: string
}

export interface Ru4StatsData {
  bgColor: string
  paddingY: number
  paddingX: number
  showSectionTitle: boolean
  sectionTitle: string
  sectionTitleSize: number
  sectionTitleWeight: string
  sectionTitleColor: string
  sectionTitleFont: string
  sectionSubtitle: string
  sectionSubtitleColor: string
  sectionSubtitleSize: number
  sectionNumber: string
  sectionNumberSize: number
  sectionNumberColor: string
  sectionNumberFont: string
  sectionDescription: string
  sectionDescriptionColor: string
  sectionDescriptionSize: number
  dividerColor: string
  showDivider: boolean
  valueFontSize: number
  valueFontWeight: string
  valueColor: string
  valueFont: string
  labelFontSize: number
  labelColor: string
  gridGap: number
  items: Ru4StatItem[]
  fontFamily: string
  sectionSubtitleFont: string
  sectionDescriptionFont: string
  labelFont: string
}

export const ru4StatsDefaults: Ru4StatsData = {
  bgColor: '#e8e4dc',
  paddingY: 64,
  paddingX: 48,
  showSectionTitle: true,
  sectionTitle: 'Our platform combines RNA-seq, proteomics, metabolomics.',
  sectionTitleSize: 40,
  sectionTitleWeight: '400',
  sectionTitleColor: '#2d2d2d',
  sectionTitleFont: '',
  sectionSubtitle: '',
  sectionSubtitleColor: '#6b7280',
  sectionSubtitleSize: 16,
  sectionNumber: '02',
  sectionNumberSize: 80,
  sectionNumberColor: '#2d2d2d',
  sectionNumberFont: '',
  sectionDescription: 'Non-coding RNA panels: MicroRNAs, lncRNAs, and circRNAs as novel biomarkers for early-stage cancer detection.',
  sectionDescriptionColor: '#6b6b5a',
  sectionDescriptionSize: 14,
  dividerColor: '#c5c0b5',
  showDivider: true,
  valueFontSize: 48,
  valueFontWeight: '400',
  valueColor: '#2d2d2d',
  valueFont: '',
  labelFontSize: 13,
  labelColor: '#6b6b5a',
  gridGap: 32,
  items: [
    { value: '23k+', label: 'Total Ligands' },
    { value: '100M+', label: 'TWAS Sequence' },
    { value: '33x', label: 'Splicing LLMs' },
    { value: '11B', label: 'RNA panels' },
  ],
  // Block-wide default carries the look this block always had (Georgia) —
  // the three fields above are now blank so they correctly fall back to it
  // (and to whatever the user sets here) instead of always winning outright.
  fontFamily: 'Georgia, serif',
  sectionSubtitleFont: '',
  sectionDescriptionFont: '',
  labelFont: '',
}

export const ru4StatsFields: FieldConfig[] = [
  { key: '_h_font', label: 'Font', type: 'header' },
  fontField('fontFamily', 'Font Family'),

  { key: '_h_layout', label: 'Layout', type: 'header' },
  { key: 'paddingY', label: 'Vertical Padding (px)', type: 'number', placeholder: '64' },
  { key: 'paddingX', label: 'Horizontal Padding (px)', type: 'number', placeholder: '48' },
  { key: 'gridGap', label: 'Grid Gap (px)', type: 'number', placeholder: '32' },

  { key: '_h_section', label: 'Section', type: 'header' },
  { key: 'bgColor', label: 'Background Colour', type: 'color' },
  { key: 'showDivider', label: 'Show Divider', type: 'toggle' },
  { key: 'dividerColor', label: 'Divider Colour', type: 'color' },

  { key: '_h_title', label: 'Section Title', type: 'header' },
  { key: 'showSectionTitle', label: 'Show Title', type: 'toggle' },
  { key: 'sectionTitle', label: 'Title', type: 'textarea', placeholder: 'e.g. Our platform combines...' },
  { key: 'sectionTitleSize', label: 'Title Size (px)', type: 'number', placeholder: '40' },
  { key: 'sectionTitleWeight', label: 'Title Weight', type: 'select', options: ['300', '400', '500', '600', '700'] },
  { key: 'sectionTitleColor', label: 'Title Colour', type: 'color' },
  fontField('sectionTitleFont', 'Title Font'),
  { key: 'sectionSubtitle', label: 'Subtitle', type: 'text', placeholder: 'Optional subtitle' },
  { key: 'sectionSubtitleSize', label: 'Subtitle Size (px)', type: 'number', placeholder: '16' },
  { key: 'sectionSubtitleColor', label: 'Subtitle Colour', type: 'color' },
  fontField('sectionSubtitleFont', 'Subtitle Font'),

  { key: '_h_number', label: 'Section Number / Label', type: 'header' },
  { key: 'sectionNumber', label: 'Number / Label', type: 'text', placeholder: 'e.g. 02' },
  { key: 'sectionNumberSize', label: 'Number Size (px)', type: 'number', placeholder: '80' },
  { key: 'sectionNumberColor', label: 'Number Colour', type: 'color' },
  fontField('sectionNumberFont', 'Number Font'),
  { key: 'sectionDescription', label: 'Description', type: 'textarea', placeholder: 'Supporting description text' },
  { key: 'sectionDescriptionSize', label: 'Description Size (px)', type: 'number', placeholder: '14' },
  { key: 'sectionDescriptionColor', label: 'Description Colour', type: 'color' },
  fontField('sectionDescriptionFont', 'Description Font'),

  { key: '_h_stats', label: 'Stat Values', type: 'header' },
  { key: 'valueFontSize', label: 'Value Size (px)', type: 'number', placeholder: '48' },
  { key: 'valueFontWeight', label: 'Value Weight', type: 'select', options: ['300', '400', '500', '600', '700'] },
  { key: 'valueColor', label: 'Value Colour', type: 'color' },
  fontField('valueFont', 'Value Font'),
  { key: 'labelFontSize', label: 'Label Size (px)', type: 'number', placeholder: '13' },
  { key: 'labelColor', label: 'Label Colour', type: 'color' },
  fontField('labelFont', 'Label Font'),

  {
    key: 'items',
    label: 'Stat Items',
    type: 'list',
    listFields: [
      { key: 'value', label: 'Value', type: 'text', placeholder: 'e.g. 23k+' },
      { key: 'label', label: 'Label', type: 'text', placeholder: 'e.g. Total Ligands' },
    ],
  },
]

export function renderRu4Stats(data: Ru4StatsData): string {
  const dividerHtml = data.showDivider
    ? `<div style="width:100%;height:1px;background:${data.dividerColor};margin-bottom:${data.gridGap}px;"></div>`
    : ''

  const titleHtml = data.showSectionTitle
    ? `<div style="text-align:center;margin-bottom:${data.gridGap}px;max-width:700px;margin-left:auto;margin-right:auto;">
        <h2 style="margin:0 0 12px;font-size:min(${data.sectionTitleSize}px,9vw);font-weight:${data.sectionTitleWeight};color:${data.sectionTitleColor};line-height:1.25;${fontCss(data.sectionTitleFont, data.fontFamily)}">${data.sectionTitle}</h2>
        ${data.sectionSubtitle ? `<p style="margin:0;font-size:${data.sectionSubtitleSize}px;color:${data.sectionSubtitleColor};${fontCss(data.sectionSubtitleFont, data.fontFamily)}">${data.sectionSubtitle}</p>` : ''}
      </div>`
    : ''

  const statsGrid = (data.items ?? []).map(item => `
    <div>
      <div style="font-size:min(${data.valueFontSize}px,10vw);font-weight:${data.valueFontWeight};color:${data.valueColor};line-height:1.1;margin-bottom:6px;${fontCss(data.valueFont, data.fontFamily)}">${item.value}</div>
      <div style="font-size:${data.labelFontSize}px;color:${data.labelColor};line-height:1.4;${fontCss(data.labelFont, data.fontFamily)}">${item.label}</div>
    </div>`
  ).join('')

  return `<section data-component-title="Ru4-Stats" data-component-props="${encodeURIComponent(JSON.stringify(data))}" style="background:${data.bgColor};padding:min(${data.paddingY}px,10vw) min(${data.paddingX}px,6vw);${fontCss(undefined, data.fontFamily)}">
<style>
  @media(max-width:768px){[data-ru4-stats-outer]{grid-template-columns:1fr!important;gap:24px!important}}
  @media(max-width:480px){[data-ru4-stats-inner]{grid-template-columns:1fr!important}}
</style>
  <div style="width:100%;max-width:1280px;margin:0 auto;">
    ${titleHtml}
    ${dividerHtml}
    <div data-ru4-stats-outer="true" style="display:grid;grid-template-columns:1fr 2fr;gap:${data.gridGap}px;align-items:start;">
      <div>
        <div style="font-size:min(${data.sectionNumberSize}px,18vw);font-weight:${data.sectionTitleWeight};color:${data.sectionNumberColor};line-height:1;margin-bottom:16px;${fontCss(data.sectionNumberFont, data.fontFamily)}">${data.sectionNumber}</div>
        <p style="margin:0;font-size:${data.sectionDescriptionSize}px;color:${data.sectionDescriptionColor};line-height:1.7;max-width:280px;${fontCss(data.sectionDescriptionFont, data.fontFamily)}">${data.sectionDescription}</p>
      </div>
      <div data-ru4-stats-inner="true" style="display:grid;grid-template-columns:1fr 1fr;gap:${data.gridGap}px;">
        ${statsGrid}
      </div>
    </div>
  </div>
</section>`
}

// ─── Ru5-Stats ───────────────────────────────────────────────────────────────


export interface Ru5StatsLink {
  label: string
  href: string
  underlineColor: string
}

export interface Ru5StatsData {
  bgColor: string
  paddingY: number
  paddingX: number
  gap: number
  cardBgColor: string
  cardBorderRadius: number
  cardPaddingY: number
  cardPaddingX: number

  logoUrl: string
  logoAlt: string
  logoBgColor: string
  logoSize: number
  leftTitle: string
  leftTitleFontSize: number
  leftTitleFontWeight: string
  leftTitleColor: string
  leftTitleFont: string
  leftDescription: string
  leftDescriptionFontSize: number
  leftDescriptionColor: string
  leftDescriptionFont: string

  eyebrowText: string
  eyebrowFontSize: number
  eyebrowColor: string
  eyebrowFont: string
  headline: string
  headlineFontSize: number
  headlineFontWeight: string
  headlineGradientFrom: string
  headlineGradientTo: string
  headlineFont: string
  rightDescription: string
  rightDescriptionFontSize: number
  rightDescriptionColor: string
  rightDescriptionFont: string

  linkFontSize: number
  linkFontWeight: string
  linkColor: string
  linkFont: string
  links: Ru5StatsLink[]

  fontFamily: string
}

export const ru5StatsDefaults: Ru5StatsData = {
  bgColor: '#faf8f3',
  paddingY: 32,
  paddingX: 32,
  gap: 24,
  cardBgColor: '#ffffff',
  cardBorderRadius: 20,
  cardPaddingY: 36,
  cardPaddingX: 40,

  logoUrl: '',
  logoAlt: 'RX',
  logoBgColor: '#f3f4f6',
  logoSize: 64,
  leftTitle: 'Curated gear for the team, by the team',
  leftTitleFontSize: 26,
  leftTitleFontWeight: '400',
  leftTitleColor: '#111827',
  leftTitleFont: '',
  leftDescription: 'Quality pieces you will reach for. Branded with pride.\nBuilt for how we work.',
  leftDescriptionFontSize: 16,
  leftDescriptionColor: '#4b5563',
  leftDescriptionFont: '',

  eyebrowText: "WHAT'S NEXT",
  eyebrowFontSize: 12,
  eyebrowColor: '#0d9488',
  eyebrowFont: '',
  headline: 'Phase 2 is coming',
  headlineFontSize: 40,
  headlineFontWeight: '500',
  headlineGradientFrom: '#7c3aed',
  headlineGradientTo: '#db2777',
  headlineFont: '',
  rightDescription: 'More gear. More ways to customize.',
  rightDescriptionFontSize: 16,
  rightDescriptionColor: '#4b5563',
  rightDescriptionFont: '',

  linkFontSize: 15,
  linkFontWeight: '400',
  linkColor: '#111827',
  linkFont: '',
  links: [
    { label: 'Share Feedback', href: '#', underlineColor: '#14b8a6' },
    { label: 'New Omni rebrand', href: '#', underlineColor: '#4f46e5' },
  ],

  fontFamily: '',
}

export const ru5StatsFields: FieldConfig[] = [
  { key: '_h_font', label: 'Font', type: 'header' },
  fontField('fontFamily', 'Font Family'),

  { key: '_h_layout', label: 'Layout', type: 'header' },
  { key: 'bgColor', label: 'Background Colour', type: 'color' },
  { key: 'paddingY', label: 'Vertical Padding (px)', type: 'number', placeholder: '32' },
  { key: 'paddingX', label: 'Horizontal Padding (px)', type: 'number', placeholder: '32' },
  { key: 'gap', label: 'Gap Between Cards (px)', type: 'number', placeholder: '24' },

  { key: '_h_card', label: 'Card Style', type: 'header' },
  { key: 'cardBgColor', label: 'Card Background', type: 'color' },
  { key: 'cardBorderRadius', label: 'Card Radius (px)', type: 'number', placeholder: '20' },
  { key: 'cardPaddingY', label: 'Card Vertical Padding (px)', type: 'number', placeholder: '36' },
  { key: 'cardPaddingX', label: 'Card Horizontal Padding (px)', type: 'number', placeholder: '40' },

  { key: '_h_left', label: 'Left Card', type: 'header' },
  { key: 'logoUrl', label: 'Logo Image', type: 'image', placeholder: 'https://example.com/logo.png', noAspectRatio: true },
  { key: 'logoAlt', label: 'Logo Alt / Initials', type: 'text', placeholder: 'Shown instead when no logo image is set' },
  { key: 'logoBgColor', label: 'Logo Background', type: 'color' },
  { key: 'logoSize', label: 'Logo Size (px)', type: 'number', placeholder: '64' },
  { key: 'leftTitle', label: 'Title', type: 'text', placeholder: 'e.g. Curated gear for the team, by the team' },
  { key: 'leftTitleFontSize', label: 'Title Size (px)', type: 'number', placeholder: '26' },
  { key: 'leftTitleFontWeight', label: 'Title Weight', type: 'select', options: ['400', '500', '600', '700', '800'] },
  { key: 'leftTitleColor', label: 'Title Colour', type: 'color' },
  fontField('leftTitleFont', 'Title Font'),
  { key: 'leftDescription', label: 'Description', type: 'textarea', placeholder: 'Short supporting copy' },
  { key: 'leftDescriptionFontSize', label: 'Description Size (px)', type: 'number', placeholder: '16' },
  { key: 'leftDescriptionColor', label: 'Description Colour', type: 'color' },
  fontField('leftDescriptionFont', 'Description Font'),

  { key: '_h_right', label: 'Right Card', type: 'header' },
  { key: 'eyebrowText', label: 'Eyebrow Text', type: 'text', placeholder: "e.g. WHAT'S NEXT" },
  { key: 'eyebrowFontSize', label: 'Eyebrow Size (px)', type: 'number', placeholder: '12' },
  { key: 'eyebrowColor', label: 'Eyebrow Colour', type: 'color' },
  fontField('eyebrowFont', 'Eyebrow Font'),
  { key: 'headline', label: 'Headline', type: 'text', placeholder: 'e.g. Phase 2 is coming' },
  { key: 'headlineFontSize', label: 'Headline Size (px)', type: 'number', placeholder: '40' },
  { key: 'headlineFontWeight', label: 'Headline Weight', type: 'select', options: ['400', '500', '600', '700', '800'] },
  { key: 'headlineGradientFrom', label: 'Headline Gradient From', type: 'color' },
  { key: 'headlineGradientTo', label: 'Headline Gradient To', type: 'color' },
  fontField('headlineFont', 'Headline Font'),
  { key: 'rightDescription', label: 'Description', type: 'text', placeholder: 'Short supporting copy' },
  { key: 'rightDescriptionFontSize', label: 'Description Size (px)', type: 'number', placeholder: '16' },
  { key: 'rightDescriptionColor', label: 'Description Colour', type: 'color' },
  fontField('rightDescriptionFont', 'Description Font'),

  { key: '_h_links', label: 'Links', type: 'header' },
  { key: 'linkFontSize', label: 'Link Size (px)', type: 'number', placeholder: '15' },
  { key: 'linkFontWeight', label: 'Link Weight', type: 'select', options: ['400', '500', '600', '700'] },
  { key: 'linkColor', label: 'Link Colour', type: 'color' },
  fontField('linkFont', 'Link Font'),
  {
    key: 'links',
    label: 'Link Buttons',
    type: 'list',
    listFields: [
      { key: 'label', label: 'Label', type: 'text', placeholder: 'e.g. Share Feedback' },
      { key: 'href', label: 'URL', type: 'url', placeholder: 'https://example.com' },
      { key: 'underlineColor', label: 'Underline Colour', type: 'color' },
    ],
  },
]

export function renderRu5Stats(data: Ru5StatsData): string {
  // With no logo uploaded yet, show alt text/initials instead of an actual
  // <img> — a real <img> with no src just renders the browser's tiny, cramped
  // "broken image" icon. Once a real URL is set, it renders as a normal image.
  const logoInner = data.logoUrl
    ? `<img src="${data.logoUrl}" alt="${data.logoAlt ?? ''}" style="width:100%;height:100%;object-fit:cover;display:block;" />`
    : `<span style="font-size:${Math.round(data.logoSize * 0.4)}px;font-weight:700;color:#9ca3af;${fontCss(data.leftTitleFont, data.fontFamily)}">${data.logoAlt ?? ''}</span>`

  const leftDescriptionHtml = (data.leftDescription ?? '')
    .split('\n')
    .filter(Boolean)
    .map(line => `<p style="margin:0 0 4px;">${line}</p>`)
    .join('')

  const linksHtml = (data.links ?? []).map(link => `
    <a href="${link.href || '#'}" style="display:flex;align-items:center;justify-content:space-between;gap:24px;text-decoration:none;color:${data.linkColor};font-size:${data.linkFontSize}px;font-weight:${data.linkFontWeight};padding-bottom:10px;border-bottom:4px solid ${link.underlineColor};white-space:nowrap;${fontCss(data.linkFont, data.fontFamily)}">
      <span>${link.label}</span><span aria-hidden="true">&rarr;</span>
    </a>`
  ).join('')

  return `<section data-component-title="Ru5-Stats" data-component-props="${encodeURIComponent(JSON.stringify(data))}" style="background:${data.bgColor};padding:min(${data.paddingY}px,10vw) min(${data.paddingX}px,6vw);${fontCss(undefined, data.fontFamily)}">
<style>
  @media(max-width:900px){[data-ru5-stats-row]{grid-template-columns:1fr!important}[data-ru5-stats-right]{flex-direction:column!important;align-items:flex-start!important}[data-ru5-stats-links]{flex-direction:row!important;width:100%!important;gap:16px!important}[data-ru5-stats-links] a{width:100%!important}}
  @media(max-width:600px){[data-ru5-stats-row]{gap:16px!important}[data-ru5-stats-card]{padding:28px 24px!important}[data-ru5-stats-links]{flex-direction:column!important}[data-ru5-stats-links] a{white-space:normal!important;gap:12px!important}}
</style>
  <div style="width:100%;max-width:1400px;margin:0 auto;">
    <div data-ru5-stats-row="true" style="display:grid;grid-template-columns:1fr 1fr;gap:${data.gap}px;align-items:stretch;">
      <div data-ru5-stats-card="true" style="background:${data.cardBgColor};border-radius:${data.cardBorderRadius}px;padding:${data.cardPaddingY}px ${data.cardPaddingX}px;display:flex;align-items:flex-start;gap:20px;">
        <div style="flex-shrink:0;width:${data.logoSize}px;height:${data.logoSize}px;border-radius:50%;overflow:hidden;background:${data.logoBgColor};display:flex;align-items:center;justify-content:center;box-shadow:0 8px 20px rgba(0,0,0,0.12);">
          ${logoInner}
        </div>
        <div style="min-width:0;">
          <h3 style="margin:0 0 12px;font-size:min(${data.leftTitleFontSize}px,7vw);font-weight:${data.leftTitleFontWeight};color:${data.leftTitleColor};line-height:1.3;${fontCss(data.leftTitleFont, data.fontFamily)}">${data.leftTitle}</h3>
          <div style="font-size:${data.leftDescriptionFontSize}px;color:${data.leftDescriptionColor};line-height:1.6;${fontCss(data.leftDescriptionFont, data.fontFamily)}">
            ${leftDescriptionHtml}
          </div>
        </div>
      </div>
      <div data-ru5-stats-card="true" style="background:${data.cardBgColor};border-radius:${data.cardBorderRadius}px;padding:${data.cardPaddingY}px ${data.cardPaddingX}px;display:flex;">
        <div data-ru5-stats-right="true" style="display:flex;align-items:center;justify-content:space-between;gap:32px;width:100%;">
          <div style="min-width:0;">
            <div style="font-size:${data.eyebrowFontSize}px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:${data.eyebrowColor};margin-bottom:10px;${fontCss(data.eyebrowFont, data.fontFamily)}">${data.eyebrowText}</div>
            <h3 style="margin:0 0 12px;font-size:min(${data.headlineFontSize}px,9vw);font-weight:${data.headlineFontWeight};line-height:1.2;background:linear-gradient(90deg,${data.headlineGradientFrom},${data.headlineGradientTo});-webkit-background-clip:text;background-clip:text;color:transparent;${fontCss(data.headlineFont, data.fontFamily)}">${data.headline}</h3>
            <p style="margin:0;font-size:${data.rightDescriptionFontSize}px;color:${data.rightDescriptionColor};line-height:1.6;${fontCss(data.rightDescriptionFont, data.fontFamily)}">${data.rightDescription}</p>
          </div>
          <div data-ru5-stats-links="true" style="flex-shrink:0;display:flex;flex-direction:column;gap:20px;">
            ${linksHtml}
          </div>
        </div>
      </div>
    </div>
  </div>
</section>`
}

// ─── Ru6-Stats ───────────────────────────────────────────────────────────────

const RU6_STATS_ICON_OPTIONS = ['sparkles', 'shieldCheck', 'clock', 'tag', 'heart', 'check', 'arrowDownTray'] as const

export interface Ru6StatsItem {
  mediaType: string
  icon: string
  logoUrl: string
  text: string
}

export interface Ru6StatsData {
  bgColor: string
  paddingY: number
  paddingX: number
  gap: number
  textAlign: string
  itemsAlign: string

  heading: string
  headingFontSize: number
  headingFontWeight: string
  headingColor: string
  headingFont: string

  iconSize: number
  iconColor: string

  titleFontSize: number
  titleFontWeight: string
  titleColor: string
  titleFont: string

  items: Ru6StatsItem[]
  fontFamily: string
}

export const ru6StatsDefaults: Ru6StatsData = {
  bgColor: '#ffffff',
  paddingY: 56,
  paddingX: 32,
  gap: 48,
  textAlign: 'center',
  itemsAlign: 'center',

  heading: 'How It Works',
  headingFontSize: 32,
  headingFontWeight: '700',
  headingColor: '#111827',
  headingFont: '',

  iconSize: 40,
  iconColor: '#15803d',

  titleFontSize: 16,
  titleFontWeight: '600',
  titleColor: '#111827',
  titleFont: '',

  items: [
    { mediaType: 'icon', icon: 'sparkles', logoUrl: '', text: 'Discover Something New\nExplore fresh arrivals and curated picks added every week.' },
    { mediaType: 'icon', icon: 'shieldCheck', logoUrl: '', text: 'Shop With Confidence\nEvery order is backed by secure checkout and easy returns.' },
    { mediaType: 'icon', icon: 'clock', logoUrl: '', text: 'Quick, Reliable Delivery\nTrack your order from checkout to your door in real time.' },
  ],
  fontFamily: '',
}

export const ru6StatsFields: FieldConfig[] = [
  { key: '_h_font', label: 'Font', type: 'header' },
  fontField('fontFamily', 'Font Family'),

  { key: '_h_layout', label: 'Layout', type: 'header' },
  // Scoped to the heading only (pairedContentKeys: ['heading']) — deliberately
  // NOT also driving item/icon layout, so using the heading's own rich-text
  // Align control (which writes back to this same field — see
  // useEditorSidebar.ts's content->sidebar align sync) can't cascade into
  // realigning every icon/title/description in the grid below.
  { key: 'textAlign', label: 'Heading Align', type: 'select', options: ['left', 'center', 'right'], pairedContentKeys: ['heading'] },
  { key: 'itemsAlign', label: 'Items Align', type: 'select', options: ['left', 'center', 'right'] },
  { key: 'paddingY', label: 'Vertical Padding (px)', type: 'number', placeholder: '56' },
  { key: 'paddingX', label: 'Horizontal Padding (px)', type: 'number', placeholder: '32' },
  { key: 'gap', label: 'Gap Between Items (px)', type: 'number', placeholder: '48' },
  { key: 'bgColor', label: 'Background Colour', type: 'color' },

  { key: '_h_heading', label: 'Heading', type: 'header' },
  { key: 'heading', label: 'Heading', type: 'textarea', placeholder: 'e.g. How It Works' },
  { key: 'headingFontSize', label: 'Heading Size (px)', type: 'number', placeholder: '32' },
  { key: 'headingFontWeight', label: 'Heading Weight', type: 'select', options: ['400', '500', '600', '700', '800', '900'] },
  { key: 'headingColor', label: 'Heading Colour', type: 'color' },
  fontField('headingFont', 'Heading Font'),

  { key: '_h_icon', label: 'Icon', type: 'header' },
  { key: 'iconSize', label: 'Icon Size or Logo Size (px)', type: 'number', placeholder: '40' },
  { key: 'iconColor', label: 'Icon Colour', type: 'color' },

  { key: '_h_item_text', label: 'Item Text', type: 'header' },
  { key: 'titleFontSize', label: 'Text Size (px)', type: 'number', placeholder: '16' },
  { key: 'titleFontWeight', label: 'Text Weight', type: 'select', options: ['400', '500', '600', '700', '800'] },
  { key: 'titleColor', label: 'Text Colour', type: 'color' },
  fontField('titleFont', 'Text Font'),

  {
    key: 'items',
    label: 'Items',
    type: 'list',
    listFields: [
      { key: 'mediaType', label: 'Show Icon or Logo', type: 'select', options: ['icon', 'logo'], optionLabels: { icon: 'Icon', logo: 'Logo Image' } },
      { key: 'icon', label: 'Icon', type: 'select', options: [...RU6_STATS_ICON_OPTIONS], visibleIf: (item: Record<string, any>) => item.mediaType !== 'logo' },
      { key: 'logoUrl', label: 'Logo Image URL', type: 'image', placeholder: 'https://example.com/logo.png', noAspectRatio: true, visibleIf: (item: Record<string, any>) => item.mediaType === 'logo' },
      { key: 'text', label: 'Text', type: 'textarea', placeholder: 'e.g. Discover Something New' },
    ],
  },
]

export function renderRu6Stats(data: Ru6StatsData): string {
  const alignMap: Record<string, string> = { left: 'flex-start', center: 'center', right: 'flex-end' }
  const textAlign = data.textAlign ?? 'center'
  const itemsTextAlign = data.itemsAlign ?? 'center'
  const itemsAlign = alignMap[itemsTextAlign] ?? 'center'

  const itemsHtml = (data.items ?? []).map(item => {
    const mediaHtml = (item.mediaType === 'logo' && item.logoUrl)
      ? `<img src="${escapeAttr(item.logoUrl)}" alt="" style="width:${data.iconSize}px;height:${data.iconSize}px;object-fit:contain;display:block;" />`
      : icon((item.icon ?? 'sparkles') as any, { size: data.iconSize, stroke: data.iconColor })
    const iconWrapStyle = `display:inline-flex;align-items:center;justify-content:center;margin-bottom:16px;`

    return `<div style="display:flex;flex-direction:column;align-items:${itemsAlign};text-align:${itemsTextAlign};">
      <span style="${iconWrapStyle}">${mediaHtml}</span>
      <div style="font-size:${data.titleFontSize}px;font-weight:${data.titleFontWeight};color:${data.titleColor};line-height:1.6;white-space:pre-line;${fontCss(data.titleFont, data.fontFamily)}">${item.text}</div>
    </div>`
  }).join('')

  return `<section data-component-title="Ru6-Stats" data-component-props="${encodeURIComponent(JSON.stringify(data))}" style="background:${data.bgColor};padding:min(${data.paddingY}px,10vw) min(${data.paddingX}px,6vw);${fontCss(undefined, data.fontFamily)}">
<style>
  @media(max-width:768px){[data-ru6-stats-grid]{grid-template-columns:repeat(1,1fr)!important}}
</style>
  <div style="width:100%;max-width:1500px;margin:0 auto;padding:48px 40px;">
    <div style="text-align:${textAlign};margin-bottom:40px;">
      <h2 style="margin:0;font-size:min(${data.headingFontSize}px,9vw);font-weight:${data.headingFontWeight};color:${data.headingColor};line-height:1.25;${fontCss(data.headingFont, data.fontFamily)}">${data.heading}</h2>
    </div>
    <div data-ru6-stats-grid="true" style="display:grid;grid-template-columns:repeat(3, 1fr);gap:${data.gap}px;">
      ${itemsHtml}
    </div>
  </div>
</section>`
}

// ─── Ru5-Image-Carousel ──────────────────────────────────────────────────────


export interface Ru5CarouselSlide {
  bgImage: string
  overlayColor: string
  overlayOpacity: number
  title: string
  subtitle: string
  description: string
  showCta: boolean
  ctaLabel: string
  ctaHref: string
  ctaBgColor: string
  ctaTextColor: string
}

export interface Ru5ImageCarouselData {
  height: number
  autoPlay: boolean
  autoPlayInterval: number
  showArrows: boolean
  arrowBgColor: string
  arrowColor: string
  showDots: boolean
  dotColor: string
  dotActiveColor: string
  titleFontSize: number
  titleFontWeight: string
  titleColor: string
  subtitleFontSize: number
  subtitleColor: string
  descriptionFontSize: number
  descriptionColor: string
  ctaBorderRadius: number
  textAlign: string
  textPosition: string
  slides: Ru5CarouselSlide[]
  fontFamily: string
  titleFont: string
  subtitleFont: string
  descriptionFont: string
  buttonFont: string
}

export const ru5ImageCarouselDefaults: Ru5ImageCarouselData = {
  height: 560,
  autoPlay: true,
  autoPlayInterval: 4,
  showArrows: true,
  arrowBgColor: 'rgba(255,255,255,0.2)',
  arrowColor: '#ffffff',
  showDots: true,
  dotColor: 'rgba(255,255,255,0.5)',
  dotActiveColor: '#ffffff',
  titleFontSize: 48,
  titleFontWeight: '700',
  titleColor: '#ffffff',
  subtitleFontSize: 14,
  subtitleColor: 'rgba(255,255,255,0.8)',
  descriptionFontSize: 16,
  descriptionColor: 'rgba(255,255,255,0.85)',
  ctaBorderRadius: 6,
  textAlign: 'left',
  textPosition: 'center-left',
  slides: [
    {
      bgImage: '',
      overlayColor: '#000000',
      overlayOpacity: 40,
      title: 'Gear Up, Power Onward',
      subtitle: 'NEW COLLECTION',
      description: 'You put in the work — we make it easy to suit up right.',
      showCta: true,
      ctaLabel: 'Shop Now',
      ctaHref: '/shop',
      ctaBgColor: '#ffffff',
      ctaTextColor: '#111827',
    },
    {
      bgImage: '',
      overlayColor: '#000000',
      overlayOpacity: 40,
      title: 'Built For Every Moment',
      subtitle: 'FEATURED GEAR',
      description: 'From the shop to the field to the weekend.',
      showCta: true,
      ctaLabel: 'Explore',
      ctaHref: '/shop',
      ctaBgColor: '#ffffff',
      ctaTextColor: '#111827',
    },
    {
      bgImage: '',
      overlayColor: '#000000',
      overlayOpacity: 40,
      title: 'Your Store. Your Choice.',
      subtitle: 'EXCLUSIVE DEALS',
      description: 'Discover pieces that fit your style and your work.',
      showCta: true,
      ctaLabel: 'Get Started',
      ctaHref: '/shop',
      ctaBgColor: '#ffffff',
      ctaTextColor: '#111827',
    },
  ],
  fontFamily: '',
  titleFont: '',
  subtitleFont: '',
  descriptionFont: '',
  buttonFont: '',
}

export const ru5ImageCarouselFields: FieldConfig[] = [
  { key: '_h_font', label: 'Font', type: 'header' },
  fontField('fontFamily', 'Font Family'),

  { key: '_h_layout', label: 'Layout', type: 'header' },
  { key: 'height', label: 'Slider Height (px)', type: 'number', placeholder: '560' },
  { key: 'textAlign', label: 'Text Alignment', type: 'select', options: ['left', 'center', 'right'] },
  { key: 'textPosition', label: 'Text Position', type: 'select', options: ['center-left', 'center', 'center-right', 'bottom-left', 'bottom-center'] },

  { key: '_h_autoplay', label: 'Autoplay', type: 'header' },
  { key: 'autoPlay', label: 'Auto Play', type: 'toggle' },
  { key: 'autoPlayInterval', label: 'Interval (seconds)', type: 'number', placeholder: '4' },

  { key: '_h_arrows', label: 'Arrows', type: 'header' },
  { key: 'showArrows', label: 'Show Arrows', type: 'toggle' },
  { key: 'arrowBgColor', label: 'Arrow Background', type: 'color' },
  { key: 'arrowColor', label: 'Arrow Icon Colour', type: 'color' },

  { key: '_h_dots', label: 'Dots', type: 'header' },
  { key: 'showDots', label: 'Show Dots', type: 'toggle' },
  { key: 'dotColor', label: 'Dot Colour', type: 'color' },
  { key: 'dotActiveColor', label: 'Active Dot Colour', type: 'color' },

  { key: '_h_typography', label: 'Typography', type: 'header' },
  { key: 'titleFontSize', label: 'Title Size (px)', type: 'number', placeholder: '48' },
  { key: 'titleFontWeight', label: 'Title Weight', type: 'select', options: ['400', '500', '600', '700', '800', '900'] },
  { key: 'titleColor', label: 'Title Colour', type: 'color' },
  fontField('titleFont', 'Title Font'),
  { key: 'subtitleFontSize', label: 'Subtitle Size (px)', type: 'number', placeholder: '14' },
  { key: 'subtitleColor', label: 'Subtitle Colour', type: 'color' },
  fontField('subtitleFont', 'Subtitle Font'),
  { key: 'descriptionFontSize', label: 'Description Size (px)', type: 'number', placeholder: '16' },
  { key: 'descriptionColor', label: 'Description Colour', type: 'color' },
  fontField('descriptionFont', 'Description Font'),
  { key: 'ctaBorderRadius', label: 'CTA Button Radius (px)', type: 'number', placeholder: '6' },
  fontField('buttonFont', 'Button Font'),

  {
    key: 'slides',
    label: 'Slides',
    type: 'list',
    listFields: [
      { key: 'bgImage', label: 'Background Image', type: 'image', noAspectRatio: true },
      { key: 'overlayColor', label: 'Overlay Colour', type: 'color' },
      { key: 'overlayOpacity', label: 'Overlay Opacity (0-100)', type: 'number', placeholder: '40' },
      { key: 'title', label: 'Title', type: 'text', placeholder: 'e.g. Gear Up, Power Onward' },
      { key: 'subtitle', label: 'Subtitle', type: 'text', placeholder: 'e.g. NEW COLLECTION' },
      { key: 'description', label: 'Description', type: 'text', placeholder: 'Short supporting line' },
      { key: 'showCta', label: 'Show CTA Button', type: 'toggle' },
      { key: 'ctaLabel', label: 'CTA Label', type: 'text', placeholder: 'e.g. Shop Now' },
      { key: 'ctaHref', label: 'CTA URL', type: 'url', placeholder: '/shop' },
      { key: 'ctaBgColor', label: 'CTA Background', type: 'color' },
      { key: 'ctaTextColor', label: 'CTA Text Colour', type: 'color' },
    ],
  },
]

export function renderRu5ImageCarousel(data: Ru5ImageCarouselData): string {
  const uid = 'rbx-slider-' + Math.random().toString(36).slice(2, 7)

  // Configured height is the target at a ~1280px (laptop) viewport width;
  // scales up via vw for large/4K screens, clamped between 0.55x and 1.7x that target.
  const baseHeight = data.height ?? 560
  const minHeight = Math.round(baseHeight * 0.55)
  const maxHeight = Math.round(baseHeight * 1.7)
  const vwRatio = (baseHeight / 1280) * 100
  const responsiveHeight = `clamp(${minHeight}px, ${vwRatio.toFixed(2)}vw, ${maxHeight}px)`

  const positionMap: Record<string, string> = {
    'center-left':   'align-items:center;justify-content:flex-start;',
    'center':        'align-items:center;justify-content:center;',
    'center-right':  'align-items:center;justify-content:flex-end;',
    'bottom-left':   'align-items:flex-end;justify-content:flex-start;',
    'bottom-center': 'align-items:flex-end;justify-content:center;',
  }
  const posStyle = positionMap[data.textPosition ?? 'center-left'] ?? positionMap['center-left']

  const slidesHtml = (data.slides ?? []).map((slide, i) => {
    const overlayOpacity = Math.min(100, Math.max(0, slide.overlayOpacity ?? 40)) / 100
    const bgStyle = slide.bgImage
      ? `background-image:url('${slide.bgImage}');background-size:cover;background-position:center;background-repeat:no-repeat;`
      : `background-color:#1f2937;`
    const overlayStyle = `position:absolute;inset:0;background:${slide.overlayColor ?? '#000'};opacity:${overlayOpacity};pointer-events:none;`
    const ctaHtml = slide.showCta !== false
      ? `<a href="${slide.ctaHref}" style="display:inline-block;margin-top:1.5rem;padding:0.75rem 2rem;background:${slide.ctaBgColor};color:${slide.ctaTextColor};text-decoration:none;border-radius:${data.ctaBorderRadius}px;font-size:1rem;font-weight:600;${fontCss(data.buttonFont, data.fontFamily)}">${slide.ctaLabel}</a>`
      : ''
    return `<div data-slide="${i}" style="position:absolute;inset:0;${bgStyle}opacity:${i === 0 ? '1' : '0'};transition:opacity 0.6s ease;pointer-events:${i === 0 ? 'auto' : 'none'};">
      <div style="${overlayStyle}"></div>
      <div style="position:relative;z-index:1;height:100%;display:flex;${posStyle}padding:3rem clamp(1.25rem,6vw,5rem);">
        <div style="max-width:600px;text-align:${data.textAlign ?? 'left'};">
          ${slide.subtitle ? `<p style="margin:0 0 0.75rem;font-size:min(${data.subtitleFontSize}px,4vw);font-weight:600;color:${data.subtitleColor};letter-spacing:0.12em;text-transform:uppercase;${fontCss(data.subtitleFont, data.fontFamily)}">${slide.subtitle}</p>` : ''}
          <h2 style="margin:0 0 1rem;font-size:min(${data.titleFontSize}px,9vw);font-weight:${data.titleFontWeight};color:${data.titleColor};line-height:1.15;${fontCss(data.titleFont, data.fontFamily)}">${slide.title}</h2>
          ${slide.description ? `<p style="margin:0;font-size:min(${data.descriptionFontSize}px,4.5vw);color:${data.descriptionColor};line-height:1.6;${fontCss(data.descriptionFont, data.fontFamily)}">${slide.description}</p>` : ''}
          ${ctaHtml}
        </div>
      </div>
    </div>`
  }).join('')

  const arrowsHtml = data.showArrows !== false ? `
    <button data-prev="true" style="position:absolute;left:16px;top:50%;transform:translateY(-50%);z-index:10;width:44px;height:44px;border-radius:50%;background:${data.arrowBgColor};border:none;cursor:pointer;display:flex;align-items:center;justify-content:center;color:${data.arrowColor};font-size:22px;backdrop-filter:blur(4px);">&#8249;</button>
    <button data-next="true" style="position:absolute;right:16px;top:50%;transform:translateY(-50%);z-index:10;width:44px;height:44px;border-radius:50%;background:${data.arrowBgColor};border:none;cursor:pointer;display:flex;align-items:center;justify-content:center;color:${data.arrowColor};font-size:22px;backdrop-filter:blur(4px);">&#8250;</button>` : ''

  const dotsHtml = data.showDots !== false ? `
    <div class="${uid}-dots" style="position:absolute;bottom:20px;left:50%;transform:translateX(-50%);z-index:10;display:flex;gap:8px;align-items:center;">
      ${(data.slides ?? []).map((_, i) => `<button data-dot="${i}" data-active-color="${data.dotActiveColor}" data-inactive-color="${data.dotColor}" style="width:${i === 0 ? '24px' : '8px'};height:8px;border-radius:4px;background:${i === 0 ? data.dotActiveColor : data.dotColor};border:none;cursor:pointer;padding:0;transition:all 0.3s;"></button>`).join('')}
    </div>` : ''

  return `<section data-component-title="Ru5-Image-Carousel" data-component-props="${encodeURIComponent(JSON.stringify(data))}" style="position:relative;overflow:hidden;${fontCss(undefined, data.fontFamily)}">
  <div data-rubikx-component="HeroSlider" data-on-mount="loadSlider" data-autoplay="${data.autoPlay !== false ? 'true' : 'false'}" data-interval="${(data.autoPlayInterval ?? 4) * 1000}" style="position:relative;height:${responsiveHeight};overflow:hidden;">
    ${slidesHtml}
    ${arrowsHtml}
    ${dotsHtml}
  </div>
</section>`
}

// ─── Ru3-Text + Image Hero ───────────────────────────────────────────────────


export interface Ru3TextImageHeroData {
  bgColor: string
  bgOpacity: number
  heading: string
  subheading: string
  description: string
  ctaText: string
  ctaUrl: string
  imageUrl: string
  imageAlt: string
  imageFit: string
  imageBorderRadius: number
  overlayColor: string
  overlayOpacity: number
  splitRatio: string
  imageSide: string
  sectionHeight: string
  contentAlign: string
  verticalAlign: string
  columnGap: number
  paddingY: number
  paddingX: number
  headingColor: string
  headingSize: number
  headingWeight: string
  subheadingColor: string
  subheadingSize: number
  descriptionColor: string
  descriptionSize: number
  ctaBgColor: string
  ctaGradient: boolean
  ctaGradientColor: string
  ctaTextColor: string
  ctaBorderRadius: number
  ctaBorderWidth: number
  ctaBorderColor: string
  ctaStyle: string
  fontFamily: string
  headingFont: string
  subheadingFont: string
  descriptionFont: string
  buttonFont: string
}

export const ru3TextImageHeroDefaults: Ru3TextImageHeroData = {
  bgColor: '#ffffff',
  bgOpacity: 100,
  heading: 'Welcome to your Locker',
  subheading: 'Fresh Omni gear, picked for the team.',
  description: 'Show off the new brand with a $50 launch allotment toward something you will actually wear, use, and keep.',
  ctaText: 'Shop the lineup →',
  ctaUrl: '/shop',
  imageUrl: '',
  imageAlt: 'Hero image',
  imageFit: 'cover',
  imageBorderRadius: 8,
  overlayColor: '#000000',
  overlayOpacity: 0,
  splitRatio: '50/50',
  imageSide: 'right',
  sectionHeight: 'Auto',
  contentAlign: 'left',
  verticalAlign: 'center',
  columnGap: 48,
  paddingY: 64,
  paddingX: 48,
  headingColor: '#0f172a',
  headingSize: 48,
  headingWeight: 'Bold',
  subheadingColor: '#0f172a',
  subheadingSize: 22,
  descriptionColor: '#475569',
  descriptionSize: 16,
  ctaBgColor: '#4f46e5',
  ctaGradient: false,
  ctaGradientColor: '#ec4899',
  ctaTextColor: '#ffffff',
  ctaBorderRadius: 50,
  ctaBorderWidth: 2,
  ctaBorderColor: '#a855f7',
  ctaStyle: 'filled',
  fontFamily: '',
  headingFont: '',
  subheadingFont: '',
  descriptionFont: '',
  buttonFont: '',
}

export const ru3TextImageHeroFields: FieldConfig[] = [
  { key: '_h_font', label: 'Font', type: 'header' },
  fontField('fontFamily', 'Font Family'),

  { key: '_h_section_bg', label: 'Background', type: 'header' },
  { key: 'bgColor',   label: 'Background Color',   type: 'color' },
  { key: 'bgOpacity', label: 'Background Opacity', type: 'number', unit: '%', step: 5, placeholder: '100' },
  { key: '_h_content',  label: 'Content',  type: 'header' },
  { key: 'heading',     label: 'Heading',  type: 'textarea', placeholder: 'e.g. Welcome to your Locker' },
  { key: 'subheading',  label: 'Subheading', type: 'textarea', placeholder: 'e.g. Fresh gear, picked for the team.' },
  { key: 'description', label: 'Description', type: 'textarea', placeholder: 'Short body copy…' },
  { key: '_h_cta', label: 'CTA Button', type: 'header' },
  { key: 'ctaText',  label: 'Button Text',  type: 'text', placeholder: 'e.g. Shop Now' },
  { key: 'ctaUrl',   label: 'Button URL',   type: 'url',  placeholder: '/shop' },
  { key: 'ctaStyle', label: 'Button Style', type: 'select', options: ['filled', 'outline', 'ghost'] },
  { key: 'ctaBgColor',      label: 'Button Background', type: 'color' },
  { key: 'ctaGradient', label: 'Gradient Background', type: 'toggle' },
  { key: 'ctaGradientColor', label: 'Gradient End Color', type: 'color' },
  { key: 'ctaTextColor',    label: 'Button Text Color', type: 'color' },
  { key: 'ctaBorderRadius', label: 'Button Radius',     type: 'number', unit: 'px', step: 2, placeholder: '50' },
  { key: 'ctaBorderWidth',  label: 'Border Width',      type: 'number', unit: 'px', step: 1, placeholder: '2' },
  { key: 'ctaBorderColor',  label: 'Border Color',      type: 'color' },
  fontField('buttonFont', 'Button Font'),
  { key: '_h_image', label: 'Image', type: 'header' },
  { key: 'imageUrl',          label: 'Hero Image',   type: 'image', noAspectRatio: true },
  { key: 'imageAlt',          label: 'Alt Text',     type: 'text', placeholder: 'Hero image' },
  { key: 'imageFit',          label: 'Image Fit',    type: 'select', options: ['cover', 'contain', 'fill'] },
  { key: 'imageBorderRadius', label: 'Corner Radius', type: 'number', unit: 'px', step: 4, placeholder: '8' },
  { key: '_h_overlay', label: 'Image Overlay', type: 'header' },
  { key: 'overlayColor',   label: 'Overlay Color',   type: 'color' },
  { key: 'overlayOpacity', label: 'Overlay Opacity', type: 'number', unit: '%', step: 5, placeholder: '0' },
  { key: '_h_layout', label: 'Layout', type: 'header' },
  { key: 'splitRatio',    label: 'Column Ratio',    type: 'select', options: ['50/50', '40/60', '30/70', '60/40', '70/30'] },
  { key: 'imageSide',     label: 'Image Position',  type: 'select', options: ['right', 'left'] },
  { key: 'sectionHeight', label: 'Section Height',  type: 'select', options: ['Auto', 'Small (300px)', 'Medium (500px)', 'Large (700px)'] },
  { key: 'contentAlign',  label: 'Text Alignment',  type: 'select', options: ['left', 'center', 'right'], pairedContentKeys: ['heading', 'subheading', 'description'] },
  { key: 'verticalAlign', label: 'Vertical Align',  type: 'select', options: ['center', 'top', 'bottom'] },
  { key: 'columnGap',     label: 'Column Gap',      type: 'number', unit: 'px', step: 8, placeholder: '48' },
  { key: '_h_spacing', label: 'Spacing', type: 'header' },
  { key: 'paddingY', label: 'Vertical Padding',   type: 'number', unit: 'px', step: 8, placeholder: '64' },
  { key: 'paddingX', label: 'Horizontal Padding', type: 'number', unit: 'px', step: 8, placeholder: '48' },
  { key: '_h_typography', label: 'Typography', type: 'header' },
  { key: 'headingColor',    label: 'Heading Color',    type: 'color' },
  { key: 'headingSize',     label: 'Heading Size',     type: 'number', unit: 'px', step: 2, placeholder: '48' },
  { key: 'headingWeight',   label: 'Heading Weight',   type: 'select', options: ['Normal', 'Medium', 'Semibold', 'Bold', 'Extrabold'] },
  fontField('headingFont', 'Heading Font'),
  { key: 'subheadingColor', label: 'Subheading Color', type: 'color' },
  { key: 'subheadingSize',  label: 'Subheading Size',  type: 'number', unit: 'px', step: 1, placeholder: '22' },
  fontField('subheadingFont', 'Subheading Font'),
  { key: 'descriptionColor', label: 'Description Color', type: 'color' },
  { key: 'descriptionSize',  label: 'Description Size',  type: 'number', unit: 'px', step: 1, placeholder: '16' },
  fontField('descriptionFont', 'Description Font'),
]

export function renderRu3TextImageHero(data: Ru3TextImageHeroData): string {
  const imgSrc = productImageSrc(data.imageUrl)
  const overlayOpacity = Math.min(100, Math.max(0, data.overlayOpacity ?? 0)) / 100

  const splitMap: Record<string, [string, string]> = {
    '50/50': ['1fr', '1fr'],
    '40/60': ['4fr', '6fr'],
    '30/70': ['3fr', '7fr'],
    '60/40': ['6fr', '4fr'],
    '70/30': ['7fr', '3fr'],
  }
  const [textFr, imageFr] = splitMap[data.splitRatio ?? '50/50'] ?? ['1fr', '1fr']
  const gridCols = data.imageSide === 'left'
    ? `${imageFr} ${textFr}`
    : `${textFr} ${imageFr}`

  const heightMap: Record<string, string> = {
    'Auto':            '',
    'Small (300px)':   'min-height:300px;',
    'Medium (500px)':  'min-height:500px;',
    'Large (700px)':   'min-height:700px;',
  }
  const heightStyle = heightMap[data.sectionHeight ?? 'Auto'] ?? ''

  const vertAlignMap: Record<string, string> = { center: 'center', top: 'start', bottom: 'end' }
  const vertAlign = vertAlignMap[data.verticalAlign ?? 'center'] ?? 'center'

  const flexAlignMap: Record<string, string> = { left: 'flex-start', center: 'center', right: 'flex-end' }
  const contentAlignFlex = flexAlignMap[data.contentAlign ?? 'left'] ?? 'flex-start'

  const weightMap: Record<string, string> = { Normal: '400', Medium: '500', Semibold: '600', Bold: '700', Extrabold: '800' }
  const fontWeight = weightMap[data.headingWeight ?? 'Bold'] ?? '700'

  let ctaBtnStyle: string
  if (data.ctaStyle === 'outline') {
    ctaBtnStyle = `background:transparent;color:${data.ctaBgColor};border:${data.ctaBorderWidth ?? 2}px solid ${data.ctaBorderColor ?? data.ctaBgColor};`
  } else if (data.ctaStyle === 'ghost') {
    ctaBtnStyle = `background:transparent;color:${data.ctaTextColor};border:none;`
  } else {
    const ctaBg = data.ctaGradient
      ? `linear-gradient(90deg, ${data.ctaBgColor}, ${data.ctaGradientColor})`
      : data.ctaBgColor
    ctaBtnStyle = `background:${ctaBg};color:${data.ctaTextColor};border:${data.ctaBorderWidth ?? 0}px solid transparent;`
  }

  const ctaHtml = data.ctaText
    ? `<a href="${data.ctaUrl ?? '#'}" style="display:inline-block;margin-top:1.75rem;padding:0.75rem 1.75rem;${ctaBtnStyle}border-radius:${data.ctaBorderRadius ?? 50}px;text-decoration:none;font-size:1rem;font-weight:600;${fontCss(data.buttonFont, data.fontFamily)}">${data.ctaText}</a>`
    : ''

  const textCol = `<div style="display:flex;flex-direction:column;align-items:${contentAlignFlex};text-align:${data.contentAlign ?? 'left'};align-self:${vertAlign};">
    <h2 style="font-size:${data.headingSize ?? 48}px;font-weight:${fontWeight};color:${data.headingColor};margin:0;line-height:1.1;${fontCss(data.headingFont, data.fontFamily)}">${data.heading}</h2>
    ${data.subheading ? `<p style="font-size:${data.subheadingSize ?? 22}px;font-weight:700;color:${data.subheadingColor};margin:1.25rem 0 0;line-height:1.4;${fontCss(data.subheadingFont, data.fontFamily)}">${data.subheading}</p>` : ''}
    ${data.description ? `<p style="font-size:${data.descriptionSize ?? 16}px;line-height:1.7;color:${data.descriptionColor};margin:0.75rem 0 0;max-width:36rem;${fontCss(data.descriptionFont, data.fontFamily)}">${data.description}</p>` : ''}
    ${ctaHtml}
  </div>`

  const overlayDiv = (imgSrc && overlayOpacity > 0)
    ? `<div style="position:absolute;inset:0;background:${hexToRgba(data.overlayColor ?? '#000000', overlayOpacity)};pointer-events:none;"></div>`
    : ''

  const isFixedHeight = data.sectionHeight !== 'Auto'
  const imageContainerExtra = isFixedHeight ? 'align-self:stretch;' : ''
  const imgStyle = isFixedHeight
    ? `width:100%;height:100%;object-fit:${data.imageFit ?? 'cover'};display:block;`
    : `width:100%;height:auto;object-fit:${data.imageFit ?? 'cover'};display:block;`

  const imageCol = imgSrc
    ? `<div style="position:relative;overflow:hidden;border-radius:${data.imageBorderRadius ?? 8}px;${imageContainerExtra}">
      <img src="${imgSrc}" alt="${data.imageAlt ?? ''}" style="${imgStyle}" />
      ${overlayDiv}
    </div>`
    : `<div style="position:relative;overflow:hidden;border-radius:${data.imageBorderRadius ?? 8}px;${imageContainerExtra}background:#e2e8f0;min-height:320px;display:flex;align-items:center;justify-content:center;">
      <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>
    </div>`

  const leftCol  = data.imageSide === 'left' ? imageCol : textCol
  const rightCol = data.imageSide === 'left' ? textCol  : imageCol

  const bgOpacityVal = Math.min(100, Math.max(0, data.bgOpacity ?? 100)) / 100
  const sectionBg = bgOpacityVal < 1 ? hexToRgba(data.bgColor, bgOpacityVal) : data.bgColor

  return `<section data-component-title="Ru3-Text + Image Hero" data-component-props="${encodeURIComponent(JSON.stringify(data))}" style="background:${sectionBg};${heightStyle}${fontCss(undefined, data.fontFamily)}">
  <style>@media(max-width:767px){.ru3-tih-grid{grid-template-columns:1fr!important;gap:2rem!important;}}</style>
  <div style="max-width:90rem;margin:0 auto;padding:${data.paddingY ?? 64}px ${data.paddingX ?? 48}px;box-sizing:border-box;">
    <div class="ru3-tih-grid" style="display:grid;grid-template-columns:${gridCols};gap:${data.columnGap ?? 48}px;align-items:${vertAlign};">
      ${leftCol}
      ${rightCol}
    </div>
  </div>
</section>`
}

// ─── Ru6-Split-Hero ──────────────────────────────────────────────────────────


export interface Ru6SplitHeroData {
  bgColor: string
  paddingY: number
  paddingX: number
  textSide: string
  splitRatio: string
  gap: number
  bannerHeight: number
  eyebrow: string
  eyebrowColor: string
  eyebrowFontSize: number
  title: string
  titleFontSize: number
  titleFontWeight: string
  titleColor: string
  titleLineHeight: number
  description: string
  descriptionFontSize: number
  descriptionColor: string
  showCta: boolean
  ctaLabel: string
  ctaHref: string
  ctaBgColor: string
  ctaTextColor: string
  ctaBorderRadius: number
  ctaBorderColor: string
  ctaStyle: string
  ctaAlign: string
  showSecondaryCta: boolean
  secondaryCtaLabel: string
  secondaryCtaHref: string
  secondaryCtaColor: string
  imageUrl: string
  imageBorderRadius: number
  imageObjectFit: string
  cardMode: boolean
  cardBgColor: string
  cardPadding: number
  cardBorderRadius: number
  cardBorderColor: string
  cardShowBorder: boolean
  textAlign: string
  verticalAlign: string
  fontFamily: string
  eyebrowFont: string
  titleFont: string
  descriptionFont: string
  buttonFont: string
  secondaryButtonFont: string
}

export const ru6SplitHeroDefaults: Ru6SplitHeroData = {
  bgColor: '#ffffff',
  paddingY: 64,
  paddingX: 32,
  textSide: 'left',
  splitRatio: '50/50',
  gap: 48,
  bannerHeight: 480,
  eyebrow: '',
  eyebrowColor: '#6b7280',
  eyebrowFontSize: 13,
  title: 'Gear Up\nPower Onward™',
  titleFontSize: 48,
  titleFontWeight: '700',
  titleColor: '#111827',
  titleLineHeight: 1.15,
  description: 'You put in the work — we make it easy to suit up right. This is your store. Your choice.',
  descriptionFontSize: 16,
  descriptionColor: '#4b5563',
  showCta: true,
  ctaLabel: 'Gear Up',
  ctaHref: '/shop',
  ctaBgColor: '#dc2626',
  ctaTextColor: '#ffffff',
  ctaBorderRadius: 24,
  ctaBorderColor: '#dc2626',
  ctaStyle: 'filled',
  ctaAlign: 'left',
  showSecondaryCta: false,
  secondaryCtaLabel: 'Learn More',
  secondaryCtaHref: '/aboutus',
  secondaryCtaColor: '#374151',
  imageUrl: '',
  imageBorderRadius: 0,
  imageObjectFit: 'cover',
  cardMode: false,
  cardBgColor: '#f3f4f6',
  cardPadding: 24,
  cardBorderRadius: 16,
  cardBorderColor: '#e5e7eb',
  cardShowBorder: false,
  textAlign: 'left',
  verticalAlign: 'center',
  fontFamily: '',
  eyebrowFont: '',
  titleFont: '',
  descriptionFont: '',
  buttonFont: '',
  secondaryButtonFont: '',
}

export const ru6SplitHeroFields: FieldConfig[] = [
  { key: '_h_font', label: 'Font', type: 'header' },
  fontField('fontFamily', 'Font Family'),

  { key: '_h_layout', label: 'Layout', type: 'header' },
  { key: 'textSide', label: 'Text Side', type: 'select', options: ['left', 'right'] },
  { key: 'splitRatio', label: 'Split Ratio', type: 'select', options: ['50/50', '55/45', '60/40', '40/60', '45/55'] },
  { key: 'gap', label: 'Gap (px)', type: 'number', placeholder: '48' },
  { key: 'bannerHeight', label: 'Banner Height (px)', type: 'number', placeholder: '480 (0 = auto, fits content)' },
  { key: 'verticalAlign', label: 'Vertical Align', type: 'select', options: ['top', 'center', 'bottom'] },
  { key: 'paddingY', label: 'Vertical Padding (px)', type: 'number', placeholder: '64' },
  { key: 'paddingX', label: 'Horizontal Padding (px)', type: 'number', placeholder: '32' },

  { key: '_h_section', label: 'Section', type: 'header' },
  { key: 'bgColor', label: 'Background Colour', type: 'color' },

  { key: '_h_text', label: 'Text', type: 'header' },
  { key: 'textAlign', label: 'Text Align', type: 'select', options: ['left', 'center', 'right'], pairedContentKeys: ['title', 'description'] },
  { key: 'eyebrow', label: 'Eyebrow Text', type: 'text', placeholder: 'e.g. NEW COLLECTION' },
  { key: 'eyebrowFontSize', label: 'Eyebrow Size (px)', type: 'number', placeholder: '13' },
  { key: 'eyebrowColor', label: 'Eyebrow Colour', type: 'color' },
  fontField('eyebrowFont', 'Eyebrow Font'),
  { key: 'title', label: 'Title', type: 'textarea', placeholder: 'e.g. Gear Up\nPower Onward' },
  { key: 'titleFontSize', label: 'Title Size (px)', type: 'number', placeholder: '48' },
  { key: 'titleFontWeight', label: 'Title Weight', type: 'select', options: ['400', '500', '600', '700', '800', '900'] },
  { key: 'titleColor', label: 'Title Colour', type: 'color' },
  { key: 'titleLineHeight', label: 'Title Line Height', type: 'number', placeholder: '1.15' },
  fontField('titleFont', 'Title Font'),
  { key: 'description', label: 'Description', type: 'textarea', placeholder: 'Supporting description text' },
  { key: 'descriptionFontSize', label: 'Description Size (px)', type: 'number', placeholder: '16' },
  { key: 'descriptionColor', label: 'Description Colour', type: 'color' },
  fontField('descriptionFont', 'Description Font'),

  { key: '_h_cta', label: 'CTA Button', type: 'header' },
  { key: 'showCta', label: 'Show Primary CTA', type: 'toggle' },
  { key: 'ctaLabel', label: 'Primary CTA Label', type: 'text', placeholder: 'e.g. Gear Up' },
  { key: 'ctaHref', label: 'Primary CTA URL', type: 'url', placeholder: '/shop' },
  { key: 'ctaStyle', label: 'Primary CTA Style', type: 'select', options: ['filled', 'outline'] },
  { key: 'ctaBgColor', label: 'Primary CTA Background', type: 'color' },
  { key: 'ctaTextColor', label: 'Primary CTA Text', type: 'color' },
  { key: 'ctaBorderColor', label: 'Primary CTA Border', type: 'color' },
  { key: 'ctaBorderRadius', label: 'CTA Border Radius (px)', type: 'number', placeholder: '24' },
  { key: 'ctaAlign', label: 'CTA Alignment', type: 'select', options: ['left', 'center', 'right'] },
  fontField('buttonFont', 'Primary CTA Font'),
  { key: 'showSecondaryCta', label: 'Show Secondary CTA', type: 'toggle' },
  { key: 'secondaryCtaLabel', label: 'Secondary CTA Label', type: 'text', placeholder: 'e.g. Learn More' },
  { key: 'secondaryCtaHref', label: 'Secondary CTA URL', type: 'url', placeholder: '/aboutus' },
  { key: 'secondaryCtaColor', label: 'Secondary CTA Colour', type: 'color' },
  fontField('secondaryButtonFont', 'Secondary CTA Font'),

  { key: '_h_image', label: 'Image', type: 'header' },
  { key: 'imageUrl', label: 'Image', type: 'image', noAspectRatio: true },
  { key: 'imageBorderRadius', label: 'Image Radius (px)', type: 'number', placeholder: '12' },
  { key: 'imageObjectFit', label: 'Image Fit', type: 'select', options: ['cover', 'contain', 'fill'] },

  { key: '_h_card', label: 'Card Mode', type: 'header' },
  { key: 'cardMode', label: 'Enable Card Mode', type: 'toggle' },
  { key: 'cardBgColor', label: 'Card Background', type: 'color' },
  { key: 'cardPadding', label: 'Card Padding (px)', type: 'number', placeholder: '24' },
  { key: 'cardBorderRadius', label: 'Card Radius (px)', type: 'number', placeholder: '16' },
  { key: 'cardShowBorder', label: 'Show Card Border', type: 'toggle' },
  { key: 'cardBorderColor', label: 'Card Border Colour', type: 'color' },
]

export function renderRu6SplitHero(data: Ru6SplitHeroData): string {
  // The image always bleeds to the real viewport edge on its side (not just
  // to the edge of a centered max-width column) — the text column is the
  // only one that stays width-capped, sized as a fraction of a notional
  // 1280px reference, wrapped in minmax(0, …) so it can still shrink below
  // that on narrower viewports instead of overflowing. The image column is
  // a plain `1fr` track, so it simply absorbs whatever's left, including any
  // space beyond 1280px on wide screens.
  const textFractionMap: Record<string, number> = {
    '50/50': 0.5,
    '55/45': 0.55,
    '60/40': 0.6,
    '40/60': 0.4,
    '45/55': 0.45,
  }
  const textFraction = textFractionMap[data.splitRatio ?? '50/50'] ?? 0.5
  const textTrack = `minmax(0, calc((1280px - ${data.paddingX}px - ${data.gap}px) * ${textFraction}))`
  const gridCols = data.textSide === 'left'
    ? `${textTrack} 1fr`
    : `1fr ${textTrack}`

  const vAlignMap: Record<string, string> = { top: 'flex-start', center: 'center', bottom: 'flex-end' }
  const vAlign = vAlignMap[data.verticalAlign ?? 'center'] ?? 'center'

  const eyebrowHtml = data.eyebrow
    ? `<p style="margin:0 0 12px;font-size:min(${data.eyebrowFontSize}px,3.5vw);font-weight:600;color:${data.eyebrowColor};letter-spacing:0.1em;text-transform:uppercase;${fontCss(data.eyebrowFont, data.fontFamily)}">${data.eyebrow}</p>`
    : ''

  const titleHtml = data.title
    ? `<h2 style="margin:0 0 16px;font-size:min(${data.titleFontSize}px,8vw);font-weight:${data.titleFontWeight};color:${data.titleColor};line-height:${data.titleLineHeight};white-space:pre-line;${fontCss(data.titleFont, data.fontFamily)}">${data.title}</h2>`
    : ''

  const descHtml = data.description
    ? `<p style="margin:0 0 28px;font-size:min(${data.descriptionFontSize}px,4.5vw);color:${data.descriptionColor};line-height:1.7;${fontCss(data.descriptionFont, data.fontFamily)}">${data.description}</p>`
    : ''

  const primaryCtaHtml = data.showCta !== false
    ? `<a href="${data.ctaHref}" style="display:inline-block;padding:0.75rem 1.75rem;background:${data.ctaStyle === 'outline' ? 'transparent' : data.ctaBgColor};color:${data.ctaTextColor};text-decoration:none;border-radius:${data.ctaBorderRadius}px;font-size:0.9rem;font-weight:600;border:2px solid ${data.ctaBorderColor};letter-spacing:0.04em;${fontCss(data.buttonFont, data.fontFamily)}">${data.ctaLabel}</a>`
    : ''

  const secondaryCtaHtml = data.showSecondaryCta
    ? `<a href="${data.secondaryCtaHref}" style="display:inline-block;padding:0.75rem 1.25rem;color:${data.secondaryCtaColor};text-decoration:none;font-size:0.9rem;font-weight:500;${fontCss(data.secondaryButtonFont, data.fontFamily)}">→ ${data.secondaryCtaLabel}</a>`
    : ''

  const ctaJustifyMap: Record<string, string> = { left: 'flex-start', center: 'center', right: 'flex-end' }
  const ctaJustify = ctaJustifyMap[data.ctaAlign ?? 'left'] ?? 'flex-start'

  const ctasHtml = (primaryCtaHtml || secondaryCtaHtml)
    ? `<div style="display:flex;align-items:center;justify-content:${ctaJustify};gap:12px;flex-wrap:wrap;">${primaryCtaHtml}${secondaryCtaHtml}</div>`
    : ''

  // Padding only on the outer edge (away from the gap/image) — the image
  // side must stay at zero so it can bleed flush to the viewport edge.
  const textPaddingLeft = data.textSide === 'left' ? `min(${data.paddingX}px,6vw)` : '0'
  const textPaddingRight = data.textSide === 'left' ? '0' : `min(${data.paddingX}px,6vw)`

  const textCol = `<div data-ru6sh-text="true" style="display:flex;flex-direction:column;justify-content:${vAlign};text-align:${data.textAlign ?? 'left'};padding:${data.paddingY}px ${textPaddingRight} ${data.paddingY}px ${textPaddingLeft};width:100%;min-width:0;box-sizing:border-box;">
    ${eyebrowHtml}
    ${titleHtml}
    ${descHtml}
    ${ctasHtml}
  </div>`

  // The <img> is absolutely positioned (filling its nearest positioned
  // ancestor via inset:0) rather than a normal-flow width:100%;height:100%
  // element. A normal-flow image, even stretched by the grid, still
  // contributes its own intrinsic aspect-ratio-based height to the grid's
  // "auto" row-sizing calculation — on a wide/full-bleed image column this
  // can make the computed row (and so the whole banner) far taller than the
  // text content actually needs. Absolutely positioned elements are removed
  // from flow entirely, so they contribute nothing to that calculation —
  // the row (and banner height) ends up driven purely by the text column,
  // as intended, while the image still visually fills the space it's given.
  const imgInner = data.imageUrl
    ? `<img src="${escapeAttr(data.imageUrl)}" alt="${escapeAttr(data.title)}" style="position:absolute;inset:0;width:100%;height:100%;object-fit:${data.imageObjectFit};border-radius:${data.cardMode ? '0' : data.imageBorderRadius}px;display:block;" />`
    : `<div style="position:absolute;inset:0;width:100%;height:100%;background:#e5e7eb;border-radius:${data.cardMode ? '0' : data.imageBorderRadius}px;display:flex;align-items:center;justify-content:center;"><span style="color:#9ca3af;font-size:14px;">Add an image</span></div>`

  const imageCol = data.cardMode
    ? `<div style="height:100%;width:100%;min-width:0;box-sizing:border-box;position:relative;overflow:hidden;">
        <div style="position:relative;height:100%;background:${data.cardBgColor};border-radius:${data.cardBorderRadius}px;${data.cardShowBorder ? `border:1px solid ${data.cardBorderColor};` : ''}box-sizing:border-box;overflow:hidden;">
          <div style="position:absolute;inset:${data.cardPadding}px;">${imgInner}</div>
        </div>
      </div>`
    : `<div style="height:100%;width:100%;min-width:0;box-sizing:border-box;position:relative;overflow:hidden;">${imgInner}</div>`

  const leftCol = data.textSide === 'left' ? textCol : imageCol
  const rightCol = data.textSide === 'left' ? imageCol : textCol

  return `<section data-component-title="Ru6-Split-Hero" data-component-props="${encodeURIComponent(JSON.stringify(data))}" style="background:${data.bgColor};${fontCss(undefined, data.fontFamily)}">
<style>
  @media(max-width:820px){
    [data-ru6sh-grid]{grid-template-columns:1fr!important;}
    [data-ru6sh-text]{padding-left:min(${data.paddingX}px,6vw)!important;padding-right:min(${data.paddingX}px,6vw)!important;}
  }
</style>
  <div data-ru6sh-grid="true" style="display:grid;grid-template-columns:${gridCols};gap:${data.gap}px;align-items:stretch;${data.bannerHeight && data.bannerHeight > 0 ? `min-height:${data.bannerHeight}px;` : ''}">
    ${leftCol}
    ${rightCol}
  </div>
</section>`
}

// ─── Ru11-Curved-Split-Hero ──────────────────────────────────────────────────

export interface Ru11CurvedSplitHeroData {
  heading: string
  headingColor: string
  headingFontSize: number
  buttonLabel: string
  buttonUrl: string
  buttonBgColor: string
  buttonTextColor: string
  buttonBorderRadius: number
  buttonAlign: 'left' | 'center' | 'right'
  imageUrl: string
  imageSide: 'left' | 'right'
  bgColor: string
  minHeight: number
  paddingX: number
  verticalAlign: 'top' | 'center' | 'bottom'
  fontFamily: string
  headingFont: string
  buttonFont: string
}

export const ru11CurvedSplitHeroDefaults: Ru11CurvedSplitHeroData = {
  heading: 'Welcome to the<br>FamilySearch<br>Workforce<br><span style="color:#9ca3af">Online Store</span>',
  headingColor: '#111827',
  headingFontSize: 48,
  buttonLabel: 'Shop now',
  buttonUrl: '/shop',
  buttonBgColor: '#0f2e24',
  buttonTextColor: '#ffffff',
  buttonBorderRadius: 24,
  buttonAlign: 'left',
  imageUrl: '',
  imageSide: 'right',
  bgColor: '#e9e7e2',
  minHeight: 560,
  paddingX: 64,
  verticalAlign: 'center',
  fontFamily: '',
  headingFont: '',
  buttonFont: '',
}

export const ru11CurvedSplitHeroFields: FieldConfig[] = [
  { key: '_h_image', label: 'Image', type: 'header' },
  { key: 'imageUrl', label: 'Image', type: 'image', noAspectRatio: true },

  { key: '_h_font', label: 'Font', type: 'header' },
  fontField('fontFamily', 'Font Family'),

  { key: '_h_layout', label: 'Layout', type: 'header' },
  { key: 'imageSide', label: 'Image Side', type: 'select', options: ['left', 'right'] },
  { key: 'verticalAlign', label: 'Text Vertical Align', type: 'select', options: ['top', 'center', 'bottom'] },
  { key: 'minHeight', label: 'Banner Height', type: 'number', unit: 'px', step: 10, placeholder: '560' },
  { key: 'paddingX', label: 'Text Side Padding (px)', type: 'number', step: 4, placeholder: '64' },
  { key: 'bgColor', label: 'Background Colour', type: 'color' },

  { key: '_h_heading', label: 'Heading', type: 'header' },
  { key: 'heading', label: 'Heading', type: 'textarea', placeholder: 'e.g. Welcome to the FamilySearch Workforce Online Store' },
  { key: 'headingFontSize', label: 'Heading Size (px)', type: 'number', placeholder: '48' },
  { key: 'headingColor', label: 'Heading Colour', type: 'color' },
  fontField('headingFont', 'Heading Font'),

  { key: '_h_button', label: 'Button', type: 'header' },
  { key: 'buttonLabel', label: 'Button Text', type: 'text', placeholder: 'Shop now' },
  { key: 'buttonUrl', label: 'Button URL', type: 'url', placeholder: '/shop' },
  { key: 'buttonBgColor', label: 'Button Background', type: 'color' },
  { key: 'buttonTextColor', label: 'Button Text Colour', type: 'color' },
  { key: 'buttonBorderRadius', label: 'Button Border Radius (px)', type: 'number', step: 2, placeholder: '24' },
  { key: 'buttonAlign', label: 'Button Alignment', type: 'select', options: ['left', 'center', 'right'] },
  fontField('buttonFont', 'Button Font'),
]

function ru11CurveClipPath(side: 'left' | 'right'): string {
  const outer = side === 'right' ? 1 : 0
  const boundary = side === 'right' ? 0.16 : 0.84
  const bulge = side === 'right' ? 0.05 : 0.95
  return `M${outer},0 L${boundary},0 C${bulge},0.2 ${bulge},0.8 ${boundary},1 L${outer},1 Z`
}

export function renderRu11CurvedSplitHero(data: Ru11CurvedSplitHeroData): string {
  const side = data.imageSide === 'left' ? 'left' : 'right'
  const gridCols = side === 'right' ? '40% 60%' : '60% 40%'
  const vAlignMap: Record<string, string> = { top: 'flex-start', center: 'center', bottom: 'flex-end' }
  const vAlign = vAlignMap[data.verticalAlign ?? 'center'] ?? 'center'

  const clipId = 'ru11chc-' + Math.random().toString(36).slice(2, 9)

  const baseHeight = data.minHeight ?? 560

  const headingSize = data.headingFontSize ?? 48
  const headingHtml = data.heading
    ? `<h2 style="margin:0;font-size:min(${headingSize}px,9vw);font-weight:700;line-height:1.15;color:${data.headingColor};${fontCss(data.headingFont, data.fontFamily)}">${data.heading}</h2>`
    : ''
  const buttonAlignMap: Record<string, string> = { left: 'flex-start', center: 'center', right: 'flex-end' }
  const buttonAlignSelf = buttonAlignMap[data.buttonAlign ?? 'left'] ?? 'flex-start'
  const buttonHtml = data.buttonLabel
    ? `<a href="${data.buttonUrl || '#'}" style="display:inline-block;align-self:${buttonAlignSelf};margin-top:1.75rem;padding:0.6rem 1.5rem;background:${data.buttonBgColor};color:${data.buttonTextColor};text-decoration:none;border-radius:${data.buttonBorderRadius ?? 24}px;font-size:0.875rem;font-weight:600;${fontCss(data.buttonFont, data.fontFamily)}">${data.buttonLabel}</a>`
    : ''

  const textCol = `<div style="display:flex;flex-direction:column;justify-content:${vAlign};padding:min(${data.paddingX ?? 64}px,8vw);box-sizing:border-box;">
    ${headingHtml}
    ${buttonHtml}
  </div>`

  const imageInner = data.imageUrl
    ? `<img src="${escapeAttr(data.imageUrl)}" alt="" style="width:100%;height:100%;object-fit:cover;display:block;" />`
    : `<div style="width:100%;height:100%;background:#d1d5db;display:flex;align-items:center;justify-content:center;"><span style="color:#6b7280;font-size:14px;">Add an image</span></div>`

  const imageCol = `<div data-ru11-image="true" style="position:relative;overflow:hidden;clip-path:url(#${clipId});background:#ffffff;">
    ${imageInner}
  </div>`

  const leftCol = side === 'right' ? textCol : imageCol
  const rightCol = side === 'right' ? imageCol : textCol

  return `<section data-component-title="Ru11-Curved-Split-Hero" data-component-props="${encodeURIComponent(JSON.stringify(data))}" style="${fontCss(undefined, data.fontFamily)}">
<style>
  @media(max-width:860px){
    [data-ru11-grid]{grid-template-columns:1fr!important;min-height:auto!important;}
    [data-ru11-image]{clip-path:none!important;aspect-ratio:16/10;}
  }
</style>
  <div style="max-width:1600px;margin:0 auto;">
    <div data-ru11-grid="true" style="display:grid;grid-template-columns:${gridCols};align-items:stretch;min-height:${baseHeight}px;background:${data.bgColor};">
      ${leftCol}
      ${rightCol}
    </div>
  </div>
  <svg width="0" height="0" style="position:absolute;overflow:hidden;" aria-hidden="true">
    <defs><clipPath id="${clipId}" clipPathUnits="objectBoundingBox"><path d="${ru11CurveClipPath(side)}"/></clipPath></defs>
  </svg>
</section>`
}

// ─── Ru12-Overlay-Stats ──────────────────────────────────────────────────────
// A full-bleed background-image banner with a floating stats card
// overlapping its bottom edge — each stat is an icon (from the shared icon
// set, or an uploaded logo image) next to a rich-text block, so the admin
// can bold a title line and colour/link a "click here" the way the
// reference design does, all from one field per item.

export interface Ru12StatItem {
  mediaType: string
  icon: string
  logoUrl: string
  text: string
}

export interface Ru12OverlayStatsData {
  bgImage: string
  bgImageAspectRatio: string
  sectionBgColor: string
  overlayColor: string
  overlayOpacity: number

  cardBgColor: string
  cardOpacity: number
  cardBorderColor: string
  cardBorderRadius: number
  cardMaxWidth: number
  cardOverlap: number
  cardPaddingY: number
  cardPaddingX: number
  dividerColor: string

  iconSize: number
  iconColor: string
  textColor: string
  textFont: string

  items: Ru12StatItem[]
  fontFamily: string
}

export const ru12OverlayStatsDefaults: Ru12OverlayStatsData = {
  bgImage: '',
  bgImageAspectRatio: 'Wide (16:9)',
  sectionBgColor: '#f3f4f6',
  overlayColor: '#000000',
  overlayOpacity: 0,

  cardBgColor: '#ffffff',
  cardOpacity: 100,
  cardBorderColor: '#e5e7eb',
  cardBorderRadius: 0,
  cardMaxWidth: 1280,
  cardOverlap: 200,
  cardPaddingY: 24,
  cardPaddingX: 40,
  dividerColor: '#e5e7eb',

  iconSize: 28,
  iconColor: '#dc2626',
  textColor: '#111827',
  textFont: '',

  items: [
    { mediaType: 'icon', icon: 'wrenchScrewdriver', logoUrl: '', text: '<strong>Need a Custom Order?</strong><br>Click here for more info.' },
    { mediaType: 'icon', icon: 'envelope', logoUrl: '', text: '<strong>Customer Support</strong><br>Need help? Click here' },
    { mediaType: 'icon', icon: 'checkCircle', logoUrl: '', text: '<strong>See Official Brand Gear Here</strong><br>High Quality Products' },
  ],
  fontFamily: '',
}

export const ru12OverlayStatsFields: FieldConfig[] = [
  { key: '_h_font', label: 'Font', type: 'header' },
  fontField('fontFamily', 'Font Family'),

  { key: '_h_bg', label: 'Background', type: 'header' },
  { key: 'bgImage', label: 'Background Image', type: 'image', noAspectRatio: true },
  { key: 'bgImageAspectRatio', label: 'Image Aspect Ratio', type: 'select', options: ['Auto', 'Wide (16:9)', 'Standard (4:3)', 'Square (1:1)', 'Tall (3:4)', 'Cinematic (21:9)'] },
  { key: 'sectionBgColor', label: 'Fallback Background Colour', type: 'color' },
  { key: 'overlayColor', label: 'Overlay Colour', type: 'color' },
  { key: 'overlayOpacity', label: 'Overlay Opacity (0-100)', type: 'number', step: 5, placeholder: '0' },

  { key: '_h_card', label: 'Stats Card', type: 'header' },
  { key: 'cardBgColor', label: 'Card Background', type: 'color' },
  { key: 'cardOpacity', label: 'Card Background Opacity (%)', type: 'number', step: 5, placeholder: '100' },
  { key: 'cardBorderColor', label: 'Card Border Colour', type: 'color' },
  { key: 'cardBorderRadius', label: 'Card Corner Radius (px)', type: 'number', placeholder: '0' },
  { key: 'cardMaxWidth', label: 'Card Max Width (px)', type: 'number', placeholder: '1280' },
  { key: 'cardOverlap', label: 'Overlap Over Image (px, 0 = flush)', type: 'number', placeholder: '200' },
  { key: 'cardPaddingY', label: 'Card Vertical Padding (px)', type: 'number', placeholder: '24' },
  { key: 'cardPaddingX', label: 'Card Horizontal Padding (px)', type: 'number', placeholder: '40' },
  { key: 'dividerColor', label: 'Divider Colour', type: 'color' },

  { key: '_h_stats_style', label: 'Stats Style', type: 'header' },
  { key: 'iconSize', label: 'Icon / Logo Size (px)', type: 'number', placeholder: '28' },
  { key: 'iconColor', label: 'Icon Colour', type: 'color' },
  { key: 'textColor', label: 'Text Colour', type: 'color' },
  fontField('textFont', 'Text Font'),

  {
    key: 'items',
    label: 'Stats (3)',
    type: 'list',
    listFields: [
      { key: 'mediaType', label: 'Show Icon or Logo', type: 'select', options: ['icon', 'logo'], optionLabels: { icon: 'Icon', logo: 'Logo Image' } },
      { key: 'icon', label: 'Icon', type: 'select', options: ['wrenchScrewdriver', 'envelope', 'checkCircle', 'shieldCheck', 'clock', 'tag', 'heart', 'sparkles', 'gift', 'informationCircle'], visibleIf: (item: Record<string, any>) => item.mediaType !== 'logo' },
      { key: 'logoUrl', label: 'Logo Image', type: 'image', noAspectRatio: true, visibleIf: (item: Record<string, any>) => item.mediaType === 'logo' },
      { key: 'text', label: 'Text', type: 'textarea', placeholder: 'e.g. <strong>Need a Custom Order?</strong> Click here for more info.' },
    ],
  },
]

export function renderRu12OverlayStats(data: Ru12OverlayStatsData): string {
  const imgSrc = productImageSrc(data.bgImage)
  const ratio = data.bgImageAspectRatio ?? 'Wide (16:9)'
  const aspectMap: Record<string, string> = {
    'Auto':             '',
    'Wide (16:9)':      'aspect-ratio:16/9',
    'Standard (4:3)':   'aspect-ratio:4/3',
    'Square (1:1)':     'aspect-ratio:1/1',
    'Tall (3:4)':       'aspect-ratio:3/4',
    'Cinematic (21:9)': 'aspect-ratio:21/9',
  }
  const aspectStyle = aspectMap[ratio] ?? 'aspect-ratio:16/9'
  const autoRatioAttr = (ratio === 'Auto' && imgSrc)
    ? ` onload="this.parentElement.style.aspectRatio=this.naturalWidth+'/'+this.naturalHeight"`
    : ''

  const overlayOpacity = Math.min(100, Math.max(0, data.overlayOpacity ?? 0)) / 100
  const overlayHtml = (imgSrc && overlayOpacity > 0)
    ? `<div style="position:absolute;inset:0;background:${hexToRgba(data.overlayColor || '#000000', overlayOpacity)};pointer-events:none;"></div>`
    : ''

  const overlap = Math.max(0, data.cardOverlap ?? 200)
  // The raw px overlap is tuned against a desktop-height image — on a
  // narrower viewport the image itself renders much shorter (same
  // aspect-ratio, less width), so the same px amount would float the card
  // far above the image instead of merely overlapping its bottom edge.
  // Scaling it down at each breakpoint keeps the card anchored to roughly
  // the same fraction of the image regardless of screen size.
  const overlapTablet = Math.round(overlap * 0.6)
  const overlapPhone = Math.round(overlap * 0.3)
  const itemCount = (data.items ?? []).length || 1
  const cardOpacity = Math.min(100, Math.max(0, data.cardOpacity ?? 100)) / 100
  const cardBg = hexToRgba(data.cardBgColor || '#ffffff', cardOpacity)
  const dividerColor = data.dividerColor ?? '#e5e7eb'

  const itemsHtml = (data.items ?? []).map((item) => {
    const mediaHtml = (item.mediaType === 'logo' && item.logoUrl)
      ? `<img src="${escapeAttr(item.logoUrl)}" alt="" style="width:${data.iconSize}px;height:${data.iconSize}px;max-width:9vw;max-height:9vw;object-fit:contain;display:block;" />`
      : icon((item.icon ?? 'wrenchScrewdriver') as any, { size: data.iconSize, stroke: data.iconColor })

    return `<div style="display:flex;align-items:flex-start;gap:14px;padding:min(${data.cardPaddingY ?? 24}px,5vw) min(${data.cardPaddingX ?? 40}px,6vw);min-width:0;">
      <span style="display:flex;align-items:center;justify-content:center;flex-shrink:0;">${mediaHtml}</span>
      <div style="font-size:min(0.9375rem,3.8vw);line-height:1.5;color:${data.textColor};min-width:0;${fontCss(data.textFont, data.fontFamily)}">${item.text}</div>
    </div>`
  }).join('')

  // The card is absolutely positioned over the image wrapper, anchored by
  // `top:calc(100% - ${overlap}px)` — its top edge sits exactly that many px
  // above the wrapper's bottom edge, regardless of the card's own
  // (content-driven) height. Being absolute (out of flow) it never pushes
  // or pulls any other block on the page; it just floats freely up/down
  // over the image as `overlap` changes, even past the image's own edges.
  // The outer <section> gets its own stacking context (position:relative +
  // z-index) so the card still paints above whatever block follows this one
  // when it overlaps down past the image.
  return `<section data-component-title="Ru12-Overlay-Stats" data-component-props="${encodeURIComponent(JSON.stringify(data))}" style="position:relative;z-index:1;background:${data.sectionBgColor};${fontCss(undefined, data.fontFamily)}">
<style>
  [data-ru12-card] > div + div { border-left:1px solid ${dividerColor}; }
  @media(max-width:1024px){
    [data-ru12-card]{top:calc(100% - ${overlapTablet}px)!important;}
  }
  @media(max-width:640px){
    [data-ru12-card]{top:calc(100% - ${overlapPhone}px)!important;grid-template-columns:1fr!important;}
    [data-ru12-card] > div + div { border-left:none!important;border-top:1px solid ${dividerColor}; }
  }
</style>
  <div data-ru12-imgwrap="true" style="position:relative;width:100%;${aspectStyle};">
    ${imgSrc
      ? `<img src="${imgSrc}"${autoRatioAttr} style="width:100%;height:100%;object-fit:cover;display:block;" />`
      : `<div style="width:100%;height:100%;background:#d1d5db;display:flex;align-items:center;justify-content:center;"><span style="color:#6b7280;font-size:14px;">Add a background image</span></div>`}
    ${overlayHtml}
    <div data-ru12-card="true" style="position:absolute;top:calc(100% - ${overlap}px);left:50%;transform:translateX(-50%);width:calc(100% - 2rem);max-width:${data.cardMaxWidth ?? 1280}px;background:${cardBg};border:1px solid ${data.cardBorderColor ?? '#e5e7eb'};border-radius:${data.cardBorderRadius ?? 0}px;box-shadow:0 10px 30px rgba(15,23,42,0.1);display:grid;grid-template-columns:repeat(${itemCount},1fr);box-sizing:border-box;overflow:hidden;">
      ${itemsHtml}
    </div>
  </div>
</section>`
}

// ─── Ru7-Hero-Category-Collection ───────────────────────────────────────────
// Title + CTA + category cards all render statically. Each card's background
// image and name are entered manually by the admin (a "list" field, same UX
// as Ru1-Products' products list) — no live backend fetch. A card's link is
// auto-built from its name as /shop?category=<slug>.


export interface Ru7CategoryItem {
  imageUrl: string
  name: string
  categoryUrl: string
}

export interface Ru7HeroCategoryCollectionData {
  bgColor: string
  bgImageUrl: string
  paddingY: number
  paddingX: number
  fontFamily: string

  title: string
  titleFontSize: number
  titleFontWeight: string
  titleColor: string
  titleLineHeight: number
  titleLetterSpacing: number
  titleAlign: string
  titleFont: string

  showCta: boolean
  ctaLabel: string
  ctaHref: string
  ctaStyle: string
  ctaBgColor: string
  ctaTextColor: string
  ctaBorderColor: string
  ctaBorderRadius: number
  ctaFont: string

  columns: number
  rows: number

  cardGap: number
  cardBorderRadius: number
  cardAspectRatio: string
  cardHeight: number
  overlayColor: string
  overlayOpacity: number
  eyebrowText: string
  eyebrowFontSize: number
  eyebrowColor: string
  eyebrowFont: string

  categoryFontSize: number
  categoryFontWeight: string
  categoryColor: string
  categoryLineHeight: number
  categoryLetterSpacing: number
  categoryTextAlign: string
  categoryFont: string

  cardAnimation: boolean
  hoverEffect: string
  hoverAmount: number
  animationDuration: number

  categories: Ru7CategoryItem[]
}

export const ru7HeroCategoryCollectionDefaults: Ru7HeroCategoryCollectionData = {
  bgColor: '#ffffff',
  bgImageUrl: '',
  paddingY: 64,
  paddingX: 32,
  fontFamily: '',

  title: 'Welcome to the Store',
  titleFontSize: 48,
  titleFontWeight: '800',
  titleColor: '#111827',
  titleLineHeight: 1.15,
  titleLetterSpacing: 0,
  titleAlign: 'center',
  titleFont: '',

  showCta: true,
  ctaLabel: 'Shop Now',
  ctaHref: '/shop',
  ctaStyle: 'filled',
  ctaBgColor: '#4f46e5',
  ctaTextColor: '#ffffff',
  ctaBorderColor: '#4f46e5',
  ctaBorderRadius: 6,
  ctaFont: '',

  columns: 3,
  rows: 1,

  cardGap: 16,
  cardBorderRadius: 12,
  cardAspectRatio: '4 / 5',
  cardHeight: 0,
  overlayColor: '#000000',
  overlayOpacity: 45,
  eyebrowText: 'Shop the collection',
  eyebrowFontSize: 13,
  eyebrowColor: '#ffffff',
  eyebrowFont: '',

  categoryFontSize: 22,
  categoryFontWeight: '700',
  categoryColor: '#ffffff',
  categoryLineHeight: 1.2,
  categoryLetterSpacing: 0,
  categoryTextAlign: 'left',
  categoryFont: '',

  cardAnimation: false,
  hoverEffect: 'Zoom In',
  hoverAmount: 6,
  animationDuration: 300,

  categories: [],
}

export const ru7HeroCategoryCollectionFields: FieldConfig[] = [
  { key: '_h_font', label: 'Font', type: 'header' },
  fontField('fontFamily', 'Font Family'),

  { key: '_h_section', label: 'Section', type: 'header' },
  { key: 'bgImageUrl', label: 'Background Image', type: 'image', noAspectRatio: true },
  { key: 'bgColor', label: 'Background Colour', type: 'color' },
  { key: 'paddingY', label: 'Vertical Padding (px)', type: 'number', placeholder: '64' },
  { key: 'paddingX', label: 'Horizontal Padding (px)', type: 'number', placeholder: '32' },

  { key: '_h_title', label: 'Title', type: 'header' },
  { key: 'title', label: 'Title', type: 'text', placeholder: 'e.g. Welcome to the Store' },
  { key: 'titleFontSize', label: 'Title Size (px)', type: 'number', placeholder: '48' },
  { key: 'titleFontWeight', label: 'Title Weight', type: 'select', options: ['400', '500', '600', '700', '800', '900'] },
  { key: 'titleColor', label: 'Title Colour', type: 'color' },
  { key: 'titleLineHeight', label: 'Title Line Height', type: 'number', placeholder: '1.15' },
  { key: 'titleLetterSpacing', label: 'Title Letter Spacing (px)', type: 'number', placeholder: '0' },
  { key: 'titleAlign', label: 'Title Align', type: 'select', options: ['left', 'center', 'right'] },
  fontField('titleFont', 'Title Font'),

  { key: '_h_cta', label: 'CTA Button', type: 'header' },
  { key: 'showCta', label: 'Show CTA Button', type: 'toggle' },
  { key: 'ctaLabel', label: 'Button Text', type: 'text', placeholder: 'e.g. Shop Now' },
  { key: 'ctaHref', label: 'Button URL', type: 'url', placeholder: '/shop' },
  { key: 'ctaStyle', label: 'Button Style', type: 'select', options: ['filled', 'outline', 'ghost'] },
  { key: 'ctaBgColor', label: 'Button Background', type: 'color' },
  { key: 'ctaTextColor', label: 'Button Text Colour', type: 'color' },
  { key: 'ctaBorderColor', label: 'Button Border Colour', type: 'color' },
  { key: 'ctaBorderRadius', label: 'Button Border Radius (px)', type: 'number', placeholder: '6' },
  fontField('ctaFont', 'Button Font'),

  { key: '_h_grid', label: 'Grid', type: 'header' },
  { key: 'columns', label: 'Columns', type: 'select', options: ['1', '2', '3', '4', '5', '6'] },
  { key: 'rows', label: 'Rows', type: 'select', options: ['1', '2', '3', '4', '5', '6'] },

  { key: '_h_card', label: 'Card Style', type: 'header' },
  { key: 'cardGap', label: 'Card Gap (px)', type: 'number', placeholder: '16' },
  { key: 'cardBorderRadius', label: 'Card Border Radius (px)', type: 'number', placeholder: '12' },
  { key: 'cardAspectRatio', label: 'Card Aspect Ratio', type: 'select', options: ['1 / 1', '4 / 5', '3 / 4', '16 / 9'] },
  { key: 'cardHeight', label: 'Card Height (px)', type: 'number', placeholder: '0 = auto (use aspect ratio)' },
  { key: 'overlayColor', label: 'Overlay Colour', type: 'color' },
  { key: 'overlayOpacity', label: 'Overlay Opacity (%)', type: 'number', placeholder: '45' },
  { key: 'eyebrowText', label: 'Eyebrow Text', type: 'text', placeholder: 'e.g. Shop the collection' },
  { key: 'eyebrowFontSize', label: 'Eyebrow Size (px)', type: 'number', placeholder: '13' },
  { key: 'eyebrowColor', label: 'Eyebrow Colour', type: 'color' },
  fontField('eyebrowFont', 'Eyebrow Font'),

  { key: '_h_category', label: 'Category Name Text', type: 'header' },
  { key: 'categoryFontSize', label: 'Font Size (px)', type: 'number', placeholder: '22' },
  { key: 'categoryFontWeight', label: 'Font Weight', type: 'select', options: ['400', '500', '600', '700', '800', '900'] },
  { key: 'categoryColor', label: 'Colour', type: 'color' },
  { key: 'categoryLineHeight', label: 'Line Height', type: 'number', placeholder: '1.2' },
  { key: 'categoryLetterSpacing', label: 'Letter Spacing (px)', type: 'number', placeholder: '0' },
  { key: 'categoryTextAlign', label: 'Text Align', type: 'select', options: ['left', 'center', 'right'] },
  fontField('categoryFont', 'Category Font'),

  { key: '_h_animation', label: 'Hover Animation', type: 'header' },
  { key: 'cardAnimation', label: 'Hover Animation', type: 'toggle' },
  { key: 'hoverEffect', label: 'Animation Type', type: 'select', options: ['Lift Up', 'Drop Down', 'Slide Left', 'Slide Right', 'Pop Out', 'Zoom In', 'Glow', 'Tilt Left', 'Tilt Right'] },
  { key: 'hoverAmount', label: 'Animation Amount', type: 'number', unit: 'px', step: 1, placeholder: '6' },
  { key: 'animationDuration', label: 'Animation Duration', type: 'number', unit: 'ms', step: 50, placeholder: '300' },

  { key: '_h_categories', label: 'Categories', type: 'header' },
  { key: 'syncRu7CategoriesFromApi', label: 'Sync Categories from API', type: 'button' },
  {
    key: 'categories', label: 'Categories', type: 'list', siteSpecific: true,
    listFields: [
      { key: 'imageUrl', label: 'Image', type: 'image', noAspectRatio: true },
      { key: 'name', label: 'Category Name', type: 'text', placeholder: 'e.g. Apparel' },
      { key: 'categoryUrl', label: 'Categories url', type: 'text', placeholder: '/shop?category=apparel' },
    ],
  },
]

export function renderRu7HeroCategoryCollection(data: Ru7HeroCategoryCollectionData): string {
  const columns = Number(data.columns) || 3
  const rows = Number(data.rows) || 1
  const maxItems = columns * rows

  const titleHtml = data.title
    ? `<h2 style="margin:0 0 20px;font-size:min(${data.titleFontSize}px,9vw);font-weight:${data.titleFontWeight};color:${data.titleColor};line-height:${data.titleLineHeight};letter-spacing:${data.titleLetterSpacing}px;text-align:${data.titleAlign};${fontCss(data.titleFont, data.fontFamily)}">${data.title}</h2>`
    : ''

  let ctaBtnStyle: string
  if (data.ctaStyle === 'outline') {
    ctaBtnStyle = `background:transparent;color:${data.ctaBgColor};border:2px solid ${data.ctaBorderColor};`
  } else if (data.ctaStyle === 'ghost') {
    ctaBtnStyle = `background:transparent;color:${data.ctaTextColor};border:none;`
  } else {
    ctaBtnStyle = `background:${data.ctaBgColor};color:${data.ctaTextColor};border:2px solid transparent;`
  }
  const ctaHtml = data.showCta !== false
    ? `<a href="${data.ctaHref}" style="display:inline-block;padding:0.75rem 1.75rem;${ctaBtnStyle}border-radius:${data.ctaBorderRadius}px;text-decoration:none;font-size:0.9rem;font-weight:600;${fontCss(data.ctaFont, data.fontFamily)}">${data.ctaLabel}</a>`
    : ''

  const headerHtml = (titleHtml || ctaHtml)
    ? `<div style="text-align:${data.titleAlign};">${titleHtml}${ctaHtml ? `<div style="margin-top:4px;">${ctaHtml}</div>` : ''}</div>`
    : ''

  const overlayOpacity = Math.min(100, Math.max(0, data.overlayOpacity ?? 0)) / 100
  const fallbackIcon = `<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>`

  const placeholder: Ru7CategoryItem = { imageUrl: '', name: 'Category', categoryUrl: '' }
  const categories = Array.isArray(data.categories) ? data.categories : []
  const visibleCategories = [
    ...categories.slice(0, maxItems),
    ...Array(Math.max(0, maxItems - categories.length)).fill(placeholder),
  ]

  const cards = visibleCategories.map((cat) => {
    const name = cat.name || 'Category'
    const slug = name.trim().toLowerCase().replace(/\s+/g, '-')
    const href = cat.categoryUrl?.trim() || (slug ? `/shop?category=${slug}` : '#')
    const imgSrc = productImageSrc(cat.imageUrl)
    const imageHtml = imgSrc
      ? `<img src="${imgSrc}" alt="${name}" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;" />`
      : `<div style="position:absolute;inset:0;background:#e2e8f0;display:flex;align-items:center;justify-content:center;">${fallbackIcon}</div>`

    const sizingStyle = data.cardHeight ? `height:${data.cardHeight}px;` : `aspect-ratio:${data.cardAspectRatio};`

    return `<a data-ru7hcc-card href="${href}" style="position:relative;display:block;overflow:hidden;border-radius:${data.cardBorderRadius}px;${sizingStyle}text-decoration:none;">
      ${imageHtml}
      <div style="position:absolute;left:0;right:0;bottom:0;height:65%;background:linear-gradient(to top,${hexToRgba(data.overlayColor, overlayOpacity)},transparent);pointer-events:none;"></div>
      <div style="position:absolute;left:0;right:0;bottom:0;padding:20px;">
        <p style="margin:0 0 4px;font-size:${data.eyebrowFontSize}px;color:${data.eyebrowColor};${fontCss(data.eyebrowFont, data.fontFamily)}">${data.eyebrowText}</p>
        <p style="margin:0;font-size:${data.categoryFontSize}px;font-weight:${data.categoryFontWeight};color:${data.categoryColor};line-height:${data.categoryLineHeight};letter-spacing:${data.categoryLetterSpacing}px;text-align:${data.categoryTextAlign};${fontCss(data.categoryFont, data.fontFamily)}">${name}</p>
      </div>
    </a>`
  }).join('')

  // Hover animation — same effect set/formula as Ru1-Products' _hoverCSS.
  const _ru7HoverCSS = (effect: string, amount: number): string => {
    switch (effect) {
      case 'Lift Up':     return `transform:translateY(-${amount}px)`
      case 'Drop Down':   return `transform:translateY(${amount}px)`
      case 'Slide Left':  return `transform:translateX(-${amount}px)`
      case 'Slide Right': return `transform:translateX(${amount}px)`
      case 'Pop Out':     return `transform:scale(${1 + amount / 100})`
      case 'Zoom In':     return `transform:scale(${1 + amount / 100});box-shadow:0 25px 50px rgba(0,0,0,0.15)`
      case 'Glow':        return `box-shadow:0 0 ${amount}px rgba(99,102,241,0.7)`
      case 'Tilt Left':   return `transform:rotate(-${amount}deg)`
      case 'Tilt Right':  return `transform:rotate(${amount}deg)`
      default:            return `transform:translateY(-${amount}px)`
    }
  }

  const styleRules: string[] = [
    `@media(max-width:1023px){[data-ru7hcc-grid]{grid-template-columns:repeat(${Math.min(columns, 3)},1fr)!important;}}`,
    `@media(max-width:639px){[data-ru7hcc-grid]{grid-template-columns:repeat(${Math.min(columns, 2)},1fr)!important;}}`,
  ]
  if (data.cardAnimation) {
    const dur = data.animationDuration ?? 300
    styleRules.push(`[data-ru7hcc-card]{transition:transform ${dur}ms ease,box-shadow ${dur}ms ease}`)
    styleRules.push(`[data-ru7hcc-card]:hover{${_ru7HoverCSS(data.hoverEffect, data.hoverAmount)}}`)
  }

  const bgImgSrc = productImageSrc(data.bgImageUrl)
  const heroBgStyle = bgImgSrc
    ? `background:url('${bgImgSrc}') center/cover no-repeat;background-color:${data.bgColor};`
    : `background:${data.bgColor};`

  // Cards overlap up onto the bottom of the hero band by 30% of their own
  // height, matching the reference design. Computed in px off the grid's
  // fixed max-width:90rem (1440px) container, then added as EXTRA bottom
  // padding on the hero band (on top of the normal paddingY) — so the
  // negative margin-top on the grid always eats exactly that reserved
  // empty space and never the title/button content above it.
  let overlapPx = 0
  if (headerHtml) {
    const containerPx = 1440
    const cardWidthPx = containerPx / columns
    const cardHeightPx = data.cardHeight
      ? data.cardHeight
      : cardWidthPx * (() => {
          const [rw, rh] = String(data.cardAspectRatio ?? '1 / 1').split('/').map((n) => parseFloat(n.trim()) || 1)
          return rh / rw
        })()
    overlapPx = Math.round(cardHeightPx * 0.3)
  }

  const heroHtml = headerHtml
    ? `<div style="${heroBgStyle}padding:${data.paddingY}px min(${data.paddingX}px,6vw) ${data.paddingY + overlapPx}px;">
      <div style="max-width:90rem;margin:0 auto;">${headerHtml}</div>
    </div>`
    : ''

  return `<section data-component-title="Ru7-Hero-Category-Collection" data-component-props="${encodeURIComponent(JSON.stringify(data))}" style="background:${data.bgColor};${fontCss(undefined, data.fontFamily)}">
  <style>${styleRules.join('')}</style>
  ${heroHtml}
  <div style="max-width:90rem;margin:0 auto;padding:0 min(${data.paddingX}px,6vw) ${data.paddingY}px;">
    <div data-ru7hcc-grid="true" style="display:grid;grid-template-columns:repeat(${columns},1fr);gap:${data.cardGap}px;${overlapPx ? `margin-top:-${overlapPx}px;` : ''}">
      ${cards}
    </div>
  </div>
</section>`
}

// ─── Ru4-Overlay Panel ───────────────────────────────────────────────────────


export interface Ru4OverlayPanelData {
  bgImage: string
  bgImageAspectRatio: string
  bgColor: string
  bgPosition: string
  bgSize: string
  overlayColor: string
  overlayOpacity: number
  sectionHeight: string
  sectionPaddingX: number
  panelPosition: string
  panelWidth: string
  panelBgColor: string
  panelBgOpacity: number
  panelBorderRadius: number
  panelShadow: string
  panelPaddingY: number
  panelPaddingX: number
  clipCorner: string
  clipSize: number
  heading: string
  headingColor: string
  headingSize: number
  headingWeight: string
  description: string
  descriptionColor: string
  descriptionSize: number
  contentAlign: string
  ctaText: string
  ctaUrl: string
  ctaStyle: string
  ctaBgColor: string
  ctaTextColor: string
  ctaSize: number
  ctaWeight: string
  ctaBorderRadius: number
  ctaBorderWidth: number
  ctaBorderColor: string
  showCta2: boolean
  cta2Text: string
  cta2Url: string
  cta2Style: string
  cta2BgColor: string
  cta2TextColor: string
  cta2Size: number
  cta2Weight: string
  cta2BorderRadius: number
  cta2BorderWidth: number
  cta2BorderColor: string
  fontFamily: string
  headingFont: string
  descriptionFont: string
  buttonFont: string
}

export const ru4OverlayPanelDefaults: Ru4OverlayPanelData = {
  bgImage: '',
  bgImageAspectRatio: 'Auto',
  bgColor: '#f7f7f7',
  bgPosition: 'center',
  bgSize: 'cover',
  overlayColor: '#000000',
  overlayOpacity: 0,
  sectionHeight: '500px',
  sectionPaddingX: 48,
  panelPosition: 'left',
  panelWidth: '45%',
  panelBgColor: '#f7f7f7',
  panelBgOpacity: 100,
  panelBorderRadius: 8,
  panelShadow: 'lg',
  panelPaddingY: 48,
  panelPaddingX: 40,
  clipCorner: 'bottom-right',
  clipSize: 48,
  heading: 'Celebrate Every Achievement',
  headingColor: '#111827',
  headingSize: 32,
  headingWeight: 'Bold',
  description: 'Your results fuel our success. Choose from a curated collection of exclusive rewards, delivered globally to recognise your impact.',
  descriptionColor: '#4b5563',
  descriptionSize: 15,
  contentAlign: 'left',
  ctaText: 'Celebrate Now',
  ctaUrl: '/shop',
  ctaStyle: 'filled',
  ctaBgColor: '#dc2626',
  ctaTextColor: '#ffffff',
  ctaSize: 20,
  ctaWeight: 'Semibold',
  ctaBorderRadius: 6,
  ctaBorderWidth: 2,
  ctaBorderColor: '#dc2626',
  showCta2: false,
  cta2Text: 'Contact Us',
  cta2Url: '/contact',
  cta2Style: 'outline',
  cta2BgColor: '#ffffff',
  cta2TextColor: '#111827',
  cta2Size: 20,
  cta2Weight: 'Semibold',
  cta2BorderRadius: 6,
  cta2BorderWidth: 2,
  cta2BorderColor: '#111827',
  fontFamily: '',
  headingFont: '',
  descriptionFont: '',
  buttonFont: '',
}

export const ru4OverlayPanelFields: FieldConfig[] = [
  { key: '_h_font', label: 'Font', type: 'header' },
  fontField('fontFamily', 'Font Family'),

  { key: '_h_bg', label: 'Background', type: 'header' },
  { key: 'bgImage', label: 'Background Image', type: 'image' },
  { key: 'bgImageAspectRatio', label: 'Image Aspect Ratio', type: 'select', options: ['Auto', 'Wide (16:9)', 'Standard (4:3)', 'Square (1:1)', 'Tall (3:4)', 'Cinematic (21:9)'] },
  { key: 'bgColor', label: 'Fallback Color', type: 'color' },
  { key: 'bgPosition', label: 'Image Position', type: 'select', options: ['center', 'top', 'bottom', 'left', 'right', 'top center', 'bottom center'] },
  { key: 'bgSize', label: 'Image Size', type: 'select', options: ['cover', 'contain'] },
  { key: 'overlayColor', label: 'Overlay Color', type: 'color' },
  { key: 'overlayOpacity', label: 'Overlay Opacity', type: 'number', unit: '%', step: 5, placeholder: '0' },
  { key: 'sectionHeight', label: 'Section Height', type: 'select', options: ['Auto', '400px', '500px', '600px', '700px', '80vh', '100vh'] },
  { key: 'sectionPaddingX', label: 'Section Side Padding (px)', type: 'number', placeholder: '48' },

  { key: '_h_panel', label: 'Panel', type: 'header' },
  { key: 'panelPosition', label: 'Panel Position', type: 'select', options: ['left', 'center', 'right'] },
  { key: 'panelWidth', label: 'Panel Width', type: 'select', options: ['30%', '35%', '40%', '45%', '50%', '55%', '60%'] },
  { key: 'panelBgColor', label: 'Panel Background', type: 'color' },
  { key: 'panelBgOpacity', label: 'Panel Opacity (%)', type: 'number', step: 5, placeholder: '100' },
  { key: 'panelShadow', label: 'Shadow', type: 'select', options: ['none', 'sm', 'md', 'lg', 'xl'] },
  { key: 'panelPaddingY', label: 'Panel Vertical Padding (px)', type: 'number', placeholder: '48' },
  { key: 'panelPaddingX', label: 'Panel Horizontal Padding (px)', type: 'number', placeholder: '40' },

  { key: '_h_clip', label: 'Diagonal Cut Corner', type: 'header' },
  { key: 'clipCorner', label: 'Cut Corner', type: 'select', options: ['none', 'top-left', 'top-right', 'bottom-left', 'bottom-right'] },
  { key: 'clipSize', label: 'Cut Size (px)', type: 'number', placeholder: '48' },
  { key: 'panelBorderRadius', label: 'Border Radius (px) — used when cut is none', type: 'number', placeholder: '8' },

  { key: '_h_content', label: 'Content', type: 'header' },
  { key: 'heading', label: 'Heading', type: 'textarea', placeholder: 'Heading text' },
  { key: 'description', label: 'Description', type: 'textarea', placeholder: 'Supporting description' },
  { key: 'contentAlign', label: 'Content Alignment', type: 'select', options: ['left', 'center', 'right'], pairedContentKeys: ['heading', 'description'] },

  { key: '_h_typography', label: 'Typography', type: 'header' },
  { key: 'headingColor', label: 'Heading Color', type: 'color' },
  { key: 'headingSize', label: 'Heading Size (px)', type: 'number', placeholder: '32' },
  { key: 'headingWeight', label: 'Heading Weight', type: 'select', options: ['Light', 'Regular', 'Medium', 'Semibold', 'Bold', 'Extrabold', 'Black'] },
  fontField('headingFont', 'Heading Font'),
  { key: 'descriptionColor', label: 'Description Color', type: 'color' },
  { key: 'descriptionSize', label: 'Description Size (px)', type: 'number', placeholder: '15' },
  fontField('descriptionFont', 'Description Font'),

  { key: '_h_cta', label: 'Button 1', type: 'header' },
  { key: 'ctaText', label: 'Button Text', type: 'text', placeholder: 'e.g. Celebrate Now' },
  { key: 'ctaUrl', label: 'Button URL', type: 'url', placeholder: '/shop' },
  { key: 'ctaStyle', label: 'Button Style', type: 'select', options: ['filled', 'outline'] },
  { key: 'ctaBgColor', label: 'Button Background', type: 'color' },
  { key: 'ctaTextColor', label: 'Button Text Color', type: 'color' },
  { key: 'ctaSize', label: 'Button Size (px)', type: 'number', placeholder: '13' },
  { key: 'ctaWeight', label: 'Button Weight', type: 'select', options: ['Light', 'Regular', 'Medium', 'Semibold', 'Bold'] },
  { key: 'ctaBorderRadius', label: 'Button Radius (px)', type: 'number', placeholder: '6' },
  { key: 'ctaBorderWidth', label: 'Button Border Width (px)', type: 'number', placeholder: '2' },
  { key: 'ctaBorderColor', label: 'Button Border Color', type: 'color' },

  { key: '_h_cta2', label: 'Button 2', type: 'header' },
  { key: 'showCta2', label: 'Show Button 2', type: 'toggle' },
  { key: 'cta2Text', label: 'Button Text', type: 'text', placeholder: 'e.g. Contact Us' },
  { key: 'cta2Url', label: 'Button URL', type: 'url', placeholder: '/contact' },
  { key: 'cta2Style', label: 'Button Style', type: 'select', options: ['filled', 'outline'] },
  { key: 'cta2BgColor', label: 'Button Background', type: 'color' },
  { key: 'cta2TextColor', label: 'Button Text Color', type: 'color' },
  { key: 'cta2Size', label: 'Button Size (px)', type: 'number', placeholder: '13' },
  { key: 'cta2Weight', label: 'Button Weight', type: 'select', options: ['Light', 'Regular', 'Medium', 'Semibold', 'Bold'] },
  { key: 'cta2BorderRadius', label: 'Button Radius (px)', type: 'number', placeholder: '6' },
  { key: 'cta2BorderWidth', label: 'Button Border Width (px)', type: 'number', placeholder: '2' },
  { key: 'cta2BorderColor', label: 'Button Border Color', type: 'color' },
  fontField('buttonFont', 'Button Font'),
]

export function renderRu4OverlayPanel(data: Ru4OverlayPanelData): string {
  const imgSrc = productImageSrc(data.bgImage)

  const bgStyle = imgSrc
    ? `background-image:url('${imgSrc}');background-size:${data.bgSize ?? 'cover'};background-position:${data.bgPosition ?? 'center'};background-repeat:no-repeat;background-color:${data.bgColor};`
    : `background-color:${data.bgColor};`

  const overlayOpacity = Math.min(100, Math.max(0, data.overlayOpacity ?? 0)) / 100
  const overlayStyle = (imgSrc && overlayOpacity > 0)
    ? `box-shadow:inset 0 0 0 9999px ${hexToRgba(data.overlayColor ?? '#000000', overlayOpacity)};`
    : ''

  const ratio = data.bgImageAspectRatio ?? 'Auto'
  const aspectRatioMap: Record<string, string> = {
    'Wide (16:9)':      'aspect-ratio:16/9;',
    'Standard (4:3)':   'aspect-ratio:4/3;',
    'Square (1:1)':     'aspect-ratio:1/1;',
    'Tall (3:4)':       'aspect-ratio:3/4;',
    'Cinematic (21:9)': 'aspect-ratio:21/9;',
  }
  const aspectStyle = ratio !== 'Auto' ? (aspectRatioMap[ratio] ?? '') : ''

  const heightMap: Record<string, string> = {
    '400px': 'min-height:400px;',
    '500px': 'min-height:500px;',
    '600px': 'min-height:600px;',
    '700px': 'min-height:700px;',
    '80vh': 'min-height:80vh;',
    '100vh': 'min-height:100vh;',
  }
  const heightStyle = (data.sectionHeight ?? 'Auto') !== 'Auto' ? (heightMap[data.sectionHeight] ?? '') : ''

  const justifyMap: Record<string, string> = { left: 'flex-start', center: 'center', right: 'flex-end' }
  const justifyContent = justifyMap[data.panelPosition ?? 'left'] ?? 'flex-start'

  const shadowMap: Record<string, string> = {
    none: '',
    sm: 'filter:drop-shadow(0 1px 3px rgba(0,0,0,0.15)) drop-shadow(0 1px 2px rgba(0,0,0,0.10));',
    md: 'filter:drop-shadow(0 4px 6px rgba(0,0,0,0.12)) drop-shadow(0 2px 4px rgba(0,0,0,0.08));',
    lg: 'filter:drop-shadow(0 10px 15px rgba(0,0,0,0.12)) drop-shadow(0 4px 6px rgba(0,0,0,0.07));',
    xl: 'filter:drop-shadow(0 20px 25px rgba(0,0,0,0.12)) drop-shadow(0 10px 10px rgba(0,0,0,0.06));',
  }
  const shadowStyle = shadowMap[data.panelShadow ?? 'lg'] ?? ''

  const clipSize = data.clipSize ?? 48
  const clipMap: Record<string, string> = {
    'bottom-right': `clip-path:polygon(0 0, 100% 0, 100% calc(100% - ${clipSize}px), calc(100% - ${clipSize}px) 100%, 0 100%);`,
    'bottom-left':  `clip-path:polygon(0 0, 100% 0, 100% 100%, ${clipSize}px 100%, 0 calc(100% - ${clipSize}px));`,
    'top-right':    `clip-path:polygon(0 0, calc(100% - ${clipSize}px) 0, 100% ${clipSize}px, 100% 100%, 0 100%);`,
    'top-left':     `clip-path:polygon(${clipSize}px 0, 100% 0, 100% 100%, 0 100%, 0 ${clipSize}px);`,
  }
  const useClip = (data.clipCorner ?? 'bottom-right') !== 'none'
  const clipStyle = useClip ? (clipMap[data.clipCorner ?? 'bottom-right'] ?? '') : ''
  const borderRadiusStyle = !useClip ? `border-radius:${data.panelBorderRadius ?? 8}px;` : ''

  const fontWeightMap: Record<string, string> = {
    Light: '300', Regular: '400', Medium: '500', Semibold: '600', Bold: '700', Extrabold: '800', Black: '900',
  }
  const fontWeight = fontWeightMap[data.headingWeight ?? 'Bold'] ?? '700'

  const alignMap: Record<string, string> = { left: 'flex-start', center: 'center', right: 'flex-end' }
  const contentAlignFlex = alignMap[data.contentAlign ?? 'left'] ?? 'flex-start'

  // Each button's "size" is its own +/- adjustable font-size (px); padding
  // scales proportionally from it, independently per button.
  const ctaPadding = (fontSize: number) => `${Math.round(fontSize * 0.75)}px ${Math.round(fontSize * 2.2)}px`
  const cta1FontSize = data.ctaSize ?? 13
  const cta2FontSize = data.cta2Size ?? 13
  const cta1Size = { padding: ctaPadding(cta1FontSize), fontSize: `${cta1FontSize}px` }
  const cta2Size = { padding: ctaPadding(cta2FontSize), fontSize: `${cta2FontSize}px` }
  const cta1Weight = fontWeightMap[data.ctaWeight ?? 'Semibold'] ?? '600'
  const cta2Weight = fontWeightMap[data.cta2Weight ?? 'Semibold'] ?? '600'

  const ctaBtnStyle = data.ctaStyle === 'outline'
    ? `background:transparent;color:${data.ctaBorderColor};border:${data.ctaBorderWidth ?? 2}px solid ${data.ctaBorderColor};`
    : `background:${data.ctaBgColor};color:${data.ctaTextColor};border:${data.ctaBorderWidth ?? 2}px solid ${data.ctaBorderColor};`

  const cta2BtnStyle = data.cta2Style === 'outline'
    ? `background:transparent;color:${data.cta2TextColor};border:${data.cta2BorderWidth ?? 2}px solid ${data.cta2BorderColor};`
    : `background:${data.cta2BgColor};color:${data.cta2TextColor};border:${data.cta2BorderWidth ?? 2}px solid ${data.cta2BorderColor};`

  const cta1Html = data.ctaText
    ? `<a href="${data.ctaUrl}" style="display:inline-flex;align-items:center;justify-content:center;text-align:center;padding:${cta1Size.padding};text-decoration:none;border-radius:${data.ctaBorderRadius ?? 6}px;font-size:${cta1Size.fontSize};font-weight:${cta1Weight};letter-spacing:0.08em;${ctaBtnStyle}${fontCss(data.buttonFont, data.fontFamily)}">${data.ctaText}</a>`
    : ''

  const cta2Html = data.showCta2 && data.cta2Text
    ? `<a href="${data.cta2Url}" style="display:inline-flex;align-items:center;justify-content:center;text-align:center;padding:${cta2Size.padding};text-decoration:none;border-radius:${data.cta2BorderRadius ?? 6}px;font-size:${cta2Size.fontSize};font-weight:${cta2Weight};letter-spacing:0.08em;${cta2BtnStyle}${fontCss(data.buttonFont, data.fontFamily)}">${data.cta2Text}</a>`
    : ''

  const ctaHtml = (cta1Html || cta2Html)
    ? `<div style="display:flex;gap:0.75rem;flex-wrap:wrap;margin-top:1.5rem;">${cta1Html}${cta2Html}</div>`
    : ''

  const panelBg = (data.panelBgOpacity ?? 100) < 100
    ? hexToRgba(data.panelBgColor, (data.panelBgOpacity ?? 100) / 100)
    : data.panelBgColor
  const panelStyle = `background:${panelBg};${borderRadiusStyle}${shadowStyle}${clipStyle}padding:${data.panelPaddingY ?? 48}px ${data.panelPaddingX ?? 40}px;box-sizing:border-box;`

  // Fixed min-height + overflow:hidden works for the desktop split layout,
  // but on narrow screens the panel stacks full-width and its content
  // (heading + description + buttons) can grow taller than that min-height
  // — clip the section instead of the content, so mobile switches to an
  // auto-height, unclipped section instead of overriding just the panel width.
  return `<section data-component-title="Ru4-Overlay Panel" data-component-props="${encodeURIComponent(JSON.stringify(data))}" class="ru4-op-section" style="${bgStyle}${overlayStyle}${aspectStyle}${heightStyle}position:relative;display:flex;align-items:center;overflow:hidden;${fontCss(undefined, data.fontFamily)}">
  <style>
    @media(max-width:1024px){.ru4-op-panel{width:min(60%,26rem)!important;}}
    @media(max-width:767px){
      .ru4-op-section{min-height:auto!important;overflow:visible!important;}
      .ru4-op-wrap{padding:32px 20px!important;}
      .ru4-op-panel{width:100%!important;min-width:0!important;clip-path:none!important;border-radius:${data.panelBorderRadius ?? 8}px!important;}
    }
  </style>
  <div class="ru4-op-wrap" style="width:100%;padding:40px min(${data.sectionPaddingX ?? 48}px,6vw);box-sizing:border-box;display:flex;justify-content:${justifyContent};">
    <div class="ru4-op-panel" style="width:${data.panelWidth ?? '45%'};max-width:100%;min-width:min(280px,100%);${panelStyle}">
      <div style="display:flex;flex-direction:column;align-items:${contentAlignFlex};text-align:${data.contentAlign ?? 'left'};">
        <h2 style="font-size:min(${data.headingSize ?? 32}px,9vw);font-weight:${fontWeight};color:${data.headingColor};margin:0;line-height:1.2;${fontCss(data.headingFont, data.fontFamily)}">${data.heading}</h2>
        ${data.description ? `<p style="font-size:min(${data.descriptionSize ?? 15}px,4.5vw);line-height:1.7;color:${data.descriptionColor};margin:1rem 0 0;max-width:42rem;${fontCss(data.descriptionFont, data.fontFamily)}">${data.description}</p>` : ''}
        ${ctaHtml}
      </div>
    </div>
  </div>
</section>`
}

// ─── Ru1-Product Detail ──────────────────────────────────────────────────────


export interface Ru1ProductDetailData {
  productIds: string
  /** Builder-only runtime fields — used for preview, stripped from saved HTML */
  mainImageSrc?: string
  thumbImageSrcs?: string[]
  _productName?: string
  _productPriceNum?: number
  _productColors?: { htmlColor: string; name: string }[]
  sizes: { label: string; priceModifier: string }[]
  currency: string
  addToCartLabel: string
  unitPriceBadge: string
  unitPriceNote: string
  descriptionTitle: string
  description?: string
  descriptionColor?: string
  // Legacy flat fields — kept for backwards compat, overridden by l1/l2/l3 namespaced fields when galleryLayout is set
  buttonBgColor: string
  buttonTextColor: string
  accentColor: string
  productNameColor: string
  productNameFontWeight: string
  productNameFontSize: number
  priceModifierColor: string
  priceModifierFontWeight: string
  priceModifierFontSize: number
  productNameFont?: string
  priceModifierFont?: string
  thumbSize: number
  thumbBorderRadius: number
  bgColor: string
  paddingY: number
  paddingX: number
  fontFamily: string
  descriptionFont?: string
  descriptionTitleFont?: string
  buttonFont?: string
  /** Gallery layout selector */
  galleryLayout?: 'layout1' | 'layout2' | 'layout3'
  /** Layout 1 — vertical thumb strip left + main image right */
  l1ThumbCount?: number
  l1ThumbSize?: number
  l1ThumbBorderRadius?: number
  l1BgColor?: string
  l1AccentColor?: string
  l1ButtonBgColor?: string
  l1ButtonTextColor?: string
  l1ProductNameColor?: string
  l1ProductNameFontWeight?: string
  l1ProductNameFontSize?: number
  l1ProductNameFont?: string
  l1PriceModifierColor?: string
  l1PriceModifierFontWeight?: string
  l1PriceModifierFontSize?: number
  l1PriceModifierFont?: string
  l1PaddingY?: number
  l1PaddingX?: number
  /** Layout 2 — main image top + horizontal thumb row below */
  l2ThumbCount?: number
  l2ThumbSize?: number
  l2ThumbBorderRadius?: number
  l2BgColor?: string
  l2AccentColor?: string
  l2ButtonBgColor?: string
  l2ButtonTextColor?: string
  l2ProductNameColor?: string
  l2ProductNameFontWeight?: string
  l2ProductNameFontSize?: number
  l2ProductNameFont?: string
  l2PriceModifierColor?: string
  l2PriceModifierFontWeight?: string
  l2PriceModifierFontSize?: number
  l2PriceModifierFont?: string
  l2PaddingY?: number
  l2PaddingX?: number
  /** Layout 3 — vertical thumb strip with scroll arrows + carousel with dots + auto-slide */
  l3ThumbCount?: number
  l3ThumbSize?: number
  l3ThumbBorderRadius?: number
  l3AutoSlideSeconds?: number
  l3BgColor?: string
  l3AccentColor?: string
  l3ButtonBgColor?: string
  l3ButtonTextColor?: string
  l3ProductNameColor?: string
  l3ProductNameFontWeight?: string
  l3ProductNameFontSize?: number
  l3ProductNameFont?: string
  l3PriceModifierColor?: string
  l3PriceModifierFontWeight?: string
  l3PriceModifierFontSize?: number
  l3PriceModifierFont?: string
  l3PaddingY?: number
  l3PaddingX?: number
}

export const ru1ProductDetailDefaults: Ru1ProductDetailData = {
  productIds: '',
  sizes: [
    { label: 'XS', priceModifier: '' },
    { label: 'S', priceModifier: '' },
    { label: 'M', priceModifier: '' },
    { label: 'L', priceModifier: '' },
    { label: 'XL', priceModifier: '' },
    { label: '2XL', priceModifier: '+$5.16' },
    { label: '3XL', priceModifier: '+$7.68' },
  ],
  currency: '$',
  addToCartLabel: 'Add to cart',
  unitPriceBadge: '1+',
  unitPriceNote: '* some sizes may vary',
  descriptionTitle: 'Description',
  description: '',
  descriptionColor: '#374151',
  // Legacy fallback fields
  buttonBgColor: '#1e3a5f',
  buttonTextColor: '#ffffff',
  accentColor: '#1a56db',
  productNameColor: '#111827',
  productNameFontWeight: '700',
  productNameFontSize: 22,
  priceModifierColor: '#6b7280',
  priceModifierFontWeight: '400',
  priceModifierFontSize: 10,
  productNameFont: '',
  priceModifierFont: '',
  thumbSize: 64,
  thumbBorderRadius: 4,
  bgColor: '#ffffff',
  paddingY: 48,
  paddingX: 16,
  fontFamily: '',
  descriptionFont: '',
  descriptionTitleFont: '',
  buttonFont: '',
  // Gallery layout
  galleryLayout: 'layout1',
  // Layout 1 defaults
  l1ThumbCount: 1,
  l1ThumbSize: 64,
  l1ThumbBorderRadius: 4,
  l1BgColor: '#ffffff',
  l1AccentColor: '#1a56db',
  l1ButtonBgColor: '#1e3a5f',
  l1ButtonTextColor: '#ffffff',
  l1ProductNameColor: '#111827',
  l1ProductNameFontWeight: '700',
  l1ProductNameFontSize: 22,
  l1ProductNameFont: '',
  l1PriceModifierColor: '#6b7280',
  l1PriceModifierFontWeight: '400',
  l1PriceModifierFontSize: 10,
  l1PriceModifierFont: '',
  l1PaddingY: 48,
  l1PaddingX: 16,
  // Layout 2 defaults
  l2ThumbCount: 2,
  l2ThumbSize: 64,
  l2ThumbBorderRadius: 4,
  l2BgColor: '#ffffff',
  l2AccentColor: '#1a56db',
  l2ButtonBgColor: '#1e3a5f',
  l2ButtonTextColor: '#ffffff',
  l2ProductNameColor: '#111827',
  l2ProductNameFontWeight: '700',
  l2ProductNameFontSize: 22,
  l2ProductNameFont: '',
  l2PriceModifierColor: '#6b7280',
  l2PriceModifierFontWeight: '400',
  l2PriceModifierFontSize: 10,
  l2PriceModifierFont: '',
  l2PaddingY: 48,
  l2PaddingX: 16,
  // Layout 3 defaults
  l3ThumbCount: 3,
  l3ThumbSize: 64,
  l3ThumbBorderRadius: 4,
  l3AutoSlideSeconds: 3,
  l3BgColor: '#ffffff',
  l3AccentColor: '#1a56db',
  l3ButtonBgColor: '#1e3a5f',
  l3ButtonTextColor: '#ffffff',
  l3ProductNameColor: '#111827',
  l3ProductNameFontWeight: '700',
  l3ProductNameFontSize: 22,
  l3ProductNameFont: '',
  l3PriceModifierColor: '#6b7280',
  l3PriceModifierFontWeight: '400',
  l3PriceModifierFontSize: 10,
  l3PriceModifierFont: '',
  l3PaddingY: 48,
  l3PaddingX: 16,
}

const _l1 = (d: Record<string, any>) => !d.galleryLayout || d.galleryLayout === 'layout1'
const _l2 = (d: Record<string, any>) => d.galleryLayout === 'layout2'
const _l3 = (d: Record<string, any>) => d.galleryLayout === 'layout3'

export const ru1ProductDetailFields: FieldConfig[] = [
  { key: '_h_font', label: 'Font', type: 'header' },
  fontField('fontFamily', 'Font Family'),

  // ── Gallery layout selector (always visible) ───────────────────────────────
  { key: 'galleryLayout', label: 'Gallery Layout', type: 'select', options: ['layout1', 'layout2', 'layout3'] },

  // ── Shared fields (all layouts) ────────────────────────────────────────────
  { key: 'currency', label: 'Currency Symbol', type: 'text', placeholder: '$' },
  { key: 'addToCartLabel', label: 'Add to Cart Label', type: 'text', placeholder: 'Add to cart' },
  { key: 'unitPriceBadge', label: 'Unit Price Badge', type: 'text', placeholder: '1+' },
  { key: 'unitPriceNote', label: 'Price Note', type: 'text', placeholder: '* some sizes may vary' },
  { key: 'descriptionTitle', label: 'Description Section Title', type: 'text', placeholder: 'Description' },
  fontField('descriptionTitleFont', 'Description Title Font'),
  { key: 'description', label: 'Description (one bullet per line)', type: 'textarea', placeholder: 'Enter each bullet point on a new line...', plainTextarea: true },
  { key: 'descriptionColor', label: 'Description Text Color', type: 'color' },
  fontField('descriptionFont', 'Description Font'),
  fontField('buttonFont', 'Add to Cart Button Font'),
  { key: 'sizes', label: 'Sizes (applies to all products)', type: 'list', listFields: [
    { key: 'label', label: 'Size Label', type: 'text', placeholder: 'XL' },
    { key: 'priceModifier', label: 'Price Modifier', type: 'text', placeholder: '+$5.16' },
  ]},

  // ── Layout 1 fields ────────────────────────────────────────────────────────
  { key: '_h_l1_gallery', label: 'Layout 1 — Gallery', type: 'header', visibleIf: _l1 },
  { key: 'l1ThumbCount', label: 'Thumbnails', type: 'select', options: ['1', '2', '3', '4', '5'], visibleIf: _l1 },
  { key: 'l1ThumbSize', label: 'Thumbnail Size', type: 'number', unit: 'px', step: 4, visibleIf: _l1 },
  { key: 'l1ThumbBorderRadius', label: 'Thumbnail Radius', type: 'number', unit: 'px', step: 2, visibleIf: _l1 },
  { key: '_h_l1_colors', label: 'Layout 1 — Colors', type: 'header', visibleIf: _l1 },
  { key: 'l1BgColor', label: 'Background Color', type: 'color', visibleIf: _l1 },
  { key: 'l1AccentColor', label: 'Accent Color', type: 'color', visibleIf: _l1 },
  { key: 'l1ButtonBgColor', label: 'Button Color', type: 'color', visibleIf: _l1 },
  { key: 'l1ButtonTextColor', label: 'Button Text Color', type: 'color', visibleIf: _l1 },
  { key: 'l1ProductNameColor', label: 'Product Name Color', type: 'color', visibleIf: _l1 },
  { key: 'l1ProductNameFontWeight', label: 'Product Name Weight', type: 'select', options: ['400', '500', '600', '700', '800'], visibleIf: _l1 },
  { key: 'l1ProductNameFontSize', label: 'Product Name Size', type: 'number', unit: 'px', step: 1, visibleIf: _l1 },
  { ...fontField('l1ProductNameFont', 'Product Name Font'), visibleIf: _l1 },
  { key: 'l1PriceModifierColor', label: 'Price Modifier Color', type: 'color', visibleIf: _l1 },
  { key: 'l1PriceModifierFontWeight', label: 'Price Modifier Weight', type: 'select', options: ['400', '500', '600', '700'], visibleIf: _l1 },
  { key: 'l1PriceModifierFontSize', label: 'Price Modifier Size', type: 'number', unit: 'px', step: 1, visibleIf: _l1 },
  { ...fontField('l1PriceModifierFont', 'Price Modifier Font'), visibleIf: _l1 },
  { key: '_h_l1_spacing', label: 'Layout 1 — Spacing', type: 'header', visibleIf: _l1 },
  { key: 'l1PaddingY', label: 'Vertical Padding', type: 'number', unit: 'px', step: 4, visibleIf: _l1 },
  { key: 'l1PaddingX', label: 'Horizontal Padding', type: 'number', unit: 'px', step: 4, visibleIf: _l1 },

  // ── Layout 2 fields ────────────────────────────────────────────────────────
  { key: '_h_l2_gallery', label: 'Layout 2 — Gallery', type: 'header', visibleIf: _l2 },
  { key: 'l2ThumbCount', label: 'Thumbnails', type: 'select', options: ['2', '3', '4', '5'], visibleIf: _l2 },
  { key: 'l2ThumbSize', label: 'Thumbnail Size', type: 'number', unit: 'px', step: 4, visibleIf: _l2 },
  { key: 'l2ThumbBorderRadius', label: 'Thumbnail Radius', type: 'number', unit: 'px', step: 2, visibleIf: _l2 },
  { key: '_h_l2_colors', label: 'Layout 2 — Colors', type: 'header', visibleIf: _l2 },
  { key: 'l2BgColor', label: 'Background Color', type: 'color', visibleIf: _l2 },
  { key: 'l2AccentColor', label: 'Accent Color', type: 'color', visibleIf: _l2 },
  { key: 'l2ButtonBgColor', label: 'Button Color', type: 'color', visibleIf: _l2 },
  { key: 'l2ButtonTextColor', label: 'Button Text Color', type: 'color', visibleIf: _l2 },
  { key: 'l2ProductNameColor', label: 'Product Name Color', type: 'color', visibleIf: _l2 },
  { key: 'l2ProductNameFontWeight', label: 'Product Name Weight', type: 'select', options: ['400', '500', '600', '700', '800'], visibleIf: _l2 },
  { key: 'l2ProductNameFontSize', label: 'Product Name Size', type: 'number', unit: 'px', step: 1, visibleIf: _l2 },
  { ...fontField('l2ProductNameFont', 'Product Name Font'), visibleIf: _l2 },
  { key: 'l2PriceModifierColor', label: 'Price Modifier Color', type: 'color', visibleIf: _l2 },
  { key: 'l2PriceModifierFontWeight', label: 'Price Modifier Weight', type: 'select', options: ['400', '500', '600', '700'], visibleIf: _l2 },
  { key: 'l2PriceModifierFontSize', label: 'Price Modifier Size', type: 'number', unit: 'px', step: 1, visibleIf: _l2 },
  { ...fontField('l2PriceModifierFont', 'Price Modifier Font'), visibleIf: _l2 },
  { key: '_h_l2_spacing', label: 'Layout 2 — Spacing', type: 'header', visibleIf: _l2 },
  { key: 'l2PaddingY', label: 'Vertical Padding', type: 'number', unit: 'px', step: 4, visibleIf: _l2 },
  { key: 'l2PaddingX', label: 'Horizontal Padding', type: 'number', unit: 'px', step: 4, visibleIf: _l2 },

  // ── Layout 3 fields ────────────────────────────────────────────────────────
  { key: '_h_l3_gallery', label: 'Layout 3 — Gallery', type: 'header', visibleIf: _l3 },
  { key: 'l3ThumbCount', label: 'Thumbnails', type: 'select', options: ['3', '4', '5', '6', '7'], visibleIf: _l3 },
  { key: 'l3ThumbSize', label: 'Thumbnail Size', type: 'number', unit: 'px', step: 4, visibleIf: _l3 },
  { key: 'l3ThumbBorderRadius', label: 'Thumbnail Radius', type: 'number', unit: 'px', step: 2, visibleIf: _l3 },
  { key: 'l3AutoSlideSeconds', label: 'Auto-slide (seconds)', type: 'number', unit: 's', step: 1, visibleIf: _l3 },
  { key: '_h_l3_colors', label: 'Layout 3 — Colors', type: 'header', visibleIf: _l3 },
  { key: 'l3BgColor', label: 'Background Color', type: 'color', visibleIf: _l3 },
  { key: 'l3AccentColor', label: 'Accent Color', type: 'color', visibleIf: _l3 },
  { key: 'l3ButtonBgColor', label: 'Button Color', type: 'color', visibleIf: _l3 },
  { key: 'l3ButtonTextColor', label: 'Button Text Color', type: 'color', visibleIf: _l3 },
  { key: 'l3ProductNameColor', label: 'Product Name Color', type: 'color', visibleIf: _l3 },
  { key: 'l3ProductNameFontWeight', label: 'Product Name Weight', type: 'select', options: ['400', '500', '600', '700', '800'], visibleIf: _l3 },
  { key: 'l3ProductNameFontSize', label: 'Product Name Size', type: 'number', unit: 'px', step: 1, visibleIf: _l3 },
  { ...fontField('l3ProductNameFont', 'Product Name Font'), visibleIf: _l3 },
  { key: 'l3PriceModifierColor', label: 'Price Modifier Color', type: 'color', visibleIf: _l3 },
  { key: 'l3PriceModifierFontWeight', label: 'Price Modifier Weight', type: 'select', options: ['400', '500', '600', '700'], visibleIf: _l3 },
  { key: 'l3PriceModifierFontSize', label: 'Price Modifier Size', type: 'number', unit: 'px', step: 1, visibleIf: _l3 },
  { ...fontField('l3PriceModifierFont', 'Price Modifier Font'), visibleIf: _l3 },
  { key: '_h_l3_spacing', label: 'Layout 3 — Spacing', type: 'header', visibleIf: _l3 },
  { key: 'l3PaddingY', label: 'Vertical Padding', type: 'number', unit: 'px', step: 4, visibleIf: _l3 },
  { key: 'l3PaddingX', label: 'Horizontal Padding', type: 'number', unit: 'px', step: 4, visibleIf: _l3 },
]

// ─── Ru2-Product Detail ───────────────────────────────────────────────────────


export interface Ru2ProductDetailDetail {
  name: string
  items: string
}

export interface Ru2ProductDetailData {
  productIds: string
  /** Builder-only runtime fields — used for preview, stripped from saved HTML */
  mainImageSrc?: string
  thumbImageSrcs?: string[]
  _productName?: string
  _productPriceNum?: number
  _productColors?: { htmlColor: string; name: string }[]
  bgColor: string
  accentColor: string
  buttonBgColor: string
  buttonTextColor: string
  buttonBorderRadius: number
  addToCartLabel: string
  productNameColor: string
  productNameFontWeight: string
  productNameFontSize: number
  priceColor: string
  priceFontWeight: string
  priceFontSize: number
  currency: string
  thumbBorderRadius: number
  productDetails: Ru2ProductDetailDetail[]
  showRelatedProducts: boolean
  relatedTitle: string
  relatedProducts: { id: number; imageUrl: string; name: string; price: string; colors?: { htmlColor: string; name: string }[] }[]
  relatedColumns: number
  relatedRows: number
  relatedCardBg: string
  relatedCardTextColor: string
  relatedCardFontSize: number
  relatedCardBorderRadius: number
  relatedCardShadow: string
  relatedCardLayout: string
  relatedCardMargin: number
  relatedCardPadding: number
  relatedCardFontWeight: string
  relatedCardTextAlign: string
  relatedCardSubtitle: string
  relatedCardSubtitleEnabled: boolean
  relatedButtonBgColor: string
  relatedButtonTextColor: string
  relatedButtonBorderRadius: number
  relatedAddToCartLabel: string
  paddingY: number
  paddingX: number
  fontFamily: string
  productNameFont: string
  priceFont: string
  buttonFont: string
  descriptionFont: string
  accordionTitleFont: string
  relatedTitleFont: string
  relatedCardFont: string
  relatedButtonFont: string
}

export const ru2ProductDetailDefaults: Ru2ProductDetailData = {
  productIds: '',
  bgColor: '#ffffff',
  accentColor: '#4f46e5',
  buttonBgColor: '#4f46e5',
  buttonTextColor: '#ffffff',
  buttonBorderRadius: 8,
  addToCartLabel: 'Add to bag',
  productNameColor: '#111827',
  productNameFontWeight: '700',
  productNameFontSize: 30,
  priceColor: '#111827',
  priceFontWeight: '400',
  priceFontSize: 30,
  currency: '$',
  thumbBorderRadius: 6,
  productDetails: [
    { name: 'Features', items: 'Multiple strap configurations\nSpacious interior with top zip\nLeather handle and tabs\nInterior dividers\nStainless strap loops\nDouble stitched construction\nWater-resistant' },
    { name: 'Care', items: 'Spot clean only\nDo not submerge in water\nAir dry flat' },
    { name: 'Shipping', items: 'Free standard shipping on orders over $100\nExpress delivery available at checkout\nFree returns within 30 days' },
    { name: 'Returns', items: 'Items must be in original condition\nFree return label included\nRefund processed in 5–7 business days' },
  ],
  showRelatedProducts: true,
  relatedTitle: 'Customers also bought',
  relatedProducts: [],
  relatedColumns: 4,
  relatedRows: 1,
  relatedCardBg: '#ffffff',
  relatedCardTextColor: '#111827',
  relatedCardFontSize: 14,
  relatedCardBorderRadius: 8,
  relatedCardShadow: 'none',
  relatedCardLayout: 'default',
  relatedCardMargin: 0,
  relatedCardPadding: 0,
  relatedCardFontWeight: '400',
  relatedCardTextAlign: 'left',
  relatedCardSubtitle: '',
  relatedCardSubtitleEnabled: true,
  relatedButtonBgColor: '#111827',
  relatedButtonTextColor: '#ffffff',
  relatedButtonBorderRadius: 8,
  relatedAddToCartLabel: 'Add to bag',
  paddingY: 48,
  paddingX: 16,
  fontFamily: '',
  productNameFont: '',
  priceFont: '',
  buttonFont: '',
  descriptionFont: '',
  accordionTitleFont: '',
  relatedTitleFont: '',
  relatedCardFont: '',
  relatedButtonFont: '',
}

export const ru2ProductDetailFields: FieldConfig[] = [
  { key: '_h_font', label: 'Font', type: 'header' },
  fontField('fontFamily', 'Font Family'),

  { key: '_h_appearance', label: 'Appearance', type: 'header' },
  { key: 'bgColor',             label: 'Background Color',      type: 'color' },
  { key: 'accentColor',         label: 'Accent Color',          type: 'color' },

  { key: '_h_btn', label: 'Button', type: 'header' },
  { key: 'buttonBgColor',       label: 'Button Color',          type: 'color' },
  { key: 'buttonTextColor',     label: 'Button Text Color',     type: 'color' },
  { key: 'buttonBorderRadius',  label: 'Button Radius',         type: 'number', unit: 'px', step: 2 },
  { key: 'addToCartLabel',      label: 'Add to Cart Label',     type: 'text',  placeholder: 'Add to bag' },
  fontField('buttonFont', 'Button Font'),

  { key: '_h_name', label: 'Product Name', type: 'header' },
  { key: 'productNameColor',       label: 'Name Color',  type: 'color' },
  { key: 'productNameFontWeight',  label: 'Name Weight', type: 'select', options: ['400', '500', '600', '700', '800'] },
  { key: 'productNameFontSize',    label: 'Name Size',   type: 'number', unit: 'px', step: 1 },
  fontField('productNameFont', 'Name Font'),

  { key: '_h_price', label: 'Price', type: 'header' },
  { key: 'priceColor',       label: 'Price Color',  type: 'color' },
  { key: 'priceFontWeight',  label: 'Price Weight', type: 'select', options: ['400', '500', '600', '700', '800'] },
  { key: 'priceFontSize',    label: 'Price Size',   type: 'number', unit: 'px', step: 1 },
  fontField('priceFont', 'Price Font'),
  { key: 'currency',         label: 'Currency Symbol', type: 'text', placeholder: '$' },

  { key: '_h_thumb', label: 'Thumbnails', type: 'header' },
  { key: 'thumbBorderRadius', label: 'Thumbnail Radius', type: 'number', unit: 'px', step: 2 },

  { key: '_h_details', label: 'Details Accordion', type: 'header' },
  fontField('descriptionFont', 'Description Font'),
  fontField('accordionTitleFont', 'Accordion Title Font'),
  {
    key: 'productDetails', label: 'Detail Sections', type: 'list',
    listFields: [
      { key: 'name',  label: 'Section Name',          type: 'text',     placeholder: 'e.g. Features' },
      { key: 'items', label: 'Items (one per line)',   type: 'textarea', placeholder: 'Multiple strap configurations\nSpacious interior', plainTextarea: true },
    ],
  },

  { key: '_h_related', label: 'Related Products', type: 'header' },
  { key: 'showRelatedProducts', label: 'Show Related Products', type: 'toggle' },
  { key: 'relatedTitle',        label: 'Section Title',         type: 'text', placeholder: 'Customers also bought' },
  fontField('relatedTitleFont', 'Section Title Font'),
  { key: 'relatedColumns',      label: 'Columns',               type: 'number', step: 1 },
  { key: 'relatedRows',         label: 'Rows',                  type: 'number', step: 1 },
  fontField('relatedCardFont', 'Related Card Font'),
  fontField('relatedButtonFont', 'Related Card Button Font'),

  { key: '_h_layout', label: 'Layout', type: 'header' },
  { key: 'paddingY', label: 'Vertical Padding',   type: 'number', unit: 'px', step: 4 },
  { key: 'paddingX', label: 'Horizontal Padding', type: 'number', unit: 'px', step: 4 },
]

export function renderRu2ProductDetail(data: Ru2ProductDetailData): string {
  const { mainImageSrc: _m, thumbImageSrcs: _t, _productName, _productPriceNum, _productColors, ...persistable } = data

  const curr = data.currency || '$'
  const tRadius = data.thumbBorderRadius ?? 6
  const accent  = data.accentColor || '#4f46e5'

  const skeletonImg = `<div style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;background:#f3f4f6;">
    <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#d1d5db" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round">
      <rect x="3" y="7" width="18" height="14" rx="2"/><circle cx="12" cy="14" r="3"/>
      <path d="M8 7V5a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2"/>
    </svg>
  </div>`

  const mainImgHtml = _m
    ? `<img src="${_m}" style="width:100%;height:100%;object-fit:contain;display:block;" />`
    : skeletonImg
  const mainBg = _m ? '#ffffff' : '#f3f4f6'

  // 4 placeholder thumbnails (row below main image)
  const thumbsHtml = Array(4).fill(0).map((_, i) => {
    const src = _t?.[i]
    return `<div data-rb-pd2-thumb="${i}" style="aspect-ratio:1/1;border:2px solid ${i === 0 ? accent : '#e5e7eb'};border-radius:${tRadius}px;overflow:hidden;cursor:pointer;box-sizing:border-box;background:${src ? '#ffffff' : '#f3f4f6'};transition:border-color .15s;">
      ${src ? `<img src="${src}" style="width:100%;height:100%;object-fit:contain;display:block;" />` : skeletonImg}
    </div>`
  }).join('')

  const nameHtml = _productName
    ? _productName
    : '<span style="display:inline-block;height:28px;width:65%;background:#f3f4f6;border-radius:4px;"></span>'

  const priceHtml = _productPriceNum != null
    ? `${curr}${_productPriceNum.toFixed(0)}`
    : '<span style="display:inline-block;height:28px;width:25%;background:#f3f4f6;border-radius:4px;"></span>'

  const colorsHtml = (_productColors && _productColors.length)
    ? _productColors.map((c, i) =>
        `<div style="width:32px;height:32px;border-radius:50%;background:${c.htmlColor};border:2px solid ${i === 0 ? accent : 'transparent'};outline:2px solid ${i === 0 ? accent : '#e5e7eb'};outline-offset:2px;cursor:pointer;transition:outline-color .15s;" title="${c.name}"></div>`
      ).join('')
    : '<div style="height:32px;width:100px;background:#f3f4f6;border-radius:16px;"></div>'

  // Accordion — first section open, rest closed
  const accordionHtml = (data.productDetails || []).map((detail, i) => {
    const isFirst = i === 0
    const lines = (detail.items || '').split('\n').map(s => s.trim()).filter(Boolean)
    const listHtml = lines.map(line =>
      `<li style="display:flex;align-items:baseline;gap:10px;padding:5px 0;font-size:14px;color:#374151;line-height:1.6;${fontCss(data.descriptionFont, data.fontFamily)}">
        <span style="width:6px;height:6px;border-radius:50%;background:${accent};flex-shrink:0;margin-top:7px;display:inline-block;"></span>
        ${line}
      </li>`
    ).join('')

    return `<div style="border-bottom:1px solid #e5e7eb;">
      <button data-rb-pd2-acc-btn style="width:100%;display:flex;justify-content:space-between;align-items:center;padding:20px 0;background:none;border:none;cursor:pointer;" data-open="${isFirst ? '1' : '0'}">
        <span style="font-size:16px;font-weight:600;color:${isFirst ? accent : '#111827'};${fontCss(data.accordionTitleFont, data.fontFamily)}">${detail.name}</span>
        <span style="font-size:22px;font-weight:300;color:${isFirst ? accent : '#9ca3af'};line-height:1;user-select:none;">${isFirst ? '−' : '+'}</span>
      </button>
      <div data-rb-pd2-acc-panel style="display:${isFirst ? 'block' : 'none'};padding-bottom:20px;">
        <ul style="list-style:none;margin:0;padding:0;">${listHtml}</ul>
      </div>
    </div>`
  }).join('')

  const relCols = Math.max(1, data.relatedColumns ?? 4)
  const relRows = Math.max(1, data.relatedRows ?? 1)
  const relCount = relCols * relRows
  const relCardRadius = data.relatedCardBorderRadius ?? 8
  const relBtnRadius = data.relatedButtonBorderRadius ?? 8
  const relCardBg = data.relatedCardBg || '#ffffff'
  const relBtnBg = data.relatedButtonBgColor || '#111827'
  const relBtnColor = data.relatedButtonTextColor || '#ffffff'
  const shadowPresets: Record<string, string> = {
    'none':       '0 0 #0000',
    'shadow-sm':  '0 1px 3px 0 rgb(0 0 0 / 0.1)',
    'shadow-md':  '0 4px 6px -1px rgb(0 0 0 / 0.1)',
    'shadow-lg':  '0 10px 15px -3px rgb(0 0 0 / 0.1)',
    'shadow-xl':  '0 20px 25px -5px rgb(0 0 0 / 0.1)',
  }
  const relShadow = shadowPresets[data.relatedCardShadow ?? 'none'] ?? '0 0 #0000'

  const hasRelatedProducts = Array.isArray(data.relatedProducts) && data.relatedProducts.length > 0
  const actualRelCols = hasRelatedProducts ? Math.min(relCols, data.relatedProducts.length) : relCols
  const relGridStyle = `display:grid;grid-template-columns:repeat(${actualRelCols},minmax(0,1fr));gap:24px;${actualRelCols < relCols ? 'justify-content:center;max-width:' + (actualRelCols * 300) + 'px;margin:0 auto;' : ''}`

  const relFontSize = data.relatedCardFontSize ?? 14
  const relFontWeight = data.relatedCardFontWeight || '400'
  const relLayout = data.relatedCardLayout || 'default'
  const relTextAlign = data.relatedCardTextAlign || (relLayout === 'centered' ? 'center' : 'left')
  const relCardPad = data.relatedCardPadding > 0 ? data.relatedCardPadding : 12
  const relCardMar = data.relatedCardMargin ?? 0
  const relSubtitle = (data.relatedCardSubtitleEnabled !== false && data.relatedCardSubtitle)
    ? data.relatedCardSubtitle : ''
  const relTextColor = data.relatedCardTextColor ?? '#111827'

  const relCardItem = (p: { id: number; imageUrl: string; name: string; price: string; colors?: { htmlColor: string; name: string }[] }) => {
    const swatchesHtml = Array.isArray(p.colors) && p.colors.length
      ? `<div style="display:flex;flex-wrap:wrap;gap:4px;padding:4px 0;justify-content:${relLayout === 'centered' ? 'center' : 'flex-start'};">${
          p.colors.slice(0, 12).map(c =>
            `<span title="${c.name}" style="display:inline-block;width:12px;height:12px;border-radius:50%;background:${c.htmlColor};border:1px solid rgba(0,0,0,0.15);flex-shrink:0;"></span>`
          ).join('')
        }</div>`
      : ''
    const subtitleHtml = relSubtitle
      ? `<div style="font-size:11px;color:#6b7280;margin-bottom:6px;text-align:${relTextAlign};">${relSubtitle}</div>`
      : ''
    const btnHtml = `<button style="width:100%;padding:10px;background:${relBtnBg};color:${relBtnColor};border:none;border-radius:${relBtnRadius}px;font-size:${relFontSize}px;font-weight:500;cursor:pointer;margin-top:auto;${fontCss(data.relatedButtonFont, data.fontFamily)}">${data.relatedAddToCartLabel || 'Add to bag'}</button>`
    const imgBox = `<div style="aspect-ratio:1/1;background:${p.imageUrl ? '#ffffff' : '#f3f4f6'};display:flex;align-items:center;justify-content:center;">
      ${p.imageUrl ? `<img src="${p.imageUrl}" style="width:100%;height:100%;object-fit:contain;display:block;" />` : skeletonImg}
    </div>`
    const cardWrap = (inner: string) =>
      `<div style="background:${relCardBg};border-radius:${relCardRadius}px;overflow:hidden;box-shadow:${relShadow};margin:${relCardMar}px;display:flex;flex-direction:column;">${imgBox}${inner}</div>`

    if (relLayout === 'inline') {
      return cardWrap(`<div style="padding:${relCardPad}px;display:flex;flex-direction:column;flex:1;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:4px;">
          <span style="font-size:${relFontSize}px;font-weight:${relFontWeight};color:${relTextColor};white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0;${fontCss(data.relatedCardFont, data.fontFamily)}">${p.name}</span>
          <span style="font-size:${relFontSize}px;font-weight:${relFontWeight};color:${accent};white-space:nowrap;flex-shrink:0;${fontCss(data.relatedCardFont, data.fontFamily)}">${p.price}</span>
        </div>${swatchesHtml}${subtitleHtml}${btnHtml}</div>`)
    }
    return cardWrap(`<div style="padding:${relCardPad}px;text-align:${relTextAlign};display:flex;flex-direction:column;flex:1;">
      <div style="font-size:${relFontSize}px;font-weight:${relFontWeight};color:${relTextColor};margin-bottom:4px;${relLayout !== 'centered' ? 'white-space:nowrap;overflow:hidden;text-overflow:ellipsis;' : ''}${fontCss(data.relatedCardFont, data.fontFamily)}">${p.name}</div>
      <div style="font-size:${relFontSize}px;font-weight:${relFontWeight};color:${accent};margin-bottom:6px;${fontCss(data.relatedCardFont, data.fontFamily)}">${p.price}</div>
      ${swatchesHtml}${subtitleHtml}${btnHtml}</div>`)
  }

  const relatedCardsHtml = hasRelatedProducts
    ? data.relatedProducts.map(relCardItem).join('')
    : Array(relCount).fill(0).map(() =>
        `<div style="background:${relCardBg};border-radius:${relCardRadius}px;overflow:hidden;box-shadow:${relShadow};margin:${relCardMar}px;">
          <div style="aspect-ratio:1/1;background:#f3f4f6;">${skeletonImg}</div>
          <div style="padding:${relCardPad}px;">
            <div style="height:14px;background:#f3f4f6;border-radius:4px;width:68%;margin-bottom:6px;"></div>
            <div style="height:13px;background:#f3f4f6;border-radius:4px;width:48%;margin-bottom:12px;"></div>
            <button style="width:100%;padding:10px;background:${relBtnBg};color:${relBtnColor};border:none;border-radius:${relBtnRadius}px;font-size:${relFontSize}px;font-weight:500;cursor:pointer;">${data.relatedAddToCartLabel || 'Add to bag'}</button>
          </div>
        </div>`
      ).join('')

  const relatedSection = data.showRelatedProducts !== false
    ? `<div style="border-top:1px solid #e5e7eb;padding-top:64px;margin-top:64px;">
        <h2 style="font-size:20px;font-weight:700;color:#111827;margin:0 0 32px;${fontCss(data.relatedTitleFont, data.fontFamily)}">${data.relatedTitle || 'Customers also bought'}</h2>
        <div data-ru2pd-related="true" style="${relGridStyle}">${relatedCardsHtml}</div>
      </div>`
    : ''

  return `<section data-component-title="Ru2-Product Detail" data-component-props="${encodeURIComponent(JSON.stringify(persistable))}" style="background:${data.bgColor};padding:${data.paddingY ?? 48}px ${data.paddingX ?? 16}px;${fontCss(undefined, data.fontFamily)}">
<style>
  @media(max-width:860px){[data-ru2pd-grid]{grid-template-columns:1fr!important;gap:2.5rem!important;}}
  @media(max-width:640px){[data-ru2pd-related]{grid-template-columns:repeat(2,minmax(0,1fr))!important;}}
</style>
  <div style="max-width:80rem;margin:0 auto;">
    <div
      data-rubikx-component="ProductDetail2"
      data-on-mount="loadProductDetail2"
      data-product-ids="${data.productIds ?? ''}"
      data-accent-color="${accent}"
      data-button-bg="${data.buttonBgColor}"
      data-button-color="${data.buttonTextColor}"
      data-button-radius="${data.buttonBorderRadius ?? 8}"
      data-currency="${curr}"
      data-add-to-cart-label="${data.addToCartLabel}"
      data-related-title="${data.relatedTitle || 'Customers also bought'}"
      data-related-add-to-cart-label="${data.relatedAddToCartLabel || 'Add to bag'}"
      data-show-related="${data.showRelatedProducts !== false ? 'true' : 'false'}"
      data-product-name-color="${data.productNameColor ?? '#111827'}"
      data-product-name-weight="${data.productNameFontWeight ?? '700'}"
      data-product-name-size="${data.productNameFontSize ?? 30}"
      data-price-color="${data.priceColor ?? '#111827'}"
      data-price-weight="${data.priceFontWeight ?? '400'}"
      data-price-size="${data.priceFontSize ?? 30}"
      data-thumb-radius="${tRadius}"
    >
      <div data-ru2pd-grid="true" style="display:grid;grid-template-columns:1fr 1fr;gap:4rem;align-items:flex-start;">

        <!-- Left: image gallery -->
        <div>
          <div data-rb-pd2-main style="aspect-ratio:1/1;border-radius:8px;overflow:hidden;background:${mainBg};">${mainImgHtml}</div>
          <div data-rb-pd2-thumbs style="display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin-top:16px;">${thumbsHtml}</div>
        </div>

        <!-- Right: product info -->
        <div>
          <h1 data-rb-pd2-name style="font-size:${data.productNameFontSize ?? 30}px;font-weight:${data.productNameFontWeight ?? '700'};color:${data.productNameColor ?? '#111827'};margin:0 0 12px;line-height:1.2;${fontCss(data.productNameFont, data.fontFamily)}">${nameHtml}</h1>
          <p data-rb-pd2-price style="font-size:${data.priceFontSize ?? 30}px;font-weight:${data.priceFontWeight ?? '400'};color:${data.priceColor ?? '#111827'};margin:0 0 20px;${fontCss(data.priceFont, data.fontFamily)}">${priceHtml}</p>

          <div data-rb-pd2-desc style="font-size:15px;color:#374151;line-height:1.75;margin-bottom:28px;${fontCss(data.descriptionFont, data.fontFamily)}"></div>

          <div style="margin-bottom:32px;">
            <div style="font-size:14px;font-weight:500;color:#374151;margin-bottom:12px;">Color</div>
            <div data-rb-pd2-colors style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;">${colorsHtml}</div>
          </div>

          <div style="display:flex;align-items:center;gap:12px;margin-bottom:36px;">
            <button style="flex:1;padding:16px 24px;background:${data.buttonBgColor};color:${data.buttonTextColor};border:none;border-radius:${data.buttonBorderRadius ?? 8}px;font-size:16px;font-weight:600;cursor:pointer;${fontCss(data.buttonFont, data.fontFamily)}">${data.addToCartLabel || 'Add to bag'}</button>
            <button style="width:44px;height:44px;border:1px solid #e5e7eb;border-radius:50%;background:none;cursor:pointer;display:flex;align-items:center;justify-content:center;flex-shrink:0;padding:0;">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#9ca3af" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>
            </button>
          </div>

          <div style="border-top:1px solid #e5e7eb;">${accordionHtml}</div>
        </div>
      </div>

      ${relatedSection}
    </div>
  </div>
</section>`
}

function _ru1PdSkeletonImg(): string {
  return `<div style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;background:#f3f4f6;">
    <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#d1d5db" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round">
      <rect x="3" y="7" width="18" height="14" rx="2"/><circle cx="12" cy="14" r="3"/>
      <path d="M8 7V5a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2"/>
    </svg>
  </div>`
}

function _ru1PdThumbs(count: number, tSize: number, tRadius: number, accentColor: string, thumbSrcs?: string[]): string {
  const skeleton = _ru1PdSkeletonImg()
  return Array(count).fill(0).map((_, i) => {
    const src = thumbSrcs?.[i]
    return `<div style="width:${tSize}px;height:${tSize}px;border:2px solid ${i === 0 ? accentColor : '#e5e7eb'};border-radius:${tRadius}px;overflow:hidden;flex-shrink:0;box-sizing:border-box;background:#fff;">${
      src ? `<img src="${src}" style="width:100%;height:100%;object-fit:contain;display:block;" />` : skeleton
    }</div>`
  }).join('')
}

function _ru1PdGalleryL1(data: Ru1ProductDetailData, tSize: number, tRadius: number, accentColor: string, thumbCount: number, imgPlaceholder: string): string {
  const thumbsHtml = _ru1PdThumbs(thumbCount, tSize, tRadius, accentColor, data.thumbImageSrcs)
  return `<div style="display:flex;gap:12px;">
        <div data-rb-pd-thumbs style="display:flex;flex-direction:column;gap:8px;">${thumbsHtml}</div>
        <div data-rb-pd-main-img style="flex:1;border:1px solid #e5e7eb;border-radius:8px;overflow:hidden;aspect-ratio:1/1;background:#fff;">${imgPlaceholder}</div>
      </div>`
}

function _ru1PdGalleryL2(data: Ru1ProductDetailData, tSize: number, tRadius: number, accentColor: string, thumbCount: number, imgPlaceholder: string): string {
  const thumbsHtml = _ru1PdThumbs(thumbCount, tSize, tRadius, accentColor, data.thumbImageSrcs)
  return `<div style="display:flex;flex-direction:column;gap:12px;">
        <div data-rb-pd-main-img style="width:100%;border:1px solid #e5e7eb;border-radius:8px;overflow:hidden;aspect-ratio:1/1;background:#fff;">${imgPlaceholder}</div>
        <div data-rb-pd-thumbs style="display:flex;flex-direction:row;gap:8px;flex-wrap:wrap;">${thumbsHtml}</div>
      </div>`
}

function _ru1PdGalleryL3(data: Ru1ProductDetailData, tSize: number, tRadius: number, accentColor: string, thumbCount: number, imgPlaceholder: string): string {
  const thumbsHtml = _ru1PdThumbs(thumbCount, tSize, tRadius, accentColor, data.thumbImageSrcs)
  const dots = Array(thumbCount).fill(0).map((_, i) =>
    `<span data-rb-pd-dot="${i}" style="display:inline-block;width:8px;height:8px;border-radius:50%;background:${i === 0 ? accentColor : '#d1d5db'};cursor:pointer;transition:background 0.2s;"></span>`
  ).join('')
  const arrowBtn = (dir: string, label: string) =>
    `<button data-rb-pd-thumb-${dir} style="background:none;border:1px solid #e5e7eb;border-radius:4px;width:${tSize}px;height:24px;cursor:pointer;display:flex;align-items:center;justify-content:center;flex-shrink:0;color:#6b7280;font-size:12px;">${label}</button>`
  return `<div style="display:flex;gap:12px;align-items:stretch;">
        <div style="display:flex;flex-direction:column;align-items:center;gap:4px;">
          ${arrowBtn('prev', '▲')}
          <div data-rb-pd-thumbs style="display:flex;flex-direction:column;gap:8px;overflow:hidden;">${thumbsHtml}</div>
          ${arrowBtn('next', '▼')}
        </div>
        <div style="flex:1;display:flex;flex-direction:column;gap:8px;">
          <div style="position:relative;">
            <button data-rb-pd-prev style="position:absolute;left:8px;top:50%;transform:translateY(-50%);z-index:2;background:rgba(255,255,255,0.9);border:1px solid #e5e7eb;border-radius:50%;width:32px;height:32px;cursor:pointer;display:flex;align-items:center;justify-content:center;font-size:14px;color:#374151;">&#8249;</button>
            <div data-rb-pd-main-img style="width:100%;border:1px solid #e5e7eb;border-radius:8px;overflow:hidden;aspect-ratio:1/1;background:#fff;">${imgPlaceholder}</div>
            <button data-rb-pd-next style="position:absolute;right:8px;top:50%;transform:translateY(-50%);z-index:2;background:rgba(255,255,255,0.9);border:1px solid #e5e7eb;border-radius:50%;width:32px;height:32px;cursor:pointer;display:flex;align-items:center;justify-content:center;font-size:14px;color:#374151;">&#8250;</button>
          </div>
          <div data-rb-pd-dots style="display:flex;justify-content:center;gap:6px;padding:4px 0;">${dots}</div>
        </div>
      </div>`
}

export function renderRu1ProductDetail(data: Ru1ProductDetailData): string {
  const layout = data.galleryLayout || 'layout1'
  const curr = data.currency || '$'

  // Resolve active layout settings with fallback to legacy fields
  const accentColor  = layout === 'layout3' ? (data.l3AccentColor  ?? data.accentColor)  : layout === 'layout2' ? (data.l2AccentColor  ?? data.accentColor)  : (data.l1AccentColor  ?? data.accentColor)
  const btnBg        = layout === 'layout3' ? (data.l3ButtonBgColor ?? data.buttonBgColor) : layout === 'layout2' ? (data.l2ButtonBgColor ?? data.buttonBgColor) : (data.l1ButtonBgColor ?? data.buttonBgColor)
  const btnColor     = layout === 'layout3' ? (data.l3ButtonTextColor ?? data.buttonTextColor) : layout === 'layout2' ? (data.l2ButtonTextColor ?? data.buttonTextColor) : (data.l1ButtonTextColor ?? data.buttonTextColor)
  const bgColor      = layout === 'layout3' ? (data.l3BgColor  ?? data.bgColor)  : layout === 'layout2' ? (data.l2BgColor  ?? data.bgColor)  : (data.l1BgColor  ?? data.bgColor)
  const paddingY     = layout === 'layout3' ? (data.l3PaddingY ?? data.paddingY) : layout === 'layout2' ? (data.l2PaddingY ?? data.paddingY) : (data.l1PaddingY ?? data.paddingY)
  const paddingX     = layout === 'layout3' ? (data.l3PaddingX ?? data.paddingX) : layout === 'layout2' ? (data.l2PaddingX ?? data.paddingX) : (data.l1PaddingX ?? data.paddingX)
  const nameColor    = layout === 'layout3' ? (data.l3ProductNameColor ?? data.productNameColor) : layout === 'layout2' ? (data.l2ProductNameColor ?? data.productNameColor) : (data.l1ProductNameColor ?? data.productNameColor)
  const nameWeight   = layout === 'layout3' ? (data.l3ProductNameFontWeight ?? data.productNameFontWeight) : layout === 'layout2' ? (data.l2ProductNameFontWeight ?? data.productNameFontWeight) : (data.l1ProductNameFontWeight ?? data.productNameFontWeight)
  const nameSize     = layout === 'layout3' ? (data.l3ProductNameFontSize ?? data.productNameFontSize) : layout === 'layout2' ? (data.l2ProductNameFontSize ?? data.productNameFontSize) : (data.l1ProductNameFontSize ?? data.productNameFontSize)
  const pmColor      = layout === 'layout3' ? (data.l3PriceModifierColor ?? data.priceModifierColor) : layout === 'layout2' ? (data.l2PriceModifierColor ?? data.priceModifierColor) : (data.l1PriceModifierColor ?? data.priceModifierColor)
  const pmWeight     = layout === 'layout3' ? (data.l3PriceModifierFontWeight ?? data.priceModifierFontWeight) : layout === 'layout2' ? (data.l2PriceModifierFontWeight ?? data.priceModifierFontWeight) : (data.l1PriceModifierFontWeight ?? data.priceModifierFontWeight)
  const pmSize       = layout === 'layout3' ? (data.l3PriceModifierFontSize ?? data.priceModifierFontSize) : layout === 'layout2' ? (data.l2PriceModifierFontSize ?? data.priceModifierFontSize) : (data.l1PriceModifierFontSize ?? data.priceModifierFontSize)
  const nameFont     = layout === 'layout3' ? (data.l3ProductNameFont ?? data.productNameFont) : layout === 'layout2' ? (data.l2ProductNameFont ?? data.productNameFont) : (data.l1ProductNameFont ?? data.productNameFont)
  const pmFont       = layout === 'layout3' ? (data.l3PriceModifierFont ?? data.priceModifierFont) : layout === 'layout2' ? (data.l2PriceModifierFont ?? data.priceModifierFont) : (data.l1PriceModifierFont ?? data.priceModifierFont)
  const tSize        = layout === 'layout3' ? (data.l3ThumbSize ?? data.thumbSize) : layout === 'layout2' ? (data.l2ThumbSize ?? data.thumbSize) : (data.l1ThumbSize ?? data.thumbSize)
  const tRadius      = layout === 'layout3' ? (data.l3ThumbBorderRadius ?? data.thumbBorderRadius) : layout === 'layout2' ? (data.l2ThumbBorderRadius ?? data.thumbBorderRadius) : (data.l1ThumbBorderRadius ?? data.thumbBorderRadius)
  const thumbCount   = Number(layout === 'layout3' ? (data.l3ThumbCount ?? 3) : layout === 'layout2' ? (data.l2ThumbCount ?? 2) : (data.l1ThumbCount ?? 1))

  const imgPlaceholder = data.mainImageSrc
    ? `<img src="${data.mainImageSrc}" style="width:100%;height:100%;object-fit:contain;display:block;" />`
    : _ru1PdSkeletonImg()

  const galleryHtml = layout === 'layout3'
    ? _ru1PdGalleryL3(data, tSize, tRadius, accentColor, thumbCount, imgPlaceholder)
    : layout === 'layout2'
    ? _ru1PdGalleryL2(data, tSize, tRadius, accentColor, thumbCount, imgPlaceholder)
    : _ru1PdGalleryL1(data, tSize, tRadius, accentColor, thumbCount, imgPlaceholder)

  // Strip all builder-only runtime fields before embedding in data-component-props
  const { mainImageSrc: _m, thumbImageSrcs: _t, _productName, _productPriceNum, _productColors, ...persistable } = data

  const nameContent = _productName
    ? _productName
    : 'Product One'

  const colorsContent = (_productColors && _productColors.length)
    ? _productColors.map((c, i) =>
        `<div style="display:inline-flex;align-items:center;gap:6px;border:${i === 0 ? `2px solid ${accentColor}` : '1px solid #d1d5db'};border-radius:9999px;padding:4px 12px;cursor:pointer;white-space:nowrap;">
          <span style="width:12px;height:12px;border-radius:50%;background:${c.htmlColor};border:1px solid rgba(0,0,0,0.15);flex-shrink:0;display:inline-block;"></span>
          <span style="font-size:11px;font-weight:700;color:#374151;letter-spacing:0.04em;">${c.name}</span>
        </div>`
      ).join('')
    : `<div style="display:inline-flex;align-items:center;gap:6px;border:2px solid ${accentColor};border-radius:9999px;padding:4px 12px;cursor:pointer;white-space:nowrap;">
          <span style="width:12px;height:12px;border-radius:50%;background:#FF0000;border:1px solid rgba(0,0,0,0.15);flex-shrink:0;display:inline-block;"></span>
          <span style="font-size:11px;font-weight:700;color:#374151;letter-spacing:0.04em;">Red</span>
        </div>
        <div style="display:inline-flex;align-items:center;gap:6px;border:1px solid #d1d5db;border-radius:9999px;padding:4px 12px;cursor:pointer;white-space:nowrap;">
          <span style="width:12px;height:12px;border-radius:50%;background:#0000FF;border:1px solid rgba(0,0,0,0.15);flex-shrink:0;display:inline-block;"></span>
          <span style="font-size:11px;font-weight:700;color:#374151;letter-spacing:0.04em;">Blue</span>
        </div>`

  const priceDisplay = (_productPriceNum != null) ? `${curr}${_productPriceNum.toFixed(2)}` : `${curr}0.00`
  const totalDisplay = (_productPriceNum != null) ? `Total: ${curr}${_productPriceNum.toFixed(2)}` : `Total: ${curr}0.00`
  const tablePriceDisplay = (_productPriceNum != null) ? `${curr} ${_productPriceNum.toFixed(2)}` : `${curr} 0.00`

  const sizesHtml = (data.sizes || []).map(s =>
    `<div style="text-align:center;">
      <div style="font-size:12px;font-weight:600;color:#374151;margin-bottom:4px;">${s.label}</div>
      <input type="text" placeholder="Qty" style="width:100%;box-sizing:border-box;border:1px solid #d1d5db;border-radius:4px;padding:6px 4px;font-size:12px;text-align:center;outline:none;background:#fff;" />
      ${s.priceModifier ? `<div data-rb-pd-size-pm style="font-size:${pmSize}px;font-weight:${pmWeight};color:${pmColor};margin-top:3px;${fontCss(pmFont, data.fontFamily)}">${s.priceModifier}</div>` : `<div style="height:16px;"></div>`}
    </div>`
  ).join('')

  const autoSlideSecs = data.l3AutoSlideSeconds ?? 3

  return `<section data-component-title="Ru1-Product Detail" data-component-props="${encodeURIComponent(JSON.stringify(persistable))}" style="background:${bgColor};padding:${paddingY ?? 48}px ${paddingX ?? 16}px;${fontCss(undefined, data.fontFamily)}">
<style>
  @media(max-width:860px){[data-ru1pd-grid]{grid-template-columns:1fr!important;gap:2rem!important;}}
  @media(max-width:560px){[data-ru1pd-sizes]{grid-template-columns:repeat(4,minmax(0,1fr))!important;}}
</style>
  <div style="max-width:80rem;margin:0 auto;">
    <div
      data-ru1pd-grid="true"
      data-rubikx-component="ProductDetail"
      data-on-mount="loadProductDetail"
      data-product-ids="${data.productIds ?? ''}"
      data-gallery-layout="${layout}"
      data-l1-thumb-count="${data.l1ThumbCount ?? 1}"
      data-l2-thumb-count="${data.l2ThumbCount ?? 2}"
      data-l3-thumb-count="${data.l3ThumbCount ?? 3}"
      data-l3-auto-slide-seconds="${autoSlideSecs}"
      data-accent-color="${accentColor}"
      data-button-bg="${btnBg}"
      data-button-color="${btnColor}"
      data-currency="${curr}"
      data-unit-price-badge="${data.unitPriceBadge}"
      data-unit-price-note="${data.unitPriceNote}"
      data-add-to-cart-label="${data.addToCartLabel}"
      data-description-title="${data.descriptionTitle}"
      data-product-name-color="${nameColor ?? '#111827'}"
      data-product-name-weight="${nameWeight ?? '700'}"
      data-product-name-size="${nameSize ?? 22}"
      data-price-modifier-color="${pmColor ?? '#6b7280'}"
      data-price-modifier-weight="${pmWeight ?? '400'}"
      data-price-modifier-size="${pmSize ?? 10}"
      data-thumb-size="${tSize}"
      data-thumb-radius="${tRadius}"
      data-sizes="${encodeURIComponent(JSON.stringify(data.sizes))}"
      style="display:grid;grid-template-columns:1fr 1fr;gap:3rem;align-items:flex-start;"
    >
      ${galleryHtml}
      <div>
        <h2 data-rb-pd-name style="font-size:${nameSize ?? 22}px;font-weight:${nameWeight ?? '700'};color:${nameColor ?? '#111827'};margin:0 0 20px;line-height:1.3;${fontCss(nameFont, data.fontFamily)}">${nameContent}</h2>
        <div style="margin-bottom:20px;">
          <div style="font-size:13px;font-weight:600;color:#374151;margin-bottom:10px;">Color</div>
          <div data-rb-pd-colors style="display:flex;gap:10px;flex-wrap:wrap;">${colorsContent}</div>
        </div>
        <div style="margin-bottom:20px;">
          <div style="font-size:13px;font-weight:600;color:#374151;margin-bottom:10px;">Size</div>
          <div data-ru1pd-sizes="true" style="display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:8px;">${sizesHtml}</div>
        </div>
        <div style="display:flex;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:8px;">
          <span style="font-size:13px;font-weight:500;color:#374151;">Unit Price:</span>
          <span data-rb-pd-price style="font-size:15px;font-weight:700;color:#111827;">${priceDisplay}</span>
          <span style="background:${accentColor};color:#fff;border-radius:9999px;padding:2px 10px;font-size:12px;font-weight:700;">${data.unitPriceBadge}</span>
          <span style="font-size:12px;color:#6b7280;font-style:italic;">${data.unitPriceNote}</span>
        </div>
        <div data-rb-pd-total style="font-size:18px;font-weight:700;color:#111827;margin-bottom:20px;">${totalDisplay}</div>
        <button style="width:100%;padding:14px;background:${btnBg};color:${btnColor};border:none;border-radius:4px;font-size:15px;font-weight:600;cursor:pointer;margin-bottom:20px;${fontCss(data.buttonFont, data.fontFamily)}">${data.addToCartLabel}</button>
        <table style="width:100%;border-collapse:collapse;margin-bottom:24px;font-size:13px;">
          <tr>
            <td style="border:1px solid #e5e7eb;padding:10px 14px;color:#374151;font-weight:500;">Quantity</td>
            <td style="border:1px solid #e5e7eb;padding:10px 14px;color:#374151;text-align:right;">1 +</td>
          </tr>
          <tr>
            <td style="border:1px solid #e5e7eb;padding:10px 14px;color:#374151;font-weight:500;">Price</td>
            <td data-rb-pd-table-price style="border:1px solid #e5e7eb;padding:10px 14px;color:#374151;text-align:right;">${tablePriceDisplay}</td>
          </tr>
        </table>
        <div>
          <div style="font-size:15px;font-weight:700;color:${accentColor};margin-bottom:10px;${fontCss(data.descriptionTitleFont, data.fontFamily)}">${data.descriptionTitle}</div>
          <ul data-rb-pd-desc style="margin:0;padding-left:20px;list-style:disc;">${
            (() => {
              const descColor = data.descriptionColor || '#374151'
              const descFontStyle = fontCss(data.descriptionFont, data.fontFamily)
              const lines = (data.description || '').split('\n').map((s: string) => s.trim()).filter(Boolean)
              if (lines.length > 0) return lines.map((l: string) => `<li style="margin-bottom:6px;font-size:14px;color:${descColor};${descFontStyle}">${l}</li>`).join('')
              if (!data.productIds) return [
                'Center front hand warmer pocket',
                'Moisture wicking',
                'Center front coil zipper with rubber pull',
              ].map((l: string) => `<li style="margin-bottom:6px;font-size:14px;color:${descColor};${descFontStyle}">${l}</li>`).join('')
              return ''
            })()
          }</ul>
        </div>
      </div>
    </div>
  </div>
</section>`
}

// ─── Ru3-Product Detail ───────────────────────────────────────────────────────


export interface Ru3ProductDetailReview {
  author: string
  date: string
  title: string
  rating: number
  content: string
}

export interface Ru3ProductDetailPolicy {
  title: string
  description: string
}

export interface Ru3ProductDetailSize {
  label: string
  inStock: boolean
}

export interface Ru3ProductDetailData {
  productIds: string
  /** Builder-only runtime fields — stripped from saved HTML */
  mainImageSrc?: string
  thumbImageSrcs?: string[]
  _productName?: string
  _productPriceNum?: number
  _productColors?: { htmlColor: string; name: string }[]
  bgColor: string
  accentColor: string
  productNameColor: string
  productNameFontWeight: string
  productNameFontSize: number
  priceColor: string
  priceFontWeight: string
  priceFontSize: number
  currency: string
  buttonBgColor: string
  buttonTextColor: string
  buttonBorderRadius: number
  addToCartLabel: string
  showRating: boolean
  ratingValue: number
  reviewCount: number
  reviewsLinkText: string
  showSizes: boolean
  sizingChartUrl: string
  sizes: Ru3ProductDetailSize[]
  descriptionTitle: string
  description: string
  showFabricCare: boolean
  fabricCareTitle: string
  fabricCareItems: string
  showPolicies: boolean
  policies: Ru3ProductDetailPolicy[]
  showReviews: boolean
  reviewsTitle: string
  reviews: Ru3ProductDetailReview[]
  showRelatedProducts: boolean
  relatedTitle: string
  relatedTitleColor: string
  relatedTitleFontWeight: string
  relatedTitleAlign: string
  relatedProducts: { id: number; imageUrl: string; name: string; price: string; colors?: { htmlColor: string; name: string }[] }[]
  relatedColumns: number
  relatedRows: number
  relatedCardBg: string
  relatedCardTextColor: string
  relatedCardFontSize: number
  relatedCardBorderRadius: number
  relatedCardShadow: string
  relatedCardLayout: string
  relatedCardMargin: number
  relatedCardPadding: number
  relatedCardFontWeight: string
  relatedCardTextAlign: string
  relatedCardSubtitle: string
  relatedCardSubtitleEnabled: boolean
  relatedButtonBgColor: string
  relatedButtonTextColor: string
  relatedButtonBorderRadius: number
  relatedAddToCartLabel: string
  paddingY: number
  paddingX: number
  fontFamily: string
  productNameFont: string
  priceFont: string
  buttonFont: string
  ratingFont: string
  descriptionTitleFont: string
  descriptionFont: string
  fabricCareTitleFont: string
  fabricCareItemFont: string
  policyFont: string
  reviewsTitleFont: string
  reviewFont: string
  relatedTitleFont: string
  relatedCardFont: string
  relatedButtonFont: string
}

export const ru3ProductDetailDefaults: Ru3ProductDetailData = {
  productIds: '',
  bgColor: '#ffffff',
  accentColor: '#4f46e5',
  productNameColor: '#111827',
  productNameFontWeight: '500',
  productNameFontSize: 24,
  priceColor: '#111827',
  priceFontWeight: '500',
  priceFontSize: 24,
  currency: '$',
  buttonBgColor: '#4f46e5',
  buttonTextColor: '#ffffff',
  buttonBorderRadius: 6,
  addToCartLabel: 'Add to cart',
  showRating: true,
  ratingValue: 3.9,
  reviewCount: 512,
  reviewsLinkText: 'See all reviews',
  showSizes: true,
  sizingChartUrl: '#',
  sizes: [
    { label: 'XXS', inStock: true },
    { label: 'XS',  inStock: true },
    { label: 'S',   inStock: true },
    { label: 'M',   inStock: true },
    { label: 'L',   inStock: true },
    { label: 'XL',  inStock: false },
  ],
  descriptionTitle: 'Description',
  description: "The Basic tee is an honest new take on a classic. The tee uses super soft, pre-shrunk cotton for true comfort and a dependable fit. They are hand cut and sewn locally, with a special dye technique that gives each tee its own look.\n\nLooking to stock your closet? The Basic tee also comes in a 3-pack or 5-pack at a bundle discount.",
  showFabricCare: true,
  fabricCareTitle: 'Fabric & Care',
  fabricCareItems: 'Only the best materials\nEthically and locally made\nPre-washed and pre-shrunk\nMachine wash cold with similar colors',
  showPolicies: true,
  policies: [
    { title: 'International delivery', description: 'Get your order in 2 years' },
    { title: 'Loyalty rewards',        description: "Don't look at other tees" },
  ],
  showReviews: true,
  reviewsTitle: 'Recent reviews',
  reviews: [
    {
      author: 'Risako M',
      date: 'May 16, 2021',
      title: "Can't say enough good things",
      rating: 5,
      content: "I was really pleased with the overall shopping experience. My order even included a little personal, handwritten note, which delighted me!\n\nThe product quality is amazing, it looks and feel even better than I had anticipated. Brilliant stuff!",
    },
    {
      author: 'Jackie H',
      date: 'April 6, 2021',
      title: 'Very comfy and looks the part',
      rating: 5,
      content: "After a quick chat with customer support, I had a good feeling about this shirt and ordered three of them.\n\nLess than 48 hours later, my delivery arrived. I haven't worn anything else since that day!",
    },
  ],
  showRelatedProducts: true,
  relatedTitle: 'Customers also purchased',
  relatedTitleColor: '#111827',
  relatedTitleFontWeight: '500',
  relatedTitleAlign: 'left',
  relatedProducts: [],
  relatedColumns: 4,
  relatedRows: 1,
  relatedCardBg: '#ffffff',
  relatedCardTextColor: '#111827',
  relatedCardFontSize: 14,
  relatedCardBorderRadius: 8,
  relatedCardShadow: 'none',
  relatedCardLayout: 'default',
  relatedCardMargin: 0,
  relatedCardPadding: 0,
  relatedCardFontWeight: '400',
  relatedCardTextAlign: 'left',
  relatedCardSubtitle: '',
  relatedCardSubtitleEnabled: true,
  relatedButtonBgColor: '#111827',
  relatedButtonTextColor: '#ffffff',
  relatedButtonBorderRadius: 6,
  relatedAddToCartLabel: 'Add to cart',
  paddingY: 32,
  paddingX: 16,
  fontFamily: '',
  productNameFont: '',
  priceFont: '',
  buttonFont: '',
  ratingFont: '',
  descriptionTitleFont: '',
  descriptionFont: '',
  fabricCareTitleFont: '',
  fabricCareItemFont: '',
  policyFont: '',
  reviewsTitleFont: '',
  reviewFont: '',
  relatedTitleFont: '',
  relatedCardFont: '',
  relatedButtonFont: '',
}

export const ru3ProductDetailFields: FieldConfig[] = [
  { key: '_h_font', label: 'Font', type: 'header' },
  fontField('fontFamily', 'Font Family'),

  { key: '_h_appearance', label: 'Appearance', type: 'header' },
  { key: 'bgColor',    label: 'Background Color', type: 'color' },
  { key: 'accentColor', label: 'Accent Color',    type: 'color' },

  { key: '_h_name', label: 'Product Name', type: 'header' },
  { key: 'productNameColor',       label: 'Name Color',  type: 'color' },
  { key: 'productNameFontWeight',  label: 'Name Weight', type: 'select', options: ['400', '500', '600', '700', '800'] },
  { key: 'productNameFontSize',    label: 'Name Size',   type: 'number', unit: 'px', step: 1 },
  fontField('productNameFont', 'Name Font'),

  { key: '_h_price', label: 'Price', type: 'header' },
  { key: 'priceColor',      label: 'Price Color',     type: 'color' },
  { key: 'priceFontWeight', label: 'Price Weight',    type: 'select', options: ['400', '500', '600', '700', '800'] },
  { key: 'priceFontSize',   label: 'Price Size',      type: 'number', unit: 'px', step: 1 },
  fontField('priceFont', 'Price Font'),
  { key: 'currency',        label: 'Currency Symbol', type: 'text', placeholder: '$' },

  { key: '_h_btn', label: 'Button', type: 'header' },
  { key: 'buttonBgColor',     label: 'Button Color',      type: 'color' },
  { key: 'buttonTextColor',   label: 'Button Text Color', type: 'color' },
  { key: 'buttonBorderRadius', label: 'Button Radius',    type: 'number', unit: 'px', step: 2 },
  { key: 'addToCartLabel',    label: 'Button Label',      type: 'text', placeholder: 'Add to cart' },
  fontField('buttonFont', 'Button Font'),

  { key: '_h_rating', label: 'Rating', type: 'header' },
  { key: 'showRating',     label: 'Show Rating',      type: 'toggle' },
  { key: 'ratingValue',    label: 'Rating (out of 5)', type: 'number', step: 0.1 },
  { key: 'reviewCount',    label: 'Review Count',      type: 'number', step: 1 },
  { key: 'reviewsLinkText', label: 'Reviews Link Text', type: 'text', placeholder: 'See all reviews' },
  fontField('ratingFont', 'Rating Link Font'),

  { key: '_h_sizes', label: 'Sizes', type: 'header' },
  { key: 'showSizes',      label: 'Show Sizes',   type: 'toggle' },
  { key: 'sizingChartUrl', label: 'Sizing Chart URL', type: 'url', placeholder: '#' },
  { key: 'sizes', label: 'Size Options', type: 'list', listFields: [
    { key: 'label',   label: 'Size Label', type: 'text',   placeholder: 'M' },
    { key: 'inStock', label: 'In Stock',   type: 'toggle' },
  ]},

  { key: '_h_desc', label: 'Description', type: 'header' },
  { key: 'descriptionTitle', label: 'Section Title',   type: 'text',     placeholder: 'Description' },
  fontField('descriptionTitleFont', 'Section Title Font'),
  { key: 'description',      label: 'Description Text', type: 'textarea', placeholder: 'Product description...', plainTextarea: true },
  fontField('descriptionFont', 'Description Font'),

  { key: '_h_fabric', label: 'Fabric & Care', type: 'header' },
  { key: 'showFabricCare',  label: 'Show Section',       type: 'toggle' },
  { key: 'fabricCareTitle', label: 'Section Title',      type: 'text',     placeholder: 'Fabric & Care' },
  fontField('fabricCareTitleFont', 'Section Title Font'),
  { key: 'fabricCareItems', label: 'Items (one per line)', type: 'textarea', placeholder: 'Only the best materials\nEthically and locally made', plainTextarea: true },
  fontField('fabricCareItemFont', 'Items Font'),

  { key: '_h_policies', label: 'Policies', type: 'header' },
  { key: 'showPolicies', label: 'Show Policies', type: 'toggle' },
  fontField('policyFont', 'Policy Font'),
  { key: 'policies', label: 'Policy Cards', type: 'list', listFields: [
    { key: 'title',       label: 'Title',       type: 'text', placeholder: 'International delivery' },
    { key: 'description', label: 'Description', type: 'text', placeholder: 'Get your order in 2 years' },
  ]},

  { key: '_h_reviews', label: 'Reviews', type: 'header' },
  { key: 'showReviews',  label: 'Show Reviews',  type: 'toggle' },
  { key: 'reviewsTitle', label: 'Section Title', type: 'text', placeholder: 'Recent reviews' },
  fontField('reviewsTitleFont', 'Section Title Font'),
  fontField('reviewFont', 'Review Text Font'),
  { key: 'reviews', label: 'Reviews', type: 'list', listFields: [
    { key: 'author',  label: 'Author',           type: 'text',     placeholder: 'John D.' },
    { key: 'date',    label: 'Date',             type: 'text',     placeholder: 'May 16, 2021' },
    { key: 'title',   label: 'Review Title',     type: 'text',     placeholder: 'Great product!' },
    { key: 'rating',  label: 'Rating (1–5)',     type: 'number',   step: 1 },
    { key: 'content', label: 'Content',          type: 'textarea', placeholder: 'Review text...', plainTextarea: true },
  ]},

  { key: '_h_related', label: 'Related Products', type: 'header' },
  { key: 'showRelatedProducts',  label: 'Show Related Products', type: 'toggle' },
  { key: 'relatedTitle',         label: 'Section Title',         type: 'text',   placeholder: 'Customers also purchased' },
  { key: 'relatedTitleColor',    label: 'Title Color',           type: 'color' },
  { key: 'relatedTitleFontWeight', label: 'Title Weight',        type: 'select', options: ['400', '500', '600', '700', '800'] },
  { key: 'relatedTitleAlign',    label: 'Title Align',           type: 'select', options: ['left', 'center', 'right'] },
  fontField('relatedTitleFont', 'Title Font'),
  { key: 'relatedColumns',       label: 'Columns',               type: 'number', step: 1 },
  { key: 'relatedRows',          label: 'Rows',                  type: 'number', step: 1 },
  fontField('relatedCardFont', 'Related Card Font'),
  fontField('relatedButtonFont', 'Related Card Button Font'),

  { key: '_h_layout', label: 'Layout', type: 'header' },
  { key: 'paddingY', label: 'Vertical Padding',   type: 'number', unit: 'px', step: 4 },
  { key: 'paddingX', label: 'Horizontal Padding', type: 'number', unit: 'px', step: 4 },
]

export function renderRu3ProductDetail(data: Ru3ProductDetailData): string {
  const { mainImageSrc: _m, thumbImageSrcs: _t, _productName, _productPriceNum, _productColors, ...persistable } = data

  const curr     = data.currency   || '$'
  const accent   = data.accentColor || '#4f46e5'

  const skeletonImg = `<div style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;background:#f3f4f6;">
    <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#d1d5db" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round">
      <rect x="3" y="7" width="18" height="14" rx="2"/><circle cx="12" cy="14" r="3"/>
      <path d="M8 7V5a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2"/>
    </svg>
  </div>`

  // ── Image gallery ─────────────────────────────────────────────────────────
  const mainImgHtml = _m
    ? `<img src="${_m}" style="width:100%;height:100%;object-fit:cover;display:block;" />`
    : skeletonImg
  const small1Html = _t?.[1]
    ? `<img src="${_t[1]}" style="width:100%;height:100%;object-fit:cover;display:block;" />`
    : skeletonImg
  const small2Html = _t?.[2]
    ? `<img src="${_t[2]}" style="width:100%;height:100%;object-fit:cover;display:block;" />`
    : skeletonImg

  const imageGalleryHtml = `<div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;">
    <div style="grid-column:1/3;border-radius:8px;overflow:hidden;background:${_m ? '#fff' : '#f3f4f6'};aspect-ratio:1/1;">${mainImgHtml}</div>
    <div style="border-radius:8px;overflow:hidden;background:${_t?.[1] ? '#fff' : '#f3f4f6'};aspect-ratio:1/1;">${small1Html}</div>
    <div style="border-radius:8px;overflow:hidden;background:${_t?.[2] ? '#fff' : '#f3f4f6'};aspect-ratio:1/1;">${small2Html}</div>
  </div>`

  // ── Name + Price ──────────────────────────────────────────────────────────
  const nameHtml = _productName
    ? _productName
    : '<span style="display:inline-block;height:24px;width:65%;background:#f3f4f6;border-radius:4px;vertical-align:middle;"></span>'
  const priceHtml = _productPriceNum != null
    ? `${curr}${_productPriceNum.toFixed(0)}`
    : '<span style="display:inline-block;height:24px;width:20%;background:#f3f4f6;border-radius:4px;vertical-align:middle;"></span>'

  // ── Stars ─────────────────────────────────────────────────────────────────
  const ratingVal = Number(data.ratingValue ?? 3.9)
  const starPath  = 'M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z'
  const starSvg   = (filled: boolean) =>
    `<svg width="20" height="20" viewBox="0 0 20 20" fill="${filled ? '#fbbf24' : '#e5e7eb'}" aria-hidden="true"><path d="${starPath}"/></svg>`
  const starsHtml = [0,1,2,3,4].map(i => starSvg(ratingVal > i)).join('')

  const ratingHtml = data.showRating !== false
    ? `<div style="margin-top:12px;display:flex;align-items:center;gap:8px;">
        <p style="font-size:14px;color:#374151;margin:0;">${ratingVal}</p>
        <div style="display:flex;align-items:center;gap:1px;">${starsHtml}</div>
        <span style="display:inline-block;width:1px;height:16px;background:#e5e7eb;margin:0 4px;"></span>
        <a href="#ru3-reviews" style="font-size:14px;font-weight:500;color:${accent};text-decoration:none;${fontCss(data.ratingFont, data.fontFamily)}">${data.reviewsLinkText || 'See all reviews'} (${data.reviewCount ?? 512})</a>
      </div>`
    : ''

  // ── Color swatches ────────────────────────────────────────────────────────
  const colorsHtml = (_productColors && _productColors.length)
    ? `<div style="margin-top:16px;">
        <h2 style="font-size:14px;font-weight:500;color:#111827;margin:0 0 8px;">Color</h2>
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
          ${_productColors.map((c, i) =>
            `<div style="border-radius:50%;outline:2px solid ${i === 0 ? accent : 'transparent'};outline-offset:2px;cursor:pointer;" title="${c.name}">
              <div style="width:32px;height:32px;border-radius:50%;background:${c.htmlColor};border:1px solid rgba(0,0,0,0.1);"></div>
            </div>`
          ).join('')}
        </div>
      </div>`
    : `<div style="margin-top:16px;">
        <h2 style="font-size:14px;font-weight:500;color:#111827;margin:0 0 8px;">Color</h2>
        <div style="height:32px;width:120px;background:#f3f4f6;border-radius:16px;"></div>
      </div>`

  // ── Sizes ─────────────────────────────────────────────────────────────────
  const sizesHtml = data.showSizes !== false
    ? `<div style="margin-top:24px;">
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;">
          <h2 style="font-size:14px;font-weight:500;color:#111827;margin:0;">Size</h2>
          <a href="${data.sizingChartUrl || '#'}" style="font-size:14px;font-weight:500;color:${accent};text-decoration:none;">See sizing chart</a>
        </div>
        <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;">
          ${(data.sizes || []).map((size, i) =>
            `<div style="position:relative;display:flex;align-items:center;justify-content:center;border-radius:6px;border:1px solid ${i === 2 ? accent : '#d1d5db'};background:${i === 2 ? accent : '#fff'};padding:12px;opacity:${size.inStock ? '1' : '0.25'};">
              <span style="font-size:14px;font-weight:500;color:${i === 2 ? '#fff' : '#111827'};text-transform:uppercase;">${size.label}</span>
            </div>`
          ).join('')}
        </div>
      </div>`
    : ''

  // ── Button ────────────────────────────────────────────────────────────────
  const buttonHtml = `<button style="margin-top:24px;width:100%;padding:14px 24px;background:${data.buttonBgColor || accent};color:${data.buttonTextColor || '#fff'};border:none;border-radius:${data.buttonBorderRadius ?? 6}px;font-size:16px;font-weight:500;cursor:pointer;${fontCss(data.buttonFont, data.fontFamily)}">
    ${data.addToCartLabel || 'Add to cart'}
  </button>`

  // ── Description ───────────────────────────────────────────────────────────
  const descParagraphs = (data.description || '').split('\n').filter(l => l.trim())
    .map(line => `<p style="margin:0 0 16px;font-size:14px;line-height:1.75;color:#6b7280;${fontCss(data.descriptionFont, data.fontFamily)}">${line}</p>`).join('')
  const descriptionHtml = `<div style="margin-top:32px;">
    <h2 style="font-size:14px;font-weight:500;color:#111827;margin:0 0 16px;${fontCss(data.descriptionTitleFont, data.fontFamily)}">${data.descriptionTitle || 'Description'}</h2>
    ${descParagraphs}
  </div>`

  // ── Fabric & Care ─────────────────────────────────────────────────────────
  const fabricLines = (data.fabricCareItems || '').split('\n').map(s => s.trim()).filter(Boolean)
  const fabricCareHtml = data.showFabricCare !== false
    ? `<div style="margin-top:32px;border-top:1px solid #e5e7eb;padding-top:32px;">
        <h2 style="font-size:14px;font-weight:500;color:#111827;margin:0 0 16px;${fontCss(data.fabricCareTitleFont, data.fontFamily)}">${data.fabricCareTitle || 'Fabric & Care'}</h2>
        <ul style="margin:0;padding-left:24px;display:flex;flex-direction:column;gap:6px;">
          ${fabricLines.map(item => `<li style="font-size:14px;line-height:1.75;color:#6b7280;${fontCss(data.fabricCareItemFont, data.fontFamily)}">${item}</li>`).join('')}
        </ul>
      </div>`
    : ''

  // ── Policies ──────────────────────────────────────────────────────────────
  const infoIcon = `<svg style="margin:0 auto 12px;display:block;" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#9ca3af" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 8v4m0 4h.01"/></svg>`
  const policyCards = (data.policies || []).map(p =>
    `<div style="border-radius:8px;border:1px solid #e5e7eb;background:#f9fafb;padding:24px;text-align:center;">
      ${infoIcon}
      <span style="font-size:14px;font-weight:500;color:#111827;display:block;${fontCss(data.policyFont, data.fontFamily)}">${p.title}</span>
      <span style="font-size:14px;color:#6b7280;display:block;margin-top:4px;${fontCss(data.policyFont, data.fontFamily)}">${p.description}</span>
    </div>`
  ).join('')
  const policiesHtml = data.showPolicies !== false && (data.policies || []).length
    ? `<div style="margin-top:32px;">
        <div style="display:grid;grid-template-columns:repeat(${Math.min((data.policies || []).length, 2)},minmax(0,1fr));gap:24px;">
          ${policyCards}
        </div>
      </div>`
    : ''

  // ── Reviews ───────────────────────────────────────────────────────────────
  const reviewStars = (rating: number) => [0,1,2,3,4].map(i => starSvg(rating > i)).join('')
  const reviewItems = (data.reviews || []).map(r => {
    const paragraphs = (r.content || '').split('\n').filter(l => l.trim())
      .map(line => `<p style="margin:0 0 16px;font-size:14px;color:#6b7280;line-height:1.75;${fontCss(data.reviewFont, data.fontFamily)}">${line}</p>`).join('')
    return `<div data-ru3pd-review="true" style="padding:40px 0;border-top:1px solid #e5e7eb;display:grid;grid-template-columns:4fr 8fr;gap:32px;">
      <div>
        <p style="font-weight:500;color:#111827;font-size:14px;margin:0 0 4px;${fontCss(data.reviewFont, data.fontFamily)}">${r.author || ''}</p>
        <time style="font-size:14px;color:#6b7280;${fontCss(data.reviewFont, data.fontFamily)}">${r.date || ''}</time>
      </div>
      <div>
        <div style="display:flex;align-items:center;gap:4px;margin-bottom:8px;">
          ${reviewStars(r.rating ?? 5)}
          <span style="font-size:14px;color:#374151;margin-left:8px;">${r.rating ?? 5}</span>
        </div>
        <h3 style="font-size:14px;font-weight:500;color:#111827;margin:0 0 12px;${fontCss(data.reviewFont, data.fontFamily)}">${r.title || ''}</h3>
        ${paragraphs}
      </div>
    </div>`
  }).join('')

  const reviewsSection = data.showReviews !== false && (data.reviews || []).length
    ? `<div style="margin-top:64px;border-top:1px solid #e5e7eb;padding-top:64px;" id="ru3-reviews">
        <h2 style="font-size:18px;font-weight:500;color:#111827;margin:0 0 24px;${fontCss(data.reviewsTitleFont, data.fontFamily)}">${data.reviewsTitle || 'Recent reviews'}</h2>
        <div style="border-top:1px solid #e5e7eb;border-bottom:1px solid #e5e7eb;">${reviewItems}</div>
      </div>`
    : ''

  // ── Related products (same pattern as Ru2) ────────────────────────────────
  const relCols      = Math.max(1, data.relatedColumns ?? 4)
  const relRows      = Math.max(1, data.relatedRows ?? 1)
  const relCount     = relCols * relRows
  const relCardRadius = data.relatedCardBorderRadius ?? 8
  const relBtnRadius  = data.relatedButtonBorderRadius ?? 6
  const relCardBg     = data.relatedCardBg || '#ffffff'
  const relBtnBg      = data.relatedButtonBgColor || '#111827'
  const relBtnColor   = data.relatedButtonTextColor || '#ffffff'
  const shadowPresets: Record<string, string> = {
    'none':      '0 0 #0000',
    'shadow-sm': '0 1px 3px 0 rgb(0 0 0 / 0.1)',
    'shadow-md': '0 4px 6px -1px rgb(0 0 0 / 0.1)',
    'shadow-lg': '0 10px 15px -3px rgb(0 0 0 / 0.1)',
    'shadow-xl': '0 20px 25px -5px rgb(0 0 0 / 0.1)',
  }
  const relShadow = shadowPresets[data.relatedCardShadow ?? 'none'] ?? '0 0 #0000'

  const hasRelatedProducts = Array.isArray(data.relatedProducts) && data.relatedProducts.length > 0
  const actualRelCols  = hasRelatedProducts ? Math.min(relCols, data.relatedProducts.length) : relCols
  const relGridStyle   = `display:grid;grid-template-columns:repeat(${actualRelCols},minmax(0,1fr));gap:24px;${actualRelCols < relCols ? 'justify-content:center;max-width:' + (actualRelCols * 300) + 'px;margin:0 auto;' : ''}`

  const relFontSize  = data.relatedCardFontSize ?? 14
  const relFontWeight = data.relatedCardFontWeight || '400'
  const relLayout    = data.relatedCardLayout || 'default'
  const relTextAlign = data.relatedCardTextAlign || (relLayout === 'centered' ? 'center' : 'left')
  const relCardPad   = data.relatedCardPadding > 0 ? data.relatedCardPadding : 12
  const relCardMar   = data.relatedCardMargin ?? 0
  const relSubtitle  = (data.relatedCardSubtitleEnabled !== false && data.relatedCardSubtitle) ? data.relatedCardSubtitle : ''
  const relTextColor = data.relatedCardTextColor ?? '#111827'

  const relCardItem = (p: { id: number; imageUrl: string; name: string; price: string; colors?: { htmlColor: string; name: string }[] }) => {
    const swatchesHtml = Array.isArray(p.colors) && p.colors.length
      ? `<div style="display:flex;flex-wrap:wrap;gap:4px;padding:4px 0;justify-content:${relLayout === 'centered' ? 'center' : 'flex-start'};">${
          p.colors.slice(0, 12).map(c =>
            `<span title="${c.name}" style="display:inline-block;width:12px;height:12px;border-radius:50%;background:${c.htmlColor};border:1px solid rgba(0,0,0,0.15);flex-shrink:0;"></span>`
          ).join('')
        }</div>`
      : ''
    const subtitleHtml = relSubtitle ? `<div style="font-size:11px;color:#6b7280;margin-bottom:6px;text-align:${relTextAlign};">${relSubtitle}</div>` : ''
    const btnHtml  = `<button style="width:100%;padding:10px;background:${relBtnBg};color:${relBtnColor};border:none;border-radius:${relBtnRadius}px;font-size:${relFontSize}px;font-weight:500;cursor:pointer;margin-top:auto;${fontCss(data.relatedButtonFont, data.fontFamily)}">${data.relatedAddToCartLabel || 'Add to cart'}</button>`
    const imgBox   = `<div style="aspect-ratio:4/3;background:${p.imageUrl ? '#ffffff' : '#f3f4f6'};display:flex;align-items:center;justify-content:center;overflow:hidden;">${p.imageUrl ? `<img src="${p.imageUrl}" style="width:100%;height:100%;object-fit:contain;display:block;" />` : skeletonImg}</div>`
    const cardWrap = (inner: string) =>
      `<div style="background:${relCardBg};border-radius:${relCardRadius}px;overflow:hidden;box-shadow:${relShadow};margin:${relCardMar}px;display:flex;flex-direction:column;">${imgBox}${inner}</div>`

    if (relLayout === 'inline') {
      return cardWrap(`<div style="padding:${relCardPad}px;display:flex;flex-direction:column;flex:1;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:4px;">
          <span style="font-size:${relFontSize}px;font-weight:${relFontWeight};color:${relTextColor};white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0;${fontCss(data.relatedCardFont, data.fontFamily)}">${p.name}</span>
          <span style="font-size:${relFontSize}px;font-weight:${relFontWeight};color:${accent};white-space:nowrap;flex-shrink:0;${fontCss(data.relatedCardFont, data.fontFamily)}">${p.price}</span>
        </div>${swatchesHtml}${subtitleHtml}${btnHtml}</div>`)
    }
    return cardWrap(`<div style="padding:${relCardPad}px;text-align:${relTextAlign};display:flex;flex-direction:column;flex:1;">
      <div style="font-size:${relFontSize}px;font-weight:${relFontWeight};color:${relTextColor};margin-bottom:4px;${relLayout !== 'centered' ? 'white-space:nowrap;overflow:hidden;text-overflow:ellipsis;' : ''}${fontCss(data.relatedCardFont, data.fontFamily)}">${p.name}</div>
      <div style="font-size:${relFontSize}px;font-weight:${relFontWeight};color:${accent};margin-bottom:6px;${fontCss(data.relatedCardFont, data.fontFamily)}">${p.price}</div>
      ${swatchesHtml}${subtitleHtml}${btnHtml}</div>`)
  }

  const relatedCardsHtml = hasRelatedProducts
    ? data.relatedProducts.map(relCardItem).join('')
    : Array(relCount).fill(0).map(() =>
        `<div style="background:${relCardBg};border-radius:${relCardRadius}px;overflow:hidden;box-shadow:${relShadow};margin:${relCardMar}px;">
          <div style="aspect-ratio:1/1;background:#f3f4f6;">${skeletonImg}</div>
          <div style="padding:${relCardPad}px;">
            <div style="height:14px;background:#f3f4f6;border-radius:4px;width:68%;margin-bottom:6px;"></div>
            <div style="height:13px;background:#f3f4f6;border-radius:4px;width:48%;margin-bottom:12px;"></div>
            <button style="width:100%;padding:10px;background:${relBtnBg};color:${relBtnColor};border:none;border-radius:${relBtnRadius}px;font-size:${relFontSize}px;font-weight:500;cursor:pointer;${fontCss(data.relatedButtonFont, data.fontFamily)}">${data.relatedAddToCartLabel || 'Add to cart'}</button>
          </div>
        </div>`
      ).join('')

  const relatedSection = data.showRelatedProducts !== false
    ? `<div style="margin-top:64px;border-top:1px solid #e5e7eb;padding-top:64px;">
        <h2 style="font-size:20px;font-weight:${data.relatedTitleFontWeight || '500'};color:${data.relatedTitleColor || '#111827'};text-align:${data.relatedTitleAlign || 'left'};margin:0 0 32px;${fontCss(data.relatedTitleFont, data.fontFamily)}">${data.relatedTitle || 'Customers also purchased'}</h2>
        <div data-ru3pd-related="true" style="${relGridStyle}">${relatedCardsHtml}</div>
      </div>`
    : ''

  return `<section data-component-title="Ru3-Product Detail" data-component-props="${encodeURIComponent(JSON.stringify(persistable))}" style="background:${data.bgColor || '#ffffff'};padding:${data.paddingY ?? 32}px ${data.paddingX ?? 16}px;${fontCss(undefined, data.fontFamily)}">
<style>
  @media(max-width:860px){
    [data-ru3pd-grid]{grid-template-columns:1fr!important;gap:2.5rem!important;}
    [data-ru3pd-review]{grid-template-columns:1fr!important;gap:12px!important;}
  }
  @media(max-width:640px){[data-ru3pd-related]{grid-template-columns:repeat(2,minmax(0,1fr))!important;}}
</style>
  <div style="max-width:80rem;margin:0 auto;">
    <div data-ru3pd-grid="true" style="display:grid;grid-template-columns:7fr 5fr;gap:4rem;align-items:flex-start;">

      <!-- Left: image gallery -->
      <div>${imageGalleryHtml}</div>

      <!-- Right: product info -->
      <div>
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;">
          <h1 style="font-size:${data.productNameFontSize ?? 24}px;font-weight:${data.productNameFontWeight ?? '500'};color:${data.productNameColor ?? '#111827'};margin:0;line-height:1.3;${fontCss(data.productNameFont, data.fontFamily)}">${nameHtml}</h1>
          <p style="font-size:${data.priceFontSize ?? 24}px;font-weight:${data.priceFontWeight ?? '500'};color:${data.priceColor ?? '#111827'};margin:0;white-space:nowrap;${fontCss(data.priceFont, data.fontFamily)}">${priceHtml}</p>
        </div>
        ${ratingHtml}
        ${colorsHtml}
        ${sizesHtml}
        ${buttonHtml}
        ${descriptionHtml}
        ${fabricCareHtml}
        ${policiesHtml}
      </div>
    </div>

    ${reviewsSection}
    ${relatedSection}
  </div>
</section>`
}

// ─── Shared card styling helpers (Show Single/Multiple/6/4 Products) ─────────

const CARD_SHADOW_PRESETS: Record<string, string> = {
  'none':       '0 0 #0000',
  'shadow-2xs': '0 1px rgb(0 0 0 / 0.05)',
  'shadow-xs':  '0 1px 2px 0 rgb(0 0 0 / 0.05)',
  'shadow-sm':  '0 1px 3px 0 rgb(0 0 0 / 0.1), 0 1px 2px -1px rgb(0 0 0 / 0.1)',
  'shadow-md':  '0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)',
  'shadow-lg':  '0 10px 15px -3px rgb(0 0 0 / 0.1), 0 4px 6px -4px rgb(0 0 0 / 0.1)',
  'shadow-xl':  '0 20px 25px -5px rgb(0 0 0 / 0.1), 0 8px 10px -6px rgb(0 0 0 / 0.1)',
  'shadow-2xl': '0 25px 50px -12px rgb(0 0 0 / 0.25)',
}

// Shared fields used by all four "Show * Products" components.
const productCardStyleFields: FieldConfig[] = [
  { key: '_h_card', label: 'Card Style', type: 'header' },
  { key: 'cardLayout', label: 'Layout', type: 'select', options: ['default', 'inline', 'centered'] },
  { key: 'cardBg', label: 'Card Background', type: 'color' },
  { key: 'cardTextColor', label: 'Text Color', type: 'color' },
  { key: 'cardFontSize', label: 'Font Size', type: 'number', unit: 'px', step: 1, placeholder: '14' },
  { key: 'cardBorderRadius', label: 'Corner Radius', type: 'number', unit: 'px', step: 2, placeholder: '8' },
  { key: 'cardShadow', label: 'Shadow', type: 'select', options: Object.keys(CARD_SHADOW_PRESETS) },
  { key: 'cardMargin', label: 'Margin', type: 'number', unit: 'px', step: 2, placeholder: '0' },
  { key: 'cardPadding', label: 'Padding', type: 'number', unit: 'px', step: 2, placeholder: '0' },
  { key: 'imageBgColor', label: 'Image Background Color', type: 'color' },

  { key: '_h_button', label: 'Button', type: 'header' },
  { key: 'showButton', label: 'Show Button', type: 'toggle' },
  { key: 'buttonBgColor', label: 'Button Background', type: 'color' },
  { key: 'buttonTextColor', label: 'Button Text Color', type: 'color' },
]

interface ProductCardStyleData {
  cardLayout: string
  cardBg: string
  cardTextColor: string
  cardFontSize: number
  cardBorderRadius: number
  cardShadow: string
  cardMargin: number
  cardPadding: number
  imageBgColor: string
  showButton: boolean
  buttonBgColor: string
  buttonTextColor: string
}

const productCardStyleDefaults: ProductCardStyleData = {
  cardLayout: 'default',
  cardBg: '#ffffff',
  cardTextColor: '#111827',
  cardFontSize: 14,
  cardBorderRadius: 8,
  cardShadow: 'none',
  cardMargin: 0,
  cardPadding: 0,
  imageBgColor: '#ffffff',
  showButton: true,
  buttonBgColor: '#111827',
  buttonTextColor: '#ffffff',
}

// Renders name + price + (optional extra line, e.g. a description) + color
// swatches + button for one product, honoring the shared card-style fields.
// Used by the grid components so the layout/swatch/button logic isn't
// duplicated across each one.
function renderProductCardBody(
  product: Product,
  data: ProductCardStyleData,
  nameFontCss: string,
  priceFontCss: string,
  extraHtml: string = '',
): string {
  const centered = data.cardLayout === 'centered'
  const inline = data.cardLayout === 'inline'
  const fontSize = data.cardFontSize ?? 14

  const cs = Array.isArray(product.colors) ? '' : String(product.colors ?? '').trim()
  const allColors = cs ? cs.split(',').map((c: string) => c.trim()).filter(Boolean) : []
  const shownColors = allColors.slice(0, 12)
  const extraColors = allColors.length - 12
  const colorsHtml = allColors.length
    ? `<div style="display:flex;flex-wrap:wrap;gap:5px;align-items:center;justify-content:${centered ? 'center' : 'flex-start'};margin-top:6px">${shownColors.map((c: string) => `<span title="${c}" style="display:inline-block;width:14px;height:14px;border-radius:50%;background:${c};border:1px solid rgba(0,0,0,0.15);flex-shrink:0"></span>`).join('')}${extraColors > 0 ? `<span style="font-size:10px;color:#6b7280;line-height:14px;flex-shrink:0">+${extraColors}</span>` : ''}</div>`
    : ''

  // Clamp the name to 2 lines with a fixed reserved height, so a long name on
  // one card doesn't grow that card taller than its neighbors — every card in
  // the row stays the same height regardless of how much text each name has.
  const nameLineHeight = 1.3
  const nameMinHeight = Math.round(fontSize * nameLineHeight * 2)
  const nameHtml = `<p style="font-size:${fontSize}px;line-height:${nameLineHeight};font-weight:500;margin:0;color:${data.cardTextColor};min-height:${nameMinHeight}px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;word-break:break-all;overflow-wrap:anywhere;${nameFontCss}">${product.name}</p>`
  const priceHtml = `<p style="font-size:${fontSize}px;font-weight:600;margin:0;color:${data.cardTextColor};${priceFontCss}">${product.price}</p>`
  const nameRow = inline
    ? `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">${nameHtml}${priceHtml}</div>`
    : `${nameHtml}${priceHtml}`

  const buttonHtml = data.showButton !== false
    ? `<a href="${product.buttonUrl}" style="display:inline-block;padding:0.5rem 1rem;background:${data.buttonBgColor};color:${data.buttonTextColor};text-decoration:none;border-radius:6px;font-weight:600;font-size:0.8125rem;margin-top:auto;">${product.buttonLabel}</a>`
    : ''

  return `<div style="display:flex;flex-direction:column;flex:1;gap:4px;text-align:${centered ? 'center' : 'left'};">${nameRow}${extraHtml}${colorsHtml}${buttonHtml}</div>`
}

function productCardWrapperStyle(data: ProductCardStyleData): string {
  return `background:${data.cardBg};border-radius:${data.cardBorderRadius}px;box-shadow:${CARD_SHADOW_PRESETS[data.cardShadow] ?? CARD_SHADOW_PRESETS.none};margin:${data.cardMargin}px;padding:${data.cardPadding}px;`
}

// ─── Ru3-Show-Single-Products ──────────────────────────────────────────────────


export interface ShowSingleProductData extends ProductCardStyleData {
  products: Product[]
  bgColor: string
  paddingY: number
  paddingX: number
  imageAlign: string
  imageHeight: number
  fontFamily: string
  sectionTitleFont: string
  productNameFont: string
  priceFont: string
  descriptionFont: string
}

export const showSingleProductDefaults: ShowSingleProductData = {
  products: [
    {
      imageUrl: '',
      name: 'Product Name',
      price: '$99.99',
      oldPrice: '',
      buttonLabel: 'Shop Now',
      buttonUrl: '/cart',
      colors: '',
    },
  ],
  bgColor: '#ffffff',
  paddingY: 32,
  paddingX: 16,
  imageAlign: 'center',
  imageHeight: 0,
  fontFamily: '',
  sectionTitleFont: '',
  productNameFont: '',
  priceFont: '',
  descriptionFont: '',
  ...productCardStyleDefaults,
}

export const showSingleProductFields: FieldConfig[] = [
  { key: '_h_layout', label: 'Layout', type: 'header' },
  { key: 'bgColor', label: 'Background Colour', type: 'color' },
  { key: 'paddingY', label: 'Vertical Padding (px)', type: 'number', placeholder: '64' },
  { key: 'paddingX', label: 'Horizontal Padding (px)', type: 'number', placeholder: '16' },

  { key: '_h_image', label: 'Image', type: 'header' },
  { key: 'imageAlign', label: 'Image Alignment', type: 'select', options: ['left', 'center', 'right'] },
  { key: 'imageHeight', label: 'Image Height', type: 'number', unit: 'px', step: 10, placeholder: 'auto (square)' },

  ...productCardStyleFields,

  { key: '_h_font', label: 'Fonts', type: 'header' },
  fontField('fontFamily', 'Font Family'),
  fontField('sectionTitleFont', 'Section Title Font'),
  fontField('productNameFont', 'Product Name Font'),
  fontField('priceFont', 'Price Font'),
  fontField('descriptionFont', 'Description Font'),

  { key: '_h_products', label: 'Products', type: 'header' },
  {
    key: 'products', label: 'Products', type: 'list', siteSpecific: true,
    listFields: [
      { key: 'imageUrl', label: 'Image', type: 'image', noAspectRatio: true },
      { key: 'name', label: 'Product Name', type: 'text' },
      { key: 'price', label: 'Price', type: 'text' },
      { key: 'oldPrice', label: 'Old Price (optional)', type: 'text' },
      { key: 'buttonLabel', label: 'Button Text', type: 'text' },
      { key: 'buttonUrl', label: 'Button URL', type: 'url' },
      { key: 'colors', label: 'Color Swatches', type: 'text', placeholder: 'blue, black, #ff0000' },
    ],
  },
]

export function renderShowSingleProduct(data: ShowSingleProductData): string {
  const product = (data.products ?? [])[0]

  if (!product) {
    return `<section data-component-title="Ru3-Show-Single-Products" style="background:${data.bgColor};padding:${data.paddingY}px ${data.paddingX}px;${fontCss(undefined, data.fontFamily)}">
  <div style="max-width:80rem;margin:0 auto;">
    <p style="color:#999;text-align:center;">No products added</p>
  </div>
</section>`
  }

  const imageSrc = productImageSrc(product.imageUrl)
  const fontSize = data.cardFontSize ?? 14
  const inline = data.cardLayout === 'inline'

  const cs = Array.isArray(product.colors) ? '' : String(product.colors ?? '').trim()
  const allColors = cs ? cs.split(',').map((c: string) => c.trim()).filter(Boolean) : []
  const shownColors = allColors.slice(0, 12)
  const extraColors = allColors.length - 12
  const colorsHtml = allColors.length
    ? `<div style="display:flex;flex-wrap:wrap;gap:5px;align-items:center;justify-content:center;">${shownColors.map((c: string) => `<span title="${c}" style="display:inline-block;width:14px;height:14px;border-radius:50%;background:${c};border:1px solid rgba(0,0,0,0.15);flex-shrink:0"></span>`).join('')}${extraColors > 0 ? `<span style="font-size:10px;color:#6b7280;line-height:14px;flex-shrink:0">+${extraColors}</span>` : ''}</div>`
    : ''

  const nameHtml = `<h2 style="font-size:${fontSize + 2}px;font-weight:700;color:${data.cardTextColor};margin:0;line-height:1.3;${fontCss(data.productNameFont, data.fontFamily)}">${product.name}</h2>`
  const priceHtml = `<p style="font-size:${fontSize}px;font-weight:600;color:${data.cardTextColor};margin:0;${fontCss(data.priceFont, data.fontFamily)}">${product.price}${product.oldPrice ? ` <span style="font-size:${fontSize - 2}px;color:#999;text-decoration:line-through;margin-left:0.5rem;">${product.oldPrice}</span>` : ''}</p>`
  const nameRow = inline
    ? `<div style="display:flex;justify-content:center;align-items:center;gap:0.75rem;">${nameHtml}${priceHtml}</div>`
    : `${nameHtml}${priceHtml}`

  const buttonHtml = data.showButton !== false
    ? `<a href="${product.buttonUrl}" style="display:inline-block;padding:0.5rem 1.25rem;background:${data.buttonBgColor};color:${data.buttonTextColor};text-decoration:none;border-radius:6px;font-weight:600;font-size:0.8125rem;">${product.buttonLabel}</a>`
    : ''

  const justify = data.imageAlign === 'left' ? 'flex-start'
    : data.imageAlign === 'right' ? 'flex-end'
    : 'center'
  const imageBoxSize = data.imageHeight && data.imageHeight > 0
    ? `height:${data.imageHeight}px`
    : 'aspect-ratio:1/1'

  return `<section data-component-title="Ru3-Show-Single-Products" data-component-props="${encodeURIComponent(JSON.stringify(data))}" style="background:${data.bgColor};padding:${data.paddingY}px ${data.paddingX}px;${fontCss(undefined, data.fontFamily)}">
  <div style="display:flex;justify-content:${justify};">
    <div style="max-width:16rem;${productCardWrapperStyle(data)}">
      <div style="display:flex;flex-direction:column;align-items:center;text-align:center;gap:0.5rem;">
        <div style="width:100%;${imageBoxSize};overflow:hidden;border-radius:${data.cardBorderRadius}px;background:${data.imageBgColor || '#ffffff'};">
          <img src="${imageSrc}" alt="${product.name}" style="width:100%;height:100%;object-fit:contain;display:block;" />
        </div>
        ${nameRow}
        ${colorsHtml}
        ${buttonHtml}
      </div>
    </div>
  </div>
</section>`
}

// ─── Ru2-Show-Multiple-Products ────────────────────────────────────────────────


export interface ShowMultipleProductsData extends ProductCardStyleData {
  products: Product[]
  columns: number
  bgColor: string
  paddingY: number
  paddingX: number
  contentMaxWidth: number
  showSectionHeader: boolean
  sectionTitle: string
  titleColor: string
  browseAllLabel: string
  browseAllUrl: string
  browseAllColor: string
  browseAllArrow: boolean
  fontFamily: string
  sectionTitleFont: string
  productNameFont: string
  priceFont: string
  cardAspectRatio: string
  contentAlign: string
  defaultBorderColor: string
  borderWidth: number
  hoverBorderColor: string
  hoverBorderRadius: number
  showViewProduct: boolean
  viewProductLabel: string
  viewProductBg: string
  viewProductTextColor: string
  hoverOverlayColor: string
  hoverOverlayOpacity: number
  imageHoverZoom: boolean
  imageHoverZoomAmount: number
}

export const showMultipleProductsDefaults: ShowMultipleProductsData = {
  products: [
    {
      imageUrl: '',
      name: 'Layouts and visual.',
      price: '$0.00',
      oldPrice: '',
      buttonLabel: 'Add to Cart',
      buttonUrl: '#',
      colors: '',
    },
    {
      imageUrl: '',
      name: 'Layouts and visual.',
      price: '$0.00',
      oldPrice: '',
      buttonLabel: 'Add to Cart',
      buttonUrl: '#',
      colors: '',
    },
    {
      imageUrl: '',
      name: 'Layouts and visual.',
      price: '$0.00',
      oldPrice: '',
      buttonLabel: 'Add to Cart',
      buttonUrl: '#',
      colors: '',
    },
    {
      imageUrl: '',
      name: 'Layouts and visual.',
      price: '$0.00',
      oldPrice: '',
      buttonLabel: 'Add to Cart',
      buttonUrl: '#',
      colors: '',
    },
  ],
  columns: 4,
  bgColor: '#ffffff',
  paddingY: 25,
  paddingX: 16,
  contentMaxWidth: 1440,
  showSectionHeader: false,
  sectionTitle: 'Featured Products',
  titleColor: '#111827',
  browseAllLabel: 'Browse all',
  browseAllUrl: '/shop',
  browseAllColor: '#2563eb',
  browseAllArrow: true,
  fontFamily: '',
  sectionTitleFont: '',
  productNameFont: '',
  priceFont: '',
  cardAspectRatio: '4 / 3',
  contentAlign: 'left',
  defaultBorderColor: '#e5e7eb',
  borderWidth: 1,
  hoverBorderColor: '#0f1f4d',
  hoverBorderRadius: 8,
  showViewProduct: true,
  viewProductLabel: 'View Product',
  viewProductBg: '#0f1f4d',
  viewProductTextColor: '#ffffff',
  hoverOverlayColor: '#9ca3af',
  hoverOverlayOpacity: 35,
  imageHoverZoom: true,
  imageHoverZoomAmount: 6,
  ...productCardStyleDefaults,
  cardPadding: 16,
  showButton: true,
  buttonBgColor: '#0f1f4d',
  buttonTextColor: '#ffffff',
}

// cardLayout's default/inline/centered options and the shared "Add to Cart"
// -style rectangular button don't apply to this block's card — it has its
// own left/center/right content-align control and a circular arrow button
// instead — so both are dropped from the shared field set, and the
// remaining button fields are relabeled to match what they now control.
export const showMultipleProductsFields: FieldConfig[] = [
  { key: '_h_header', label: 'Section Header', type: 'header' },
  { key: 'showSectionHeader', label: 'Show "Featured Products" & "Browse All"', type: 'toggle' },
  { key: 'sectionTitle', label: 'Section Title', type: 'text', placeholder: 'Featured Products' },
  { key: 'titleColor', label: 'Title Colour', type: 'color' },
  { key: 'browseAllLabel', label: 'Browse All Text', type: 'text', placeholder: 'Browse all' },
  { key: 'browseAllUrl', label: 'Browse All Link', type: 'url' },
  { key: 'browseAllColor', label: 'Browse All Colour', type: 'color' },
  { key: 'browseAllArrow', label: 'Show Arrow (→)', type: 'toggle' },

  { key: '_h_layout', label: 'Layout', type: 'header' },
  { key: 'bgColor', label: 'Background Colour', type: 'color' },
  { key: 'paddingY', label: 'Bottom Padding (px)', type: 'number', placeholder: '64' },
  { key: 'contentMaxWidth', label: 'Content Max Width (px)', type: 'number', step: 10, placeholder: '1440' },
  { key: 'columns', label: 'Columns', type: 'select', options: ['1', '2', '3', '4', '5', '6'] },

  ...productCardStyleFields
    .filter(f => f.key !== 'cardLayout' && f.key !== 'cardBorderRadius')
    .map(f => {
      if (f.key === 'showButton') return { ...f, label: 'Show Arrow Button' }
      if (f.key === 'buttonBgColor') return { ...f, label: 'Arrow Button Background' }
      if (f.key === 'buttonTextColor') return { ...f, label: 'Arrow Icon Colour' }
      return f
    }),

  { key: '_h_hover', label: 'Card & Hover', type: 'header' },
  { key: 'cardAspectRatio', label: 'Image Aspect Ratio', type: 'select', options: ['1 / 1', '4 / 3', '4 / 5', '3 / 4', '16 / 9'] },
  { key: 'contentAlign', label: 'Name & Swatches Alignment', type: 'align' },
  { key: 'defaultBorderColor', label: 'Default Border Colour', type: 'color' },
  { key: 'borderWidth', label: 'Border Thickness (px)', type: 'number', step: 0.5, placeholder: '1' },
  { key: 'hoverBorderColor', label: 'Hover Border Colour', type: 'color' },
  { key: 'hoverBorderRadius', label: 'Hover Border Radius (px)', type: 'number', placeholder: '8' },
  { key: 'imageHoverZoom', label: 'Zoom Image on Hover', type: 'toggle' },
  { key: 'imageHoverZoomAmount', label: 'Zoom Amount (%)', type: 'number', placeholder: '6' },
  { key: 'showViewProduct', label: 'Show "View Product" on Hover', type: 'toggle' },
  { key: 'viewProductLabel', label: 'View Product Text', type: 'text', placeholder: 'View Product' },
  { key: 'viewProductBg', label: 'View Product Background', type: 'color' },
  { key: 'viewProductTextColor', label: 'View Product Text Colour', type: 'color' },
  { key: 'hoverOverlayColor', label: 'Hover Overlay Colour', type: 'color' },
  { key: 'hoverOverlayOpacity', label: 'Hover Overlay Opacity (0-100)', type: 'number', placeholder: '18' },

  { key: '_h_font', label: 'Fonts', type: 'header' },
  fontField('fontFamily', 'Font Family'),
  fontField('sectionTitleFont', 'Section Title Font'),
  fontField('productNameFont', 'Product Name Font'),
  fontField('priceFont', 'Price Font'),

  { key: '_h_products', label: 'Products', type: 'header' },
  {
    key: 'products', label: 'Products', type: 'list', siteSpecific: true,
    listFields: [
      { key: 'imageUrl', label: 'Image', type: 'image', noAspectRatio: true },
      { key: 'name', label: 'Product Name', type: 'text' },
      { key: 'price', label: 'Price', type: 'text' },
      { key: 'oldPrice', label: 'Old Price (optional)', type: 'text' },
      { key: 'buttonLabel', label: 'Button Text', type: 'text' },
      { key: 'buttonUrl', label: 'Button URL', type: 'url' },
      { key: 'colors', label: 'Color Swatches', type: 'text', placeholder: 'blue, black, #ff0000' },
    ],
  },
]

export function renderShowMultipleProducts(data: ShowMultipleProductsData): string {
  const cols = Math.min(Math.max(data.columns ?? 4, 1), 6)
  const products = (data.products ?? []).slice(0, cols)

  const sectionHeaderHtml = data.showSectionHeader
    ? `<div style="display:flex;align-items:center;justify-content:space-between;gap:1rem;flex-wrap:wrap;padding-top:${data.paddingY ?? 25}px;margin-bottom:1.5rem;">
      <h2 style="margin:0;font-size:min(1.75rem,7vw);font-weight:600;color:${data.titleColor || '#111827'};${fontCss(data.sectionTitleFont, data.fontFamily)}">${data.sectionTitle}</h2>
      ${data.browseAllLabel ? `<a href="${data.browseAllUrl || '#'}" style="display:inline-flex;align-items:center;gap:0.4rem;text-decoration:none;white-space:nowrap;color:${data.browseAllColor || '#2563eb'};font-weight:600;font-size:15px;${fontCss(data.sectionTitleFont, data.fontFamily)}">${data.browseAllLabel}${data.browseAllArrow !== false ? `<svg width="16" height="16" viewBox="0 0 16 16" fill="none" style="flex-shrink:0"><path d="M3 8h9M8 4l4 4-4 4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>` : ''}</a>` : ''}
    </div>`
    : ''

  if (!products.length) {
    return `<section data-component-title="Ru2-Show-Multiple-Products" style="background:${data.bgColor};padding:0 0 ${data.paddingY}px;${fontCss(undefined, data.fontFamily)}">
  <div style="max-width:${data.contentMaxWidth ?? 1440}px;margin:0 auto;box-sizing:border-box;padding-left:min(${data.paddingX ?? 16}px,6vw);padding-right:min(${data.paddingX ?? 16}px,6vw);">
    ${sectionHeaderHtml}
    <p style="color:#999;text-align:center;">No products added</p>
  </div>
</section>`
  }

  const wrapperStyle = productCardWrapperStyle(data)
  const textAlign = data.contentAlign || 'center'
  const rowJustify = textAlign === 'center' ? 'center' : textAlign === 'right' ? 'flex-end' : 'flex-start'
  const fontSize = data.cardFontSize ?? 14

  const productsHtml = products.map(product => {
    const imageSrc = productImageSrc(product.imageUrl)

    const cs = Array.isArray(product.colors) ? '' : String(product.colors ?? '').trim()
    const allColors = cs ? cs.split(',').map((c: string) => c.trim()).filter(Boolean) : []
    const shownColors = allColors.slice(0, 6)
    const extraColors = allColors.length - 6
    // The divider spans the card's full width edge-to-edge (breaking out of
    // cardPadding via matching negative margins), while the swatches inside
    // keep the same inset as the rest of the card content via matching padding.
    const cardPad = data.cardPadding ?? 16
    const colorsHtml = allColors.length
      ? `<div style="margin:2px -${cardPad}px 0;padding:8px ${cardPad}px 0;border-top:1px solid #eef0f2;">
        <div style="display:flex;flex-wrap:wrap;gap:5px;align-items:center;justify-content:${rowJustify};">${shownColors.map((c: string) => `<span title="${c}" style="display:inline-block;width:14px;height:14px;border-radius:50%;background:${c};border:1px solid rgba(0,0,0,0.15);flex-shrink:0"></span>`).join('')}${extraColors > 0 ? `<span style="font-size:10px;color:#6b7280;line-height:14px;flex-shrink:0">+${extraColors}</span>` : ''}</div>
      </div>`
      : ''

    // Reserve a fixed 2-line height regardless of the name's actual line
    // count, so price/swatches sit at the same row height across every card —
    // a 1-line name shouldn't leave its card shorter than its neighbors.
    const nameLineHeight = 1.3
    const nameMinHeight = Math.round(fontSize * nameLineHeight * 2)
    const nameHtml = `<p style="font-size:${fontSize}px;line-height:${nameLineHeight};font-weight:500;margin:0;min-height:${nameMinHeight}px;text-align:${textAlign};color:${data.cardTextColor};display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;word-break:break-all;overflow-wrap:anywhere;${fontCss(data.productNameFont, data.fontFamily)}">${product.name}</p>`

    const arrowBtnHtml = data.showButton !== false
      ? `<a data-smp-arrow href="${product.buttonUrl}" style="width:32px;height:32px;border-radius:50%;background:${data.buttonBgColor};display:flex;align-items:center;justify-content:center;text-decoration:none;flex-shrink:0;opacity:0;transition:opacity 300ms cubic-bezier(0.4,0,0.2,1);"><svg width="12" height="12" viewBox="0 0 12 12" fill="none"><path d="M2 6h8M7 3l3 3-3 3" stroke="${data.buttonTextColor}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg></a>`
      : ''
    const priceRow = `<div style="display:flex;align-items:center;gap:0.5rem;">
      <p style="flex:1;min-width:0;font-size:${fontSize}px;font-weight:600;margin:0;text-align:${textAlign};color:${data.cardTextColor};${fontCss(data.priceFont, data.fontFamily)}">${product.price}</p>
      ${arrowBtnHtml}
    </div>`

    // Light grey band across the bottom portion of the image only (matching
    // the reference) — the top of the image stays untouched, no dark tint.
    const overlayOpacity = Math.min(100, Math.max(0, data.hoverOverlayOpacity ?? 18)) / 100
    const overlayColorStop = hexToRgba(data.hoverOverlayColor || '#9ca3af', overlayOpacity)
    const overlayColorTransparent = hexToRgba(data.hoverOverlayColor || '#9ca3af', 0)
    const viewProductOverlay = data.showViewProduct !== false
      ? `<div data-smp-overlay style="position:absolute;inset:0;background:linear-gradient(to bottom, ${overlayColorTransparent} 45%, ${overlayColorStop} 100%);opacity:0;transition:opacity 300ms cubic-bezier(0.4,0,0.2,1);pointer-events:none;"></div>
      <div data-smp-viewbtn style="position:absolute;left:0;right:0;bottom:14px;display:flex;justify-content:center;opacity:0;transition:opacity 300ms cubic-bezier(0.4,0,0.2,1);">
        <a href="${product.buttonUrl}" style="pointer-events:auto;display:inline-block;padding:0.55rem 1.5rem;background:${data.viewProductBg};color:${data.viewProductTextColor};text-decoration:none;border-radius:999px;font-size:0.8125rem;font-weight:600;">${data.viewProductLabel || 'View Product'}</a>
      </div>`
      : ''

    const imageHtml = imageSrc
      ? `<img data-smp-image src="${imageSrc}" alt="${product.name}" style="width:100%;aspect-ratio:${data.cardAspectRatio || '4 / 3'};object-fit:contain;display:block;background:${data.imageBgColor || '#ffffff'};transition:transform 300ms cubic-bezier(0.4,0,0.2,1);" />`
      : `<div data-smp-image style="width:100%;aspect-ratio:${data.cardAspectRatio || '4 / 3'};display:flex;align-items:center;justify-content:center;background:${data.imageBgColor || '#f3f4f6'};transition:transform 300ms cubic-bezier(0.4,0,0.2,1);">
          <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>
        </div>`

    // Border is a box-shadow "ring" (not a real border) so its width can change
    // on hover without shifting layout — a light grey ring at rest, replaced by
    // a thicker accent-colored ring + elevation shadow on hover (see the
    // [data-smp-card]:hover rule below).
    const baseShadow = CARD_SHADOW_PRESETS[data.cardShadow] ?? CARD_SHADOW_PRESETS.none
    const baseBorderWidth = data.borderWidth ?? 1
    const baseBoxShadow = baseShadow === 'none'
      ? `0 0 0 ${baseBorderWidth}px ${data.defaultBorderColor || '#e5e7eb'}`
      : `0 0 0 ${baseBorderWidth}px ${data.defaultBorderColor || '#e5e7eb'}, ${baseShadow}`

    return `<div data-smp-card style="display:flex;flex-direction:column;flex:1;position:relative;cursor:pointer;transition:box-shadow 300ms cubic-bezier(0.4,0,0.2,1),transform 300ms cubic-bezier(0.4,0,0.2,1);${wrapperStyle}box-shadow:${baseBoxShadow};border-radius:${data.hoverBorderRadius ?? data.cardBorderRadius}px;">
      <div style="position:relative;overflow:hidden;border-radius:${data.hoverBorderRadius ?? data.cardBorderRadius}px ${data.hoverBorderRadius ?? data.cardBorderRadius}px 0 0;margin:0 -${cardPad}px;">
        <div style="padding:0 ${cardPad}px;">
          ${imageHtml}
        </div>
        ${viewProductOverlay}
      </div>
      <div style="display:flex;flex-direction:column;gap:0px;margin-top:0.625rem;">
        ${nameHtml}
        ${priceRow}
        ${colorsHtml}
      </div>
    </div>`
  }).join('')

  return `<section data-component-title="Ru2-Show-Multiple-Products" data-component-props="${encodeURIComponent(JSON.stringify(data))}" style="background:${data.bgColor};padding:0 0 ${data.paddingY}px;${fontCss(undefined, data.fontFamily)}">
<style>
  @media(max-width:1024px){[data-showmulti-grid]{grid-template-columns:repeat(3,1fr)!important;}}
  @media(max-width:768px){[data-showmulti-grid]{grid-template-columns:repeat(2,1fr)!important;}}
  @media(max-width:480px){[data-showmulti-grid]{grid-template-columns:1fr!important;}}
  [data-smp-card]:hover{box-shadow:0 0 0 ${data.borderWidth ?? 1}px ${data.hoverBorderColor || '#0f1f4d'},${CARD_SHADOW_PRESETS['shadow-xl']}!important;transform:translateY(-4px) scale(1.02)!important;}
  [data-smp-card]:hover [data-smp-overlay],[data-smp-card]:hover [data-smp-viewbtn],[data-smp-card]:hover [data-smp-arrow]{opacity:1!important;}
  ${data.imageHoverZoom !== false ? `[data-smp-card]:hover [data-smp-image]{transform:scale(${1 + (data.imageHoverZoomAmount ?? 6) / 100})!important;}` : ''}
  /* Touch devices (tablet/mobile) can't rely on :hover to reveal these —
     keep them visible so the "View Product"/arrow buttons stay reachable. */
  @media(hover:none){
    [data-smp-overlay],[data-smp-viewbtn],[data-smp-arrow]{opacity:1!important;}
  }
</style>
  <div style="max-width:${data.contentMaxWidth ?? 1440}px;margin:0 auto;width:100%;box-sizing:border-box;padding-left:min(${data.paddingX ?? 16}px,6vw);padding-right:min(${data.paddingX ?? 16}px,6vw);${data.showSectionHeader ? '' : `padding-top:${data.paddingY ?? 25}px;`}">
    ${sectionHeaderHtml}
    <div data-showmulti-grid="true" style="display:grid;grid-template-columns:repeat(${cols},1fr);gap:1rem;">
      ${productsHtml}
    </div>
  </div>
</section>`
}

// ─── Ru4-Product-Card ───────────────────────────────────────────────────────
// A plain product grid: image, an optional thin divider, then a centered
// name + price (no hover overlay/arrow like Ru2's grid). First real caller of
// renderProductCardBody/productCardWrapperStyle, the shared helpers above
// that the other three "Show * Products" blocks ended up not needing.

export interface Ru4ProductCardData extends ProductCardStyleData {
  products: Product[]
  columns: number
  gap: number
  bgColor: string
  paddingY: number
  paddingX: number
  contentMaxWidth: number
  showSectionHeader: boolean
  sectionTitle: string
  titleColor: string
  sectionTitleFont: string
  fontFamily: string
  productNameFont: string
  priceFont: string
  showDivider: boolean
  dividerColor: string

  // Live products, fetched client-side from /api/products (see loadProductGrid
  // in rubikx-hydration.client.ts) instead of the hand-entered list below.
  // Builder-preview only — this Nuxt app's hydration plugin never runs on the
  // published Odoo page, so making this live there too needs a matching
  // script on that side; off by default, falls back to `products` above.
  useBackendProducts: boolean
  backendProductIds: string
  backendMaxItems: number
}

// Shown both as the block's own defaults and as the renderer's fallback
// whenever `products` is empty (e.g. nothing picked yet from the product
// picker) — so the grid always reads as a working sample instead of an
// empty "No products added" state.
const ru4ProductCardPlaceholderProducts: Product[] = [
  { imageUrl: '', name: 'Product 1', price: '$0.00', oldPrice: '', buttonLabel: 'View Product', buttonUrl: '#', colors: '' },
  { imageUrl: '', name: 'Product 2', price: '$0.00', oldPrice: '', buttonLabel: 'View Product', buttonUrl: '#', colors: '' },
  { imageUrl: '', name: 'Product 3', price: '$0.00', oldPrice: '', buttonLabel: 'View Product', buttonUrl: '#', colors: '' },
  { imageUrl: '', name: 'Product 4', price: '$0.00', oldPrice: '', buttonLabel: 'View Product', buttonUrl: '#', colors: '' },
]

export const ru4ProductCardDefaults: Ru4ProductCardData = {
  products: ru4ProductCardPlaceholderProducts,
  columns: 4,
  gap: 24,
  bgColor: '#ffffff',
  paddingY: 32,
  paddingX: 16,
  contentMaxWidth: 1440,
  showSectionHeader: false,
  sectionTitle: 'Featured Products',
  titleColor: '#111827',
  sectionTitleFont: '',
  fontFamily: '',
  productNameFont: '',
  priceFont: '',
  showDivider: true,
  dividerColor: '#e5e7eb',
  useBackendProducts: false,
  backendProductIds: '',
  backendMaxItems: 12,
  ...productCardStyleDefaults,
  cardLayout: 'centered',
  cardBorderRadius: 8,
  cardShadow: 'shadow-sm',
  cardPadding: 12,
  showButton: false,
}

export const ru4ProductCardFields: FieldConfig[] = [
  { key: '_h_header', label: 'Section Header', type: 'header' },
  { key: 'showSectionHeader', label: 'Show Section Title', type: 'toggle' },
  { key: 'sectionTitle', label: 'Section Title', type: 'text', placeholder: 'Featured Products' },
  { key: 'titleColor', label: 'Title Colour', type: 'color' },

  { key: '_h_layout', label: 'Layout', type: 'header' },
  { key: 'bgColor', label: 'Background Colour', type: 'color' },
  { key: 'paddingY', label: 'Vertical Padding', type: 'number', unit: 'px', step: 4, placeholder: '32' },
  { key: 'paddingX', label: 'Horizontal Padding', type: 'number', unit: 'px', step: 4, placeholder: '16' },
  { key: 'contentMaxWidth', label: 'Content Max Width', type: 'number', unit: 'px', step: 10, placeholder: '1440' },
  { key: 'columns', label: 'Columns', type: 'select', options: ['1', '2', '3', '4', '5', '6'] },
  { key: 'gap', label: 'Grid Gap', type: 'number', unit: 'px', step: 2, placeholder: '24' },

  { key: '_h_divider', label: 'Divider', type: 'header' },
  { key: 'showDivider', label: 'Show Divider Line', type: 'toggle' },
  { key: 'dividerColor', label: 'Divider Colour', type: 'color' },

  { key: '_h_font', label: 'Fonts', type: 'header' },
  fontField('fontFamily', 'Font Family'),
  fontField('sectionTitleFont', 'Section Title Font'),
  fontField('productNameFont', 'Product Name Font'),
  fontField('priceFont', 'Price Font'),

  { key: '_h_products', label: 'Products', type: 'header' },
  { key: 'useBackendProducts', label: 'Use Products From Backend', type: 'toggle', siteSpecific: true, cloneValue: false },
  { key: 'backendProductIds', label: 'Product IDs (blank = all)', type: 'text', placeholder: 'e.g. 12, 45, 103', siteSpecific: true, visibleIf: (d) => d.useBackendProducts === true },
  { key: 'backendMaxItems', label: 'Max Products Shown', type: 'number', step: 1, placeholder: '12', visibleIf: (d) => d.useBackendProducts === true },
  {
    key: 'products', label: 'Products', type: 'list', siteSpecific: true,
    visibleIf: (d) => d.useBackendProducts !== true,
    listFields: [
      { key: 'imageUrl', label: 'Image', type: 'image', noAspectRatio: true },
      { key: 'name', label: 'Product Name', type: 'text' },
      { key: 'price', label: 'Price', type: 'text' },
      { key: 'oldPrice', label: 'Old Price (optional)', type: 'text' },
      { key: 'buttonLabel', label: 'Button Text', type: 'text' },
      { key: 'buttonUrl', label: 'Button URL', type: 'url' },
      { key: 'colors', label: 'Color Swatches', type: 'text', placeholder: 'blue, black, #ff0000' },
    ],
  },
]

export function renderRu4ProductCard(data: Ru4ProductCardData): string {
  const cols = Math.min(Math.max(data.columns ?? 4, 1), 6)
  const gap = data.gap ?? 24
  const products = data.products?.length ? data.products : ru4ProductCardPlaceholderProducts

  const sectionHeaderHtml = data.showSectionHeader
    ? `<div style="margin-bottom:1.5rem;">
      <h2 style="margin:0;font-size:min(1.75rem,7vw);font-weight:600;color:${data.titleColor || '#111827'};${fontCss(data.sectionTitleFont, data.fontFamily)}">${data.sectionTitle}</h2>
    </div>`
    : ''

  const wrapperStyle = productCardWrapperStyle(data)
  const nameFontCss = `${fontCss(data.productNameFont, data.fontFamily)}font-weight:700;`
  const priceFontCss = `${fontCss(data.priceFont, data.fontFamily)}color:#6b7280;`

  const productsHtml = products.map(product => {
    const imageSrc = productImageSrc(product.imageUrl)
    const imageHtml = imageSrc
      ? `<img src="${imageSrc}" alt="${product.name}" style="width:100%;aspect-ratio:1/1;object-fit:contain;display:block;background:${data.imageBgColor || '#ffffff'};" />`
      : `<div style="width:100%;aspect-ratio:1/1;display:flex;align-items:center;justify-content:center;background:${data.imageBgColor || '#f3f4f6'};">
          <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>
        </div>`

    const dividerHtml = data.showDivider !== false
      ? `<div style="border-top:1px solid ${data.dividerColor || '#e5e7eb'};"></div>`
      : ''

    return `<a href="${product.buttonUrl || '#'}" data-ru4pc-card="true" style="${wrapperStyle}overflow:hidden;display:block;text-decoration:none;color:inherit;">
      ${imageHtml}
      ${dividerHtml}
      <div style="padding:${data.cardPadding ?? 12}px;">
        ${renderProductCardBody(product, { ...data, showButton: false }, nameFontCss, priceFontCss)}
      </div>
    </a>`
  }).join('')

  return `<section data-component-title="Ru4-Product-Card" data-component-props="${encodeURIComponent(JSON.stringify(data))}" style="background:${data.bgColor};padding:${data.paddingY}px 0;${fontCss(undefined, data.fontFamily)}">
<style>
  @media(max-width:1024px){[data-ru4pc-grid]{grid-template-columns:repeat(3,1fr)!important;}}
  @media(max-width:768px){[data-ru4pc-grid]{grid-template-columns:repeat(2,1fr)!important;}}
  @media(max-width:480px){[data-ru4pc-grid]{grid-template-columns:1fr!important;}}
  [data-ru4pc-card]{transition:box-shadow 0.2s ease,transform 0.2s ease;cursor:pointer;}
  [data-ru4pc-card]:hover{box-shadow:0 4px 6px -1px rgba(0,0,0,0.1),0 2px 4px -2px rgba(0,0,0,0.1);transform:translateY(-2px);}
</style>
  <div style="max-width:${data.contentMaxWidth ?? 1440}px;margin:0 auto;width:100%;box-sizing:border-box;padding-left:min(${data.paddingX ?? 16}px,6vw);padding-right:min(${data.paddingX ?? 16}px,6vw);">
    ${sectionHeaderHtml}
    <div
      data-ru4pc-grid="true"
      style="display:grid;grid-template-columns:repeat(${cols},1fr);gap:${gap}px;"${data.useBackendProducts ? `
      data-rubikx-component="ProductGrid"
      data-on-mount="loadProductGrid"` : ''}
    >
      ${productsHtml}
    </div>
  </div>
</section>`
}

// ─── Ru1-Announcement Bar ──────────────────────────────────────────────────────────


export interface Ru1AnnouncementBarData {
  fontFamily: string
  message: string
  textFont: string
  bgColor: string
  textColor: string
  align: string
  fontSize: number
  fontWeight: string
  paddingY: number
}

export const ru1AnnouncementBarDefaults: Ru1AnnouncementBarData = {
  fontFamily: '',
  message: 'Join us in Denver from June 7 – 9 to see what’s coming next',
  textFont: '',
  bgColor: '#4f46e5',
  textColor: '#ffffff',
  align: 'center',
  fontSize: 15,
  fontWeight: 'Medium',
  paddingY: 12,
}

export const ru1AnnouncementBarFields: FieldConfig[] = [
  { key: '_h_font', label: 'Font', type: 'header' },
  fontField('fontFamily', 'Font Family'),

  { key: '_h_content', label: 'Content', type: 'header' },
  { key: 'message',   label: 'Message',            type: 'text', placeholder: 'e.g. Join us in Denver…' },
  fontField('textFont', 'Text Font'),

  { key: '_h_style', label: 'Style', type: 'header' },
  { key: 'bgColor',    label: 'Background Colour', type: 'color' },
  { key: 'textColor',  label: 'Text Colour',       type: 'color' },
  { key: 'align',      label: 'Alignment',         type: 'select', options: ['left', 'center', 'right'] },
  { key: 'fontSize',   label: 'Font Size',         type: 'number', unit: 'px', step: 1, placeholder: '15' },
  { key: 'fontWeight', label: 'Text Weight',       type: 'select', options: ['Normal', 'Medium', 'Semibold', 'Bold'] },
  { key: 'paddingY',   label: 'Vertical Padding',  type: 'number', unit: 'px', step: 2, placeholder: '12' },
]

export function renderRu1AnnouncementBar(data: Ru1AnnouncementBarData): string {
  const justify = data.align === 'left' ? 'flex-start' : data.align === 'right' ? 'flex-end' : 'center'
  const weightMap: Record<string, string> = { Normal: '400', Medium: '500', Semibold: '600', Bold: '700' }
  const weight = weightMap[data.fontWeight] ?? '500'

  // Font size clamps down on narrow viewports (min(px, vw)) so a large
  // configured size never overflows a phone screen, and the message wraps
  // safely instead of forcing horizontal scroll on a long single line.
  return `<section data-component-title="Ru1-Announcement Bar" data-component-props="${encodeURIComponent(JSON.stringify(data))}" style="${fontCss(undefined, data.fontFamily)}">
  <div style="background:${data.bgColor};padding:${data.paddingY}px min(1rem,4vw);display:flex;justify-content:${justify};align-items:center;text-align:center;box-sizing:border-box;">
    <span style="color:${data.textColor};font-size:min(${data.fontSize}px,5vw);font-weight:${weight};line-height:1.4;max-width:100%;overflow-wrap:break-word;${fontCss(data.textFont, data.fontFamily)}">${data.message}</span>
  </div>
</section>`
}

// ─── Ru2-Scrolling Ticker ────────────────────────────────────────────────────
// A horizontally auto-scrolling row of short phrases separated by a
// configurable icon. The track renders its item sequence twice back-to-back
// and animates translateX(0 → -50%) — since the second copy is identical to
// the first, the loop point lands on a visually identical frame, so it reads
// as an infinite scroll with no seam or reset jump. Template is dark,
// matching Ru1-Announcement Bar.


// Solid shapes (fill="currentColor") for the separator dropdown — kept local
// to this block rather than in useIconSvg.ts, whose icon() helper is built
// for stroke-only outline icons (search/cart/user); a solid Dot in
// particular has no outline equivalent.
// width/height kept small and fixed (10px) — these are inline text
// separators, not standalone icons, so they should read as punctuation
// alongside the ticker text, not compete with it visually.
export const RU2_TICKER_ICONS: Record<string, string> = {
  // Classic 5-point star — the earlier 4-point sparkle's concave waist wasn't
  // visible at 10px and just read as a plus sign.
  Star: '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10" viewBox="0 0 24 24" fill="currentColor"><path d="M10.788 3.21c.448-1.077 1.976-1.077 2.424 0l2.082 5.007 5.404.433c1.164.093 1.636 1.545.749 2.305l-4.117 3.527 1.257 5.273c.271 1.136-.964 2.033-1.96 1.425L12 18.354 7.373 21.18c-.996.608-2.231-.29-1.96-1.425l1.257-5.273-4.117-3.527c-.887-.76-.415-2.212.749-2.305l5.404-.433 2.082-5.007Z"/></svg>',
  Dot: '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10" viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="12" r="4"/></svg>',
  Cross: '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="4"><path stroke-linecap="round" d="M6 6l12 12M6 18 18 6"/></svg>',
  Diamond: '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2 22 12 12 22 2 12 Z"/></svg>',
  // 4-point compass-star with concave sides between points — a distinct
  // shape from the plain-edged Diamond above and the 5-point Star.
  Sparkle: '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2 L14 10 L22 12 L14 14 L12 22 L10 14 L2 12 L10 10 Z"/></svg>',
  Plus: '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path stroke-linecap="round" d="M12 4v16M4 12h16"/></svg>',
  Slash: '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path stroke-linecap="round" d="M17 5 7 19"/></svg>',
  Triangle: '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10" viewBox="0 0 24 24" fill="currentColor"><path d="M12 3 21 20 3 20 Z"/></svg>',
}

export interface Ru2ScrollingTickerItem {
  text: string
}

export interface Ru2ScrollingTickerData {
  fontFamily: string
  items: Ru2ScrollingTickerItem[]
  icon: string
  bgColor: string
  textColor: string
  iconColor: string
  fontSize: number
  fontWeight: string
  letterSpacing: number
  paddingY: number
  speed: number
  textFont: string
}

export const ru2ScrollingTickerDefaults: Ru2ScrollingTickerData = {
  fontFamily: '',
  items: [
    { text: 'GET AROUND' },
    { text: 'AIM HIGH' },
    { text: 'LIE LOW' },
    { text: 'SUIT UP' },
    { text: 'COOL DOWN' },
    { text: 'STAY CENTERED' },
  ],
  icon: 'Star',
  bgColor: '#1f2430',
  textColor: '#aab2c5',
  iconColor: '#6b7488',
  fontSize: 14,
  fontWeight: 'Semibold',
  letterSpacing: 1,
  paddingY: 14,
  speed: 25,
  textFont: '',
}

export const ru2ScrollingTickerFields: FieldConfig[] = [
  { key: '_h_font', label: 'Font', type: 'header' },
  fontField('fontFamily', 'Font Family'),

  { key: '_h_content', label: 'Content', type: 'header' },
  {
    key: 'items',
    label: 'Ticker Items',
    type: 'list',
    listFields: [
      { key: 'text', label: 'Text', type: 'text', placeholder: 'e.g. GET AROUND' },
    ],
  },
  { key: 'icon', label: 'Separator Icon', type: 'select', options: Object.keys(RU2_TICKER_ICONS) },
  fontField('textFont', 'Text Font'),

  { key: '_h_style', label: 'Style', type: 'header' },
  { key: 'bgColor',       label: 'Background Colour',   type: 'color' },
  { key: 'textColor',     label: 'Text Colour',         type: 'color' },
  { key: 'iconColor',     label: 'Icon Colour',         type: 'color' },
  { key: 'fontSize',      label: 'Font Size',           type: 'number', unit: 'px', step: 1, placeholder: '14' },
  { key: 'fontWeight',    label: 'Text Weight',         type: 'select', options: ['Normal', 'Medium', 'Semibold', 'Bold'] },
  { key: 'letterSpacing', label: 'Letter Spacing (px)', type: 'number', step: 0.5, placeholder: '1' },
  { key: 'paddingY',      label: 'Vertical Padding',    type: 'number', unit: 'px', step: 2, placeholder: '14' },

  { key: '_h_motion', label: 'Motion', type: 'header' },
  { key: 'speed', label: 'Scroll Speed (secs per loop)', type: 'number', step: 1, placeholder: '25' },
]

export function renderRu2ScrollingTicker(data: Ru2ScrollingTickerData): string {
  const weightMap: Record<string, string> = { Normal: '400', Medium: '500', Semibold: '600', Bold: '700' }
  const weight = weightMap[data.fontWeight] ?? '600'
  const letterSpacing = data.letterSpacing ? `letter-spacing:${data.letterSpacing}px;` : ''
  const iconSvg = RU2_TICKER_ICONS[data.icon] ?? RU2_TICKER_ICONS.Star

  const itemHtml = (data.items ?? []).map((item) =>
    `<span style="display:inline-flex;align-items:center;flex-shrink:0;">
      <span data-ru2-ticker-text style="color:${data.textColor};font-size:${data.fontSize}px;font-weight:${weight};white-space:nowrap;${letterSpacing}${fontCss(data.textFont, data.fontFamily)}">${item.text}</span>
      <span data-ru2-ticker-icon style="display:inline-flex;align-items:center;color:${data.iconColor};margin:0 1.5rem;flex-shrink:0;">${iconSvg}</span>
    </span>`
  ).join('')

  // Rendered twice so translateX(-50%) always lands the second copy exactly
  // where the first started — see comment above the section for why.
  const track = itemHtml + itemHtml

  const mobileFontSize = Math.max(10, Math.round((data.fontSize ?? 14) * 0.85))

  return `<section data-component-title="Ru2-Scrolling Ticker" data-component-props="${encodeURIComponent(JSON.stringify(data))}" style="${fontCss(undefined, data.fontFamily)}">
  <style>
    @keyframes ru2-ticker-scroll { from { transform: translateX(0); } to { transform: translateX(-50%); } }
    @media(max-width:640px){
      [data-ru2-ticker-text]{font-size:${mobileFontSize}px!important;}
      [data-ru2-ticker-icon]{margin:0 0.85rem!important;}
    }
  </style>
  <div style="background:${data.bgColor};padding:${data.paddingY}px 0;overflow:hidden;box-sizing:border-box;">
    <div style="display:inline-flex;width:max-content;animation:ru2-ticker-scroll ${data.speed}s linear infinite;">
      ${track}
    </div>
  </div>
</section>`
}

// ─── Ru1-Sign In ─────────────────────────────────────────────────────────────
// A standalone, centered sign-in card: title, email/password fields (with a
// show/hide toggle on the password field), a "forgot password" link, a
// full-width submit button and a "Register here" line. Purely presentational
// markup — like every other block here, wiring the form up to a real
// authentication endpoint is a separate concern outside this renderer.


// Eye / eye-slash toggle icons for the password field — kept local to this
// block (same convention as RU2_TICKER_ICONS above) since nothing else in
// the codebase needs a password-visibility icon pair yet.
const ru1SignInEyeIcon = `<svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.75" stroke="currentColor" style="height:20px;width:20px;" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M2.036 12.322a1.012 1.012 0 010-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178z"/><path stroke-linecap="round" stroke-linejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"/></svg>`
const ru1SignInEyeSlashIcon = `<svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.75" stroke="currentColor" style="height:20px;width:20px;" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M3.98 8.223A10.477 10.477 0 001.934 12C3.226 16.338 7.244 19.5 12 19.5c.993 0 1.953-.138 2.863-.395M6.228 6.228A10.451 10.451 0 0112 4.5c4.756 0 8.773 3.162 10.065 7.498a10.522 10.522 0 01-4.293 5.774M6.228 6.228L3 3m3.228 3.228l3.65 3.65m7.894 7.894L21 21m-3.228-3.228l-3.65-3.65m0 0a3 3 0 10-4.243-4.243m4.242 4.242L9.88 9.88"/></svg>`

export interface Ru1SignInData {
  fontFamily: string

  sectionBgColor: string
  bgImage: string
  overlayColor: string
  overlayOpacity: number
  bgImageAspectRatio: string
  paddingY: number

  cardBgColor: string
  cardOpacity: number
  cardBorderRadius: number
  cardMaxWidth: number

  title: string
  titleColor: string
  titleSize: number
  titleFontWeight: string
  titleFont: string

  labelColor: string
  labelFont: string
  inputBorderColor: string
  inputBgColor: string
  inputTextColor: string
  inputRadius: number

  emailLabel: string
  emailPlaceholder: string
  passwordLabel: string
  passwordPlaceholder: string

  showForgotPassword: boolean
  forgotPasswordLabel: string
  forgotPasswordHref: string
  forgotPasswordColor: string

  submitLabel: string
  submitBgColor: string
  submitTextColor: string
  submitRadius: number
  buttonFont: string

  showRegisterLink: boolean
  registerText: string
  registerLinkLabel: string
  registerLinkHref: string
  registerTextColor: string
  registerLinkColor: string

  // Optional "Select a department" panel — off by default (today's single
  // centered card). Turning it on reveals the fields below it and switches
  // the card to a two-column layout: panel on the left, card on the right.
  showDepartmentPanel: boolean
  departmentPanelBgColor: string
  departmentPanelBgOpacity: number
  departmentPanelPaddingY: number
  departmentPanelPaddingX: number
  departmentPanelTitle: string
  departmentPanelTitleColor: string
  departmentPanelSubtitle: string
  departmentPanelSubtitleColor: string
  departments: { label: string; href: string; bgColor: string; textColor: string }[]
  // Shared across every department button — not per-button.
  departmentButtonsOpacity: number
  infoBoxBgColor: string
  infoBoxBgOpacity: number
  infoIconStyle: 'outline' | 'filled'
  infoIconColor: string
  infoTitle: string
  infoTitleColor: string
  infoText: string
}

export const ru1SignInDefaults: Ru1SignInData = {
  fontFamily: '',

  sectionBgColor: '#ffffff',
  bgImage: '',
  overlayColor: '#000000',
  overlayOpacity: 0,
  bgImageAspectRatio: 'Auto',
  paddingY: 64,

  cardBgColor: '#ffffff',
  cardOpacity: 100,
  cardBorderRadius: 16,
  cardMaxWidth: 880,

  title: 'Sign In',
  titleColor: '#0a1e5e',
  titleSize: 28,
  titleFontWeight: '600',
  titleFont: '',

  labelColor: '#0a1e5e',
  labelFont: '',
  inputBorderColor: '#d1d5db',
  inputBgColor: '#ffffff',
  inputTextColor: '#111827',
  inputRadius: 8,

  emailLabel: 'Email',
  emailPlaceholder: 'Enter your email',
  passwordLabel: 'Password',
  passwordPlaceholder: '',

  showForgotPassword: true,
  forgotPasswordLabel: 'Forgot/Reset your password?',
  forgotPasswordHref: '/password/reset',
  forgotPasswordColor: '#0a1e5e',

  submitLabel: 'Sign in',
  submitBgColor: '#0a1e5e',
  submitTextColor: '#ffffff',
  submitRadius: 8,
  buttonFont: '',

  showRegisterLink: true,
  registerText: "Don't have an account ",
  registerLinkLabel: 'Register here',
  registerLinkHref: '/registration',
  registerTextColor: '#374151',
  registerLinkColor: '#0a1e5e',

  showDepartmentPanel: false,
  departmentPanelBgColor: '#0a1e3f',
  departmentPanelBgOpacity: 100,
  departmentPanelPaddingY: 48,
  departmentPanelPaddingX: 40,
  departmentPanelTitle: 'Select a department',
  departmentPanelTitleColor: '#ffffff',
  departmentPanelSubtitle: 'Choose your store to continue',
  departmentPanelSubtitleColor: '#cbd5e1',
  departments: [
    { label: 'Bender', href: '#', bgColor: '#1d4ed8', textColor: '#ffffff' },
    { label: 'Plimpton', href: '#', bgColor: '#065f46', textColor: '#ffffff' },
    { label: 'Pex Universe', href: '#', bgColor: '#78350f', textColor: '#ffffff' },
    { label: 'RJ Murray', href: '#', bgColor: '#7f1d4e', textColor: '#ffffff' },
    { label: 'Coastal', href: '#', bgColor: '#3730a3', textColor: '#ffffff' },
  ],
  departmentButtonsOpacity: 100,
  infoBoxBgColor: '#ffffff',
  infoBoxBgOpacity: 8,
  infoIconStyle: 'outline',
  infoIconColor: '#60a5fa',
  infoTitle: 'Login Information',
  infoTitleColor: '#ffffff',
  infoText: 'If you are logging for the first time, please use the reset password button to set your password. Otherwise, please use your username and password to log into the store.',
}

export const ru1SignInFields: FieldConfig[] = [
  { key: '_h_font', label: 'Font', type: 'header' },
  fontField('fontFamily', 'Font Family'),

  { key: '_h_section', label: 'Section', type: 'header' },
  { key: 'sectionBgColor', label: 'Background Colour', type: 'color' },
  { key: 'bgImage', label: 'Background Image', type: 'image', noAspectRatio: true },
  { key: 'overlayColor', label: 'Overlay Colour', type: 'color' },
  { key: 'overlayOpacity', label: 'Overlay Opacity (0-100)', type: 'number', step: 5, placeholder: '0' },
  { key: 'bgImageAspectRatio', label: 'Background Image Aspect Ratio', type: 'select', options: ['Auto', 'Wide (16:9)', 'Standard (4:3)', 'Square (1:1)', 'Tall (3:4)', 'Cinematic (21:9)'] },
  { key: 'paddingY', label: 'Vertical Padding', type: 'number', unit: 'px', step: 4, placeholder: '64' },

  { key: '_h_card', label: 'Card', type: 'header' },
  { key: 'cardBgColor', label: 'Card Background', type: 'color' },
  { key: 'cardOpacity', label: 'Card Opacity (%)', type: 'number', unit: '%', step: 5, placeholder: '100' },
  { key: 'cardBorderRadius', label: 'Card Corner Radius', type: 'number', unit: 'px', step: 1, placeholder: '16' },
  { key: 'cardMaxWidth', label: 'Card Width', type: 'number', unit: 'px', step: 10, placeholder: '880' },

  { key: '_h_title', label: 'Title', type: 'header' },
  { key: 'title', label: 'Title Text', type: 'text', placeholder: 'e.g. Sign In' },
  { key: 'titleColor', label: 'Title Colour', type: 'color' },
  { key: 'titleSize', label: 'Title Size', type: 'number', unit: 'px', step: 1, placeholder: '28' },
  { key: 'titleFontWeight', label: 'Title Font Weight', type: 'select', options: ['400', '500', '600', '700', '800'] },
  fontField('titleFont', 'Title Font'),

  { key: '_h_fieldstyle', label: 'Field Style', type: 'header' },
  { key: 'labelColor', label: 'Label Colour', type: 'color' },
  fontField('labelFont', 'Label Font'),
  { key: 'inputBorderColor', label: 'Input Border Colour', type: 'color' },
  { key: 'inputBgColor', label: 'Input Background', type: 'color' },
  { key: 'inputTextColor', label: 'Input Text Colour', type: 'color' },
  { key: 'inputRadius', label: 'Input Corner Radius', type: 'number', unit: 'px', step: 1, placeholder: '8' },
  { key: 'emailLabel', label: 'Email Label', type: 'text', placeholder: 'Email' },
  { key: 'emailPlaceholder', label: 'Email Placeholder', type: 'text', placeholder: 'Enter your email' },
  { key: 'passwordLabel', label: 'Password Label', type: 'text', placeholder: 'Password' },
  { key: 'passwordPlaceholder', label: 'Password Placeholder', type: 'text' },

  { key: '_h_forgot', label: 'Forgot Password', type: 'header' },
  { key: 'showForgotPassword', label: 'Show Link', type: 'toggle' },
  { key: 'forgotPasswordLabel', label: 'Link Text', type: 'text', placeholder: 'Forgot/Reset your password?' },
  { key: 'forgotPasswordHref', label: 'Link URL', type: 'url', placeholder: '/password/reset' },
  { key: 'forgotPasswordColor', label: 'Link Colour', type: 'color' },

  { key: '_h_submit', label: 'Submit Button', type: 'header' },
  { key: 'submitLabel', label: 'Button Text', type: 'text', placeholder: 'Sign in' },
  { key: 'submitBgColor', label: 'Button Background', type: 'color' },
  { key: 'submitTextColor', label: 'Button Text Colour', type: 'color' },
  { key: 'submitRadius', label: 'Button Corner Radius', type: 'number', unit: 'px', step: 1, placeholder: '8' },
  fontField('buttonFont', 'Button Font'),

  { key: '_h_register', label: 'Register Link', type: 'header' },
  { key: 'showRegisterLink', label: 'Show Register Line', type: 'toggle' },
  { key: 'registerText', label: 'Text', type: 'text', placeholder: "Don't have an account " },
  { key: 'registerLinkLabel', label: 'Link Label', type: 'text', placeholder: 'Register here' },
  { key: 'registerLinkHref', label: 'Link URL', type: 'url', placeholder: '/registration' },
  { key: 'registerTextColor', label: 'Text Colour', type: 'color' },
  { key: 'registerLinkColor', label: 'Link Colour', type: 'color' },

  { key: '_h_departmentpanel', label: 'Department Panel', type: 'header' },
  { key: 'showDepartmentPanel', label: 'Show Department Panel', type: 'toggle' },
  { key: 'departmentPanelBgColor', label: 'Panel Background Colour', type: 'color', visibleIf: (d) => d.showDepartmentPanel === true },
  { key: 'departmentPanelBgOpacity', label: 'Panel Background Opacity (%)', type: 'number', unit: '%', step: 5, placeholder: '100', visibleIf: (d) => d.showDepartmentPanel === true },
  { key: 'departmentPanelPaddingY', label: 'Panel Vertical Padding', type: 'number', unit: 'px', step: 4, placeholder: '48', visibleIf: (d) => d.showDepartmentPanel === true },
  { key: 'departmentPanelPaddingX', label: 'Panel Horizontal Padding', type: 'number', unit: 'px', step: 4, placeholder: '40', visibleIf: (d) => d.showDepartmentPanel === true },
  { key: 'departmentPanelTitle', label: 'Panel Title', type: 'text', placeholder: 'Select a department', visibleIf: (d) => d.showDepartmentPanel === true },
  { key: 'departmentPanelTitleColor', label: 'Panel Title Colour', type: 'color', visibleIf: (d) => d.showDepartmentPanel === true },
  { key: 'departmentPanelSubtitle', label: 'Panel Subtitle', type: 'text', placeholder: 'Choose your store to continue', visibleIf: (d) => d.showDepartmentPanel === true },
  { key: 'departmentPanelSubtitleColor', label: 'Panel Subtitle Colour', type: 'color', visibleIf: (d) => d.showDepartmentPanel === true },
  {
    key: 'departments', label: 'Departments', type: 'list', visibleIf: (d) => d.showDepartmentPanel === true,
    listFields: [
      { key: 'label', label: 'Label', type: 'text', placeholder: 'e.g. Bender' },
      { key: 'href', label: 'URL', type: 'url', placeholder: 'e.g. /bender' },
      { key: 'bgColor', label: 'Background Colour', type: 'color' },
      { key: 'textColor', label: 'Text Colour', type: 'color' },
    ],
  },
  { key: 'departmentButtonsOpacity', label: 'Buttons Opacity (%)', type: 'number', unit: '%', step: 5, placeholder: '100', visibleIf: (d) => d.showDepartmentPanel === true },
  { key: 'infoBoxBgColor', label: 'Info Box Background Colour', type: 'color', visibleIf: (d) => d.showDepartmentPanel === true },
  { key: 'infoBoxBgOpacity', label: 'Info Box Background Opacity (%)', type: 'number', unit: '%', step: 5, placeholder: '8', visibleIf: (d) => d.showDepartmentPanel === true },
  { key: 'infoIconStyle', label: 'Info Icon Style', type: 'select', options: ['outline', 'filled'], visibleIf: (d) => d.showDepartmentPanel === true },
  { key: 'infoIconColor', label: 'Info Icon Colour', type: 'color', visibleIf: (d) => d.showDepartmentPanel === true },
  { key: 'infoTitle', label: 'Info Title', type: 'text', placeholder: 'Login Information', visibleIf: (d) => d.showDepartmentPanel === true },
  { key: 'infoTitleColor', label: 'Info Title Colour', type: 'color', visibleIf: (d) => d.showDepartmentPanel === true },
  { key: 'infoText', label: 'Info Text', type: 'textarea', visibleIf: (d) => d.showDepartmentPanel === true },
]

// Solid variant for the department panel's info icon — icon()/useIconSvg.ts only holds outline paths.
const ru1SignInInfoIconFilled = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" width="20" height="20" aria-hidden="true"><path fill-rule="evenodd" clip-rule="evenodd" d="M2.25 12c0-5.385 4.365-9.75 9.75-9.75s9.75 4.365 9.75 9.75-4.365 9.75-9.75 9.75S2.25 17.385 2.25 12Zm8.706-1.442c1.146-.573 2.437.463 2.126 1.706l-.709 2.836.042-.02a.75.75 0 0 1 .67 1.34l-.04.022c-1.147.573-2.438-.463-2.127-1.706l.71-2.836-.042.02a.75.75 0 1 1-.671-1.34l.041-.022ZM12 9a.75.75 0 1 1 0-1.5.75.75 0 0 1 0 1.5Z"/></svg>`

export function renderRu1SignIn(data: Ru1SignInData): string {
  const inputStyle = `display:block;width:100%;box-sizing:border-box;border-radius:${data.inputRadius ?? 8}px;background:${data.inputBgColor};padding:0.625rem 0.875rem;font-size:0.9375rem;color:${data.inputTextColor};border:1px solid ${data.inputBorderColor};outline:none;`
  const labelStyle = `display:block;font-size:0.9375rem;font-weight:600;color:${data.labelColor};margin-bottom:0.5rem;${fontCss(data.labelFont, data.fontFamily)}`

  const forgotHtml = data.showForgotPassword !== false
    ? `<div style="display:flex;justify-content:flex-end;margin:0.75rem 0 1.75rem;">
        <a href="${data.forgotPasswordHref || '#'}" style="font-size:0.875rem;font-weight:700;color:${data.forgotPasswordColor};text-decoration:none;">${data.forgotPasswordLabel}</a>
      </div>`
    : ''

  const registerHtml = data.showRegisterLink !== false
    ? `<p style="margin:1.5rem 0 0;text-align:center;font-size:0.9375rem;color:${data.registerTextColor};">${data.registerText}<a href="${data.registerLinkHref || '#'}" style="color:${data.registerLinkColor};font-weight:700;text-decoration:none;">${data.registerLinkLabel}</a></p>`
    : ''

  // Icon-swap toggle on the password field, same idiom as Ru6-Hamburger-
  // Navbar's menu button: stopImmediatePropagation so the builder's own
  // click-to-select handler on this element doesn't re-fight the toggle,
  // then flip the input's type and both icon spans' display together.
  // setProperty(...,'important') rather than a plain .style.display=
  // assignment — some published-site stylesheets carry their own
  // !important display rule for spans/icons, which a plain assignment
  // loses to (both on first paint and after every click).
  const passwordToggleScript = `event.stopImmediatePropagation();(function(btn){var wrap=btn.closest('[data-ru1signin-pwdwrap]');var input=wrap.querySelector('input');var eye=btn.querySelector('[data-icon-eye]');var slash=btn.querySelector('[data-icon-eye-slash]');var show=input.type==='password';input.type=show?'text':'password';eye.style.setProperty('display',show?'none':'flex','important');slash.style.setProperty('display',show?'flex':'none','important');})(this);`

  const bgImgSrc = productImageSrc(data.bgImage)
  const aspectRatioMap: Record<string, string> = {
    'Wide (16:9)':      'aspect-ratio:16/9;',
    'Standard (4:3)':   'aspect-ratio:4/3;',
    'Square (1:1)':     'aspect-ratio:1/1;',
    'Tall (3:4)':       'aspect-ratio:3/4;',
    'Cinematic (21:9)': 'aspect-ratio:21/9;',
  }
  const bgAspect = (data.bgImageAspectRatio && data.bgImageAspectRatio !== 'Auto')
    ? (aspectRatioMap[data.bgImageAspectRatio] ?? '')
    : ''
  // CSS-only replacement for the old inline <script> that measured the image
  // and set min-height (scripts never run when the storefront inserts this
  // HTML via innerHTML/v-html, so the section collapsed once the card hid).
  // An invisible in-flow <img> shares the section's single grid cell with the
  // card: width:100% + height:auto gives the image's own natural-ratio height
  // (capped at 640px so a tall photo can't blow the section up around a small
  // card), and the section's own background-image still stretches 100% 100%
  // over the whole box. The spacer is skipped when a fixed aspect ratio is
  // chosen, since that ratio then sets the height instead.
  const bgSpacerHtml = (bgImgSrc && !bgAspect)
    ? `<img src="${bgImgSrc}" alt="" aria-hidden="true" style="grid-area:1/1;display:block;width:100%;height:auto;max-height:640px;visibility:hidden;pointer-events:none;" />`
    : ''
  const sectionBgStyle = bgImgSrc
    ? `background-image:url('${bgImgSrc}');background-size:100% 100%;background-position:center;background-repeat:no-repeat;background-color:${data.sectionBgColor};${bgAspect}`
    : `background-color:${data.sectionBgColor};`
  const overlayOpacity = Math.min(100, Math.max(0, data.overlayOpacity ?? 0)) / 100
  const overlayHtml = (bgImgSrc && overlayOpacity > 0)
    ? `<div style="position:absolute;inset:0;background:${hexToRgba(data.overlayColor || '#000000', overlayOpacity)};pointer-events:none;"></div>`
    : ''

  const cardHtml = `<div data-cms-auth-card style="position:relative;width:100%;max-width:${data.cardMaxWidth ?? 880}px;margin:0 auto;background:${hexToRgba(data.cardBgColor, Math.min(100, Math.max(0, data.cardOpacity ?? 100)) / 100)};border-radius:${data.cardBorderRadius ?? 16}px;box-shadow:0 20px 40px rgba(15,23,42,0.08),0 2px 8px rgba(15,23,42,0.06);padding:min(3rem,8vw) min(2.5rem,7vw);box-sizing:border-box;">
    <h2 style="margin:0 0 2rem;text-align:center;font-size:min(${data.titleSize ?? 28}px,8vw);font-weight:${data.titleFontWeight ?? '600'};color:${data.titleColor};${fontCss(data.titleFont, data.fontFamily)}">${data.title}</h2>
    <form data-cms-auth="login">
      <div style="margin-bottom:1.5rem;">
        <label style="${labelStyle}">${data.emailLabel}</label>
        <input type="email" name="email" required placeholder="${data.emailPlaceholder ?? ''}" style="${inputStyle}" />
      </div>
      <div>
        <label style="${labelStyle}">${data.passwordLabel}</label>
        <div data-ru1signin-pwdwrap="true" style="position:relative;">
          <input type="password" name="password" required placeholder="${data.passwordPlaceholder ?? ''}" style="${inputStyle}padding-right:2.75rem;" />
          <button type="button" data-cms-toggle-password onclick="${passwordToggleScript}" aria-label="Show password" style="position:absolute;top:50%;right:0.75rem;transform:translateY(-50%);background:none;border:none;cursor:pointer;padding:0;display:flex;align-items:center;color:#6b7280;">
            <span data-icon-eye style="display:flex!important;">${ru1SignInEyeIcon}</span>
            <span data-icon-eye-slash style="display:none!important;">${ru1SignInEyeSlashIcon}</span>
          </button>
        </div>
      </div>
      ${forgotHtml}
      <div data-cms-turnstile></div>
      <button type="submit" style="width:100%;background:${data.submitBgColor};color:${data.submitTextColor};border:none;border-radius:${data.submitRadius ?? 8}px;padding:0.875rem;font-size:1rem;font-weight:600;cursor:pointer;${fontCss(data.buttonFont, data.fontFamily)}">${data.submitLabel}</button>
    </form>
    ${registerHtml}
  </div>`

  if (!data.showDepartmentPanel) {
    return `<section data-component-title="Ru1-Sign In" data-component-props="${encodeURIComponent(JSON.stringify(data))}" style="position:relative;display:grid;${sectionBgStyle}${fontCss(undefined, data.fontFamily)}">
  ${bgSpacerHtml}
  ${overlayHtml}
  <div style="grid-area:1/1;position:relative;display:flex;align-items:flex-start;min-width:0;padding:min(${data.paddingY}px,10vw) 1rem;">
  ${cardHtml}
  </div>
</section>`
  }

  // "Select a department" panel — left column beside the sign-in card.
  const deptPanelBgOpacity = Math.min(100, Math.max(0, data.departmentPanelBgOpacity ?? 100)) / 100
  const deptPanelBgStyle = `background-color:${hexToRgba(data.departmentPanelBgColor || '#0a1e3f', deptPanelBgOpacity)};`

  const infoBoxBgOpacity = Math.min(100, Math.max(0, data.infoBoxBgOpacity ?? 8)) / 100
  const infoBoxBgStyle = `background:${hexToRgba(data.infoBoxBgColor || '#ffffff', infoBoxBgOpacity)};`

  // Opacity is shared across every button (one control for all of them, not
  // per-button) per how this field was asked for.
  const deptButtonsOpacity = Math.min(100, Math.max(0, data.departmentButtonsOpacity ?? 100)) / 100
  const deptButtonsHtml = (data.departments ?? []).map(btn => `
      <a href="${btn.href || '#'}" class="ru1-dept-btn" style="display:flex;align-items:center;justify-content:space-between;gap:0.5rem;padding:1rem 1.25rem;border-radius:10px;background:${btn.bgColor};color:${btn.textColor || '#ffffff'};text-decoration:none;font-weight:700;font-size:1rem;opacity:${deptButtonsOpacity};box-sizing:border-box;min-width:0;">
        <span style="min-width:0;overflow-wrap:anywhere;">${btn.label}</span>
        <span style="flex:none;display:inline-flex;transform:rotate(-90deg);">${icon('chevronDown', { size: 18 })}</span>
      </a>`).join('')

  const deptPanelHtml = `<div data-ru1-dept-panel style="flex:1 1 380px;min-width:0;box-sizing:border-box;border-radius:${data.cardBorderRadius ?? 16}px;overflow:hidden;position:relative;${deptPanelBgStyle}padding:min(${data.departmentPanelPaddingY ?? 48}px,8vw) min(${data.departmentPanelPaddingX ?? 40}px,7vw);display:flex;flex-direction:column;gap:1.75rem;">
    <style>
      .ru1-dept-btn{transition:transform 0.15s ease;}
      .ru1-dept-btn:hover{transform:scale(0.97);}
      @media (max-width: 480px) {
        [data-ru1-dept-panel] [data-ru1-dept-grid] { grid-template-columns: 1fr; }
        [data-ru1-dept-panel] .ru1-dept-btn { padding: 0.875rem 1rem; font-size: 0.9375rem; }
      }
    </style>
    <div>
      <h2 style="margin:0 0 0.5rem;font-size:min(2rem,7vw);font-weight:700;color:${data.departmentPanelTitleColor};${fontCss(data.titleFont, data.fontFamily)}">${data.departmentPanelTitle}</h2>
      <p style="margin:0;font-size:1rem;color:${data.departmentPanelSubtitleColor};">${data.departmentPanelSubtitle}</p>
    </div>
    <div data-ru1-dept-grid style="display:grid;grid-template-columns:1fr 1fr;gap:1rem;">${deptButtonsHtml}
    </div>
    <div style="display:flex;gap:0.75rem;align-items:flex-start;${infoBoxBgStyle}border:1px solid rgba(255,255,255,0.15);border-radius:12px;padding:1rem;">
      <span style="flex:none;display:inline-flex;color:${data.infoIconColor || '#60a5fa'};">${data.infoIconStyle === 'filled' ? ru1SignInInfoIconFilled : icon('informationCircle', { size: 20 })}</span>
      <div style="min-width:0;">
        <div style="font-weight:700;margin-bottom:0.25rem;color:${data.infoTitleColor};">${data.infoTitle}</div>
        <div style="font-size:0.875rem;line-height:1.6;color:rgba(255,255,255,0.75);">${data.infoText}</div>
      </div>
    </div>
  </div>`

  return `<section data-component-title="Ru1-Sign In" data-component-props="${encodeURIComponent(JSON.stringify(data))}" style="position:relative;display:grid;${sectionBgStyle}${fontCss(undefined, data.fontFamily)}">
  ${bgSpacerHtml}
  ${overlayHtml}
  <div style="grid-area:1/1;position:relative;display:flex;flex-wrap:wrap;align-items:stretch;gap:2rem;min-width:0;padding:min(${data.paddingY}px,10vw) 1rem;">
  ${deptPanelHtml}
  <div style="flex:1 1 380px;min-width:0;display:flex;align-items:center;">${cardHtml}</div>
  </div>
</section>`
}

// ─── Ru1-Sign Up ─────────────────────────────────────────────────────────────
// A standalone, centered sign-up card: title, First Name / Last Name / Email
// fields (each independently toggleable as required, matching the browser's
// native "Please fill out this field" validation), a full-width submit
// button and a "Login here" line. Same conventions as Ru1-Sign In (card
// width/background-image/overlay, colour + font fields) but with no
// password field, matching the reference design. Purely presentational
// markup — wiring the form up to a real account-creation endpoint is a
// separate concern outside this renderer.


export interface Ru1SignUpData {
  fontFamily: string

  sectionBgColor: string
  bgImage: string
  overlayColor: string
  overlayOpacity: number
  bgImageAspectRatio: string
  paddingY: number

  cardBgColor: string
  cardOpacity: number
  cardBorderRadius: number
  cardMaxWidth: number

  title: string
  titleColor: string
  titleSize: number
  titleFontWeight: string
  titleFont: string

  labelColor: string
  labelFont: string
  requiredColor: string
  inputBorderColor: string
  inputBgColor: string
  inputTextColor: string
  inputRadius: number

  firstNameLabel: string
  firstNamePlaceholder: string
  firstNameRequired: boolean
  lastNameLabel: string
  lastNamePlaceholder: string
  lastNameRequired: boolean
  emailLabel: string
  emailPlaceholder: string
  emailRequired: boolean

  submitLabel: string
  submitBgColor: string
  submitTextColor: string
  submitRadius: number
  buttonFont: string

  showLoginLink: boolean
  loginText: string
  loginLinkLabel: string
  loginLinkHref: string
  loginTextColor: string
  loginLinkColor: string
}

export const ru1SignUpDefaults: Ru1SignUpData = {
  fontFamily: '',

  sectionBgColor: '#ffffff',
  bgImage: '',
  overlayColor: '#000000',
  overlayOpacity: 0,
  bgImageAspectRatio: 'Auto',
  paddingY: 64,

  cardBgColor: '#ffffff',
  cardOpacity: 100,
  cardBorderRadius: 16,
  cardMaxWidth: 880,

  title: 'Sign up',
  titleColor: '#0a1e5e',
  titleSize: 28,
  titleFontWeight: '600',
  titleFont: '',

  labelColor: '#0a1e5e',
  labelFont: '',
  requiredColor: '#0a1e5e',
  inputBorderColor: '#d1d5db',
  inputBgColor: '#ffffff',
  inputTextColor: '#111827',
  inputRadius: 8,

  firstNameLabel: 'First Name',
  firstNamePlaceholder: 'Enter your first name',
  firstNameRequired: true,
  lastNameLabel: 'Last Name',
  lastNamePlaceholder: 'Enter your last name',
  lastNameRequired: true,
  emailLabel: 'Email',
  emailPlaceholder: 'Enter your email',
  emailRequired: true,

  submitLabel: 'Create Account',
  submitBgColor: '#0a1e5e',
  submitTextColor: '#ffffff',
  submitRadius: 8,
  buttonFont: '',

  showLoginLink: true,
  loginText: 'Already have an account ',
  loginLinkLabel: 'Login here',
  loginLinkHref: '/login',
  loginTextColor: '#374151',
  loginLinkColor: '#0a1e5e',
}

export const ru1SignUpFields: FieldConfig[] = [
  { key: '_h_font', label: 'Font', type: 'header' },
  fontField('fontFamily', 'Font Family'),

  { key: '_h_section', label: 'Section', type: 'header' },
  { key: 'sectionBgColor', label: 'Background Colour', type: 'color' },
  { key: 'bgImage', label: 'Background Image', type: 'image', noAspectRatio: true },
  { key: 'overlayColor', label: 'Overlay Colour', type: 'color' },
  { key: 'overlayOpacity', label: 'Overlay Opacity (0-100)', type: 'number', step: 5, placeholder: '0' },
  { key: 'bgImageAspectRatio', label: 'Background Image Aspect Ratio', type: 'select', options: ['Auto', 'Wide (16:9)', 'Standard (4:3)', 'Square (1:1)', 'Tall (3:4)', 'Cinematic (21:9)'] },
  { key: 'paddingY', label: 'Vertical Padding', type: 'number', unit: 'px', step: 4, placeholder: '64' },

  { key: '_h_card', label: 'Card', type: 'header' },
  { key: 'cardBgColor', label: 'Card Background', type: 'color' },
  { key: 'cardOpacity', label: 'Card Opacity (%)', type: 'number', unit: '%', step: 5, placeholder: '100' },
  { key: 'cardBorderRadius', label: 'Card Corner Radius', type: 'number', unit: 'px', step: 1, placeholder: '16' },
  { key: 'cardMaxWidth', label: 'Card Width', type: 'number', unit: 'px', step: 10, placeholder: '880' },

  { key: '_h_title', label: 'Title', type: 'header' },
  { key: 'title', label: 'Title Text', type: 'text', placeholder: 'e.g. Sign up' },
  { key: 'titleColor', label: 'Title Colour', type: 'color' },
  { key: 'titleSize', label: 'Title Size', type: 'number', unit: 'px', step: 1, placeholder: '28' },
  { key: 'titleFontWeight', label: 'Title Font Weight', type: 'select', options: ['400', '500', '600', '700', '800'] },
  fontField('titleFont', 'Title Font'),

  { key: '_h_fieldstyle', label: 'Field Style', type: 'header' },
  { key: 'labelColor', label: 'Label Colour', type: 'color' },
  fontField('labelFont', 'Label Font'),
  { key: 'requiredColor', label: 'Required Asterisk Colour', type: 'color' },
  { key: 'inputBorderColor', label: 'Input Border Colour', type: 'color' },
  { key: 'inputBgColor', label: 'Input Background', type: 'color' },
  { key: 'inputTextColor', label: 'Input Text Colour', type: 'color' },
  { key: 'inputRadius', label: 'Input Corner Radius', type: 'number', unit: 'px', step: 1, placeholder: '8' },

  { key: 'firstNameLabel', label: 'First Name Label', type: 'text', placeholder: 'First Name' },
  { key: 'firstNamePlaceholder', label: 'First Name Placeholder', type: 'text', placeholder: 'Enter your first name' },
  { key: 'firstNameRequired', label: 'First Name Required', type: 'toggle' },
  { key: 'lastNameLabel', label: 'Last Name Label', type: 'text', placeholder: 'Last Name' },
  { key: 'lastNamePlaceholder', label: 'Last Name Placeholder', type: 'text', placeholder: 'Enter your last name' },
  { key: 'lastNameRequired', label: 'Last Name Required', type: 'toggle' },
  { key: 'emailLabel', label: 'Email Label', type: 'text', placeholder: 'Email' },
  { key: 'emailPlaceholder', label: 'Email Placeholder', type: 'text', placeholder: 'Enter your email' },
  { key: 'emailRequired', label: 'Email Required', type: 'toggle' },

  { key: '_h_submit', label: 'Submit Button', type: 'header' },
  { key: 'submitLabel', label: 'Button Text', type: 'text', placeholder: 'Create Account' },
  { key: 'submitBgColor', label: 'Button Background', type: 'color' },
  { key: 'submitTextColor', label: 'Button Text Colour', type: 'color' },
  { key: 'submitRadius', label: 'Button Corner Radius', type: 'number', unit: 'px', step: 1, placeholder: '8' },
  fontField('buttonFont', 'Button Font'),

  { key: '_h_login', label: 'Login Link', type: 'header' },
  { key: 'showLoginLink', label: 'Show Login Line', type: 'toggle' },
  { key: 'loginText', label: 'Text', type: 'text', placeholder: 'Already have an account ' },
  { key: 'loginLinkLabel', label: 'Link Label', type: 'text', placeholder: 'Login here' },
  { key: 'loginLinkHref', label: 'Link URL', type: 'url', placeholder: '/login' },
  { key: 'loginTextColor', label: 'Text Colour', type: 'color' },
  { key: 'loginLinkColor', label: 'Link Colour', type: 'color' },
]

export function renderRu1SignUp(data: Ru1SignUpData): string {
  const inputStyle = `display:block;width:100%;box-sizing:border-box;border-radius:${data.inputRadius ?? 8}px;background:${data.inputBgColor};padding:0.625rem 0.875rem;font-size:0.9375rem;color:${data.inputTextColor};border:1px solid ${data.inputBorderColor};outline:none;`
  const labelStyle = `display:block;font-size:0.9375rem;font-weight:600;color:${data.labelColor};margin-bottom:0.5rem;${fontCss(data.labelFont, data.fontFamily)}`
  const requiredMark = `<span style="color:${data.requiredColor};">*</span>`

  const fieldHtml = (label: string, placeholder: string, required: boolean, type: string, name: string) => `
      <div style="margin-bottom:1.5rem;">
        <label style="${labelStyle}">${label}${required ? ` ${requiredMark}` : ''}</label>
        <input type="${type}" name="${name}" placeholder="${placeholder ?? ''}" style="${inputStyle}"${required ? ' required' : ''} />
      </div>`

  const loginHtml = data.showLoginLink !== false
    ? `<p style="margin:1.5rem 0 0;text-align:center;font-size:0.9375rem;color:${data.loginTextColor};">${data.loginText}<a href="${data.loginLinkHref || '#'}" style="color:${data.loginLinkColor};font-weight:700;text-decoration:none;">${data.loginLinkLabel}</a></p>`
    : ''

  const bgImgSrc = productImageSrc(data.bgImage)
  const aspectRatioMap: Record<string, string> = {
    'Wide (16:9)':      'aspect-ratio:16/9;',
    'Standard (4:3)':   'aspect-ratio:4/3;',
    'Square (1:1)':     'aspect-ratio:1/1;',
    'Tall (3:4)':       'aspect-ratio:3/4;',
    'Cinematic (21:9)': 'aspect-ratio:21/9;',
  }
  const bgAspect = (data.bgImageAspectRatio && data.bgImageAspectRatio !== 'Auto')
    ? (aspectRatioMap[data.bgImageAspectRatio] ?? '')
    : ''
  // CSS-only replacement for the old inline <script> that measured the image
  // and set min-height (scripts never run when the storefront inserts this
  // HTML via innerHTML/v-html, so the section collapsed once the card hid).
  // An invisible in-flow <img> shares the section's single grid cell with the
  // card: width:100% + height:auto gives the image's own natural-ratio height
  // (capped at 640px so a tall photo can't blow the section up around a small
  // card), and the section's own background-image still stretches 100% 100%
  // over the whole box. The spacer is skipped when a fixed aspect ratio is
  // chosen, since that ratio then sets the height instead.
  const bgSpacerHtml = (bgImgSrc && !bgAspect)
    ? `<img src="${bgImgSrc}" alt="" aria-hidden="true" style="grid-area:1/1;display:block;width:100%;height:auto;max-height:640px;visibility:hidden;pointer-events:none;" />`
    : ''
  const sectionBgStyle = bgImgSrc
    ? `background-image:url('${bgImgSrc}');background-size:100% 100%;background-position:center;background-repeat:no-repeat;background-color:${data.sectionBgColor};${bgAspect}`
    : `background-color:${data.sectionBgColor};`
  const overlayOpacity = Math.min(100, Math.max(0, data.overlayOpacity ?? 0)) / 100
  const overlayHtml = (bgImgSrc && overlayOpacity > 0)
    ? `<div style="position:absolute;inset:0;background:${hexToRgba(data.overlayColor || '#000000', overlayOpacity)};pointer-events:none;"></div>`
    : ''

  return `<section data-component-title="Ru1-Sign Up" data-component-props="${encodeURIComponent(JSON.stringify(data))}" style="position:relative;display:grid;${sectionBgStyle}${fontCss(undefined, data.fontFamily)}">
  ${bgSpacerHtml}
  ${overlayHtml}
  <div style="grid-area:1/1;position:relative;display:flex;align-items:flex-start;min-width:0;padding:min(${data.paddingY}px,10vw) 1rem;">
  <div data-cms-auth-card style="position:relative;width:100%;max-width:${data.cardMaxWidth ?? 880}px;margin:0 auto;background:${hexToRgba(data.cardBgColor, Math.min(100, Math.max(0, data.cardOpacity ?? 100)) / 100)};border-radius:${data.cardBorderRadius ?? 16}px;box-shadow:0 20px 40px rgba(15,23,42,0.08),0 2px 8px rgba(15,23,42,0.06);padding:min(3rem,8vw) min(2.5rem,7vw);box-sizing:border-box;">
    <h2 style="margin:0 0 2rem;text-align:center;font-size:min(${data.titleSize ?? 28}px,8vw);font-weight:${data.titleFontWeight ?? '600'};color:${data.titleColor};${fontCss(data.titleFont, data.fontFamily)}">${data.title}</h2>
    <form data-cms-auth="signup">
      ${fieldHtml(data.firstNameLabel, data.firstNamePlaceholder, data.firstNameRequired !== false, 'text', 'first_name')}
      ${fieldHtml(data.lastNameLabel, data.lastNamePlaceholder, data.lastNameRequired !== false, 'text', 'last_name')}
      ${fieldHtml(data.emailLabel, data.emailPlaceholder, data.emailRequired !== false, 'email', 'email')}
      <div data-cms-turnstile></div>
      <button type="submit" style="width:100%;background:${data.submitBgColor};color:${data.submitTextColor};border:none;border-radius:${data.submitRadius ?? 8}px;padding:0.875rem;font-size:1rem;font-weight:600;cursor:pointer;${fontCss(data.buttonFont, data.fontFamily)}">${data.submitLabel}</button>
    </form>
    ${loginHtml}
  </div>
  </div>
</section>`
}

// ─── Ru2-Sign Up ─────────────────────────────────────────────────────────────
// A sign-up card whose input fields are a fully admin-editable list (not
// fixed named fields like Ru1-Sign Up) — add/remove/reorder fields, each with
// its own label, input type, placeholder, and Required toggle. Below the
// submit button sits a separate secondary section: a label (default "Create
// an Account") plus its own independent button (own label/URL/icon), rather
// than Ru1-Sign Up's single inline text+link. Purely presentational markup —
// wiring the form up to a real account-creation endpoint is a separate
// concern outside this renderer.

export interface Ru2SignUpField {
  label: string
  inputType: string
  placeholder: string
  required: boolean
}

export interface Ru2SignUpData {
  fontFamily: string

  sectionBgColor: string
  bgImage: string
  overlayColor: string
  overlayOpacity: number
  bgImageAspectRatio: string
  paddingY: number

  cardBgColor: string
  cardOpacity: number
  cardBorderRadius: number
  cardMaxWidth: number

  title: string
  titleColor: string
  titleSize: number
  titleFontWeight: string
  titleFont: string

  labelColor: string
  labelFont: string
  labelFontWeight: string
  requiredColor: string
  inputBorderColor: string
  inputBgColor: string
  inputRadius: number

  fields: Ru2SignUpField[]

  infoText: string
  infoTextColor: string
  showInfoIcon: boolean
  infoIconSize: number

  submitLabel: string
  submitBgColor: string
  submitTextColor: string
  submitRadius: number
  buttonFont: string
  submitEndpoint: string

  showLoginLink: boolean
  loginText: string
  loginLinkLabel: string
  loginLinkHref: string
  loginTextColor: string
  loginLinkColor: string

  showSecondaryButton: boolean
  secondaryButtonLabel: string
  secondaryButtonHref: string
  secondaryButtonBgColor: string
  secondaryButtonTextColor: string
  secondaryButtonBorderColor: string
  secondaryButtonRadius: number
  secondaryButtonFont: string
}

export const ru2SignUpDefaults: Ru2SignUpData = {
  fontFamily: '',

  sectionBgColor: '#f3f4f6',
  bgImage: '',
  overlayColor: '#000000',
  overlayOpacity: 0,
  bgImageAspectRatio: 'Auto',
  paddingY: 64,

  cardBgColor: '#ffffff',
  cardOpacity: 100,
  cardBorderRadius: 16,
  cardMaxWidth: 560,

  title: '',
  titleColor: '#0a1e5e',
  titleSize: 28,
  titleFontWeight: '600',
  titleFont: '',

  labelColor: '#374151',
  labelFont: '',
  labelFontWeight: '700',
  requiredColor: '#111827',
  inputBorderColor: '#d1d5db',
  inputBgColor: '#ffffff',
  inputRadius: 4,

  fields: [
    { label: 'Your Email', inputType: 'email', placeholder: 'Enter your email', required: true },
    { label: 'TSP ID', inputType: 'text', placeholder: 'Enter your TSP ID', required: true },
    { label: 'First Name', inputType: 'text', placeholder: 'Enter your first name', required: true },
    { label: 'Last Name', inputType: 'text', placeholder: 'Enter your last name', required: true },
  ],

  infoText: '',
  infoTextColor: '#374151',
  showInfoIcon: false,
  infoIconSize: 16,

  submitLabel: 'Sign up',
  submitBgColor: '#165379',
  submitTextColor: '#ffffff',
  submitRadius: 4,
  buttonFont: '',
  submitEndpoint: '',

  showLoginLink: true,
  loginText: 'Already have an account ',
  loginLinkLabel: 'Login here',
  loginLinkHref: '/login',
  loginTextColor: '#374151',
  loginLinkColor: '#0a1e5e',

  showSecondaryButton: false,
  secondaryButtonLabel: 'Log in with VIDAPAY',
  secondaryButtonHref: '/login',
  secondaryButtonBgColor: '#ffffff',
  secondaryButtonTextColor: '#111827',
  secondaryButtonBorderColor: '#d1d5db',
  secondaryButtonRadius: 4,
  secondaryButtonFont: '',
}

export const ru2SignUpFields: FieldConfig[] = [
  { key: '_h_font', label: 'Font', type: 'header' },
  fontField('fontFamily', 'Font Family'),

  { key: '_h_section', label: 'Section', type: 'header' },
  { key: 'sectionBgColor', label: 'Background Colour', type: 'color' },
  { key: 'bgImage', label: 'Background Image', type: 'image', noAspectRatio: true },
  { key: 'overlayColor', label: 'Overlay Colour', type: 'color' },
  { key: 'overlayOpacity', label: 'Overlay Opacity (0-100)', type: 'number', step: 5, placeholder: '0' },
  { key: 'bgImageAspectRatio', label: 'Background Image Aspect Ratio', type: 'select', options: ['Auto', 'Wide (16:9)', 'Standard (4:3)', 'Square (1:1)', 'Tall (3:4)', 'Cinematic (21:9)'] },
  { key: 'paddingY', label: 'Vertical Padding', type: 'number', unit: 'px', step: 4, placeholder: '64' },

  { key: '_h_card', label: 'Card', type: 'header' },
  { key: 'cardBgColor', label: 'Card Background', type: 'color' },
  { key: 'cardOpacity', label: 'Card Opacity (%)', type: 'number', unit: '%', step: 5, placeholder: '100' },
  { key: 'cardBorderRadius', label: 'Card Corner Radius', type: 'number', unit: 'px', step: 1, placeholder: '16' },
  { key: 'cardMaxWidth', label: 'Card Width', type: 'number', unit: 'px', step: 10, placeholder: '560' },

  { key: '_h_title', label: 'Title', type: 'header' },
  { key: 'title', label: 'Title Text (optional)', type: 'text', placeholder: 'e.g. Sign up' },
  { key: 'titleColor', label: 'Title Colour', type: 'color' },
  { key: 'titleSize', label: 'Title Size', type: 'number', unit: 'px', step: 1, placeholder: '28' },
  { key: 'titleFontWeight', label: 'Title Font Weight', type: 'select', options: ['400', '500', '600', '700', '800'] },
  fontField('titleFont', 'Title Font'),

  { key: '_h_fieldstyle', label: 'Field Style', type: 'header' },
  { key: 'labelColor', label: 'Label Colour', type: 'color' },
  fontField('labelFont', 'Label Font'),
  { key: 'labelFontWeight', label: 'Field Label Font Weight', type: 'select', options: ['400', '500', '600', '700', '800'] },
  { key: 'requiredColor', label: 'Required Asterisk Colour', type: 'color' },
  { key: 'inputBorderColor', label: 'Input Border Colour', type: 'color' },
  { key: 'inputBgColor', label: 'Input Background', type: 'color' },
  { key: 'inputRadius', label: 'Input Corner Radius', type: 'number', unit: 'px', step: 1, placeholder: '4' },
  {
    key: 'fields',
    label: 'Form Fields',
    type: 'list',
    listFields: [
      { key: 'label', label: 'Field Label', type: 'text', placeholder: 'e.g. Your Email' },
      { key: 'inputType', label: 'Input Type', type: 'select', options: ['text', 'email', 'tel', 'number'], optionLabels: { text: 'Text', email: 'Email', tel: 'Phone', number: 'Number' } },
      { key: 'placeholder', label: 'Placeholder', type: 'text' },
      { key: 'required', label: 'Required', type: 'toggle' },
    ],
  },

  { key: '_h_info', label: 'Info Note', type: 'header' },
  { key: 'showInfoIcon', label: 'Show Icon', type: 'toggle', default: false },
  { key: 'infoText', label: 'Info Text', type: 'textarea', placeholder: 'e.g. We will never share your details.' },
  { key: 'infoTextColor', label: 'Info Text Colour', type: 'color' },
  { key: 'infoIconSize', label: 'Icon Size', type: 'number', unit: 'px', step: 1, placeholder: '16' },

  { key: '_h_submit', label: 'Submit Button', type: 'header' },
  { key: 'submitLabel', label: 'Button Text', type: 'text', placeholder: 'Sign up' },
  { key: 'submitEndpoint', label: 'Submit Button End Point', type: 'text', placeholder: '' },
  { key: 'submitBgColor', label: 'Button Background', type: 'color' },
  { key: 'submitTextColor', label: 'Button Text Colour', type: 'color' },
  { key: 'submitRadius', label: 'Button Corner Radius', type: 'number', unit: 'px', step: 1, placeholder: '4' },
  fontField('buttonFont', 'Button Font'),

  { key: '_h_login', label: 'Login Link', type: 'header' },
  { key: 'showLoginLink', label: 'Show Login Line', type: 'toggle' },
  { key: 'loginText', label: 'Text', type: 'text', placeholder: 'Already have an account ' },
  { key: 'loginLinkLabel', label: 'Link Label', type: 'text', placeholder: 'Login here' },
  { key: 'loginLinkHref', label: 'Link URL', type: 'url', placeholder: '/login' },
  { key: 'loginTextColor', label: 'Text Colour', type: 'color' },
  { key: 'loginLinkColor', label: 'Link Colour', type: 'color' },

  { key: '_h_secondary', label: 'Secondary Section', type: 'header' },
  { key: 'showSecondaryButton', label: 'Show Login Button', type: 'toggle' },
  { key: 'secondaryButtonLabel', label: 'Button Text', type: 'text', placeholder: 'Log in with VIDAPAY' },
  { key: 'secondaryButtonHref', label: 'Button URL', type: 'url', placeholder: '/login' },
  { key: 'secondaryButtonBgColor', label: 'Button Background', type: 'color' },
  { key: 'secondaryButtonTextColor', label: 'Button Text Colour', type: 'color' },
  { key: 'secondaryButtonBorderColor', label: 'Button Border Colour', type: 'color' },
  { key: 'secondaryButtonRadius', label: 'Button Corner Radius', type: 'number', unit: 'px', step: 1, placeholder: '4' },
  fontField('secondaryButtonFont', 'Button Font'),
]

export function renderRu2SignUp(data: Ru2SignUpData): string {
  const inputStyle = `display:block;width:100%;box-sizing:border-box;border-radius:${data.inputRadius ?? 4}px;background:${data.inputBgColor};padding:0.625rem 0.875rem;font-size:min(0.9375rem,4vw);color:#111827;border:1px solid ${data.inputBorderColor};outline:none;`
  const labelStyle = `display:block;font-size:min(0.875rem,3.6vw);font-weight:${data.labelFontWeight ?? '700'};color:${data.labelColor};margin-bottom:0.5rem;${fontCss(data.labelFont, data.fontFamily)}`
  const requiredMark = `<span style="color:${data.requiredColor};">*</span>`

  // item.required may be `''` right after a brand-new list item is added
  // (seeded from this field's own `default`, which is unset here) — treating
  // anything other than the literal `false` as required matches the sidebar
  // toggle's own on/off convention (see isSubToggleOn/nextSubToggleValue in
  // EditorSidebar.client.vue), so a freshly-added field shows as required
  // immediately instead of needing the toggle clicked off-and-on once.
  const fieldsHtml = (data.fields ?? []).map((f, i) => {
    const required = f.required !== false
    return `<div style="margin-bottom:1.25rem;">
        <label style="${labelStyle}">${f.label}${required ? ` ${requiredMark}` : ''}</label>
        <input type="${f.inputType || 'text'}" name="field_${i}" placeholder="${f.placeholder ?? ''}" style="${inputStyle}"${required ? ' required' : ''} />
      </div>`
  }).join('')

  const loginHtml = data.showLoginLink !== false && data.loginText
    ? `<p style="margin:1.5rem 0 0;text-align:center;font-size:min(0.9375rem,4vw);color:${data.loginTextColor};">${data.loginText}<a href="${data.loginLinkHref || '#'}" style="color:${data.loginLinkColor};font-weight:700;text-decoration:none;">${data.loginLinkLabel}</a></p>`
    : ''

  const showSecondaryButton = data.showSecondaryButton === true

  const secondaryButtonHtml = showSecondaryButton
    ? `<div style="margin-top:1rem;"><a href="${data.secondaryButtonHref || '#'}" style="display:flex;align-items:center;justify-content:center;gap:0.5rem;width:100%;box-sizing:border-box;background:${data.secondaryButtonBgColor};color:${data.secondaryButtonTextColor};border:1px solid ${data.secondaryButtonBorderColor};border-radius:${data.secondaryButtonRadius ?? 4}px;padding:0.75rem;font-size:min(0.9375rem,4vw);font-weight:600;text-decoration:none;${fontCss(data.secondaryButtonFont, data.fontFamily)}"><span style="display:flex;flex-shrink:0;">${icon('arrowRight', { size: 18, stroke: data.secondaryButtonTextColor })}</span>${data.secondaryButtonLabel}</a></div>`
    : ''

  const secondaryHtml = `${loginHtml}${secondaryButtonHtml}`

  const showInfoNote = data.showInfoIcon === true
  const infoIconHtml = showInfoNote
    ? `<span style="display:flex;flex-shrink:0;margin-top:0.125rem;">${icon('informationCircle', { size: data.infoIconSize ?? 16, stroke: data.infoTextColor || '#374151' })}</span>`
    : ''
  const infoTextHtml = (showInfoNote && data.infoText) ? `<span>${data.infoText}</span>` : ''

  const infoHtml = showInfoNote
    ? `<div style="display:flex;align-items:flex-start;gap:0.5rem;margin-bottom:1.25rem;font-size:min(0.8125rem,3.6vw);line-height:1.5;color:${data.infoTextColor || '#374151'};">
        ${infoIconHtml}
        ${infoTextHtml}
      </div>`
    : ''

  const bgImgSrc = productImageSrc(data.bgImage)
  const aspectRatioMap: Record<string, string> = {
    'Wide (16:9)':      'aspect-ratio:16/9;',
    'Standard (4:3)':   'aspect-ratio:4/3;',
    'Square (1:1)':     'aspect-ratio:1/1;',
    'Tall (3:4)':       'aspect-ratio:3/4;',
    'Cinematic (21:9)': 'aspect-ratio:21/9;',
  }
  const bgAspect = (data.bgImageAspectRatio && data.bgImageAspectRatio !== 'Auto')
    ? (aspectRatioMap[data.bgImageAspectRatio] ?? '')
    : ''
  const bgSpacerHtml = (bgImgSrc && !bgAspect)
    ? `<img src="${bgImgSrc}" alt="" aria-hidden="true" style="grid-area:1/1;display:block;width:100%;height:auto;max-height:640px;visibility:hidden;pointer-events:none;" />`
    : ''
  const sectionBgStyle = bgImgSrc
    ? `background-image:url('${bgImgSrc}');background-size:100% 100%;background-position:center;background-repeat:no-repeat;background-color:${data.sectionBgColor};${bgAspect}`
    : `background-color:${data.sectionBgColor};`
  const overlayOpacity = Math.min(100, Math.max(0, data.overlayOpacity ?? 0)) / 100
  const overlayHtml = (bgImgSrc && overlayOpacity > 0)
    ? `<div style="position:absolute;inset:0;background:${hexToRgba(data.overlayColor || '#000000', overlayOpacity)};pointer-events:none;"></div>`
    : ''

  return `<section data-component-title="Ru2-Sign Up" data-component-props="${encodeURIComponent(JSON.stringify(data))}" style="position:relative;display:grid;${sectionBgStyle}${fontCss(undefined, data.fontFamily)}">
<style>
  @media(max-width:480px){ [data-ru2su-card]{padding:min(1.25rem,4vw) min(1.25rem,5vw)!important;} }
</style>
  ${bgSpacerHtml}
  ${overlayHtml}
  <div style="grid-area:1/1;position:relative;display:flex;align-items:flex-start;min-width:0;padding:min(${data.paddingY}px,10vw) 1rem;">
  <div data-ru2su-card="true" style="position:relative;width:100%;max-width:${data.cardMaxWidth ?? 560}px;margin:0 auto;background:${hexToRgba(data.cardBgColor, Math.min(100, Math.max(0, data.cardOpacity ?? 100)) / 100)};border-radius:${data.cardBorderRadius ?? 16}px;box-shadow:0 20px 40px rgba(15,23,42,0.08),0 2px 8px rgba(15,23,42,0.06);padding:min(1.5rem,5vw) min(2.5rem,7vw);box-sizing:border-box;">
    ${data.title ? `<h2 style="margin:0 0 2rem;text-align:center;font-size:min(${data.titleSize ?? 28}px,8vw);font-weight:${data.titleFontWeight ?? '600'};color:${data.titleColor};${fontCss(data.titleFont, data.fontFamily)}">${data.title}</h2>` : ''}
    <form data-cms-auth="signup"${data.submitEndpoint ? ` data-cms-auth-endpoint="${data.submitEndpoint}"` : ''}>
      ${fieldsHtml}
      <div data-cms-turnstile></div>
      ${infoHtml}
      <button type="submit" style="width:100%;background:${data.submitBgColor};color:${data.submitTextColor};border:none;border-radius:${data.submitRadius ?? 4}px;padding:0.875rem;font-size:min(1rem,4.2vw);font-weight:600;cursor:pointer;${fontCss(data.buttonFont, data.fontFamily)}">${data.submitLabel}</button>
    </form>
    ${secondaryHtml}
  </div>
  </div>
</section>`
}

// ─── Ru1-Forgot Password ─────────────────────────────────────────────────────
// A standalone, centered "forgot password" card: title, a short quoted
// instructions paragraph, an email field, a two-button row ("I have a code" /
// "Continue") and a "Back to login" line. Same conventions as Ru1-Sign In /
// Ru1-Sign Up (card width/background-image/overlay, colour + font fields).
// Purely presentational markup — wiring the form up to a real password-reset
// endpoint is a separate concern outside this renderer.


export interface Ru1ForgotPasswordData {
  fontFamily: string

  sectionBgColor: string
  bgImage: string
  overlayColor: string
  overlayOpacity: number
  bgImageAspectRatio: string
  paddingY: number

  cardBgColor: string
  cardOpacity: number
  cardBorderRadius: number
  cardMaxWidth: number

  title: string
  titleColor: string
  titleSize: number
  titleFontWeight: string
  titleFont: string

  description: string
  descriptionColor: string
  descriptionFont: string

  labelColor: string
  labelFont: string
  inputBorderColor: string
  inputBgColor: string
  inputTextColor: string
  inputRadius: number
  emailLabel: string
  emailPlaceholder: string

  showCodeButton: boolean
  codeButtonLabel: string
  codeButtonHref: string
  codeButtonTextColor: string
  codeButtonBorderColor: string

  continueLabel: string
  continueBgColor: string
  continueTextColor: string
  submitRadius: number
  buttonFont: string

  showBackToLogin: boolean
  backText: string
  backLinkLabel: string
  backLinkHref: string
  backTextColor: string
  backLinkColor: string
}

export const ru1ForgotPasswordDefaults: Ru1ForgotPasswordData = {
  fontFamily: '',

  sectionBgColor: '#ffffff',
  bgImage: '',
  overlayColor: '#000000',
  overlayOpacity: 0,
  bgImageAspectRatio: 'Auto',
  paddingY: 64,

  cardBgColor: '#ffffff',
  cardOpacity: 100,
  cardBorderRadius: 16,
  cardMaxWidth: 880,

  title: 'Forget your password',
  titleColor: '#0a1e5e',
  titleSize: 28,
  titleFontWeight: '600',
  titleFont: '',

  description: '"Enter the email address you used to sign up. We will send you a password reset instructions, that you\'ll be able to use to set a new password for your account."',
  descriptionColor: '#0a1e5e',
  descriptionFont: '',

  labelColor: '#0a1e5e',
  labelFont: '',
  inputBorderColor: '#d1d5db',
  inputBgColor: '#ffffff',
  inputTextColor: '#111827',
  inputRadius: 8,
  emailLabel: 'Email',
  emailPlaceholder: 'Enter your email',

  showCodeButton: true,
  codeButtonLabel: 'I have a code',
  codeButtonHref: '/password/create',
  codeButtonTextColor: '#0a1e5e',
  codeButtonBorderColor: '#fca5a5',

  continueLabel: 'Continue',
  continueBgColor: '#0a1e5e',
  continueTextColor: '#ffffff',
  submitRadius: 8,
  buttonFont: '',

  showBackToLogin: true,
  backText: 'Back to login ',
  backLinkLabel: 'Login here',
  backLinkHref: '/login',
  backTextColor: '#374151',
  backLinkColor: '#0a1e5e',
}

export const ru1ForgotPasswordFields: FieldConfig[] = [
  { key: '_h_font', label: 'Font', type: 'header' },
  fontField('fontFamily', 'Font Family'),

  { key: '_h_section', label: 'Section', type: 'header' },
  { key: 'sectionBgColor', label: 'Background Colour', type: 'color' },
  { key: 'bgImage', label: 'Background Image', type: 'image', noAspectRatio: true },
  { key: 'overlayColor', label: 'Overlay Colour', type: 'color' },
  { key: 'overlayOpacity', label: 'Overlay Opacity (0-100)', type: 'number', step: 5, placeholder: '0' },
  { key: 'bgImageAspectRatio', label: 'Background Image Aspect Ratio', type: 'select', options: ['Auto', 'Wide (16:9)', 'Standard (4:3)', 'Square (1:1)', 'Tall (3:4)', 'Cinematic (21:9)'] },
  { key: 'paddingY', label: 'Vertical Padding', type: 'number', unit: 'px', step: 4, placeholder: '64' },

  { key: '_h_card', label: 'Card', type: 'header' },
  { key: 'cardBgColor', label: 'Card Background', type: 'color' },
  { key: 'cardOpacity', label: 'Card Opacity (%)', type: 'number', unit: '%', step: 5, placeholder: '100' },
  { key: 'cardBorderRadius', label: 'Card Corner Radius', type: 'number', unit: 'px', step: 1, placeholder: '16' },
  { key: 'cardMaxWidth', label: 'Card Width', type: 'number', unit: 'px', step: 10, placeholder: '880' },

  { key: '_h_title', label: 'Title', type: 'header' },
  { key: 'title', label: 'Title Text', type: 'text', placeholder: 'e.g. Forget your password' },
  { key: 'titleColor', label: 'Title Colour', type: 'color' },
  { key: 'titleSize', label: 'Title Size', type: 'number', unit: 'px', step: 1, placeholder: '28' },
  { key: 'titleFontWeight', label: 'Title Font Weight', type: 'select', options: ['400', '500', '600', '700', '800'] },
  fontField('titleFont', 'Title Font'),

  { key: '_h_description', label: 'Description', type: 'header' },
  { key: 'description', label: 'Description Text', type: 'textarea', placeholder: 'Instructions shown below the title' },
  { key: 'descriptionColor', label: 'Description Colour', type: 'color' },
  fontField('descriptionFont', 'Description Font'),

  { key: '_h_fieldstyle', label: 'Field Style', type: 'header' },
  { key: 'labelColor', label: 'Label Colour', type: 'color' },
  fontField('labelFont', 'Label Font'),
  { key: 'inputBorderColor', label: 'Input Border Colour', type: 'color' },
  { key: 'inputBgColor', label: 'Input Background', type: 'color' },
  { key: 'inputTextColor', label: 'Input Text Colour', type: 'color' },
  { key: 'inputRadius', label: 'Input Corner Radius', type: 'number', unit: 'px', step: 1, placeholder: '8' },
  { key: 'emailLabel', label: 'Email Label', type: 'text', placeholder: 'Email' },
  { key: 'emailPlaceholder', label: 'Email Placeholder', type: 'text', placeholder: 'Enter your email' },

  { key: '_h_code', label: '"I have a code" Button', type: 'header' },
  { key: 'showCodeButton', label: 'Show Button', type: 'toggle' },
  { key: 'codeButtonLabel', label: 'Button Text', type: 'text', placeholder: 'I have a code' },
  { key: 'codeButtonHref', label: 'Button URL', type: 'url', placeholder: '/password/create' },
  { key: 'codeButtonTextColor', label: 'Button Text Colour', type: 'color' },
  { key: 'codeButtonBorderColor', label: 'Button Border Colour', type: 'color' },

  { key: '_h_continue', label: 'Continue Button', type: 'header' },
  { key: 'continueLabel', label: 'Button Text', type: 'text', placeholder: 'Continue' },
  { key: 'continueBgColor', label: 'Button Background', type: 'color' },
  { key: 'continueTextColor', label: 'Button Text Colour', type: 'color' },
  { key: 'submitRadius', label: 'Button Corner Radius', type: 'number', unit: 'px', step: 1, placeholder: '8' },
  fontField('buttonFont', 'Button Font'),

  { key: '_h_back', label: 'Back to Login Link', type: 'header' },
  { key: 'showBackToLogin', label: 'Show Link', type: 'toggle' },
  { key: 'backText', label: 'Text', type: 'text', placeholder: 'Back to login ' },
  { key: 'backLinkLabel', label: 'Link Label', type: 'text', placeholder: 'Login here' },
  { key: 'backLinkHref', label: 'Link URL', type: 'url', placeholder: '/login' },
  { key: 'backTextColor', label: 'Text Colour', type: 'color' },
  { key: 'backLinkColor', label: 'Link Colour', type: 'color' },
]

export function renderRu1ForgotPassword(data: Ru1ForgotPasswordData): string {
  const inputStyle = `display:block;width:100%;box-sizing:border-box;border-radius:${data.inputRadius ?? 8}px;background:${data.inputBgColor};padding:0.625rem 0.875rem;font-size:0.9375rem;color:${data.inputTextColor};border:1px solid ${data.inputBorderColor};outline:none;`
  const labelStyle = `display:block;font-size:0.9375rem;font-weight:600;color:${data.labelColor};margin-bottom:0.5rem;${fontCss(data.labelFont, data.fontFamily)}`

  const codeButtonHtml = data.showCodeButton !== false
    ? `<a href="${data.codeButtonHref || '#'}" style="flex:1;display:flex;align-items:center;justify-content:center;box-sizing:border-box;background:transparent;color:${data.codeButtonTextColor};border:1.5px solid ${data.codeButtonBorderColor};border-radius:${data.submitRadius ?? 8}px;padding:0.875rem;font-size:1rem;font-weight:600;text-decoration:none;cursor:pointer;${fontCss(data.buttonFont, data.fontFamily)}">${data.codeButtonLabel}</a>`
    : ''

  const backHtml = data.showBackToLogin !== false
    ? `<p style="margin:1.5rem 0 0;text-align:center;font-size:0.9375rem;color:${data.backTextColor};">${data.backText}<a href="${data.backLinkHref || '#'}" style="color:${data.backLinkColor};font-weight:700;text-decoration:none;">${data.backLinkLabel}</a></p>`
    : ''

  const bgImgSrc = productImageSrc(data.bgImage)
  const aspectRatioMap: Record<string, string> = {
    'Wide (16:9)':      'aspect-ratio:16/9;',
    'Standard (4:3)':   'aspect-ratio:4/3;',
    'Square (1:1)':     'aspect-ratio:1/1;',
    'Tall (3:4)':       'aspect-ratio:3/4;',
    'Cinematic (21:9)': 'aspect-ratio:21/9;',
  }
  const bgAspect = (data.bgImageAspectRatio && data.bgImageAspectRatio !== 'Auto')
    ? (aspectRatioMap[data.bgImageAspectRatio] ?? '')
    : ''
  // CSS-only replacement for the old inline <script> that measured the image
  // and set min-height (scripts never run when the storefront inserts this
  // HTML via innerHTML/v-html, so the section collapsed once the card hid).
  // An invisible in-flow <img> shares the section's single grid cell with the
  // card: width:100% + height:auto gives the image's own natural-ratio height
  // (capped at 640px so a tall photo can't blow the section up around a small
  // card), and the section's own background-image still stretches 100% 100%
  // over the whole box. The spacer is skipped when a fixed aspect ratio is
  // chosen, since that ratio then sets the height instead.
  const bgSpacerHtml = (bgImgSrc && !bgAspect)
    ? `<img src="${bgImgSrc}" alt="" aria-hidden="true" style="grid-area:1/1;display:block;width:100%;height:auto;max-height:640px;visibility:hidden;pointer-events:none;" />`
    : ''
  const sectionBgStyle = bgImgSrc
    ? `background-image:url('${bgImgSrc}');background-size:100% 100%;background-position:center;background-repeat:no-repeat;background-color:${data.sectionBgColor};${bgAspect}`
    : `background-color:${data.sectionBgColor};`
  const overlayOpacity = Math.min(100, Math.max(0, data.overlayOpacity ?? 0)) / 100
  const overlayHtml = (bgImgSrc && overlayOpacity > 0)
    ? `<div style="position:absolute;inset:0;background:${hexToRgba(data.overlayColor || '#000000', overlayOpacity)};pointer-events:none;"></div>`
    : ''

  return `<section data-component-title="Ru1-Forgot Password" data-component-props="${encodeURIComponent(JSON.stringify(data))}" style="position:relative;display:grid;${sectionBgStyle}${fontCss(undefined, data.fontFamily)}">
  ${bgSpacerHtml}
  ${overlayHtml}
  <div style="grid-area:1/1;position:relative;display:flex;align-items:flex-start;min-width:0;padding:min(${data.paddingY}px,10vw) 1rem;">
  <div data-cms-auth-card style="position:relative;width:100%;max-width:${data.cardMaxWidth ?? 880}px;margin:0 auto;background:${hexToRgba(data.cardBgColor, Math.min(100, Math.max(0, data.cardOpacity ?? 100)) / 100)};border-radius:${data.cardBorderRadius ?? 16}px;box-shadow:0 20px 40px rgba(15,23,42,0.08),0 2px 8px rgba(15,23,42,0.06);padding:min(3rem,8vw) min(2.5rem,7vw);box-sizing:border-box;">
    <h2 style="margin:0 0 1.5rem;text-align:center;font-size:min(${data.titleSize ?? 28}px,8vw);font-weight:${data.titleFontWeight ?? '600'};color:${data.titleColor};${fontCss(data.titleFont, data.fontFamily)}">${data.title}</h2>
    ${data.description ? `<p style="margin:0 0 2rem;font-size:0.9375rem;line-height:1.6;color:${data.descriptionColor};${fontCss(data.descriptionFont, data.fontFamily)}">${data.description}</p>` : ''}
    <form data-cms-auth="password-reset">
      <div style="margin-bottom:1.75rem;">
        <label style="${labelStyle}">${data.emailLabel}</label>
        <input type="email" name="email" required placeholder="${data.emailPlaceholder ?? ''}" style="${inputStyle}" />
      </div>
      <div data-cms-turnstile></div>
      <div style="display:flex;gap:1rem;">
        ${codeButtonHtml}
        <button type="submit" style="flex:1;background:${data.continueBgColor};color:${data.continueTextColor};border:none;border-radius:${data.submitRadius ?? 8}px;padding:0.875rem;font-size:1rem;font-weight:600;cursor:pointer;${fontCss(data.buttonFont, data.fontFamily)}">${data.continueLabel}</button>
      </div>
    </form>
    ${backHtml}
  </div>
  </div>
</section>`
}

// ─── Ru1-Create New Password ─────────────────────────────────────────────────
// A standalone, centered "create new password" card: title, Email/Password/
// Confirm Password (both with a show/hide toggle)/Code fields, a two-button
// row ("Don't have code" / "Continue") and a static password-requirements
// checklist. The checklist's title/description text and the individual
// requirement lines are fixed copy (not admin-editable) — only whether it
// shows at all, plus a font weight + colour each for the title and the list,
// are exposed in the sidebar.


export interface Ru1CreateNewPasswordData {
  fontFamily: string

  sectionBgColor: string
  bgImage: string
  overlayColor: string
  overlayOpacity: number
  bgImageAspectRatio: string
  paddingY: number

  cardBgColor: string
  cardOpacity: number
  cardBorderRadius: number
  cardMaxWidth: number

  title: string
  titleColor: string
  titleSize: number
  titleFontWeight: string
  titleFont: string

  labelColor: string
  labelFont: string
  inputBorderColor: string
  inputBgColor: string
  inputTextColor: string
  inputRadius: number

  emailLabel: string
  emailPlaceholder: string
  passwordLabel: string
  confirmPasswordLabel: string
  codeLabel: string
  codePlaceholder: string

  showNoCodeButton: boolean
  noCodeButtonLabel: string
  noCodeButtonHref: string
  noCodeButtonStyle: string
  noCodeButtonBgColor: string
  noCodeButtonTextColor: string
  noCodeButtonBorderColor: string

  continueLabel: string
  continueStyle: string
  continueBgColor: string
  continueBorderColor: string
  continueTextColor: string
  submitRadius: number
  buttonFont: string

  showRequirements: boolean
  requirementsTitleColor: string
  requirementsTitleWeight: string
  requirementsDescColor: string
  requirementsDescWeight: string
}

export const ru1CreateNewPasswordDefaults: Ru1CreateNewPasswordData = {
  fontFamily: '',

  sectionBgColor: '#ffffff',
  bgImage: '',
  overlayColor: '#000000',
  overlayOpacity: 0,
  bgImageAspectRatio: 'Auto',
  paddingY: 64,

  cardBgColor: '#ffffff',
  cardOpacity: 100,
  cardBorderRadius: 16,
  cardMaxWidth: 560,

  title: 'Create new password',
  titleColor: '#0a1e5e',
  titleSize: 28,
  titleFontWeight: '600',
  titleFont: '',

  labelColor: '#0a1e5e',
  labelFont: '',
  inputBorderColor: '#d1d5db',
  inputBgColor: '#ffffff',
  inputTextColor: '#111827',
  inputRadius: 8,

  emailLabel: 'Email',
  emailPlaceholder: 'Enter your email',
  passwordLabel: 'Password',
  confirmPasswordLabel: 'Confirm Password',
  codeLabel: 'Code',
  codePlaceholder: 'Enter your code',

  showNoCodeButton: true,
  noCodeButtonLabel: "Don't have code",
  noCodeButtonHref: '/password/reset',
  noCodeButtonStyle: 'outline',
  noCodeButtonBgColor: '#0a1e5e',
  noCodeButtonTextColor: '#0a1e5e',
  noCodeButtonBorderColor: '#fca5a5',

  continueLabel: 'Continue',
  continueStyle: 'filled',
  continueBgColor: '#0a1e5e',
  continueBorderColor: '#0a1e5e',
  continueTextColor: '#ffffff',
  submitRadius: 8,
  buttonFont: '',

  showRequirements: true,
  requirementsTitleColor: '#0a1e5e',
  requirementsTitleWeight: '700',
  requirementsDescColor: '#0a1e5e',
  requirementsDescWeight: '400',
}

export const ru1CreateNewPasswordFields: FieldConfig[] = [
  { key: '_h_font', label: 'Font', type: 'header' },
  fontField('fontFamily', 'Font Family'),

  { key: '_h_section', label: 'Section', type: 'header' },
  { key: 'sectionBgColor', label: 'Background Colour', type: 'color' },
  { key: 'bgImage', label: 'Background Image', type: 'image', noAspectRatio: true },
  { key: 'overlayColor', label: 'Overlay Colour', type: 'color' },
  { key: 'overlayOpacity', label: 'Overlay Opacity (0-100)', type: 'number', step: 5, placeholder: '0' },
  { key: 'bgImageAspectRatio', label: 'Background Image Aspect Ratio', type: 'select', options: ['Auto', 'Wide (16:9)', 'Standard (4:3)', 'Square (1:1)', 'Tall (3:4)', 'Cinematic (21:9)'] },
  { key: 'paddingY', label: 'Vertical Padding', type: 'number', unit: 'px', step: 4, placeholder: '64' },

  { key: '_h_card', label: 'Card', type: 'header' },
  { key: 'cardBgColor', label: 'Card Background', type: 'color' },
  { key: 'cardOpacity', label: 'Card Opacity (%)', type: 'number', unit: '%', step: 5, placeholder: '100' },
  { key: 'cardBorderRadius', label: 'Card Corner Radius', type: 'number', unit: 'px', step: 1, placeholder: '16' },
  { key: 'cardMaxWidth', label: 'Card Width', type: 'number', unit: 'px', step: 10, placeholder: '560' },

  { key: '_h_title', label: 'Title', type: 'header' },
  { key: 'title', label: 'Title Text', type: 'text', placeholder: 'e.g. Create new password' },
  { key: 'titleColor', label: 'Title Colour', type: 'color' },
  { key: 'titleSize', label: 'Title Size', type: 'number', unit: 'px', step: 1, placeholder: '28' },
  { key: 'titleFontWeight', label: 'Title Font Weight', type: 'select', options: ['400', '500', '600', '700', '800'] },
  fontField('titleFont', 'Title Font'),

  { key: '_h_fieldstyle', label: 'Field Style', type: 'header' },
  { key: 'labelColor', label: 'Label Colour', type: 'color' },
  fontField('labelFont', 'Label Font'),
  { key: 'inputBorderColor', label: 'Input Border Colour', type: 'color' },
  { key: 'inputBgColor', label: 'Input Background', type: 'color' },
  { key: 'inputTextColor', label: 'Input Text Colour', type: 'color' },
  { key: 'inputRadius', label: 'Input Corner Radius', type: 'number', unit: 'px', step: 1, placeholder: '8' },
  { key: 'emailLabel', label: 'Email Label', type: 'text', placeholder: 'Email' },
  { key: 'emailPlaceholder', label: 'Email Placeholder', type: 'text', placeholder: 'Enter your email' },
  { key: 'passwordLabel', label: 'Password Label', type: 'text', placeholder: 'Password' },
  { key: 'confirmPasswordLabel', label: 'Confirm Password Label', type: 'text', placeholder: 'Confirm Password' },
  { key: 'codeLabel', label: 'Code Label', type: 'text', placeholder: 'Code' },
  { key: 'codePlaceholder', label: 'Code Placeholder', type: 'text', placeholder: 'Enter your code' },

  { key: '_h_nocode', label: '"Don\'t have code" Button', type: 'header' },
  { key: 'showNoCodeButton', label: 'Show Button', type: 'toggle' },
  { key: 'noCodeButtonLabel', label: 'Button Text', type: 'text', placeholder: "Don't have code" },
  { key: 'noCodeButtonHref', label: 'Link URL', type: 'url', placeholder: '/resend-code' },
  { key: 'noCodeButtonStyle', label: 'Button Style', type: 'select', options: ['filled', 'outline'] },
  { key: 'noCodeButtonBgColor', label: 'Button Background', type: 'color' },
  { key: 'noCodeButtonTextColor', label: 'Button Text Colour', type: 'color' },
  { key: 'noCodeButtonBorderColor', label: 'Button Border Colour', type: 'color' },

  { key: '_h_continue', label: 'Continue Button', type: 'header' },
  { key: 'continueLabel', label: 'Button Text', type: 'text', placeholder: 'Continue' },
  { key: 'continueStyle', label: 'Button Style', type: 'select', options: ['filled', 'outline'] },
  { key: 'continueBgColor', label: 'Button Background', type: 'color' },
  { key: 'continueBorderColor', label: 'Button Border Colour', type: 'color' },
  { key: 'continueTextColor', label: 'Button Text Colour', type: 'color' },
  { key: 'submitRadius', label: 'Button Corner Radius', type: 'number', unit: 'px', step: 1, placeholder: '8' },
  fontField('buttonFont', 'Button Font'),

  { key: '_h_requirements', label: 'Password Requirements', type: 'header' },
  { key: 'showRequirements', label: 'Show Requirements Checklist', type: 'toggle' },
  { key: 'requirementsTitleWeight', label: 'Title Font Weight', type: 'select', options: ['400', '500', '600', '700', '800'] },
  { key: 'requirementsTitleColor', label: 'Title Colour', type: 'color' },
  { key: 'requirementsDescWeight', label: 'Description Font Weight', type: 'select', options: ['400', '500', '600', '700', '800'] },
  { key: 'requirementsDescColor', label: 'Description Colour', type: 'color' },
]

export function renderRu1CreateNewPassword(data: Ru1CreateNewPasswordData): string {
  const inputStyle = `display:block;width:100%;box-sizing:border-box;border-radius:${data.inputRadius ?? 8}px;background:${data.inputBgColor};padding:0.625rem 0.875rem;font-size:0.9375rem;color:${data.inputTextColor};border:1px solid ${data.inputBorderColor};outline:none;`
  const labelStyle = `display:block;font-size:0.9375rem;font-weight:600;color:${data.labelColor};margin-bottom:0.5rem;${fontCss(data.labelFont, data.fontFamily)}`

  // Two independent show/hide toggles on the same card — each wrapper carries
  // its own data attribute so the two onclick scripts never reach into the
  // wrong field. Same icon-swap + stopImmediatePropagation idiom as
  // Ru1-Sign In's password toggle.
  // setProperty(...,'important') rather than a plain .style.display=
  // assignment — some published-site stylesheets carry their own
  // !important display rule for spans/icons, which a plain assignment
  // loses to (both on first paint and after every click, since a plain
  // reassignment never outranks an external !important rule).
  const passwordToggleScript = (wrapAttr: string) =>
    `event.stopImmediatePropagation();(function(btn){var wrap=btn.closest('[${wrapAttr}]');var input=wrap.querySelector('input');var eye=btn.querySelector('[data-icon-eye]');var slash=btn.querySelector('[data-icon-eye-slash]');var show=input.type==='password';input.type=show?'text':'password';eye.style.setProperty('display',show?'none':'flex','important');slash.style.setProperty('display',show?'flex':'none','important');})(this);`

  const passwordEyeButton = (wrapAttr: string) => `
          <button type="button" data-cms-toggle-password onclick="${passwordToggleScript(wrapAttr)}" aria-label="Show password" style="position:absolute;top:50%;right:0.75rem;transform:translateY(-50%);background:none;border:none;cursor:pointer;padding:0;display:flex;align-items:center;color:#6b7280;">
            <span data-icon-eye style="display:flex!important;">${ru1SignInEyeIcon}</span>
            <span data-icon-eye-slash style="display:none!important;">${ru1SignInEyeSlashIcon}</span>
          </button>`


  // Title/description copy and the minimum length itself are fixed here
  // rather than admin-editable — the sidebar only exposes whether this shows
  // at all, plus a font weight + colour each for the title and the list.
  const requirementsHtml = data.showRequirements !== false
    ? `<div style="margin-top:1.75rem;padding-top:1.5rem;border-top:1px solid #e5e7eb;">
        <h3 style="margin:0 0 0.75rem;font-size:1.0625rem;font-weight:${data.requirementsTitleWeight ?? '700'};color:${data.requirementsTitleColor};${fontCss(data.labelFont, data.fontFamily)}">Your password must contain:</h3>
        <ul style="margin:0;padding-left:1.25rem;list-style:disc;list-style-position:outside;display:flex;flex-direction:column;gap:0.375rem;font-size:0.9375rem;font-weight:${data.requirementsDescWeight ?? '400'};color:${data.requirementsDescColor};">
          <li>Minimum number of characters is 6</li>
          <li>Should contain lowercase</li>
          <li>Should contain uppercase</li>
          <li>Should contain numbers</li>
          <li>Should contain special characters(!@#$%^&*)</li>
        </ul>
      </div>`
    : ''

  const noCodeButtonHtml = data.showNoCodeButton !== false
    ? `<a href="${data.noCodeButtonHref || '#'}" style="flex:1;display:flex;align-items:center;justify-content:center;box-sizing:border-box;background:${data.noCodeButtonStyle === 'filled' ? data.noCodeButtonBgColor : 'transparent'};color:${data.noCodeButtonTextColor};border:1.5px solid ${data.noCodeButtonBorderColor};border-radius:${data.submitRadius ?? 8}px;padding:0.875rem;font-size:1rem;font-weight:600;text-decoration:none;cursor:pointer;${fontCss(data.buttonFont, data.fontFamily)}">${data.noCodeButtonLabel}</a>`
    : ''

  const bgImgSrc = productImageSrc(data.bgImage)
  const aspectRatioMap: Record<string, string> = {
    'Wide (16:9)':      'aspect-ratio:16/9;',
    'Standard (4:3)':   'aspect-ratio:4/3;',
    'Square (1:1)':     'aspect-ratio:1/1;',
    'Tall (3:4)':       'aspect-ratio:3/4;',
    'Cinematic (21:9)': 'aspect-ratio:21/9;',
  }
  const bgAspect = (data.bgImageAspectRatio && data.bgImageAspectRatio !== 'Auto')
    ? (aspectRatioMap[data.bgImageAspectRatio] ?? '')
    : ''
  // CSS-only replacement for the old inline <script> that measured the image
  // and set min-height (scripts never run when the storefront inserts this
  // HTML via innerHTML/v-html, so the section collapsed once the card hid).
  // An invisible in-flow <img> shares the section's single grid cell with the
  // card: width:100% + height:auto gives the image's own natural-ratio height
  // (capped at 640px so a tall photo can't blow the section up around a small
  // card), and the section's own background-image still stretches 100% 100%
  // over the whole box. The spacer is skipped when a fixed aspect ratio is
  // chosen, since that ratio then sets the height instead.
  const bgSpacerHtml = (bgImgSrc && !bgAspect)
    ? `<img src="${bgImgSrc}" alt="" aria-hidden="true" style="grid-area:1/1;display:block;width:100%;height:auto;max-height:640px;visibility:hidden;pointer-events:none;" />`
    : ''
  const sectionBgStyle = bgImgSrc
    ? `background-image:url('${bgImgSrc}');background-size:100% 100%;background-position:center;background-repeat:no-repeat;background-color:${data.sectionBgColor};${bgAspect}`
    : `background-color:${data.sectionBgColor};`
  const overlayOpacity = Math.min(100, Math.max(0, data.overlayOpacity ?? 0)) / 100
  const overlayHtml = (bgImgSrc && overlayOpacity > 0)
    ? `<div style="position:absolute;inset:0;background:${hexToRgba(data.overlayColor || '#000000', overlayOpacity)};pointer-events:none;"></div>`
    : ''

  return `<section data-component-title="Ru1-Create New Password" data-component-props="${encodeURIComponent(JSON.stringify(data))}" style="position:relative;display:grid;${sectionBgStyle}${fontCss(undefined, data.fontFamily)}">
  ${bgSpacerHtml}
  ${overlayHtml}
  <div style="grid-area:1/1;position:relative;display:flex;align-items:flex-start;min-width:0;padding:min(${data.paddingY}px,10vw) 1rem;">
  <div data-cms-auth-card data-ru1cnp-card="true" style="position:relative;width:100%;max-width:${data.cardMaxWidth ?? 560}px;margin:0 auto;background:${hexToRgba(data.cardBgColor, Math.min(100, Math.max(0, data.cardOpacity ?? 100)) / 100)};border-radius:${data.cardBorderRadius ?? 16}px;box-shadow:0 20px 40px rgba(15,23,42,0.08),0 2px 8px rgba(15,23,42,0.06);padding:min(3rem,8vw) min(2.5rem,7vw);box-sizing:border-box;">
    <h2 style="margin:0 0 2rem;text-align:center;font-size:min(${data.titleSize ?? 28}px,8vw);font-weight:${data.titleFontWeight ?? '600'};color:${data.titleColor};${fontCss(data.titleFont, data.fontFamily)}">${data.title}</h2>
    <form data-cms-auth="password-create">
      <div style="margin-bottom:1.5rem;">
        <label style="${labelStyle}">${data.emailLabel}</label>
        <input type="email" name="email" placeholder="${data.emailPlaceholder ?? ''}" style="${inputStyle}" />
      </div>
      <div style="margin-bottom:1.5rem;">
        <label style="${labelStyle}">${data.passwordLabel}</label>
        <div data-ru1cnp-pwdwrap="true" style="position:relative;">
          <!-- Enforces the checklist below via native browser validation
               (no custom JS needed) — submitting with a password that
               doesn't satisfy the pattern shows the browser's own error
               bubble, pre-filled from the title attribute below, pointing
               at this field. -->
          <input type="password" name="password" required pattern="(?=.*[a-z])(?=.*[A-Z])(?=.*\\d)(?=.*[!@#$%^&*]).{6,}" title="Minimum number of characters is 6&#10;Should contain lowercase&#10;Should contain uppercase&#10;Should contain numbers&#10;Should contain special characters(!@#$%^&*)" style="${inputStyle}padding-right:2.75rem;" />
          ${passwordEyeButton('data-ru1cnp-pwdwrap')}
        </div>
      </div>
      <div style="margin-bottom:1.5rem;">
        <label style="${labelStyle}">${data.confirmPasswordLabel}</label>
        <div data-ru1cnp-confirmwrap="true" style="position:relative;">
          <input type="password" name="confirm_password" style="${inputStyle}padding-right:2.75rem;" />
          ${passwordEyeButton('data-ru1cnp-confirmwrap')}
        </div>
      </div>
      <div style="margin-bottom:1.75rem;">
        <label style="${labelStyle}">${data.codeLabel}</label>
        <input type="text" name="code" placeholder="${data.codePlaceholder ?? ''}" style="${inputStyle}" />
      </div>
      <div data-cms-turnstile></div>
      <div style="display:flex;gap:1rem;">
        ${noCodeButtonHtml}
        <button type="submit" style="flex:1;background:${data.continueStyle === 'outline' ? 'transparent' : data.continueBgColor};color:${data.continueTextColor};border:1.5px solid ${data.continueBorderColor};border-radius:${data.submitRadius ?? 8}px;padding:0.875rem;font-size:1rem;font-weight:600;cursor:pointer;${fontCss(data.buttonFont, data.fontFamily)}">${data.continueLabel}</button>
      </div>
    </form>
    ${requirementsHtml}
  </div>
  </div>
</section>`
}
