import { buildCategoryTree } from '~/composables/categories/buildCategoryTree'
import type {
  CategoryNode,
} from '~/composables/categories/buildCategoryTree'
import { icon } from '~/composables/useIconSvg'
import { safeCurrencyColor } from '~/composables/useCurrencySelector'
import { productImageSrc } from '~/composables/useProductImageSrc'
import { fontCss } from '~/composables/editor/fontFields'
import { fetchLogoGroupsCached } from '~/composables/logoGroups/fetchLogoGroupsCached'
import { fetchCategoriesCached } from '~/composables/categories/fetchCategoriesCached'
import {
  catLabel,
  renderCategoryTreeInline,
  renderMegaColumnItems,
  renderDynamicNavDesktopItems,
} from '~/composables/categories/renderCategoryMarkup'

// Set true to preview logged-in auth state inside the builder
const SIMULATE_AUTH = false

function renderCategoryTree(
  categories: CategoryNode[],
  linkStyle: string,
  headless = false
): string {
  return categories
    .map((cat) => {
      // Matches the live storefront's /shop?category=<name> convention
      // (mountCmsCategoryNav) rather than a /<slug> route, so clicking a
      // category in the builder preview resolves the same way it will once
      // published — including synthesized parents with no real slug.
      const categoryQuery = cat.headlessName || cat.displayName || cat.name
      const href = `/shop?category=${encodeURIComponent(categoryQuery)}`
      const label = catLabel(cat, headless)
      if (!cat.children || cat.children.length === 0) {
        return `<a href='${href}' style='display:block;padding:6px 16px;${linkStyle}text-decoration:none;white-space:nowrap;'>${label}</a>`
      }
      return `<div data-cat-parent='true' style='position:relative;'>
      <a href='${href}' aria-haspopup='true' aria-expanded='false' style='display:flex;align-items:center;justify-content:space-between;gap:12px;padding:6px 16px;${linkStyle}text-decoration:none;font-weight:600;white-space:nowrap;'>${label}<span aria-hidden='true' style='font-size:16px;opacity:.9;'>▸</span></a>
      <div data-cat-flyout='true' style='display:none;position:absolute;left:100%;top:0;margin-left:-10px;padding:8px 0 8px 10px;z-index:101;pointer-events:none;'>
        <div style='background:#fff;min-width:180px;box-shadow:0 4px 12px rgba(0,0,0,0.1);border-radius:8px;padding:8px 0;pointer-events:auto;'>
          ${renderCategoryTree(cat.children, linkStyle, headless)}
        </div>
      </div>
    </div>`
    })
    .join('')
}

// The CSS rule `[data-cat-parent]:hover > [data-cat-flyout]` (below, in the
// injected stylesheet) is mouse-only — a keyboard or screen-reader user has
// no way to reach a 2nd/3rd-level category, which matters more now that
// buildCategoryTree actually supports arbitrary depth (previously nesting
// past one level didn't really exist, so nothing meaningful was gated
// behind hover). Adds the keyboard-equivalent (focusin/focusout, which
// bubble from any descendant, unlike focus/blur) plus viewport-edge
// flipping — each flyout previously hardcoded left:100%, which now that
// deep nesting is real can push a 3rd/4th-level flyout off the right edge
// of the screen. Runs once per hydration alongside renderCategoryTree, not
// delegated, since each row's own flyout position must be measured
// independently.
function bindFlyoutAccessibility(dropdown: HTMLElement) {
  dropdown.querySelectorAll<HTMLElement>('[data-cat-parent]').forEach((row) => {
    const trigger = row.querySelector<HTMLAnchorElement>(':scope > a')
    const flyout = row.querySelector<HTMLElement>(':scope > [data-cat-flyout]')
    if (!trigger || !flyout) return

    const position = () => {
      flyout.style.left = '100%'
      flyout.style.right = 'auto'
      flyout.style.marginLeft = '-10px'
      flyout.style.marginRight = ''
      if (flyout.getBoundingClientRect().right > window.innerWidth) {
        flyout.style.left = 'auto'
        flyout.style.right = '100%'
        flyout.style.marginLeft = ''
        flyout.style.marginRight = '-10px'
      }
    }
    const open = () => {
      flyout.style.display = 'block'
      position()
      trigger.setAttribute('aria-expanded', 'true')
    }
    const close = () => {
      // Explicitly 'none', not '' — clearing the property via '' removes the
      // JS override entirely rather than reverting to the div's original
      // inline display:none, so the element would fall through to its
      // default display:block and stay visibly open after the mouse/focus
      // actually leaves.
      flyout.style.display = 'none'
      trigger.setAttribute('aria-expanded', 'false')
    }

    row.addEventListener('mouseenter', open)
    row.addEventListener('mouseleave', close)
    row.addEventListener('focusin', open)
    row.addEventListener('focusout', (e: FocusEvent) => {
      if (!row.contains(e.relatedTarget as Node | null)) close()
    })
  })
}

// For Ru5's logoNavLinks — a flat list of plain category links plus a
// trailing "View All Products" link, both scoped to this group via a
// `logoGroup` query param (the company name). This reverts the id-based
// `logo_id` approach tried previously — that was adopted after an initial
// test suggested groupName string-matching didn't work end to end, but was
// reverted back to name-based matching per an explicit decision to instead
// track down and fix the real underlying bug (a watcher race in the
// headless shop page unrelated to id-vs-name matching) rather than carry
// the extra id-resolution complexity — /api/logo-groups no longer tracks or
// returns logo ids at all.
// Categories come from Odoo's productCategoryIds relation (nested under
// logoIds, aggregated per group by /api/logo-groups) — this shape has no
// children (unlike CategoryNode, the auto-category row's own shape), hence
// its own renderer rather than coercing into renderMegaColumn's tree-walking
// one. Otherwise matches every other category-link builder in this file
// exactly: href prefers headlessName (the real backend slug, per
// loadCategories/renderMegaColumn/_renderDynamicNavResults all doing the
// same headlessName||displayName||name priority) over displayName, and the
// label shows only the leaf segment of a " / "-delimited hierarchical
// displayName (matching renderMegaColumn's own label logic) rather than the
// full path. text-decoration set inline, not left to the ambient
// [data-cat-dropdown] a CSS rule — this same markup also lands inside
// [data-cat-inline-children] on mobile (not a [data-cat-dropdown]
// descendant at all), so relying on that rule alone left mobile showing a
// default underline.
//
// groupName is passed in already URL-encoded by the caller (it decoded the
// same value off data-logo-group to look up this group's categories in the
// first place), so it's used as-is here rather than re-encoding.
function renderGroupCategoryLinks(categories: Array<{ id: number, name: string, displayName: string, headlessName?: string | false }>, encodedGroupName: string): string {
  const itemsHtml = categories
    .map((cat) => {
      const query = cat.headlessName || cat.displayName || cat.name
      const href = `/shop?category=${encodeURIComponent(query)}&logoGroup=${encodedGroupName}`
      const label = catLabel(cat)
      return `<div class='rubikx-mega-child'><a href='${href}' style='text-decoration:none;'>${label}</a></div>`
    })
    .join('')
  const viewAll = `<div class='rubikx-mega-child'><a href='/shop?logoGroup=${encodedGroupName}' style='text-decoration:none;'>View All Products</a></div>`
  return itemsHtml + viewAll
}

// Click-to-expand wiring for renderCategoryTreeInline's toggle rows.
//
// Attached ONCE ever, globally on `document` (guarded by
// _inlineCategoryTogglesBound below) — NOT on the passed-in `dropdown`
// container. Confirmed via a diagnostic pass (attach log fired, the
// click-time logs never did) that a listener on the container itself goes
// silently dead: this codebase's own comments elsewhere document that the
// builder's autosave/sync cycle can tear down and rebuild an entire
// block's <section> — not just on field edits, evidently on other
// interactions too — which replaces `dropdown` with a lookalike element
// that never had this listener attached, orphaning the original silently
// (no error, nothing — exactly the symptom observed). `document` itself
// is never replaced, so a global delegated listener survives any number
// of rebuilds; `dropdown` is only used here to confirm this call site
// actually has categories worth wiring up, not as the listener's target.
//
// Capture phase (the `true` below) for a second, independent reason —
// inside the page builder, PageBuilderService attaches its own
// click-to-select listener directly to every element under a block
// section and calls stopPropagation() (not just preventDefault()) on
// whatever was clicked. A bubble-phase listener would rely on the click
// bubbling up to wherever it's attached, which that stopPropagation()
// cuts off before it arrives. Capture runs top-down, before the event
// reaches the row, so it isn't affected by anything the row's own
// bubble-phase listeners do afterward. stopPropagation() here (once we
// know it's actually a toggle click) additionally keeps the builder's
// click-to-select/autosave cycle from re-rendering the block right
// afterward and wiping the expand/collapse state we just set.
let _inlineCategoryTogglesBound = false
function bindInlineCategoryToggles(_dropdown: HTMLElement) {
  if (_inlineCategoryTogglesBound) return
  _inlineCategoryTogglesBound = true
  document.addEventListener('click', (e) => {
    const toggle = (e.target as HTMLElement).closest<HTMLElement>('[data-cat-inline-toggle]')
    if (!toggle) return
    e.stopPropagation()
    const parent = toggle.closest<HTMLElement>('[data-cat-inline-parent]')
    const children = parent?.querySelector<HTMLElement>(':scope > [data-cat-inline-children]')
    if (!children) return
    const isOpen = children.style.display === 'block'
    children.style.display = isOpen ? 'none' : 'block'
    const chevron = toggle.querySelector<HTMLElement>('[data-cat-inline-chevron]')
    if (chevron) chevron.style.transform = isOpen ? '' : 'rotate(180deg)'
  }, true)
}

