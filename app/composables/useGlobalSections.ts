export const NAVBAR_TITLES = [
  'Mega-menu-Header',
  'Ru2-Mega-Menu-Header',
  'Ru3-Mega-Header',
  'Ru4-Navbar',
  'Ru5-Dynamic-Navbar',
  'Ru6-Hamburger-Navbar',
  'Ru7-Navbar',
  'Ru8-Navbar',
  'Ru1 Techwire Navbar',
  'Ru1 Homepage Navbar',
  'Ru1-Navbar',
  'Ru2-Home-Navbar',
  'Ru3-Home-Navbar',
  'Ru4 Homepage Navbar',
]
export const FOOTER_TITLES = [
  'Ru1 Techwire Footer',
  'Footer-1',
  'Ru1 Homepage Footer',
  'Ru1-Footer',
  'Ru2-Footer',
  'Ru3-Footer',
  'Ru4-Footer',
  'Ru5-Footer',
  'Ru6-Footer',
  'Ru7-Footer',
  'Ru2-Home-Footer',
  'Ru3-Home-Footer',
  'Ru4 Homepage Footer',
]

// Only these pages are allowed to write the site-wide global-header/global-footer
// CMS records. Every other page still gets global-header/global-footer stitched
// onto its editor canvas for preview, but must never re-publish them on save.
export const GLOBAL_OWNER_PAGES = ['home', 'shop']

// CMS keys that are internal storage slots, not real content pages — never
// offered as a page to clone/select in page pickers (Clone Design/Clone Site
// modals, etc).
export const INTERNAL_CMS_KEYS = new Set([
  'global-header',
  'global-footer',
  'global-theme',
  'global-config',
  'category-banners',
  'home-role-order',
])

// ── Role-group pages ─────────────────────────────────────────────────────────
// A page can have one variant per Odoo role group, keyed
// `<pageKey>--rg-<roleGroupId>` (e.g. `home--rg-3`, `aboutus--rg-3`,
// `password/reset--rg-3`), plus one settings record `home-role-order` (JSON
// array of role group ids, highest priority first) that decides which variant
// wins, on every page, for a user in several groups. The storefront
// (rubikx-lite server/utils/roleHome.ts) swaps the winning published variant
// into the plain page key server-side and never exposes these keys. Keep both
// key formats in sync with that file.
export const ROLE_PAGE_SEPARATOR = '--rg-'
// Named for home when it was the only role page; it now ranks groups for every page.
export const ROLE_HOME_ORDER_KEY = 'home-role-order'
// Pages that can't have role variants: shop's banners live in separate
// shop-header/shop-footer records, and the global sections are site-wide.
export const ROLE_PAGE_EXCLUDED_KEYS = new Set([
  'shop',
  'shop-header',
  'shop-footer',
  ...INTERNAL_CMS_KEYS,
])
const ROLE_PAGE_KEY = /^(.+)--rg-(\d+)$/
export const rolePageKey = (pageKey: string, roleGroupId: number | string) =>
  `${pageKey}${ROLE_PAGE_SEPARATOR}${roleGroupId}`
export function parseRolePageKey(
  key: string
): { pageKey: string; roleGroupId: number } | null {
  const m = ROLE_PAGE_KEY.exec(key)
  return m ? { pageKey: m[1]!, roleGroupId: Number(m[2]) } : null
}
export const isRolePageKey = (key: string) => ROLE_PAGE_KEY.test(key)

// ── Category banners ─────────────────────────────────────────────────────────
// ONE site-wide CMS record, written only by the home page's publish (never by
// any other page, so pages can't overwrite each other's banners). Its value is
// a JSON object: category -> the banner HTML the admin authored in the
// Ru10-Shop-By-Category card's rich-text description. The live shop page looks
// the current `?category=` up in it. The HTML is stored exactly as authored —
// no heading or wrapper is added — so the banner looks the same as in the editor.
export const CATEGORY_BANNERS_KEY = 'category-banners'
export const CATEGORY_BANNERS_OWNER_PAGE = 'home'
const RU10_TITLE = 'Ru10-Shop-By-Category'

// Builds the `category-banners` value from a saved page's HTML. The key is the
// card's `name` — synced as headlessName || displayName || name, the same text
// loadRu10CategoryLinks puts in the card's `?category=` link. Cards hidden by
// "Number of Categories to Show" are skipped, as are blank descriptions. Always
// returns a non-empty string ("{}" when there's nothing), because the CMS proxy
// rejects an empty value and a removed description must still clear the entry.
// Browser-only (DOMParser) — call it from client code like publishPage().
export function buildCategoryBannersValue(pageHtml: string): string {
  const banners: Record<string, string> = {}
  const doc = new DOMParser().parseFromString(pageHtml || '', 'text/html')
  doc
    .querySelectorAll(`section[data-component-title="${RU10_TITLE}"]`)
    .forEach((section) => {
      let props: any
      try {
        props = JSON.parse(
          decodeURIComponent(section.getAttribute('data-component-props') || '')
        )
      } catch {
        return
      }
      const all: any[] = Array.isArray(props?.categories)
        ? props.categories
        : []
      const limit =
        props?.displayLimit && props.displayLimit !== 'All'
          ? Number(props.displayLimit)
          : null
      const shown = limit && limit > 0 ? all.slice(0, limit) : all
      for (const cat of shown) {
        const name = String(cat?.name ?? '').trim()
        const html = String(cat?.description ?? '').trim()
        if (!name || !html) continue
        const probe = new DOMParser().parseFromString(html, 'text/html')
        if (!probe.body.textContent?.trim()) continue
        banners[name] = html // duplicate category: last one wins
      }
    })
  return JSON.stringify(banners)
}

