import type { CategoryNode } from './buildCategoryTree'

// One entry per top-level category in Ru1-Navbar's categories row, as
// arranged in the editor's "Edit Categories" box (CategoryPickerField).
//
// Published the same way Ru3-Mega-Header publishes its synced navLinks:
// once this list is non-empty, renderRu1Navbar writes every visible entry —
// in list order, with its subcategory snapshot below — straight into the
// saved HTML as static nav items (no data-on-mount="loadDynamicNav"), so
// the live storefront shows exactly these categories and nothing else, with
// no headless-side change. Names are never edited: every label/href comes
// from the backend fields stored here. An empty list means "never
// configured" — the row stays fully live (every category, backend order).
export interface CategoryOverride {
  // Real Odoo category id — primary match key, so a backend rename doesn't
  // silently detach the user's settings from its category.
  id?: number
  // Backend label (headlessName || displayName || name) — fallback match key
  // when the id is missing/stale, and the name shown in the editor box.
  backendName: string
  visible: boolean
  // Snapshot of the root's own backend fields + subcategory tree, taken when
  // the box loads, so the block's synchronous render function can draw the
  // row (labels, hrefs, mega dropdown) without fetching. Refreshed — and the
  // page marked changed — whenever the box sees the backend tree differ.
  name?: string
  displayName?: string
  headlessName?: string | false
  children?: CategoryNode[]
}

// Same priority every other category consumer uses: headlessName is `false`
// when unset (not null/undefined), hence `||` not `??`.
export function backendLabelFor(c: CategoryNode): string {
  return String(c.headlessName || c.displayName || c.name)
}

function _names(c: CategoryNode): string[] {
  return [c.headlessName, c.displayName, c.name]
    .filter((v): v is string => typeof v === 'string' && !!v.trim())
    .map((v) => v.trim().toLowerCase())
}

// Index of the root an override refers to: id first, then a case-insensitive
// match of backendName against headlessName/displayName/name. Roots already
// claimed by an earlier override are skipped so one category can't appear
// twice when two stale entries happen to match it.
function _matchRoot(o: CategoryOverride, roots: CategoryNode[], claimed: Set<number>): number {
  if (typeof o.id === 'number') {
    const byId = roots.findIndex((r, i) => !claimed.has(i) && r.id === o.id)
    if (byId !== -1) return byId
  }
  const name = (o.backendName ?? '').trim().toLowerCase()
  if (!name) return -1
  return roots.findIndex((r, i) => !claimed.has(i) && _names(r).includes(name))
}

// Plain-data copy of a subtree (only the fields the markup renderers read),
// so the stored snapshot stays small and JSON-stable.
function _snapshot(nodes: CategoryNode[]): CategoryNode[] {
  return nodes.map((n) => ({
    ...(typeof n.id === 'number' ? { id: n.id } : {}),
    name: n.name,
    displayName: n.displayName,
    headlessName: n.headlessName,
    children: _snapshot(n.children ?? []),
  }))
}

function _entry(root: CategoryNode, visible: boolean): CategoryOverride {
  return {
    ...(typeof root.id === 'number' ? { id: root.id } : {}),
    backendName: backendLabelFor(root),
    visible,
    name: root.name,
    displayName: root.displayName,
    headlessName: root.headlessName,
    children: _snapshot(root.children ?? []),
  }
}

// Editor ("Edit Categories" box): the full list to show — every saved entry
// whose category still exists, in its saved order and checked state, with
// its backend fields + subcategory snapshot refreshed; entries whose
// category no longer exists dropped; new roots appended, checked.
export function mergeCategoryOverrides(existing: CategoryOverride[] | null | undefined, roots: CategoryNode[]): CategoryOverride[] {
  const claimed = new Set<number>()
  const kept: CategoryOverride[] = []
  for (const o of existing ?? []) {
    if (!o || typeof o !== 'object') continue
    const idx = _matchRoot(o, roots, claimed)
    if (idx === -1) continue
    claimed.add(idx)
    kept.push(_entry(roots[idx], o.visible !== false))
  }
  const added = roots.filter((_, i) => !claimed.has(i)).map((root) => _entry(root, true))
  return [...kept, ...added]
}

// Render side (renderRu1Navbar): the visible entries as CategoryNode roots
// for the shared markup renderers. Entries saved before the snapshot fields
// existed fall back to backendName so they still render a working link.
export function visibleOverrideRoots(list: CategoryOverride[] | null | undefined): CategoryNode[] {
  return (list ?? [])
    .filter((o) => o && typeof o === 'object' && o.visible !== false)
    .map((o) => ({
      ...(typeof o.id === 'number' ? { id: o.id } : {}),
      name: o.name ?? o.backendName,
      displayName: o.displayName ?? o.backendName,
      headlessName: o.headlessName ?? false,
      children: o.children ?? [],
    }))
}