// Finds the tree node whose name/displayName/headlessName matches `filter`
// (case-insensitive), searching every level, not just top-level categories.
function _findCategoryNode(nodes: CategoryNode[], filter: string): CategoryNode | null {
  const target = filter.trim().toLowerCase()
  for (const node of nodes) {
    if (
      node.name?.toLowerCase() === target ||
      node.displayName?.toLowerCase() === target ||
      (typeof node.headlessName === 'string' && node.headlessName.toLowerCase() === target)
    ) return node
    const found = _findCategoryNode(node.children ?? [], filter)
    if (found) return found
  }
  return null
}

// Opt-in marker (data-headless-categories="true") set by the header's render
// function on its <section>; Ru5 never sets it so it keeps the old behavior.
function isHeadlessCategories(el: HTMLElement): boolean {
  return !!el.closest('[data-headless-categories="true"]')
}

async function loadCategories(el: HTMLElement, companyId?: number) {
  if (el.dataset.hydrated === 'true') return
  el.dataset.hydrated = 'true'

  const maxItems = parseInt(el.dataset.maxItems ?? '20')
  const linkColor = el.dataset.linkColor ?? '#000000'
  const fontSize = el.dataset.fontSize ?? '14'
  const fontWeight = el.dataset.fontWeight ?? '400'
  const categoryFilter = el.dataset.categoryFilter ?? ''
  const dropdownStyle = el.dataset.categoryDropdownStyle === 'inline' ? 'inline' : 'floating'
  const linkStyle = `color:${linkColor};font-size:${fontSize}px;font-weight:${fontWeight};white-space:nowrap;`

  const dropdown = el.querySelector<HTMLElement>(
    'div[style*="position:absolute"], div[style*="position: absolute"]'
  )
  if (!dropdown) return

  try {
    const flat = await fetchCategoriesCached(companyId)
    const headless = isHeadlessCategories(el)
    const fullTree = buildCategoryTree(flat, { atomicNames: headless })
    // When a specific category name is configured for this nav link (e.g.
    // "Apparel" vs "Headwear"), scope the dropdown to just that category's
    // own children instead of showing every top-level category everywhere.
    const matched = categoryFilter ? _findCategoryNode(fullTree, categoryFilter) : null
    const scoped = matched ? (matched.children ?? []) : fullTree
    const tree = scoped.slice(0, maxItems)

    if (categoryFilter && !matched) {
      console.warn(`[Rubikx] Category filter "${categoryFilter}" did not match any category name`)
    }

    if (dropdownStyle === 'inline') {
      // Everything expands in place within the panel — never appropriate
      // as a horizontal mega-grid, so this bypasses that layout regardless
      // of how many top-level categories there are.
      el.removeAttribute('data-mega')
      dropdown.innerHTML = renderCategoryTreeInline(tree, linkStyle, 0, headless)
      bindInlineCategoryToggles(dropdown)
    } else if (tree.length > 6) {
      // Mega menu — horizontal grid layout (unscoped: every top-level
      // category as its own column, no "View All Products" line since
      // there's no single brand/category this dropdown is scoped to)
      el.setAttribute('data-mega', 'true')
      dropdown.innerHTML = tree
        .map((cat) => {
          const categoryQuery = cat.headlessName || cat.displayName || cat.name
          const href = `/shop?category=${encodeURIComponent(categoryQuery)}`
          const childrenHtml = renderMegaColumnItems(cat.children ?? [], 0, headless)
          return `<div>
          <div class='rubikx-mega-header'><a href='${href}'>${headless ? catLabel(cat, true) : cat.displayName}</a></div>
          ${childrenHtml}
        </div>`
        })
        .join('')
    } else {
      // Simple vertical dropdown — children reveal as a flyout on hover
      el.removeAttribute('data-mega')
      dropdown.innerHTML = renderCategoryTree(tree, linkStyle, headless)
      bindFlyoutAccessibility(dropdown)
    }
  } catch (e) {
    console.error('[Rubikx] Failed to load categories:', e)
    if (dropdown) dropdown.innerHTML = ''
  }
}

// Ru10-Shop-By-Category: rewrites each category card's href from the live
// category list, matched by name — same fetch-driven approach as
// loadCategories above instead of a hand-typed URL stored on the block. Runs
// in both the builder preview and the published page (no page-builder
// guard), same as loadCategories, so the preview link already resolves the
// way it will once published. Ru10 only ever syncs top-level categories (see
// syncRu10CategoriesFromApi in EditorSidebar.client.vue), so this matches
// against tree roots only, not nested children.
async function loadRu10CategoryLinks(el: HTMLElement, companyId?: number) {
  if (el.dataset.hydrated === 'true') return
  el.dataset.hydrated = 'true'

  const cards = Array.from(el.querySelectorAll<HTMLAnchorElement>('[data-ru10-card]'))
  if (!cards.length) return

  try {
    const flat = await fetchCategoriesCached(companyId)
    const roots = buildCategoryTree(flat)
    const byLabel = new Map(
      roots.map((c) => [String(c.headlessName || c.displayName || c.name).trim().toLowerCase(), c])
    )

    cards.forEach((card) => {
      const key = (card.dataset.catName ?? '').trim().toLowerCase()
      if (!key) return
      const match = byLabel.get(key)
      if (!match) return
      const query = match.headlessName || match.displayName || match.name
      card.setAttribute('href', `/shop?category=${encodeURIComponent(query)}`)
    })
  } catch (e) {
    console.error('[Rubikx] Failed to load Ru10 category links:', e)
  }
}

// Ru5-Dynamic-Navbar's nav row — unlike loadCategories above (which fills a
// single hand-configured nav link's dropdown), this builds the entire row of
// top-level nav items itself, one per root category the backend returns, so
// the navbar's item count tracks the live category tree with nothing to
// configure per-site: one category in, one item shown; nine in, nine shown.
// A root with children renders as a mega-dropdown item (one column per
// grouping level under it, or a single column headed by its own name when it
// has no such grouping — see renderMegaColumn); a childless root renders as
// a plain link. Populates both the desktop row and the mobile accordion
// panel from one fetch, matching Home (already static in the shell markup)
// on each side.
//
// Builder-preview only, same split as loadCategories/loadNavOverflow above —
// the published Odoo page doesn't run this app's Nuxt plugin, so the live
// storefront needs its own equivalent mount function in the headless repo.
//
// Fetches via fetchCategoriesCached, same shared TTL cache loadCategories
// uses — an earlier per-component cache tried directly in this function was
// reverted specifically because it only sped up THIS component while every
// other category shell on the page stayed fetch-driven, and had no TTL. The
// shared cache (see fetchCategoriesCached.ts) fixes both: every consumer
// benefits equally, and it still re-fetches within seconds of the TTL
// expiring rather than risking a stale company's categories indefinitely.
// Hides a nav items container when there are no categories (and restores its
// original inline display when categories are available again).
function setNavContainerEmpty(container: HTMLElement, isEmpty: boolean) {
  if (isEmpty) {
    if (container.dataset.origDisplay === undefined) {
      container.dataset.origDisplay = container.style.display
    }
    container.innerHTML = ''
    container.style.display = 'none'
  } else if (container.dataset.origDisplay !== undefined) {
    container.style.display = container.dataset.origDisplay
    delete container.dataset.origDisplay
  }
}

function _renderDynamicNavResults(
  roots: CategoryNode[],
  desktopContainer: HTMLElement | null,
  mobileContainer: HTMLElement | null,
  linkStyle: string,
  dropdownInnerStyle: string,
  headless = false
) {
  if (desktopContainer) {
    setNavContainerEmpty(desktopContainer, !roots.length)
    // Markup shared with Ru1-Navbar's static "Edit Categories" row — see
    // renderDynamicNavDesktopItems in renderCategoryMarkup.ts.
    desktopContainer.innerHTML = roots.length
      ? renderDynamicNavDesktopItems(roots, linkStyle, dropdownInnerStyle, headless)
      : ''
  }

  if (mobileContainer) {
    setNavContainerEmpty(mobileContainer, !roots.length)
    if (roots.length) {
      // Same as Ru1-Navbar's inline CategoryNav: renderCategoryTreeInline
      // starts every branch pre-expanded, and bindInlineCategoryToggles
      // lets a shopper collapse/re-expand from there. No forced collapse
      // pass here, so both navbars share identical default behavior.
      mobileContainer.innerHTML = renderCategoryTreeInline(roots, linkStyle, 0, headless)
      bindInlineCategoryToggles(mobileContainer)
    } else {
      mobileContainer.innerHTML = ''
    }
  }
}