// Shop theme mockup blocks (product grid/filters/breadcrumb) — live product data
// replaces these on the real storefront, so they're stripped out at publish time.
export const SHOP_TITLES = [
  'Ru1 Shop Hero',
  'Ru1 Shop Content',
  'Ru2 Shop Header',
  'Ru2 Shop Filters',
  'Ru2 Shop Products',
]

export interface ShopPublishSplit {
  // Sent under the page's own key. Never section content — just the style/script
  // preamble (always non-empty when the page has any saved content), because the
  // CMS proxy 400s on an empty `value`.
  mainHtml: string
  // Sent under the 'shop-header'/'shop-footer' keys, same way global-header/
  // global-footer are their own keys. Always non-empty — the CMS rejects a
  // truly empty value — but when there's no banner this is an HTML comment,
  // not the style/script preamble. The live storefront's shopHeaderHtml/
  // shopFooterHtml computeds run this through DOMPurify.sanitize() and use
  // v-if/v-else on the result to decide whether to show a legacy fallback
  // banner instead; DOMPurify strips comments to '' by default but may keep a
  // bare <style> tag, so sending the preamble here would make that check
  // falsely truthy and permanently hide the fallback banner even when this
  // shop page never had a builder banner at all.
  shopHeaderHtml: string
  shopFooterHtml: string
}

// Publish-time only — the builder's own Save flow must keep the shop mockup blocks
// so the editor canvas round-trips correctly. The Publish payload additionally
// splits whatever banners the user placed above/below the shop mockup blocks into
// their own shop-header/shop-footer values so the live storefront knows where to
// inject the real product grid.
//
// mainHtml is always the full, unmodified page content — same as every other
// page's publish — never just the preamble. It doesn't matter that the live
// storefront never reads the plain "shop" key: publishing a stripped-down version
// under the same version number as the draft made that record win version ties
// (published beats draft at equal version), so reopening the page to edit again
// loaded the stripped record instead of the real content. Keeping mainHtml == the
// real content means draft and published are never in conflict.
export function splitShopSectionsForPublish(html: string): ShopPublishSplit {
  if (!html) return { mainHtml: html, shopHeaderHtml: '', shopFooterHtml: '' }

  const doc = new DOMParser().parseFromString(html, 'text/html')
  const sections = Array.from(
    doc.querySelectorAll('section[data-component-title]')
  )
  const shopIndices = sections
    .map((s, i) =>
      SHOP_TITLES.includes(s.getAttribute('data-component-title') ?? '')
        ? i
        : -1
    )
    .filter((i) => i !== -1)

  // DOMParser hoists leading <style>/<script> tags into <head> per HTML5 parsing
  // rules (before the first real body content), so both containers need checking.
  const preamble = Array.from(
    doc.querySelectorAll(
      'head > style, head > script, body > style, body > script'
    )
  )
    .map((el) => el.outerHTML)
    .join('\n')

  // The caller only invokes this for the dedicated "shop" page (gated by
  // page.id in index.vue), so zero shop-mockup blocks here just means "no
  // product-grid position to split around yet" — not an unrelated page. Treat
  // the whole page as header content rather than routing it to the "shop" key,
  // which the live storefront never reads, so a banner-only shop page still
  // reaches the live site.
  const headerSecs =
    shopIndices.length === 0 ? sections : sections.slice(0, shopIndices[0])
  const footerSecs =
    shopIndices.length === 0
      ? []
      : sections.slice(shopIndices[shopIndices.length - 1] + 1)

  // Zero sections → publish an HTML comment, not the preamble. Still
  // non-empty (satisfies the CMS), but sanitizes down to '' on the storefront
  // (DOMPurify strips comments), so a removed banner is published as an
  // explicit clear that correctly falls back to the storefront's own default
  // banner — instead of either silently skipping the update (leaves the old
  // banner live forever) or sending real markup that reads as truthy and
  // permanently hides that fallback.
  const build = (secs: Element[]) =>
    secs.length
      ? [preamble, secs.map((s) => s.outerHTML).join('\n')]
          .filter(Boolean)
          .join('\n')
      : '<!-- cleared -->'

  return {
    mainHtml: html,
    shopHeaderHtml: build(headerSecs),
    shopFooterHtml: build(footerSecs),
  }
}
