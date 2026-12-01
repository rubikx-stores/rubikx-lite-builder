import type { CategoryNode } from './buildCategoryTree'

// Category link markup shared by the hydration plugin (loadCategories,
// loadDynamicNav — runtime, builder preview) and block render functions
// (Ru1-Navbar's static "Edit Categories" row — save time, published HTML).
// One source of truth so the published static row is the exact markup
// loadDynamicNav draws live. Explicit imports only: block render code runs
// outside the Nuxt plugin context.

// Visible text for a category link. Default: last segment of a " / "-delimited
// displayName. Opt-in (headless=true, Ru4 only): headlessName first.
export function catLabel(c: { displayName: string, name?: string, headlessName?: string | false }, headless = false): string {
  if (headless && c.headlessName) return c.headlessName
  const d = c.displayName || c.name || ''
  return d.includes(' / ') ? d.split(' / ').pop()! : d
}

// Inline click handler for a [data-cat-inline-toggle] row — the same
// open/close + chevron rotation bindInlineCategoryToggles (hydration plugin)
// does via its document listener. Used only by markup published as static
// HTML (selfToggle below), which can't rely on that listener being bound on
// the live site. In the builder the plugin's capture-phase listener, once
// bound, handles the click first and stops propagation, so this never
// double-toggles there.
const INLINE_TOGGLE_ONCLICK = `(function(t){var c=t.nextElementSibling;if(!c)return;var o=c.style.display==='block';c.style.display=o?'none':'block';var v=t.querySelector('[data-cat-inline-chevron]');if(v)v.style.transform=o?'':'rotate(180deg)';})(this)`

// "Inline" alternative to renderCategoryTree — a category with children
// renders as a toggle row (label + chevron, not a link) whose own children
// sit directly beneath it in normal document flow, indented one level per
// depth, instead of popping out as an absolutely-positioned flyout. Matches
// the accordion pattern the mobile drawer already uses, just for desktop.
// Only leaf categories are clickable links; a parent row exists purely to
// expand/collapse — clicking it never navigates.
//
// Starts pre-expanded (every level open the moment the dropdown appears, so
// the full tree is visible with no clicking) but stays collapsible — the
// chevron still toggles a branch closed if a shopper wants to shrink it.
//
// opts.selfToggle (off by default — output unchanged for every existing
// caller) adds an inline onclick to each toggle row, for static published
// markup; see INLINE_TOGGLE_ONCLICK.
export function renderCategoryTreeInline(
  categories: CategoryNode[],
  linkStyle: string,
  depth = 0,
  headless = false,
  opts: { selfToggle?: boolean, rootHref?: (root: CategoryNode) => string } = {}
): string {
  const toggleAttr = opts.selfToggle ? ` onclick="${INLINE_TOGGLE_ONCLICK}"` : ''
  // rootHref (see renderDynamicNavDesktopItems) applies at depth 0 only.
  const childOpts = { selfToggle: opts.selfToggle }
  return categories
    .map((cat) => {
      const categoryQuery = cat.headlessName || cat.displayName || cat.name
      const href = depth === 0 && opts.rootHref ? opts.rootHref(cat) : `/shop?category=${encodeURIComponent(categoryQuery)}`
      const label = catLabel(cat, headless)
      const indent = 16 + depth * 16
      if (!cat.children || cat.children.length === 0) {
        return `<a href='${href}' style='display:block;padding:6px 16px 6px ${indent}px;${linkStyle}text-decoration:none;white-space:nowrap;'>${label}</a>`
      }
      return `<div data-cat-inline-parent='true'>
      <div data-cat-inline-toggle='true'${toggleAttr} style='display:flex;align-items:center;justify-content:space-between;gap:12px;padding:6px 16px 6px ${indent}px;${linkStyle}font-weight:600;white-space:nowrap;cursor:pointer;'>${label}<span data-cat-inline-chevron='true' style='font-size:11px;opacity:.6;transition:transform .15s;display:inline-block;transform:rotate(180deg);'>▾</span></div>
      <div data-cat-inline-children='true' style='display:block;'>
        ${renderCategoryTreeInline(cat.children, linkStyle, depth + 1, headless, childOpts)}
      </div>
    </div>`
    })
    .join('')
}

// Renders a mega-grid column's items, any depth deep — a child that itself
// has children (now that buildCategoryTree supports arbitrary depth, not
// just one level) gets its own grandchildren listed indented directly
// beneath it in the same column, rather than the grandchildren being
// silently omitted because the mega-grid map only ever read cat.children,
// never child.children.
export function renderMegaColumnItems(nodes: CategoryNode[], depth = 0, headless = false): string {
  return nodes
    .map((node) => {
      const query = node.headlessName || node.displayName || node.name
      const href = `/shop?category=${encodeURIComponent(query)}`
      const label = catLabel(node, headless)
      const nested = (node.children ?? []).length
        ? `<div style='padding-left:${8 + (depth + 1) * 8}px;'>${renderMegaColumnItems(node.children, depth + 1, headless)}</div>`
        : ''
      return `<div class='rubikx-mega-child'><a href='${href}'>${label}</a></div>${nested}`
    })
    .join('')
}