async function loadDynamicNav(el: HTMLElement, companyId?: number) {
  if (el.dataset.hydrated === 'true') return
  el.dataset.hydrated = 'true'

  // || 20 (not just ?? on the attribute read above) so a cleared/invalid
  // Max Categories input — which saves as 0, not absent — doesn't slice the
  // live tree to nothing and empty out the entire primary nav row.
  const maxCategories = parseInt(el.dataset.maxCategories ?? '20') || 20
  const linkColor = el.dataset.linkColor ?? '#1f2937'
  const fontSize = el.dataset.fontSize ?? '14'
  const fontWeight = el.dataset.fontWeight ?? '500'
  const linkStyle = `color:${linkColor};font-size:${fontSize}px;font-weight:${fontWeight};white-space:nowrap;`
  // Mirrors [data-ru5-desktop-nav]'s own max-width:90rem;margin:0 auto and
  // paddingX (see renderRu5DynamicNavbar/desktopNavRow in components.ts,
  // and data-padding-x published alongside it on this same <nav>) — this is
  // what data-cat-dropdown-inner (built into the markup below) uses to line
  // its columns up with the header row's real content instead of the full
  // edge-to-edge [data-cat-dropdown] box. Parsed with a numeric guard, same
  // pattern as maxCategories above, so a missing/invalid attribute falls
  // back to the row's own default paddingX rather than emitting the literal
  // invalid CSS text "padding-left:NaNpx".
  const rawPaddingX = parseInt(el.dataset.paddingX ?? '', 10)
  const paddingX = Number.isFinite(rawPaddingX) ? rawPaddingX : 24
  const dropdownInnerStyle = `max-width:90rem;margin:0 auto;padding-left:${paddingX}px;padding-right:${paddingX}px;box-sizing:border-box;`

  const desktopContainer = el.querySelector<HTMLElement>('[data-ru5-desktop-items]')
  const mobileContainer = el.querySelector<HTMLElement>('[data-ru5-mobile-items]')
  if (!desktopContainer && !mobileContainer) return

  // Editing ANY field on ANY block ends with _applyBlockRender calling
  // _syncBuilderWithListeners → builder.syncDomToStoreOnly(), which does
  // `this.components = []` then repopulates on the next tick — a full
  // teardown-and-rebuild of every <section> on the canvas, not just the one
  // that was edited (confirmed via logging: a captured <section> reference
  // stays the *same object* across this — section.querySelector(...) still
  // finds "the same node" relative to it — but that whole subtree is
  // orphaned; isConnected is false because a brand new section replaced it
  // in the live DOM). So no DOM reference captured before the fetch below —
  // not even an ancestor — can be trusted once the fetch resolves. Only the
  // `data-componentid` *string* survives the rebuild (the new section is
  // re-assigned the same id), so that's what gets captured, and the actual
  // container lookup happens fresh from `document` after the fetch.
  const componentId = el.closest('section')?.getAttribute('data-componentid') ?? null

  try {
    const flat = await fetchCategoriesCached(companyId)
    const headless = isHeadlessCategories(el)
    const tree = buildCategoryTree(flat, { atomicNames: headless })
    // A navbar with no data-max-categories at all (Ru1-Navbar, whose "Edit
    // Categories" box replaces the limit) shows every category; others keep
    // their max as before.
    const roots = el.dataset.maxCategories === undefined ? tree : tree.slice(0, maxCategories)

    const liveSection = componentId
      ? document.querySelector<HTMLElement>(`section[data-componentid="${componentId}"]`)
      : el.closest('section')
    const liveDesktop = liveSection?.querySelector<HTMLElement>('[data-ru5-desktop-items]') ?? desktopContainer
    const liveMobile = liveSection?.querySelector<HTMLElement>('[data-ru5-mobile-items]') ?? mobileContainer
    if (!liveDesktop?.isConnected && !liveMobile?.isConnected) return

    _renderDynamicNavResults(roots, liveDesktop, liveMobile, linkStyle, dropdownInnerStyle, headless)
  } catch (e) {
    console.error('[Rubikx] Failed to load dynamic nav categories:', e)
    const liveSection = componentId
      ? document.querySelector<HTMLElement>(`section[data-componentid="${componentId}"]`)
      : el.closest('section')
    const liveDesktop = liveSection?.querySelector<HTMLElement>('[data-ru5-desktop-items]') ?? desktopContainer
    const liveMobile = liveSection?.querySelector<HTMLElement>('[data-ru5-mobile-items]') ?? mobileContainer
    if (liveDesktop) { liveDesktop.innerHTML = ''; setNavContainerEmpty(liveDesktop, true) }
    if (liveMobile) { liveMobile.innerHTML = ''; setNavContainerEmpty(liveMobile, true) }
  }
}

// Ru5-Dynamic-Navbar's logoNavLinks — a hand-authored nav link with one
// column per selected logo GROUP (see Ru5LogoNavLink in components.ts).
// Headers are static, rendered directly by renderLogoNavLinkShell — nothing
// to fetch for those, only the column content ([data-logo-col-items]) needs
// filling, with that group's own real categories: fetches /api/logo-groups
// live, then matches each [data-logo-group] column back to its entry by the
// URL-decoded group name.
//
// Always re-fetches on every hydration call, same as loadDynamicNav above —
// deliberately no cache. This is a live-data feature by requirement: a
// category added on the backend must show up on the published site without
// republishing, the same guarantee the site-wide auto-category row already
// has. The known cost is that editing ANY field on this block (which tears
// down and rebuilds the whole canvas, per EditorSidebar.client.vue's
// REWIRE_ON_ANY_FIELD_TITLES) re-fires this fetch too — an accepted
// trade-off, not an oversight, matching loadDynamicNav's own documented
// stance on the same trade-off.
//
// Structured like loadDynamicNav above, including its documented
// re-find-after-rebuild workaround (editing ANY field on the block tears
// down and rebuilds every <section>, orphaning any DOM reference captured
// before the fetch resolves — see loadDynamicNav's comment for the full
// explanation), keyed by data-logo-nav-index instead of data-componentid
// alone since a navbar can have several logoNavLinks shells in the same
// section.
//
// Triggered ONLY from the desktop shell (renderLogoNavLinkShell only emits
// data-on-mount on that one) — this one call fetches once and fills in BOTH
// the desktop and mobile representations of the same link, found by shared
// data-logo-nav-index. Without this, both shells independently carrying
// data-on-mount would fire two full-catalog scans per link (desktop +
// mobile) on every hydration pass for content that's identical either way.
async function loadLogoNav(el: HTMLElement, companyId?: number) {
  if (el.dataset.hydrated === 'true') return
  el.dataset.hydrated = 'true'

  const idx = el.dataset.logoNavIndex
  const componentId = el.closest('section')?.getAttribute('data-componentid') ?? null

  const findLiveShells = () => {
    const liveSection = componentId
      ? document.querySelector<HTMLElement>(`section[data-componentid="${componentId}"]`)
      : el.closest('section')
    const desktop = liveSection?.querySelector<HTMLElement>(`[data-logo-nav-index="${idx}"][data-logo-nav-mobile="false"]`) ?? el
    const mobile = liveSection?.querySelector<HTMLElement>(`[data-logo-nav-index="${idx}"][data-logo-nav-mobile="true"]`) ?? null
    return { desktop, mobile }
  }

  // Header link needs no post-fetch rewrite (unlike the earlier logo_id
  // approach) — components.ts already renders it correctly at initial
  // synchronous render time as /shop?logoGroup=<name>, since the name (unlike
  // logoIds) is known up front, with no fetch required.
  const fillColumns = (shell: HTMLElement, categoriesByGroupName: Map<string, Array<{ id: number, name: string, displayName: string, headlessName?: string | false }>>) => {
    shell.querySelectorAll<HTMLElement>('[data-logo-group]').forEach((column) => {
      // data-logo-group already carries the URL-encoded group name (see
      // renderLogoNavLinkShell in components.ts) — decode once for the map
      // lookup, but hand the still-encoded raw attribute value to
      // renderGroupCategoryLinks so it doesn't need to re-encode it itself.
      const encodedGroupName = column.dataset.logoGroup ?? ''
      const groupName = decodeURIComponent(encodedGroupName)
      const items = column.querySelector<HTMLElement>('[data-logo-col-items]')
      if (!items) return
      items.innerHTML = renderGroupCategoryLinks(categoriesByGroupName.get(groupName) ?? [], encodedGroupName)
    })
  }

  try {
    const { desktop: desktop0, mobile: mobile0 } = findLiveShells()
    if (!desktop0.isConnected && !mobile0?.isConnected) return

    const groups = await fetchLogoGroupsCached(companyId)
    const categoriesByGroupName = new Map(groups.map((g) => [g.name, g.categories]))

    const { desktop, mobile } = findLiveShells()
    if (desktop.isConnected) fillColumns(desktop, categoriesByGroupName)
    if (mobile?.isConnected) {
      fillColumns(mobile, categoriesByGroupName)
      bindInlineCategoryToggles(mobile)
    }
  } catch (e) {
    console.error('[Rubikx] Failed to load logo nav categories:', e)
    const { desktop, mobile } = findLiveShells()
    const clearColumns = (shell: HTMLElement) => {
      shell.querySelectorAll<HTMLElement>('[data-logo-col-items]').forEach((col) => { col.innerHTML = '' })
    }
    if (desktop.isConnected) clearColumns(desktop)
    if (mobile?.isConnected) clearColumns(mobile)
  }
}

// Builder-preview-only aid for Ru3-Mega-Header's "+" overflow
// (data-rubikx-component="NavOverflow"). Measures the nav row's available
// width against its [data-nav-item] children and hides whichever trailing
// ones don't fit, rendering them inside the "+" panel as an accordion —
// header + chevron + children, expanded by default — instead of the
// hover-flyout style they use in the row. Re-measures on ResizeObserver so
// resizing the actual browser window (there's no device-preview toggle in
// this builder) shows the effect live. This never runs on the published
// site — the headless repo needs its own equivalent (mountCmsNavOverflow).
function loadNavOverflow(row: HTMLElement) {
  const overflowTrigger = row.querySelector<HTMLElement>(
    '[data-rubikx-component="NavOverflow"]'
  )
  const overflowDropdown = overflowTrigger?.querySelector<HTMLElement>(
    '[data-overflow-dropdown]'
  )
  if (!overflowTrigger || !overflowDropdown) return

  function buildAccordionRow(item: HTMLElement): HTMLElement {
    const link = item.querySelector<HTMLAnchorElement>('a')
    const label = (link?.textContent ?? '').replace(/▾\s*$/, '').trim()
    const href = link?.getAttribute('href') ?? '#'
    const catDropdown = item.querySelector<HTMLElement>('[data-cat-dropdown]')
    const children = catDropdown
      ? Array.from(catDropdown.querySelectorAll<HTMLAnchorElement>('a'))
      : []

    const wrap = document.createElement('div')
    wrap.style.cssText = 'border-bottom:1px solid #f3f4f6;'

    if (!children.length) {
      const a = document.createElement('a')
      a.href = href
      a.textContent = label
      a.style.cssText =
        'display:block;padding:10px 16px;color:#1f2937;font-size:14px;font-weight:500;text-decoration:none;white-space:nowrap;'
      wrap.appendChild(a)
      return wrap
    }

    const headerRow = document.createElement('div')
    headerRow.style.cssText =
      'display:flex;align-items:center;justify-content:space-between;gap:12px;padding:10px 16px;cursor:pointer;'
    const headerLabel = document.createElement('span')
    headerLabel.textContent = label
    headerLabel.style.cssText = 'font-size:14px;font-weight:600;white-space:nowrap;'
    const chevron = document.createElement('span')
    chevron.textContent = '▾'
    chevron.style.cssText = 'transition:transform .15s;transform:rotate(180deg);'
    headerRow.append(headerLabel, chevron)
    wrap.appendChild(headerRow)

    const childList = document.createElement('div')
    childList.style.cssText = 'display:block;padding-bottom:4px;'
    children.forEach((child) => {
      const clone = child.cloneNode(true) as HTMLAnchorElement
      clone.style.cssText =
        'display:block;padding:6px 16px 6px 32px;font-size:13px;color:#374151;text-decoration:none;white-space:nowrap;'
      childList.appendChild(clone)
    })
    wrap.appendChild(childList)

    // Expanded by default, per the design reference — chevron still toggles it.
    let open = true
    headerRow.addEventListener('click', () => {
      open = !open
      childList.style.display = open ? 'block' : 'none'
      chevron.style.transform = open ? 'rotate(180deg)' : ''
    })

    return wrap
  }

  function recalc() {
    const items = Array.from(row.querySelectorAll<HTMLElement>('[data-nav-item]'))
    // Always reset from scratch before re-measuring — the only reliable way
    // to handle both shrinking and growing the viewport from any prior state.
    items.forEach((item) => { item.style.display = '' })
    overflowDropdown!.innerHTML = ''
    overflowTrigger!.style.display = 'none'
    if (!items.length) return

    const available = row.clientWidth
    const reserve = overflowTrigger!.getBoundingClientRect().width || 40
    let used = 0
    let cut = items.length
    for (let i = 0; i < items.length; i++) {
      used += items[i].getBoundingClientRect().width + 32 // approximate the row's own gap
      if (used > available - reserve) {
        cut = i
        break
      }
    }
    if (cut >= items.length) return

    overflowTrigger!.style.display = ''
    for (let i = cut; i < items.length; i++) {
      items[i].style.display = 'none'
      overflowDropdown!.appendChild(buildAccordionRow(items[i]))
    }
  }

  recalc()
  ;(row as any)._navOverflowRecalc = recalc

  if (!row.dataset.navOverflowResizeBound) {
    row.dataset.navOverflowResizeBound = 'true'
    let t: ReturnType<typeof setTimeout>
    const ro = new ResizeObserver(() => {
      clearTimeout(t)
      t = setTimeout(recalc, 100)
    })
    ro.observe(row)
  }

  if (!overflowTrigger.dataset.navOverflowHoverBound) {
    overflowTrigger.dataset.navOverflowHoverBound = 'true'
    overflowTrigger.addEventListener('mouseenter', () => {
      overflowDropdown!.style.display = 'block'
    })
    overflowTrigger.addEventListener('mouseleave', () => {
      overflowDropdown!.style.display = 'none'
    })
  }
}

// In-memory guard instead of a data-hydrated attribute: the builder serializes
// the canvas to HTML and rebuilds it on every field edit, which would bake a
// data-hydrated attribute into the saved HTML — the rebuilt slider would then
// be born "already hydrated" and loadSlider would skip wiring it (no autoplay/
// arrows). A WeakSet keys off the live element, so a freshly rebuilt node is
// never marked and always re-hydrates, and nothing persists into saved HTML.
const _hydratedSliders = new WeakSet<HTMLElement>()
function loadSlider(el: HTMLElement) {
  if (_hydratedSliders.has(el)) return
  _hydratedSliders.add(el)

  const slides = Array.from(el.querySelectorAll<HTMLElement>('[data-slide]'))
  const dots = Array.from(el.querySelectorAll<HTMLElement>('[data-dot]'))
  const prevBtn = el.querySelector<HTMLElement>('[data-prev]')
  const nextBtn = el.querySelector<HTMLElement>('[data-next]')
  const autoPlay = el.dataset.autoplay === 'true'
  const interval = parseInt(el.dataset.interval ?? '4000')

  if (!slides.length) return

  let cur = 0
  let timer: ReturnType<typeof setInterval> | null = null

  function goTo(n: number) {
    slides[cur].style.opacity = '0'
    slides[cur].style.pointerEvents = 'none'
    if (dots[cur]) {
      dots[cur].style.width = '8px'
      dots[cur].style.background =
        dots[cur].dataset.inactiveColor ?? 'rgba(255,255,255,0.5)'
    }
    cur = (n + slides.length) % slides.length
    slides[cur].style.opacity = '1'
    slides[cur].style.pointerEvents = 'auto'
    if (dots[cur]) {
      dots[cur].style.width = '24px'
      dots[cur].style.background = dots[cur].dataset.activeColor ?? '#ffffff'
    }
  }

  function startTimer() {
    if (autoPlay) timer = setInterval(() => goTo(cur + 1), interval)
  }
  function stopTimer() {
    if (timer) clearInterval(timer)
  }

  if (prevBtn)
    prevBtn.addEventListener('click', () => {
      stopTimer()
      goTo(cur - 1)
      startTimer()
    })
  if (nextBtn)
    nextBtn.addEventListener('click', () => {
      stopTimer()
      goTo(cur + 1)
      startTimer()
    })
  dots.forEach((d, i) =>
    d.addEventListener('click', () => {
      stopTimer()
      goTo(i)
      startTimer()
    })
  )
  el.addEventListener('mouseenter', stopTimer)
  el.addEventListener('mouseleave', startTimer)

  startTimer()
}

// ─── Cart count store (Ru3-Mega-Header's Cart icon) ───────────────────────────
// Plain localStorage-backed count.
// TODO: swap for a real Odoo cart API call once one exists; this is a stand-in
// so the badge stops being hardcoded and moves as items get added/removed.
const CART_STORAGE_KEY = 'rubikx-cart-v1'
const CART_CHANGE_EVENT = 'rubikx:cart-changed'