// Builds one mega-grid column: a bold header (linking to that node's own
// category page), its items via renderMegaColumnItems, and a synthesized
// "View All Products" link at the bottom (not a real category — always
// points at the column's own header link) matching the brand-column mega
// menu reference design (e.g. Water Innovations → Moen / Must Be A Moen,
// each column repeating the same product-type list).
export function renderMegaColumn(header: CategoryNode, items: CategoryNode[], headless = false, headerHref?: string): string {
  const query = header.headlessName || header.displayName || header.name
  const href = headerHref ?? `/shop?category=${encodeURIComponent(query)}`
  const label = catLabel(header, headless)
  const itemsHtml = renderMegaColumnItems(items, 0, headless)
  return `<div>
    <div class='rubikx-mega-header'><a href='${href}'>${label}</a></div>
    ${itemsHtml}
    <div class='rubikx-mega-child'><a href='${href}'>View All Products</a></div>
  </div>`
}

// Top-level category link in Ru3-Mega-Header's convention: /<slug>, slug
// being headlessName, else name lowercased with spaces → dashes — the exact
// rule syncCategoriesFromApi (EditorSidebar.client.vue) uses for Ru3's
// synced navLinks. Percent-encoded (incl. ') only so a name like "Men's"
// can't break out of the single-quoted href attribute it's written into.
export function categorySlugHref(c: { name: string, headlessName?: string | false }): string {
  const slug = c.headlessName || c.name.toLowerCase().replace(/\s+/g, '-')
  return `/${encodeURI(slug).replace(/'/g, '%27')}`
}

// The categories row's desktop items — one nav item per root: a plain link
// for a childless root, otherwise a mega-dropdown item. Used by
// loadDynamicNav (live row) and Ru1-Navbar's static "Edit Categories" row.
//
// opts.rootHref (Ru1's static row only; default off → unchanged output)
// overrides the link for each ROOT category — its nav-row link and, for a
// single-column dropdown headed by the root itself, that header and its
// "View All Products". Subcategory links keep /shop?category=<name>.
export function renderDynamicNavDesktopItems(
  roots: CategoryNode[],
  linkStyle: string,
  dropdownInnerStyle: string,
  headless = false,
  opts: { rootHref?: (root: CategoryNode) => string } = {}
): string {
  return roots.map((root) => {
    const query = root.headlessName || root.displayName || root.name
    const href = opts.rootHref ? opts.rootHref(root) : `/shop?category=${encodeURIComponent(query)}`
    const children = root.children ?? []
    if (!children.length) {
      return `<a href='${href}' style='${linkStyle}text-decoration:none;'>${headless ? catLabel(root, true) : root.displayName}</a>`
    }
    const hasGrouping = children.some((c) => (c.children ?? []).length > 0)
    const dropInner = hasGrouping
      ? children.map((c) => renderMegaColumn(c, c.children ?? [], headless)).join('')
      : renderMegaColumn(root, children, headless, opts.rootHref ? href : undefined)
    const columnCount = hasGrouping ? children.length : 1
    // data-mega-cols tells the Ru5-scoped CSS (rubikx-cat-styles) the
    // column count, which drives the 6-track grid columns sit in
    // (naturally adjacent, however many there are) and lets a single
    // column span the whole box instead of just the first track.
    //
    // The columns live inside a data-cat-dropdown-inner wrapper, not
    // directly in [data-cat-dropdown] — the outer box stays anchored
    // full-nav-width (see rubikx-cat-styles) so the mega dropdown's
    // *background* still spans edge-to-edge on any viewport width,
    // while the inner box's own max-width/padding (dropdownInnerStyle,
    // built in loadDynamicNav from this nav's own data-padding-x) line
    // its columns up with wherever the header row's real content
    // starts/ends — same left edge "Home" and every category sit at.
    return `<div data-cat-nav='true' data-mega='true' data-mega-cols='${columnCount}' style='position:relative;display:inline-block;'>
            <a href='${href}' style='${linkStyle}text-decoration:none;cursor:pointer;'>${headless ? catLabel(root, true) : root.displayName} ▾</a>
            <div data-cat-dropdown='true' style='display:none;position:absolute;top:100%;left:0;background:#fff;min-width:200px;box-shadow:0 4px 12px rgba(0,0,0,0.1);border-radius:8px;padding:8px 0;z-index:100;margin-top:-2px;padding-top:4px;'>
              <div data-cat-dropdown-inner='true' style='${dropdownInnerStyle}'>${dropInner}</div>
            </div>
          </div>`
  }).join('')
}