function _readCart(): number[] {
  if (typeof localStorage === 'undefined') return []
  try {
    const raw = localStorage.getItem(CART_STORAGE_KEY)
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed.filter((n) => typeof n === 'number') : []
  } catch {
    return []
  }
}

function _writeCart(ids: number[]) {
  if (typeof localStorage === 'undefined') return
  try {
    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(ids))
  } catch {}
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(CART_CHANGE_EVENT, { detail: { ids } }))
  }
}

function getCartCount(): number {
  return _readCart().length
}

function addToCart(productId: number) {
  _writeCart([..._readCart(), productId])
}

function removeFromCart(productId: number) {
  const ids = _readCart()
  const idx = ids.indexOf(productId)
  if (idx !== -1) { ids.splice(idx, 1); _writeCart(ids) }
}

function onCartChange(cb: (ids: number[]) => void): () => void {
  if (typeof window === 'undefined') return () => {}
  const handler = (e: Event) => cb((e as CustomEvent).detail?.ids ?? _readCart())
  window.addEventListener(CART_CHANGE_EVENT, handler)
  return () => window.removeEventListener(CART_CHANGE_EVENT, handler)
}

function _renderCartBadge(el: HTMLElement) {
  const count = getCartCount()

  const existing = el.querySelector('[data-cart-badge]')
  if (existing) existing.remove()
  if (count <= 0) return

  const badge = document.createElement('span')
  badge.setAttribute('data-cart-badge', 'true')
  badge.textContent = String(count)
  badge.style.cssText =
    'position:absolute;top:-6px;right:-6px;background:#ef4444;color:#fff;border-radius:50%;width:18px;height:18px;font-size:10px;font-weight:700;display:flex;align-items:center;justify-content:center;pointer-events:none;'
  el.appendChild(badge)

  document.querySelectorAll('[data-ru3-cart-count]').forEach((span) => {
    span.textContent = String(count)
  })
}

async function loadCartCount(el: HTMLElement, companyId?: number) {
  _renderCartBadge(el)
  if (el.dataset.cartWired === 'true') return
  el.dataset.cartWired = 'true'
  onCartChange(() => _renderCartBadge(el))
}

async function loadAuthState(el: HTMLElement, companyId?: number) {
  const inBuilder = !!document.getElementById('page-builder-wrapper')
  if (inBuilder && !SIMULATE_AUTH) return
  const profileUrl = el.dataset.profileUrl ?? '/me/personal'

  // New layout: querySelectorAll covers both desktop + mobile drawer Sign In buttons
  // Old layout (backwards compat): Sign In link is a child <a> inside the shell itself
  const externalSignInBtns = Array.from(
    document.querySelectorAll<HTMLElement>('[data-auth-signin-btn]')
  )
  const internalSignInLink = el.querySelector<HTMLElement>('a')
  const isNewLayout = externalSignInBtns.length > 0
  const signInEls: HTMLElement[] = isNewLayout
    ? externalSignInBtns
    : internalSignInLink
      ? [internalSignInLink]
      : []

  try {
    let userName = ''
    if (SIMULATE_AUTH) {
      userName = 'Demo User'
    } else {
      const res = await $fetch<{ user: { name: string; email: string } }>(
        '/api/auth/me'
      )
      userName = res.user?.name ?? ''
    }

    signInEls.forEach((btn) => {
      // Remembers each block's own display value (flex/inline-flex/etc.) so the logged-out
      // catch path below can restore it exactly instead of blanking it to the browser default.
      if (btn.dataset.origDisplay === undefined) btn.dataset.origDisplay = btn.style.display
      btn.style.display = 'none'
    })
    el.style.display = 'inline-flex'

    el.querySelector('[data-auth-profile]')?.remove()
    el.querySelector('[data-auth-dropdown]')?.remove()

    const initials = userName
      ? userName
          .trim()
          .split(/\s+/)
          .map((n: string) => n[0])
          .join('')
          .toUpperCase()
          .slice(0, 2)
      : ''

    const profileBtn = document.createElement('button')
    profileBtn.setAttribute('data-auth-profile', 'true')
    profileBtn.style.cssText =
      'background:none;border:none;cursor:pointer;display:flex;align-items:center;padding:0;'

    const avatar = document.createElement('div')
    avatar.style.cssText =
      'width:32px;height:32px;border-radius:50%;display:flex;align-items:center;justify-content:center;flex-shrink:0;'
    if (initials) {
      avatar.style.cssText +=
        'background:var(--rbx-primary, #6366f1);color:#fff;font-size:13px;font-weight:600;letter-spacing:0.025em;'
      avatar.textContent = initials
    } else {
      avatar.style.cssText += 'background:#e5e7eb;'
      avatar.innerHTML = icon('user', { size: 20, style: 'flex-shrink:0;' })
    }
    profileBtn.appendChild(avatar)

    const dropdown = document.createElement('div')
    dropdown.setAttribute('data-auth-dropdown', 'true')
    dropdown.style.cssText =
      'display:none;position:absolute;top:calc(100% + 8px);right:0;background:#fff;border-radius:8px;box-shadow:0 4px 12px rgba(0,0,0,0.12);min-width:160px;z-index:9999;padding:4px 0;'

    const profileLink = document.createElement('a')
    profileLink.setAttribute('href', profileUrl)
    profileLink.textContent = 'Your Profile'
    profileLink.style.cssText =
      'display:block;padding:10px 16px;font-size:14px;color:#111827;text-decoration:none;white-space:nowrap;'

    const signOutLink = document.createElement('a')
    signOutLink.setAttribute('href', '/logout')
    signOutLink.textContent = 'Sign out'
    signOutLink.style.cssText =
      'display:block;padding:10px 16px;font-size:14px;color:#ef4444;text-decoration:none;white-space:nowrap;'

    dropdown.appendChild(profileLink)
    dropdown.appendChild(signOutLink)

    profileBtn.addEventListener('click', (e) => {
      e.stopPropagation()
      const isOpen = dropdown.style.display === 'block'
      dropdown.style.display = isOpen ? 'none' : 'block'
    })

    document.addEventListener(
      'click',
      () => {
        dropdown.style.display = 'none'
      },
      { once: false }
    )

    el.appendChild(profileBtn)
    el.appendChild(dropdown)
  } catch {
    signInEls.forEach((btn) => {
      btn.style.display = btn.dataset.origDisplay ?? ''
    })
    if (isNewLayout) el.style.display = 'none'
    el.querySelector('[data-auth-profile]')?.remove()
    el.querySelector('[data-auth-dropdown]')?.remove()
  }
}

// Headers saved before the currency option existed have no marker in their
// stored HTML (saved blocks aren't re-rendered on load). Add one next to the
// cart icon unless the block explicitly turned the option off.
function injectCurrencySelectorMarkers() {
  document.querySelectorAll<HTMLElement>('section[data-component-props]').forEach((sec) => {
    if (sec.querySelector('[data-rubikx-component="CurrencySelector"]')) return
    const cart = sec.querySelector<HTMLElement>('[data-rubikx-component="CartBadge"]')
    if (!cart?.parentElement) return
    let props: Record<string, any> = {}
    try { props = JSON.parse(decodeURIComponent(sec.getAttribute('data-component-props') || '')) } catch {}
    if (props.showCurrencySelector === false) return
    const marker = document.createElement('span')
    marker.setAttribute('data-rubikx-component', 'CurrencySelector')
    marker.setAttribute('data-on-mount', 'loadCurrencySelector')
    marker.setAttribute('data-text-color', safeCurrencyColor(props.currencySelectorColor, props.textColor))
    marker.style.cssText = 'display:none;align-items:center;flex-shrink:0;'
    cart.parentElement.insertBefore(marker, cart)
  })
}
// WeakMap (not a data- attribute) so HTML saved after hydration re-wires on
// load. Keyed by company: the plugin's first pass has no companyId, the
// builder's later pass does, and that one must still run.
const _currencyWired = new WeakMap<HTMLElement, number | undefined>()
function _buildCurrencySelect(
  el: HTMLElement,
  options: Array<{ id: number | string, label: string }>,
  selectedId: number | null,
): HTMLSelectElement {
  const color = safeCurrencyColor(el.dataset.textColor)
  const select = document.createElement('select')
  select.setAttribute('aria-label', 'Currency')
  select.style.cssText = `cursor:pointer;border:0;background:transparent;color:${color};font-size:0.875rem;font-weight:500;padding:0.25rem 1.5rem 0.25rem 0.5rem;`
  options.forEach((o) => {
    const opt = document.createElement('option')
    opt.value = String(o.id)
    opt.textContent = o.label
    if (selectedId !== null && Number(o.id) === selectedId) opt.selected = true
    select.appendChild(opt)
  })
  return select
}
// In the builder canvas the selector is always shown so the designer can see
// where it sits (same idea as the BalanceBadges static preview). When the
// store's currencies can't be loaded it shows a disabled preview instead.
// The storefront (rubikx-lite mountCmsCurrencySelector) keeps the marker
// hidden until it has rebuilt the options from headlessCurrencyIds.
function _showCurrencyPreview(el: HTMLElement, reason: string) {
  el.innerHTML = ''
  const select = _buildCurrencySelect(el, [{ id: '', label: 'Currency' }], null)
  select.disabled = true
  // No title attribute: the canvas HTML is saved as-is, and a tooltip with
  // the builder's error would then show on the live store. The reason is in
  // the console warning instead.
  select.dataset.preview = reason
  el.appendChild(select)
  el.style.display = 'inline-flex'
}
async function loadCurrencySelector(el: HTMLElement, companyId?: number) {
  if (_currencyWired.has(el) && _currencyWired.get(el) === companyId) return
  _currencyWired.set(el, companyId)
  const inBuilder = !!document.getElementById('page-builder-wrapper')
  const fail = (reason: string) => {
    // Forget this attempt so the next hydrateComponents() pass retries.
    _currencyWired.delete(el)
    console.warn(`[CurrencySelector] ${reason}`, { companyId })
    if (inBuilder) _showCurrencyPreview(el, reason)
    else el.style.display = 'none'
  }
  if (inBuilder && !el.querySelector('select')) _showCurrencyPreview(el, 'loading currencies')
  let res: {
    enabled: boolean
    selectedId: number | null
    currencies: Array<{ id: number, name: string, symbol: string }>
    reason?: string
  }
  try {
    res = await $fetch('/api/currencies', { query: companyId ? { companyId } : {} })
  } catch (err: any) {
    if (_currencyWired.get(el) !== companyId) return
    fail(`/api/currencies failed (${err?.statusCode ?? err?.status ?? '?'}): ${err?.data?.message ?? err?.message ?? err}`)
    return
  }
  // A newer call (different company) superseded this one.
  if (_currencyWired.get(el) !== companyId) return
  if (!res?.enabled || !res.currencies?.length) {
    fail(res?.reason ?? 'no headlessCurrencyIds for this company')
    return
  }
  const select = _buildCurrencySelect(
    el,
    res.currencies.map(c => ({ id: c.id, label: `${c.name} ${c.symbol}` })),
    res.selectedId,
  )
  // No change handler: switching (rbx_currency cookie, cart clearing, reload)
  // belongs to the storefront's mountCmsCurrencySelector. In the builder the
  // select only previews the real options.
  el.innerHTML = ''
  el.appendChild(select)
  el.style.display = 'inline-flex'
}
function loadMobileNav(el: HTMLElement) {
  if (el.dataset.hydrated === 'true') return
  el.dataset.hydrated = 'true'

  const nav = el.closest('nav') || el.closest('section')
  if (!nav) return

  // Clean up any drawer/overlay left by a previous hydration run (e.g. builder re-render)
  document
    .querySelectorAll('[data-rb-nav-drawer-live]')
    .forEach((n) => n.remove())
  document
    .querySelectorAll('[data-rb-nav-overlay-live]')
    .forEach((n) => n.remove())

  // Hide the static in-nav copies — position:fixed inside the builder's overflow:scroll
  // container is clipped, so we re-create both appended to document.body instead.
  const staticDrawer = nav.querySelector<HTMLElement>('[data-mobile-drawer]')
  const staticOverlay = nav.querySelector<HTMLElement>('[data-mobile-overlay]')
  if (staticDrawer) staticDrawer.style.display = 'none'
  if (staticOverlay) staticOverlay.style.display = 'none'

  // Overlay — all styles set via JS so Odoo stripping inline CSS doesn't matter
  const overlay = document.createElement('div')
  overlay.setAttribute('data-rb-nav-overlay-live', 'true')
  overlay.style.cssText =
    'display:none;position:fixed;inset:0;background:rgba(0,0,0,0.5);z-index:99998;'
  document.body.appendChild(overlay)

  // Drawer — uses transform for show/hide so a CSS transform on an Odoo ancestor
  // element cannot break positioning (position:fixed containing block issue).
  const drawer = document.createElement('div')
  drawer.setAttribute('data-rb-nav-drawer-live', 'true')
  drawer.style.cssText =
    'position:fixed;top:0;left:0;width:320px;max-width:85vw;height:100vh;background:#fff;z-index:99999;transform:translateX(-100%);transition:transform 0.3s ease;box-shadow:4px 0 24px rgba(0,0,0,0.15);overflow-y:auto;padding:1.5rem;'
  if (staticDrawer) drawer.innerHTML = staticDrawer.innerHTML
  document.body.appendChild(drawer)

  const closeBtn = drawer.querySelector<HTMLElement>('[data-mobile-close]')

  function openDrawer() {
    drawer.style.transform = 'translateX(0)'
    overlay.style.display = 'block'
    document.body.style.overflow = 'hidden'
  }

  function closeDrawer() {
    drawer.style.transform = 'translateX(-100%)'
    overlay.style.display = 'none'
    document.body.style.overflow = ''
  }

  el.addEventListener('click', openDrawer)
  if (closeBtn) closeBtn.addEventListener('click', closeDrawer)
  overlay.addEventListener('click', closeDrawer)
}

// Ru2-FAQ+Banner accordion. The markup is native <details>/<summary>, which
// toggles on its own on the published page. Inside the builder the library
// intercepts the click (block selection) and can swallow the native toggle,
// so here we drive it manually: preventDefault stops the native toggle from
// also firing (no double toggle) and stopPropagation stops the builder from
// hijacking the click. Idempotent via data-faqWired so re-renders don't stack.
const _faqWired = new WeakSet<HTMLElement>()
function loadFaqAccordion(el: HTMLElement) {
  el.querySelectorAll<HTMLElement>('details.ru2-faqb-item > summary, details.ru1-faq-d > summary').forEach((summary) => {
    // WeakSet, not a data- attribute: attributes get saved into the page HTML,
    // so a reloaded block would look "wired" while having no listener.
    summary.removeAttribute('data-faq-wired')
    if (_faqWired.has(summary)) return
    _faqWired.add(summary)
    summary.addEventListener('click', (e) => {
      e.preventDefault()
      e.stopPropagation()
      const details = summary.closest('details')
      if (details) details.open = !details.open
    })
  })
}

// Ru1-FAQ accordion. Inline onclick attributes are stripped from published
// HTML, so the toggle is driven from one capture-phase listener on window
// (installed by installRu1FaqListener). Capture phase runs before the builder's
// own bubbling click handlers (block selection) can swallow the click, and it
// needs no per-element shell, so previously published pages work too.
function toggleRu1Faq(btn: HTMLElement) {
  const item = btn.closest('.ru1-faq-item')
  const ans = item?.querySelector<HTMLElement>('.ru1-faq-ans')
  const icon = item?.querySelector<HTMLElement>('.ru1-faq-icon')
  if (!ans) return
  const isOpen = getComputedStyle(ans).display !== 'none'
  ans.style.display = isOpen ? 'none' : 'block'
  if (icon) icon.textContent = isOpen ? '+' : '−'
}

function installRu1FaqListener() {
  if ((window as any).__rbxRu1FaqDelegated) return
  ;(window as any).__rbxRu1FaqDelegated = true
  window.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement | null)?.closest?.('.ru1-faq-item dt button')
    if (btn) toggleRu1Faq(btn as HTMLElement)
  }, true)
}

// Kept so pages carrying data-on-mount="loadRu1FaqAccordion" don't warn.
function loadRu1FaqAccordion(_el: HTMLElement) {
  installRu1FaqListener()
}

// Mirrors components.ts's CARD_SHADOW_PRESETS — kept as its own small copy
// (not imported from components.ts) rather than pulling that ~800KB render-
// function module into this client plugin's bundle for one lookup table.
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

// Navbar search — client-side. Fetches the product list once (shared across the
// desktop + mobile inputs), then filters by name on each keystroke and shows a
// results dropdown; clicking a result opens /product/{id}. No per-keystroke
// network calls. Bails out inside the builder.
let _searchProductsPromise: Promise<any[]> | null = null
function _fetchAllProducts(companyId?: number): Promise<any[]> {
  if (_searchProductsPromise) return _searchProductsPromise
  const url = companyId ? `/api/products?companyId=${companyId}` : '/api/products'
  _searchProductsPromise = fetch(url)
    .then((r) => (r.ok ? r.json() : []))
    .then((list) => (Array.isArray(list) ? list : []))
    .catch(() => [])
  return _searchProductsPromise
}

// Ru4-Product-Card's "Use Products From Backend" toggle. Builder-preview
// only, same split as loadCategories/loadDynamicNav above — replaces the
// block's static/manually-entered fallback cards (left in the markup so
// something real shows before this runs) with real products fetched via the
// same shared, cached _fetchAllProducts() the navbar search uses. Rebuilds
// the card markup client-side from the section's own data-component-props
// rather than re-deriving it from CSS, so it stays visually identical to
// renderRu4ProductCard's own server-rendered cards.
function loadProductGrid(el: HTMLElement, companyId?: number) {
  if (el.dataset.hydrated === 'true') return
  el.dataset.hydrated = 'true'

  const section = el.closest('[data-component-title="Ru4-Product-Card"]') as HTMLElement | null
  let data: any = {}
  try {
    const raw = section?.getAttribute('data-component-props')
    if (raw) data = JSON.parse(decodeURIComponent(raw))
  } catch {}

  const idList = String(data.backendProductIds ?? '')
    .split(',')
    .map((s) => Number(s.trim()))
    .filter((n) => Number.isFinite(n) && n > 0)
  const maxItems = Number(data.backendMaxItems) || 12

  _fetchAllProducts(companyId).then((all) => {
    const filtered = idList.length ? all.filter((p) => idList.includes(p.id)) : all
    const products = filtered.slice(0, maxItems)
    if (!products.length) return // keep the static fallback cards as-is

    const cardPad = data.cardPadding ?? 12
    const wrapperStyle = `background:${data.cardBg ?? '#ffffff'};border-radius:${data.cardBorderRadius ?? 8}px;box-shadow:${CARD_SHADOW_PRESETS[data.cardShadow as string] ?? CARD_SHADOW_PRESETS.none};margin:${data.cardMargin ?? 0}px;`
    const nameFontCss = `${fontCss(data.productNameFont, data.fontFamily)}font-weight:700;`
    const priceFontCss = `${fontCss(data.priceFont, data.fontFamily)}color:#6b7280;`

    el.innerHTML = products.map((p) => {
      const imgSrc = productImageSrc(p.image)
      const imageHtml = imgSrc
        ? `<img src="${imgSrc}" alt="${p.name ?? ''}" style="width:100%;aspect-ratio:1/1;object-fit:contain;display:block;background:${data.imageBgColor || '#ffffff'};" />`
        : `<div style="width:100%;aspect-ratio:1/1;display:flex;align-items:center;justify-content:center;background:${data.imageBgColor || '#f3f4f6'};">
            <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>
          </div>`
      const dividerHtml = data.showDivider !== false
        ? `<div style="border-top:1px solid ${data.dividerColor || '#e5e7eb'};"></div>`
        : ''
      const price = p.price != null && p.price !== '' ? `$${Number(p.price).toFixed(2)}` : ''

      return `<a href="/product/${p.id}" data-ru4pc-card="true" style="display:block;text-decoration:none;color:inherit;${wrapperStyle}overflow:hidden;">
        ${imageHtml}
        ${dividerHtml}
        <div style="padding:${cardPad}px;display:flex;flex-direction:column;gap:4px;text-align:center;">
          <p style="font-size:${data.cardFontSize ?? 14}px;line-height:1.3;margin:0;color:${data.cardTextColor ?? '#111827'};display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;word-break:break-all;overflow-wrap:anywhere;${nameFontCss}">${p.name ?? ''}</p>
          <p style="font-size:${data.cardFontSize ?? 14}px;font-weight:600;margin:0;${priceFontCss}">${price}</p>
        </div>
      </a>`
    }).join('')
  }).catch((e) => {
    console.error('[Rubikx] Failed to load backend products:', e)
  })
}

function loadSearch(el: HTMLElement, companyId?: number) {
  if (document.getElementById('page-builder-wrapper')) return // never in the builder
  const input = el as HTMLInputElement
  if (input.dataset.searchWired === '1') return
  input.dataset.searchWired = '1'

  const wrapper = input.closest('div')
  if (!wrapper) return
  wrapper.style.position = 'relative'

  const dropdown = document.createElement('div')
  dropdown.setAttribute('data-search-results', '1')
  dropdown.style.cssText =
    'position:absolute;top:calc(100% + 6px);left:0;width:100%;background:#fff;border:1px solid #e2e8f0;border-radius:8px;box-shadow:0 8px 24px rgba(0,0,0,0.12);max-height:360px;overflow-y:auto;z-index:1000;display:none;'
  wrapper.appendChild(dropdown)

  let products: any[] = []
  _fetchAllProducts(companyId).then((list) => { products = list })

  function currentMatches(): any[] {
    const q = input.value.trim().toLowerCase()
    if (!q) return []
    return products.filter((p) => String(p.name ?? '').toLowerCase().includes(q))
  }

  function render(items: any[]) {
    if (!items.length) {
      dropdown.innerHTML =
        '<div style="padding:12px 14px;color:#6b7280;font-size:13px;">No products found</div>'
      return
    }
    dropdown.innerHTML = items.slice(0, 8).map((p) => {
      const img = productImageSrc(p.image)
      const price = p.price != null && p.price !== '' ? `$${Number(p.price).toFixed(2)}` : ''
      return `<a href="/product/${p.id}" style="display:flex;align-items:center;gap:10px;padding:8px 12px;text-decoration:none;color:#111827;border-bottom:1px solid #f1f5f9;">
        ${img ? `<img src="${img}" alt="" style="width:36px;height:36px;object-fit:contain;border-radius:4px;background:#f8fafc;flex-shrink:0;" />` : ''}
        <span style="font-size:13px;flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${p.name ?? ''}</span>
        <span style="font-size:13px;color:#6b7280;flex-shrink:0;">${price}</span>
      </a>`
    }).join('')
  }

  input.addEventListener('input', () => {
    if (!input.value.trim()) { dropdown.style.display = 'none'; return }
    render(currentMatches())
    dropdown.style.display = 'block'
  })

  input.addEventListener('keydown', (e) => {
    if ((e as KeyboardEvent).key === 'Enter') {
      const first = currentMatches()[0]
      if (first) window.location.href = `/product/${first.id}`
    }
  })

  document.addEventListener('click', (e) => {
    if (!wrapper.contains(e.target as Node)) dropdown.style.display = 'none'
  })
}

const HANDLERS: Record<string, (el: HTMLElement, companyId?: number) => void> =
  {
    loadCategories,
    loadRu10CategoryLinks,
    loadDynamicNav,
    loadLogoNav,
    loadNavOverflow,
    loadSlider,
    loadCartCount,
    loadAuthState,
    loadCurrencySelector,
    loadSearch,
    loadFaqAccordion,
    loadRu1FaqAccordion,
    loadProductGrid,
  }

// Tracks the companyId passed to the most recent hydrateComponents() call so
// the MutationObserver below (which lives for the page's lifetime) can hydrate
// late-arriving elements with the right context instead of a stale closure value.
let _lastCompanyId: number | undefined

function hydrateElement(el: HTMLElement, companyId?: number) {
  const onMount = el.dataset.onMount
  if (!onMount) return
  const handler = HANDLERS[onMount]
  if (!handler) {
    console.warn(`[Rubikx] No handler registered for: ${onMount}`)
    return
  }
  handler(el, companyId)
}

export function hydrateComponents(companyId?: number) {
  _lastCompanyId = companyId
  installRu1FaqListener()
  // Inject responsive navbar CSS for the live Odoo site (where main.css is not loaded).
  // main.css covers the builder; this covers the live site. Same selectors, same rules.
  if (!document.getElementById('rubikx-nav-styles')) {
    const s = document.createElement('style')
    s.id = 'rubikx-nav-styles'
    s.textContent = `
[data-nav-mobile]{display:none}
[data-nav-desktop]{display:grid}
@media(max-width:1024px){
  [data-nav-mobile]{display:flex!important}
  [data-nav-desktop]{display:none!important}
  [data-nav-desktop-lower]{display:none!important}
}`
    document.head.appendChild(s)
  }

  if (!document.getElementById('rubikx-stats-styles')) {
    const ss = document.createElement('style')
    ss.id = 'rubikx-stats-styles'
    ss.textContent = `
@media(max-width:768px){
  [data-ru1-stats-grid]{grid-template-columns:repeat(2,1fr)!important}
  [data-ru2-stats-grid]{grid-template-columns:repeat(2,1fr)!important;gap:20px!important}
  [data-ru2-stats-grid]>div{border-left:none!important}
  [data-ru4-stats-outer]{grid-template-columns:1fr!important}
  [data-ru3-stats-row]{flex-direction:column!important}
  [data-ru3-stats-sep]{display:none!important}
}
@media(max-width:480px){
  [data-ru1-stats-grid]{grid-template-columns:1fr!important;gap:12px!important}
  [data-ru2-stats-grid]{grid-template-columns:1fr!important;gap:0!important}
  [data-ru2-stats-grid]>div{border-top:1px solid rgba(0,0,0,0.08);padding-top:20px!important}
  [data-ru2-stats-grid]>div:first-child{border-top:none!important;padding-top:0!important}
  [data-ru4-stats-inner]{grid-template-columns:1fr!important}
}`
    document.head.appendChild(ss)
  }

  if (!document.getElementById('rubikx-cat-styles')) {
    const style = document.createElement('style')
    style.id = 'rubikx-cat-styles'
    style.textContent = `
  [data-cat-nav][data-mega]:hover [data-cat-dropdown] { display: flex !important; flex-wrap: wrap; min-width: 500px; padding: 12px; gap: 0; }
  [data-cat-nav]:not([data-mega]):hover [data-cat-dropdown] { display: block !important; min-width: 200px; padding: 8px 0; }
  [data-cat-nav][data-mega] [data-cat-dropdown] > div { min-width: 150px; flex: 1 1 150px; padding: 4px 8px; }
  [data-cat-nav][data-mega] [data-cat-dropdown] .rubikx-mega-header a { font-weight: 600; font-size: 13px; padding: 4px 8px 2px; display: block; border-bottom: 1px solid #f0f0f0; margin-bottom: 4px; color: #111; }
  [data-cat-nav][data-mega] [data-cat-dropdown] > div > div a { font-size: 12px; color: #555; padding: 2px 8px; display: block; }
  [data-cat-nav] [data-cat-dropdown] a { text-decoration: none; color: #111; font-size: 13px; }
  [data-cat-nav] [data-cat-dropdown] a:hover { color: #000; opacity: 0.7; }
  [data-cat-parent]:hover > [data-cat-flyout] { display: block !important; }
  /* Ru5-Dynamic-Navbar only (scoped via the nav[data-rubikx-component=
     "DynamicCategoryNav"] ancestor) — the mega dropdown spans the full
     header width instead of only as wide as its own columns, matching the
     reference design. Scoped rather than widened on the shared
     [data-cat-nav][data-mega] rule above so Ru3-Mega-Header's own
     (unscoped, >6-category) mega dropdown keeps its current content-width
     sizing and local positioning untouched. */
  nav[data-rubikx-component="DynamicCategoryNav"] { position: relative; }
  nav[data-rubikx-component="DynamicCategoryNav"] [data-cat-nav][data-mega] { position: static !important; }
  nav[data-rubikx-component="DynamicCategoryNav"] [data-cat-nav][data-mega]:hover [data-cat-dropdown] { left: 0 !important; right: 0 !important; width: 100% !important; min-width: 0 !important; }
  /* Full-width box shouldn't carry the shared rule's rounded corners — at
     edge-to-edge width only the two far corners would show any rounding at
     all, which read as a mistake rather than a deliberate radius. */
  nav[data-rubikx-component="DynamicCategoryNav"] [data-cat-dropdown] { border-radius: 0 !important; }
  /* A fixed 6-track grid (not a flex split sized to the actual column
     count) — with flex's even-share sizing, N equal-grow columns always end
     up exactly 100%/N wide each regardless of their basis, so e.g. 2
     columns always split into a dead 50/50 half each, leaving column 2's
     content starting at the box's exact horizontal center instead of
     sitting right beside column 1. A 6-track grid instead lets however many
     columns exist (1-6) occupy that many consecutive tracks from the left,
     naturally adjacent, with no special-casing per count; 7+ overflows into
     an implicit new row using the same 6-track template, still capping at 6
     per line. */
  nav[data-rubikx-component="DynamicCategoryNav"] [data-cat-nav][data-mega]:hover [data-cat-dropdown] { display: block !important; }
  /* The grid itself lives on data-cat-dropdown-inner, not [data-cat-dropdown]
     directly — [data-cat-dropdown] stays anchored to <nav> so the mega
     dropdown's background still spans the full, edge-to-edge header width at
     any viewport size (the rule above), while data-cat-dropdown-inner gets
     its own max-width:90rem;margin:0 auto;padding matching [data-ru5-desktop-
     nav] (built inline per-instance in loadDynamicNav/renderLogoNavLinkShell
     from this navbar's own configured paddingX) so its columns line up with
     wherever the header row's real content — "Home", every category —
     actually starts and ends, instead of the full-bleed box's edges. */
  nav[data-rubikx-component="DynamicCategoryNav"] [data-cat-nav][data-mega] [data-cat-dropdown-inner] { display: grid; grid-template-columns: repeat(6, 1fr); gap: 0; }
  /* Same 30px left/right padding on every column so the gap from the box
     edge — and between columns — reads consistently at any category count.
     min-width:0 (overriding the shared rule's 150px) lets a track shrink to
     its actual 1/6 grid width instead of forcing overflow on a narrow nav. */
  nav[data-rubikx-component="DynamicCategoryNav"] [data-cat-nav][data-mega] [data-cat-dropdown-inner] > div { min-width: 0; box-sizing: border-box; padding-left: 30px; padding-right: 30px; }
  /* A single category still spans the whole box (see the [data-mega-cols=
     "1"] comment further up) instead of sitting in just the first of the
     6 tracks. */
  nav[data-rubikx-component="DynamicCategoryNav"] [data-cat-nav][data-mega][data-mega-cols="1"] [data-cat-dropdown-inner] > div { grid-column: 1 / -1; }
  /* Larger type and more vertical breathing room between category rows,
     scoped to Ru5 only so Ru3-Mega-Header's own unscoped mega dropdown
     (shares .rubikx-mega-child/-header via the same >6-category branch in
     loadCategories) keeps its current sizing untouched. */
  nav[data-rubikx-component="DynamicCategoryNav"] [data-cat-dropdown] .rubikx-mega-header a { font-size: 15px !important; }
  nav[data-rubikx-component="DynamicCategoryNav"] [data-cat-dropdown-inner] > div > div a { font-size: 14px !important; padding: 6px 8px !important; }
  /* A long, unbroken category/group name would otherwise overflow a narrow
     6-way track sideways instead of wrapping onto a second line. */
  nav[data-rubikx-component="DynamicCategoryNav"] [data-cat-dropdown] .rubikx-mega-header a,
  nav[data-rubikx-component="DynamicCategoryNav"] [data-cat-dropdown-inner] > div > div a { overflow-wrap: break-word; }
  /* Ru5's own nav (and this mega dropdown with it) is hidden below 1024px in
     favor of the mobile drawer (see components.ts's [data-ru5-desktop-nav]
     media query) — so 6 equal tracks only ever need to fit between 1024px
     and typical desktop widths. That's still tight on the narrower end of
     that range, so this mid-size step trades the per-row cap down to 3
     (still wrapping any extra columns beneath) for more breathing room per
     column; a single category still spans the full row via the
     [data-mega-cols="1"] rule above regardless of this override. */
  @media (max-width: 1280px) {
    nav[data-rubikx-component="DynamicCategoryNav"] [data-cat-nav][data-mega] [data-cat-dropdown-inner] { grid-template-columns: repeat(3, 1fr) !important; }
  }
`
    document.head.appendChild(style)
  }

  // This script only ever loads inside this admin app (builder/dashboard) —
  // the published page gets a bare HTML fragment and never runs it, so this
  // rule never applies there and the iframe stays fully interactive by
  // default. Here in the builder, the library never attaches click/select
  // listeners to <iframe> and it visually covers the div behind it, so
  // pointer-events:none lets that first click reach the div and select the
  // block. [selected] is the exact attribute the library sets on whatever
  // element you clicked — once selected, the iframe becomes interactive again
  // so the video is actually playable while you're editing it.
  if (!document.getElementById('rubikx-yt-styles')) {
    const yt = document.createElement('style')
    yt.id = 'rubikx-yt-styles'
    yt.textContent = `
  [data-rb-yt-frame] iframe { pointer-events: none; }
  [data-rb-yt-frame][selected] iframe { pointer-events: auto; }
`
    document.head.appendChild(yt)
  }
  injectCurrencySelectorMarkers()
  document
    .querySelectorAll<HTMLElement>('[data-rubikx-component]')
    .forEach((el) => hydrateElement(el, companyId))

  // Watch for components whose markup lands in the DOM after this pass — the
  // builder's async render/insert (e.g. adding the first block to an empty
  // canvas) can land slightly later than the nextTick() callers await before
  // calling hydrateComponents(), which otherwise leaves that element's
  // data-on-mount handler (CartBadge, AuthState, CategoryNav, HeroSlider) never
  // invoked at all — no retry, so it silently never hydrates.
  if (!(window as any).__rbxHydrationObserver) {
    const observer = new MutationObserver((mutations) => {
      mutations.forEach((mutation) => {
        mutation.addedNodes.forEach((node) => {
          if (node.nodeType !== 1) return
          const el = node as HTMLElement
          // Late-arriving saved headers need their currency marker too; the
          // inserted marker is itself picked up by this observer and hydrated.
          if (el.querySelector?.('[data-rubikx-component="CartBadge"]')) injectCurrencySelectorMarkers()
          if (el.dataset?.rubikxComponent) hydrateElement(el, _lastCompanyId)
          el.querySelectorAll?.<HTMLElement>('[data-rubikx-component]').forEach(
            (child) => hydrateElement(child, _lastCompanyId)
          )
        })
      })
    })
    observer.observe(document.body, { childList: true, subtree: true })
    ;(window as any).__rbxHydrationObserver = observer
  }
}

export default defineNuxtPlugin(() => {
  hydrateComponents()
})
