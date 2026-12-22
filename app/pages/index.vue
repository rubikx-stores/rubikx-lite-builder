<script setup lang="ts">
import { useSiteConfig } from '~/composables/useSiteConfig'
import {
  splitShopSectionsForPublish,
  buildCategoryBannersValue,
  GLOBAL_OWNER_PAGES,
  CATEGORY_BANNERS_KEY,
  CATEGORY_BANNERS_OWNER_PAGE,
  ROLE_HOME_ORDER_KEY,
  ROLE_PAGE_EXCLUDED_KEYS,
  rolePageKey,
  parseRolePageKey,
} from '~/composables/useGlobalSections'
import { resetThemeToDefaults } from '~/composables/editor/useThemeColors'
import CloneSiteModal from '~/components/builder/CloneSiteModal.client.vue'
import type { Website, RoleGroup } from '~/types/website'

definePageMeta({ layout: 'dashboard' })

interface PageVersion {
  version: number
  updatedAt: string
  status: string
  value: string
  updatedBy?: string
}

interface Page {
  id: string
  name: string
  slug: string
  status: string
  updatedAt: string
  versions: PageVersion[]
  isDefault?: boolean
}

const { data: websites } = await useFetch<Website[]>('/api/websites')
const { user } = useAuth()

const selectedWebsiteId = useState<number | null>(
  'selectedCompanyId',
  () => null
)
const pages = ref<Page[]>([])
const loadingPages = ref(false)
const selectedVersions = ref<Record<string, number>>({})
const publishing = ref<Record<string, boolean>>({})
const deleting = ref<Record<string, boolean>>({})

const showDeleteModal = ref(false)
const pageToDelete = ref<Page | null>(null)
const selectedDeleteVersions = ref<number[]>([])
const deleteInFlight = ref(false)
const deleteError = ref('')
const deleteConfirmText = ref('')
const selectAllCheckboxRef = ref<HTMLInputElement | null>(null)
// New page modal state
const showNewPageModal = ref(false)
const newPageName = ref('')
const newPageNameInput = ref<HTMLInputElement | null>(null)
const newPageError = ref('')
// '' = nothing chosen yet, NEW_PAGE_TYPE = a regular page named by the user;
// otherwise the slug of one of PAGE_TYPE_OPTIONS, i.e. a key the storefront
// reads for a specific page (so it must not be typed by hand).
const NEW_PAGE_TYPE = '__new__'
const newPageType = ref('')
const PAGE_TYPE_OPTIONS = [
  { group: 'Pages', slug: 'aboutus', name: 'About' },
  { group: 'Pages', slug: 'faqs', name: 'FAQs' },
  { group: 'Pages', slug: 'contactus', name: 'Contact' },
  { group: 'Pages', slug: 'privacy-policy', name: 'Privacy Policy' },
  { group: 'Pages', slug: 'terms-and-conditions', name: 'Terms & Conditions' },
  { group: 'Pages', slug: 'returns', name: 'Returns' },
  { group: 'Auth', slug: 'login', name: 'Sign In' },
  { group: 'Auth', slug: 'registration', name: 'Sign Up' },
  { group: 'Auth', slug: 'password/reset', name: 'Forgot Password' },
  { group: 'Auth', slug: 'password/create', name: 'Create New Password' },
]
const PAGE_TYPE_GROUPS = ['Pages', 'Auth']

// Role groups assigned to the selected site (ResCompany.roleGroupIds, returned
// by /api/websites). Any page can get a variant per group (key
// `<pageKey>--rg-<id>`); the storefront shows it to members instead of the
// page itself.
const roleGroups = computed<RoleGroup[]>(
  () =>
    websites.value?.find((w) => w.id === selectedWebsiteId.value)?.roleGroups ??
    []
)
// '' = the normal page everyone sees; otherwise the role group id it's for.
const newPageRoleGroupId = ref<number | ''>('')

const roleGroupName = (id: number) =>
  roleGroups.value.find((g) => g.id === id)?.name ?? `Role group #${id}`
const isRolePage = (page: { id: string }) => parseRolePageKey(page.id) !== null
const isHomeVariant = (page: { id: string }) =>
  page.id === 'home' || parseRolePageKey(page.id)?.pageKey === 'home'
// Display name of a plain page key: its preset name, Home, or the saved page name.
function basePageName(pageKey: string) {
  if (pageKey === 'home') return 'Home'
  return (
    PAGE_TYPE_OPTIONS.find((o) => o.slug === pageKey)?.name ??
    pages.value.find((p) => p.id === pageKey)?.name ??
    pageKey
  )
}
function pageLabel(page: Page) {
  const role = parseRolePageKey(page.id)
  return role
    ? `${basePageName(role.pageKey)} · ${roleGroupName(role.roleGroupId)}`
    : page.name
}

// Clone Site modal state
const showCloneSiteModal = ref(false)

// Site configuration composable
const siteConfig = useSiteConfig()

watchEffect(() => {
  if (websites.value?.length && !selectedWebsiteId.value) {
    selectedWebsiteId.value = websites.value[0].id
  }
})

async function fetchPages() {
  if (!selectedWebsiteId.value) return
  loadingPages.value = true
  try {
    pages.value = await $fetch<Page[]>('/api/pages', {
      query: { companyId: selectedWebsiteId.value },
    })
    pages.value.forEach((p) => {
      selectedVersions.value[p.id] = p.versions[0]?.version ?? 1
    })

    const configPage = pages.value.find((p) => p.id === 'global-config')
    if (configPage && configPage.versions[0]?.value) {
      siteConfig.loadFromJson(configPage.versions[0].value)
    } else {
      siteConfig.reset()
    }
    const themePage = pages.value.find((p) => p.id === 'global-theme')
    if (themePage && themePage.versions[0]?.value) {
      useThemeColors().seedFromThemeJson(themePage.versions[0].value)
    } else {
      resetThemeToDefaults()
    }
  } finally {
    loadingPages.value = false
  }
}
watch(selectedWebsiteId, fetchPages, { immediate: true })

// ── Role group priority ──────────────────────────────────────────────────────
// On every page, a user in several role groups sees the variant of the group
// ranked highest here that has one. Saved as `home-role-order` (JSON array of
// ids); groups missing from the list rank after it, lowest id first (same rule
// as the storefront).
const rolePages = computed(() =>
  pages.value.filter(
    (p) =>
      isRolePage(p) &&
      // Shop-as-home never serves home, so its variants don't count.
      !(isHomeVariant(p) && siteConfig.state.isShopAsHomePage)
  )
)
const savedRoleOrder = computed<number[]>(() => {
  const latest = pages.value.find((p) => p.id === ROLE_HOME_ORDER_KEY)
    ?.versions[0]?.value
  try {
    const parsed = JSON.parse(latest ?? '[]')
    return Array.isArray(parsed)
      ? parsed.map(Number).filter(Number.isInteger)
      : []
  } catch {
    return []
  }
})
const roleOrder = ref<number[]>([])
function resetRoleOrder() {
  const ids = [
    ...new Set(
      rolePages.value
        .map((p) => parseRolePageKey(p.id)?.roleGroupId)
        .filter((id): id is number => id !== undefined)
    ),
  ]
  const rank = (id: number) => {
    const i = savedRoleOrder.value.indexOf(id)
    return i === -1 ? Number.MAX_SAFE_INTEGER : i
  }
  roleOrder.value = [...ids].sort((a, b) => rank(a) - rank(b) || a - b)
}
watch([rolePages, savedRoleOrder], resetRoleOrder, { immediate: true })
const roleOrderDirty = computed(() => {
  const saved = savedRoleOrder.value.filter((id) =>
    roleOrder.value.includes(id)
  )
  return (
    saved.length !== roleOrder.value.length ||
    saved.some((id, i) => id !== roleOrder.value[i])
  )
})
function moveRole(index: number, delta: number) {
  const target = index + delta
  if (target < 0 || target >= roleOrder.value.length) return
  const next = [...roleOrder.value]
  ;[next[index], next[target]] = [next[target]!, next[index]!]
  roleOrder.value = next
}
const savingRoleOrder = ref(false)
const roleOrderError = ref('')
async function saveRoleOrder() {
  savingRoleOrder.value = true
  roleOrderError.value = ''
  const existing = pages.value.find((p) => p.id === ROLE_HOME_ORDER_KEY)
  const versions = existing?.versions ?? []
  const version = versions.length
    ? Math.max(...versions.map((v) => Number(v.version) || 0)) + 1
    : 1
  const commonFields = {
    companyId: selectedWebsiteId.value ?? 1,
    company_id: selectedWebsiteId.value ?? 1,
    updatedBy: user.value?.name ?? 'editor',
    updatedOn: new Date().toISOString(),
  }
  const value = JSON.stringify(roleOrder.value)
  try {
    await $fetch('/api/proxy/odoo/cms', {
      method: 'POST',
      body: {
        ...commonFields,
        key: ROLE_HOME_ORDER_KEY,
        value,
        version,
        state: 'published',
      },
    })
    await Promise.all(
      demotePayloads(ROLE_HOME_ORDER_KEY, version, versions, commonFields)
    )
    const row = {
      version,
      updatedAt: commonFields.updatedOn,
      updatedBy: commonFields.updatedBy,
      status: 'published',
      value,
    }
    versions.forEach((v) => {
      v.status = 'draft'
    })
    if (existing) existing.versions.unshift(row)
    else
      pages.value.push({
        id: ROLE_HOME_ORDER_KEY,
        name: ROLE_HOME_ORDER_KEY,
        slug: `/${ROLE_HOME_ORDER_KEY}`,
        status: 'published',
        updatedAt: row.updatedAt,
        versions: [row],
      })
  } catch (e: any) {
    roleOrderError.value = e?.data?.message ?? 'Failed to save priority'
  } finally {
    savingRoleOrder.value = false
  }
}

function selectedVersionData(page: Page) {
  const vNum = selectedVersions.value[page.id]
  return page.versions.find((v) => v.version === vNum) ?? page.versions[0]
}

// A published version is never shown or selectable in the delete modal at
// all — it can only be removed after being unpublished first (which turns
// it into a normal draft). This is everything the modal is allowed to see.
const deletableVersions = computed(
  () =>
    pageToDelete.value?.versions.filter((v) => v.status !== 'published') ?? []
)

// True once every *deletable* (i.e. non-published) version is checked.
const allDeleteVersionsSelected = computed(() => {
  return (
    deletableVersions.value.length > 0 &&
    selectedDeleteVersions.value.length === deletableVersions.value.length
  )
})

// Only true when that also means nothing survives for this page at all —
// i.e. there was no published version to begin with. This is the exact
// condition under which the delete removes the page from the site entirely,
// the single most destructive thing this modal can do — so it triggers the
// heavier warning and type-the-name confirmation below.
const isFullPageRemoval = computed(() => {
  const page = pageToDelete.value
  if (!page) return false
  return (
    allDeleteVersionsSelected.value &&
    deletableVersions.value.length === page.versions.length
  )
})

const deleteConfirmDisabled = computed(() => {
  if (!selectedDeleteVersions.value.length || deleteInFlight.value) return true
  if (isFullPageRemoval.value)
    return deleteConfirmText.value.trim() !== pageToDelete.value?.name
  return false
})

// Native checkbox indeterminate state can't be set via a template
// attribute — it has to be poked at the DOM node directly.
watchEffect(() => {
  if (selectAllCheckboxRef.value) {
    selectAllCheckboxRef.value.indeterminate =
      selectedDeleteVersions.value.length > 0 &&
      !allDeleteVersionsSelected.value
  }
})

function toggleSelectAllDeleteVersions() {
  if (!pageToDelete.value) return
  selectedDeleteVersions.value = allDeleteVersionsSelected.value
    ? []
    : deletableVersions.value.map((v) => v.version)
}

function toggleDeleteVersion(version: number) {
  const idx = selectedDeleteVersions.value.indexOf(version)
  if (idx === -1) selectedDeleteVersions.value.push(version)
  else selectedDeleteVersions.value.splice(idx, 1)
}

function closeDeleteModal() {
  if (deleteInFlight.value) return
  showDeleteModal.value = false
  pageToDelete.value = null
  deleteError.value = ''
  deleteConfirmText.value = ''
}

function onDeleteModalKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape') closeDeleteModal()
}
watch(showDeleteModal, (open) => {
  if (open) window.addEventListener('keydown', onDeleteModalKeydown)
  else window.removeEventListener('keydown', onDeleteModalKeydown)
})

// Returns the banner value to write, or null to skip the write entirely. A site
// that has never used banners (no `category-banners` row yet) and has nothing to
// publish ("{}") gets no record and no extra API call. Once a row exists, "{}"
// IS written, because that's what clears a removed description.
function bannersWorthWriting(value: string): string | null {
  const hasRow = pages.value.some((p) => p.id === CATEGORY_BANNERS_KEY)
  return value !== '{}' || hasRow ? value : null
}

// Only one version of a given CMS key should ever be `published` at a time — once a new
// version goes live, any other version previously marked published gets demoted back to
// draft (same value/version, just the state flips) so the page list and Odoo agree.
function demotePayloads(
  key: string,
  keepVersion: number,
  versions: PageVersion[],
  commonFields: Record<string, any>
) {
  return versions
    .filter((v) => v.version !== keepVersion && v.status === 'published')
    .map((v) =>
      $fetch('/api/proxy/odoo/cms', {
        method: 'POST',
        body: {
          ...commonFields,
          key,
          value: v.value,
          version: v.version,
          state: 'draft',
        },
      })
    )
}

async function publishPage(page: Page) {
  publishing.value[page.id] = true
  const vData = selectedVersionData(page)
  // Only the dedicated "shop" page's banners get split into shop-header/
  // shop-footer — those are the two keys the live /shop route reads. Shop-theme
  // blocks reused on any other page (e.g. a shop preview section on Home) are
  // just normal page content and publish as-is, unsplit.
  const { mainHtml, shopHeaderHtml, shopFooterHtml } =
    page.id === 'shop'
      ? splitShopSectionsForPublish(vData.value)
      : { mainHtml: vData.value, shopHeaderHtml: '', shopFooterHtml: '' }

  const commonFields = {
    version: vData.version,
    state: 'published' as const,
    companyId: selectedWebsiteId.value ?? 1,
    company_id: selectedWebsiteId.value ?? 1,
    updatedBy: user.value?.name ?? 'editor',
    updatedOn: new Date().toISOString(),
  }
  const publishPayload = { key: page.id, value: mainHtml, ...commonFields }

  // Only home/shop own the site-wide global header/footer (see confirmSave()
  // in PageBuilderWrapper.client.vue, which only ever saves them as draft).
  // Publishing either one promotes whatever the latest saved draft of
  // global-header/global-footer currently is to 'published', at that same
  // version — the CMS read path already breaks version ties in favor of
  // 'published' (see server/api/pages/index.get.ts), so this is what makes
  // the pending design go live instead of every intermediate Save.
  const globalPromotions: { key: string; value: string; version: number }[] = []
  if (GLOBAL_OWNER_PAGES.includes(page.id)) {
    for (const key of ['global-header', 'global-footer']) {
      const latest = pages.value.find((p) => p.id === key)?.versions[0]
      if (latest)
        globalPromotions.push({
          key,
          value: latest.value,
          version: latest.version,
        })
    }
  }

  console.log('====================================================')
  console.log(`[PUBLISH PAGE] Publishing page "${page.id}":`, publishPayload)
  if (shopHeaderHtml)
    console.log('[PUBLISH PAGE] Also publishing "shop-header":', shopHeaderHtml)
  if (shopFooterHtml)
    console.log('[PUBLISH PAGE] Also publishing "shop-footer":', shopFooterHtml)
  globalPromotions.forEach((g) =>
    console.log(
      `[PUBLISH PAGE] Also promoting "${g.key}" (v${g.version}) to published`
    )
  )
  console.log('====================================================')
  // Every key that gets a version published here also needs its other
  // previously-published versions demoted back to draft, so exactly one
  // version of each key is ever live at a time.
  const publishTargets: { key: string; keepVersion: number }[] = [
    { key: page.id, keepVersion: vData.version },
  ]
  if (shopHeaderHtml)
    publishTargets.push({ key: 'shop-header', keepVersion: vData.version })
  if (shopFooterHtml)
    publishTargets.push({ key: 'shop-footer', keepVersion: vData.version })
  for (const g of globalPromotions)
    publishTargets.push({ key: g.key, keepVersion: g.version })

  // Per-category banners (Ru10 card descriptions) — written ONLY by the home
  // page, as one site-wide record at the home page's version. Once a site has
  // a banner row, every home publish rewrites it (even as "{}") so removing a
  // description or the block clears the live banner. Mirrored in
  // unpublishPage() and the delete cascade.
  const categoryBannersValue =
    page.id === CATEGORY_BANNERS_OWNER_PAGE
      ? bannersWorthWriting(buildCategoryBannersValue(vData.value))
      : null
  if (categoryBannersValue !== null)
    publishTargets.push({
      key: CATEGORY_BANNERS_KEY,
      keepVersion: vData.version,
    })

  try {
    const posts = [
      $fetch('/api/proxy/odoo/cms', { method: 'POST', body: publishPayload }),
    ]
    if (categoryBannersValue !== null) {
      posts.push(
        $fetch('/api/proxy/odoo/cms', {
          method: 'POST',
          body: {
            ...commonFields,
            key: CATEGORY_BANNERS_KEY,
            value: categoryBannersValue,
          },
        })
      )
    }
    if (shopHeaderHtml) {
      posts.push(
        $fetch('/api/proxy/odoo/cms', {
          method: 'POST',
          body: { ...commonFields, key: 'shop-header', value: shopHeaderHtml },
        })
      )
    }
    if (shopFooterHtml) {
      posts.push(
        $fetch('/api/proxy/odoo/cms', {
          method: 'POST',
          body: { ...commonFields, key: 'shop-footer', value: shopFooterHtml },
        })
      )
    }
    for (const g of globalPromotions) {
      posts.push(
        $fetch('/api/proxy/odoo/cms', {
          method: 'POST',
          body: {
            ...commonFields,
            key: g.key,
            value: g.value,
            version: g.version,
          },
        })
      )
    }
    for (const t of publishTargets) {
      const versions = pages.value.find((p) => p.id === t.key)?.versions ?? []
      posts.push(
        ...demotePayloads(t.key, t.keepVersion, versions, commonFields)
      )
    }
    const res = await Promise.all(posts)
    console.log('[PUBLISH] response:', res)
    // The banner row may be brand new this session (never in the list loaded at
    // page open) — register it so later actions in this session can see it.
    if (categoryBannersValue !== null) {
      const row = {
        version: vData.version,
        updatedAt: commonFields.updatedOn,
        updatedBy: commonFields.updatedBy,
        status: 'published' as const,
        value: categoryBannersValue,
      }
      const existing = pages.value.find((p) => p.id === CATEGORY_BANNERS_KEY)
      if (existing) {
        const i = existing.versions.findIndex(
          (v) => v.version === vData.version
        )
        if (i >= 0) existing.versions[i] = { ...existing.versions[i], ...row }
        else existing.versions.unshift(row)
      } else {
        pages.value.push({
          id: CATEGORY_BANNERS_KEY,
          name: CATEGORY_BANNERS_KEY,
          slug: `/${CATEGORY_BANNERS_KEY}`,
          status: 'published',
          updatedAt: row.updatedAt,
          updatedBy: row.updatedBy,
          versions: [row],
        } as any)
      }
    }
    for (const t of publishTargets) {
      const tTarget = pages.value.find((p) => p.id === t.key)
      if (!tTarget) continue
      tTarget.status = 'published'
      tTarget.versions.forEach((v) => {
        v.status = v.version === t.keepVersion ? 'published' : 'draft'
      })
    }
  } finally {
    publishing.value[page.id] = false
  }
}

async function unpublishPage(page: Page) {
  const vData = page.versions.find((v) => v.status === 'published')
  if (!vData) return
  publishing.value[page.id] = true

  const commonFields = {
    companyId: selectedWebsiteId.value ?? 1,
    company_id: selectedWebsiteId.value ?? 1,
    updatedBy: user.value?.name ?? 'editor',
    updatedOn: new Date().toISOString(),
  }

  // Mirrors publishPage()'s promotion list, in reverse: whichever keys got
  // promoted to published when this page was published are reverted too.
  const targets: { key: string; version: number; value: string }[] = [
    { key: page.id, version: vData.version, value: vData.value },
  ]
  if (page.id === 'shop') {
    const { shopHeaderHtml, shopFooterHtml } = splitShopSectionsForPublish(
      vData.value
    )
    if (shopHeaderHtml)
      targets.push({
        key: 'shop-header',
        version: vData.version,
        value: shopHeaderHtml,
      })
    if (shopFooterHtml)
      targets.push({
        key: 'shop-footer',
        version: vData.version,
        value: shopFooterHtml,
      })
  }
  // Always demote the banner entry at the home version being unpublished
  // (publishPage() wrote it at that same version). Deliberately NOT looked up
  // in pages.value: that list is loaded once, so a banner row written by a
  // publish in this same session isn't in it, and a lookup would silently skip
  // the demotion and leave the banner live. The value is regenerated from the
  // home HTML (the same function publish used), so the draft keeps its content.
  if (page.id === CATEGORY_BANNERS_OWNER_PAGE) {
    // Same skip rule as publishPage(): no banner row + nothing in the home HTML
    // means the feature was never used here, so there's nothing to demote.
    const bannersValue = bannersWorthWriting(
      buildCategoryBannersValue(vData.value)
    )
    if (bannersValue !== null)
      targets.push({
        key: CATEGORY_BANNERS_KEY,
        version: vData.version,
        value: bannersValue,
      })
  }
  if (GLOBAL_OWNER_PAGES.includes(page.id)) {
    for (const key of ['global-header', 'global-footer']) {
      const gPublished = pages.value
        .find((p) => p.id === key)
        ?.versions.find((v) => v.status === 'published')
      if (gPublished)
        targets.push({
          key,
          version: gPublished.version,
          value: gPublished.value,
        })
    }
  }

  try {
    await Promise.all(
      targets.map((t) =>
        $fetch('/api/proxy/odoo/cms', {
          method: 'POST',
          body: {
            ...commonFields,
            key: t.key,
            value: t.value,
            version: t.version,
            state: 'draft',
          },
        })
      )
    )
    for (const t of targets) {
      const tTarget = pages.value.find((p) => p.id === t.key)
      if (!tTarget) continue
      tTarget.status = 'draft'
      const tv = tTarget.versions.find((v) => v.version === t.version)
      if (tv) tv.status = 'draft'
    }
  } finally {
    publishing.value[page.id] = false
  }
}

function confirmDeletePage(page: Page) {
  if (page.isDefault) return // nothing persisted yet — no-op until the page is saved
  pageToDelete.value = page
  deleteError.value = ''
  deleteConfirmText.value = ''
  // Defaults to just whichever version is currently active in the card's
  // own dropdown — least destructive starting point. "Select all" or
  // individual checkboxes in the modal below let the admin widen or
  // narrow that before confirming.
  const defaultVersion =
    selectedVersions.value[page.id] ?? page.versions[0]?.version
  selectedDeleteVersions.value =
    defaultVersion !== undefined ? [defaultVersion] : []
  showDeleteModal.value = true
}

async function deletePage() {
  if (!pageToDelete.value || !selectedDeleteVersions.value.length) return
  const page = pageToDelete.value
  const isAll = isFullPageRemoval.value
  deleteInFlight.value = true
  deleteError.value = ''
  deleting.value[page.id] = true
  try {
    // Nitro's typed $fetch infers the allowed `method` by pattern-matching the
    // request string's literal type against its route table; a catch-all
    // route (`[...key].delete.ts`) combined with a dynamic `page.id` segment
    // doesn't resolve to a literal match, so it falls back to the wrong
    // method union. Pinning R to plain `string` opts out of that inference
    // (the runtime route match is unaffected — Nitro resolves it at request
    // time regardless of what TS inferred here).
    await $fetch<{ deleted: number; ids: number[] }, string>(
      `/api/pages/${page.id}`,
      {
        method: 'DELETE',
        query: {
          companyId: selectedWebsiteId.value,
          ...(isAll
            ? {}
            : { versions: selectedDeleteVersions.value.join(',') }),
        },
      }
    )
    if (isAll) {
      // Deleting all of Home's versions cascades its matching global-header/
      // global-footer versions on the backend (see [...key].delete.ts) — refetch
      // so pages.value picks up the reset default theme instead of leaving
      // editPage()'s pageHtmlCache seeding stuck on stale cached entries.
      if (page.id === 'home') {
        await fetchPages()
      } else {
        pages.value = pages.value.filter((p) => p.id !== page.id)
      }
    } else {
      await fetchPages()
    }
    showDeleteModal.value = false
    pageToDelete.value = null
  } catch (e: any) {
    deleteError.value = e?.data?.message ?? 'Failed to delete page'
  } finally {
    deleteInFlight.value = false
    deleting.value[page.id] = false
  }
}

const pageHtmlCache = usePageHtmlCache()

const GLOBAL_KEYS = [
  'global-header',
  'global-footer',
  'global-theme',
  'global-config',
  'shop-header',
  'shop-footer',
  CATEGORY_BANNERS_KEY,
  ROLE_HOME_ORDER_KEY,
]
const displayPages = computed(() => {
  return pages.value.filter((p) => {
    if (GLOBAL_KEYS.includes(p.id)) return false
    // Shop-as-home redirects `/` to /shop, so no home variant is ever shown.
    if (isHomeVariant(p) && siteConfig.state.isShopAsHomePage) return false
    return true
  })
})

function editPage(page: Page) {
  const vData = selectedVersionData(page)
  pageHtmlCache.value[page.id] = vData.value

  const headerPage = pages.value.find((p) => p.id === 'global-header')
  const footerPage = pages.value.find((p) => p.id === 'global-footer')
  const themePage = pages.value.find((p) => p.id === 'global-theme')

  if (headerPage) {
    pageHtmlCache.value['global-header'] = headerPage.versions[0]?.value ?? ''
  }
  if (footerPage) {
    pageHtmlCache.value['global-footer'] = footerPage.versions[0]?.value ?? ''
  }
  if (themePage) {
    pageHtmlCache.value['global-theme'] = themePage.versions[0]?.value ?? ''
  }

  const nextVersion = Math.max(...page.versions.map((v) => v.version)) + 1
  navigateTo(
    `/editor?pageId=${page.id}&pageName=${encodeURIComponent(pageLabel(page))}&pageVersion=${vData.version}&pageVersionStatus=${vData.status}&nextVersion=${nextVersion}&companyId=${selectedWebsiteId.value}`
  )
}

const showPreviewModal = ref(false)
const previewPageName = ref('')
const previewHtml = ref('')

function openPreview(page: Page) {
  const vData = selectedVersionData(page)
  const headerHtml =
    pages.value.find((p) => p.id === 'global-header')?.versions[0]?.value ?? ''
  const footerHtml =
    pages.value.find((p) => p.id === 'global-footer')?.versions[0]?.value ?? ''
  const bodyHtml = [headerHtml, vData?.value, footerHtml]
    .filter(Boolean)
    .join('\n')

  previewPageName.value = pageLabel(page)
  previewHtml.value = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>body{margin:0;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;}</style></head><body>${bodyHtml}</body></html>`
  showPreviewModal.value = true
}

function closePreview() {
  showPreviewModal.value = false
  previewHtml.value = ''
}

function formatDate(iso: string) {
  const date = new Date(iso.replace(' ', 'T'))
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  })
}

// Only used for typed names. Preset page types (e.g. "password/reset") carry
// their own fixed slug and never go through this, so "/" is never kept here.
function toSlug(name: string) {
  return name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

const HOME_GROUP = 'Home'
const YOUR_PAGES_GROUP = 'Your pages'
// For a role variant, Home and the site's own custom pages can be picked too
// (their plain versions already exist, so they're never offered without a group).
const PAGE_TYPE_OPTIONS_ALL = computed(() => {
  if (newPageRoleGroupId.value === '') return PAGE_TYPE_OPTIONS
  const presetSlugs = new Set(PAGE_TYPE_OPTIONS.map((o) => o.slug))
  const customPages = pages.value
    .filter(
      (p) =>
        p.id !== 'home' &&
        !presetSlugs.has(p.id) &&
        !isRolePage(p) &&
        !ROLE_PAGE_EXCLUDED_KEYS.has(p.id) &&
        !GLOBAL_KEYS.includes(p.id)
    )
    .map((p) => ({ group: YOUR_PAGES_GROUP, slug: p.id, name: p.name }))
  return [
    ...(siteConfig.state.isShopAsHomePage
      ? []
      : [{ group: HOME_GROUP, slug: 'home', name: 'Home' }]),
    ...PAGE_TYPE_OPTIONS,
    ...customPages,
  ]
})
const PAGE_TYPE_GROUPS_ALL = computed(() => {
  const groups = new Set(PAGE_TYPE_OPTIONS_ALL.value.map((o) => o.group))
  return [HOME_GROUP, ...PAGE_TYPE_GROUPS, YOUR_PAGES_GROUP].filter((g) =>
    groups.has(g)
  )
})
// The CMS key a chosen page would be saved under: the plain key, or its role variant.
const newPageKey = (pageKey: string) =>
  newPageRoleGroupId.value === ''
    ? pageKey
    : rolePageKey(pageKey, newPageRoleGroupId.value)
const pageKeyTaken = (pageKey: string) =>
  pages.value.some((p) => p.id === newPageKey(pageKey))

const selectedPreset = computed(() =>
  PAGE_TYPE_OPTIONS_ALL.value.find((o) => o.slug === newPageType.value)
)
const isCustomPage = computed(() => newPageType.value === NEW_PAGE_TYPE)
const canCreatePage = computed(
  () =>
    !!selectedPreset.value || (isCustomPage.value && !!newPageName.value.trim())
)

watch(newPageType, (type) => {
  if (type === NEW_PAGE_TYPE) nextTick(() => newPageNameInput.value?.focus())
})
// Switching group changes which page types exist, so drop a choice that's gone.
watch(newPageRoleGroupId, () => {
  if (
    newPageType.value &&
    newPageType.value !== NEW_PAGE_TYPE &&
    !selectedPreset.value
  )
    newPageType.value = ''
  newPageError.value = ''
})

function openNewPageModal() {
  newPageName.value = ''
  newPageType.value = ''
  newPageRoleGroupId.value = ''
  newPageError.value = ''
  showNewPageModal.value = true
}

function closeNewPageModal() {
  showNewPageModal.value = false
  newPageName.value = ''
  newPageType.value = ''
  newPageRoleGroupId.value = ''
  newPageError.value = ''
}

async function createNewPage() {
  const preset = selectedPreset.value
  if (!preset && !isCustomPage.value) {
    newPageError.value = 'Select a page type.'
    return
  }
  const name = preset ? preset.name : newPageName.value.trim()
  if (!name) {
    newPageError.value = 'Page name is required.'
    return
  }
  const baseSlug = preset ? preset.slug : toSlug(name)
  if (!baseSlug) {
    newPageError.value = 'Please enter a valid page name.'
    return
  }
  const isVariant = newPageRoleGroupId.value !== ''
  if (isVariant && ROLE_PAGE_EXCLUDED_KEYS.has(baseSlug)) {
    newPageError.value = `"${baseSlug}" can't have a role group version.`
    return
  }
  const slug = newPageKey(baseSlug)
  if (pages.value.some((p) => p.id === slug)) {
    newPageError.value = isVariant
      ? `${name} already has a version for ${roleGroupName(Number(newPageRoleGroupId.value))}.`
      : `A page named "${slug}" already exists.`
    return
  }
  const now = new Date().toISOString()
  // A role variant starts as a copy of the latest design of its page, not a blank page.
  const seedHtml = isVariant
    ? (pages.value.find((p) => p.id === baseSlug)?.versions[0]?.value ?? '')
    : ''
  const newPage = {
    id: slug,
    name,
    slug: `/${slug}`,
    status: 'draft',
    updatedAt: now,
    versions: [
      { version: 1, updatedAt: now, status: 'draft', value: seedHtml },
    ],
  }
  pages.value.unshift(newPage)
  selectedVersions.value[slug] = 1
  pageHtmlCache.value[slug] = seedHtml
  // Save empty page to Odoo so it persists on refresh
  try {
    await $fetch('/api/proxy/odoo/cms', {
      method: 'POST',
      body: {
        key: slug,
        value: seedHtml.trim() ? seedHtml : ' ',
        version: 1,
        state: 'draft',
        companyId: selectedWebsiteId.value ?? 1,
        company_id: selectedWebsiteId.value ?? 1,
        updatedBy: user.value?.name ?? 'editor',
        updatedOn: new Date().toISOString(),
      },
    })
  } catch (e) {
    console.error('[NEW PAGE] Failed to save to Odoo:', e)
  }
  closeNewPageModal()
}

function handleModalKeydown(e: KeyboardEvent) {
  // Enter on the page-type <select> confirms an option; it must not also submit.
  if (e.key === 'Enter' && !(e.target instanceof HTMLSelectElement))
    createNewPage()
  if (e.key === 'Escape') closeNewPageModal()
}
</script>

<template>
  <div>
    <!-- Website selector (only shown when multiple websites exist) -->
    <div
      v-if="websites && websites.length > 1"
      class="mb-6 flex items-center gap-2"
    >
      <label class="text-xs font-medium text-gray-500 shrink-0">Website</label>
      <select
        v-model="selectedWebsiteId"
        class="rounded-lg border border-gray-200 px-3 py-1.5 text-sm bg-white focus:outline-none focus:ring-1 focus:ring-gray-400"
      >
        <option v-for="site in websites" :key="site.id" :value="site.id">
          {{ site.name }} — {{ site.domain }}
        </option>
      </select>
    </div>

    <!-- Page title -->
    <div class="mb-8 flex items-start justify-between">
      <div>
        <div class="flex items-center gap-3">
          <h1 class="text-2xl font-bold text-gray-900">Your Pages</h1>
          <NuxtLink
            to="/configuration"
            title="Site & Theme Configuration"
            class="flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl bg-gray-100 text-gray-700 transition-colors hover:bg-gray-200 hover:text-gray-900 border-none shadow-xs"
          >
            <span class="material-symbols-outlined text-2xl leading-none"
              >settings</span
            >
          </NuxtLink>
          <button
            v-if="websites && websites.length > 1"
            title="Clone this site's pages to another site"
            class="flex h-10 items-center gap-1.5 cursor-pointer rounded-xl bg-gray-100 px-3 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-200 hover:text-gray-900 border-none shadow-xs"
            @click="showCloneSiteModal = true"
          >
            <span class="material-symbols-outlined text-xl leading-none"
              >content_copy</span
            >
            Clone Site
          </button>
        </div>
        <p class="mt-1 text-sm text-gray-500">
          Manage and publish your store pages
        </p>
      </div>
    </div>

    <CloneSiteModal
      v-if="showCloneSiteModal && selectedWebsiteId"
      :websites="websites ?? []"
      :source-company-id="selectedWebsiteId"
      @close="showCloneSiteModal = false"
      @cloned="fetchPages"
    />

    <!-- Role group priority: only matters once a user could match several variants -->
    <div
      v-if="!loadingPages && roleOrder.length > 1"
      class="mb-6 rounded-xl border border-gray-200 bg-white p-4"
    >
      <div class="flex items-start justify-between gap-4">
        <div>
          <h2 class="text-sm font-semibold text-gray-900">
            Role group priority
          </h2>
          <p class="mt-0.5 text-xs text-gray-500">
            On each page, a shopper in several role groups sees the version of
            the highest group that has one published. Everyone else sees the
            normal page.
          </p>
        </div>
        <button
          :disabled="!roleOrderDirty || savingRoleOrder"
          class="shrink-0 rounded-lg bg-black px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-gray-800 disabled:opacity-40"
          @click="saveRoleOrder"
        >
          {{ savingRoleOrder ? 'Saving…' : 'Save priority' }}
        </button>
      </div>
      <ol class="mt-3 space-y-1.5">
        <li
          v-for="(id, i) in roleOrder"
          :key="id"
          class="flex items-center justify-between rounded-lg border border-gray-100 px-3 py-1.5 text-sm text-gray-800"
        >
          <span
            ><span class="mr-2 text-xs text-gray-400">{{ i + 1 }}.</span
            >{{ roleGroupName(id) }}</span
          >
          <span class="flex gap-1">
            <button
              :disabled="i === 0"
              class="rounded p-1 text-gray-500 hover:bg-gray-100 disabled:opacity-30"
              :aria-label="`Move ${roleGroupName(id)} up`"
              @click="moveRole(i, -1)"
            >
              ↑
            </button>
            <button
              :disabled="i === roleOrder.length - 1"
              class="rounded p-1 text-gray-500 hover:bg-gray-100 disabled:opacity-30"
              :aria-label="`Move ${roleGroupName(id)} down`"
              @click="moveRole(i, 1)"
            >
              ↓
            </button>
          </span>
        </li>
      </ol>
      <p v-if="roleOrderError" class="mt-2 text-xs text-red-500">
        {{ roleOrderError }}
      </p>
    </div>

    <!-- Loading -->
    <div v-if="loadingPages" class="py-16 text-center text-sm text-gray-400">
      Loading…
    </div>

    <!-- Card grid -->
    <div v-else class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
      <!-- Page cards -->
      <div
        v-for="page in displayPages"
        :key="page.id"
        class="flex flex-col overflow-hidden rounded-xl border border-gray-200 bg-white"
      >
        <!-- Browser mockup preview -->
        <button
          type="button"
          class="group relative flex h-36 w-full items-center justify-center bg-slate-50"
          :aria-label="`Preview ${pageLabel(page)}`"
          @click="openPreview(page)"
        >
          <svg
            width="130"
            height="84"
            viewBox="0 0 130 84"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <rect
              x="0.5"
              y="0.5"
              width="129"
              height="83"
              rx="5.5"
              fill="white"
              stroke="#CBD5E1"
            />
            <rect
              x="0.5"
              y="0.5"
              width="129"
              height="16"
              rx="5.5"
              fill="#F1F5F9"
              stroke="#CBD5E1"
            />
            <circle cx="10" cy="8.5" r="2.5" fill="#E2E8F0" />
            <circle cx="18" cy="8.5" r="2.5" fill="#E2E8F0" />
            <circle cx="26" cy="8.5" r="2.5" fill="#E2E8F0" />
            <rect x="34" y="4.5" width="72" height="8" rx="4" fill="#E2E8F0" />
            <rect x="10" y="24" width="110" height="6" rx="2" fill="#E2E8F0" />
            <rect x="10" y="34" width="85" height="5" rx="2" fill="#E2E8F0" />
            <rect x="10" y="43" width="95" height="5" rx="2" fill="#E2E8F0" />
            <rect x="10" y="58" width="50" height="15" rx="3" fill="#CBD5E1" />
            <rect x="68" y="58" width="50" height="15" rx="3" fill="#E2E8F0" />
          </svg>

          <span
            class="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/55 to-transparent opacity-0 transition-opacity duration-300 ease-out group-hover:opacity-100"
          />
          <span
            class="pointer-events-none absolute bottom-2 left-2.5 flex items-center gap-1.5 text-gray-500 transition-colors duration-300 ease-out group-hover:text-white"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              class="h-3.5 w-3.5"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                stroke-width="2"
                d="M2.036 12.322a1.012 1.012 0 010-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178z"
              />
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                stroke-width="2"
                d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
              />
            </svg>
            <span class="text-[11px] font-semibold">Preview</span>
          </span>

          <!-- Status badge -->
          <span
            class="absolute right-2.5 top-2.5 rounded-full px-2 py-0.5 text-xs font-medium leading-none"
            :class="
              selectedVersionData(page)?.status === 'published'
                ? 'bg-green-50 text-green-700'
                : 'bg-amber-50 text-amber-700'
            "
          >
            {{ selectedVersionData(page)?.status ?? page.status }}
          </span>
        </button>

        <!-- Card body -->
        <div class="flex flex-1 flex-col gap-2 p-4">
          <!-- Name + version dropdown -->
          <div class="flex items-center justify-between gap-2">
            <span
              class="truncate text-sm font-semibold text-gray-900"
              :title="
                isRolePage(page)
                  ? `Shown instead of ${basePageName(parseRolePageKey(page.id)!.pageKey)} to members of this role group`
                  : undefined
              "
              >{{ pageLabel(page) }}</span
            >
            <div class="flex items-center gap-2">
              <select
                v-model="selectedVersions[page.id]"
                class="shrink-0 rounded border border-gray-200 bg-white px-2 py-0.5 text-xs text-gray-600 focus:outline-none focus:ring-1 focus:ring-gray-400"
              >
                <option
                  v-for="v in page.versions"
                  :key="v.version"
                  :value="v.version"
                >
                  v{{ v.version }}
                </option>
              </select>
              <button
                v-if="
                  !page.isDefault &&
                  selectedVersionData(page)?.status !== 'published'
                "
                :disabled="deleting[page.id]"
                class="p-1.5 rounded-lg border border-red-200 text-red-400 hover:bg-red-50 hover:text-red-600 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                @click.stop="confirmDeletePage(page)"
                title="Delete page"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  class="w-4 h-4"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    stroke-width="2"
                    d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                  />
                </svg>
              </button>
            </div>
          </div>

          <!-- Updated date -->
          <p class="text-xs text-gray-400">
            Updated
            {{
              formatDate(selectedVersionData(page)?.updatedAt ?? page.updatedAt)
            }}
          </p>
          <p
            v-if="selectedVersionData(page)?.updatedBy"
            class="text-xs text-gray-400"
          >
            by {{ selectedVersionData(page)?.updatedBy }}
          </p>

          <!-- Action buttons -->
          <div class="mt-auto flex items-center gap-2 pt-3">
            <button
              v-if="selectedVersionData(page)?.status === 'published'"
              :disabled="publishing[page.id]"
              class="flex-1 rounded-lg border border-amber-300 px-3 py-1.5 text-xs font-medium text-amber-700 transition-colors hover:bg-amber-50 disabled:cursor-not-allowed disabled:opacity-60"
              @click="unpublishPage(page)"
            >
              {{ publishing[page.id] ? 'Unpublishing…' : 'Unpublish' }}
            </button>
            <button
              v-else
              :disabled="publishing[page.id]"
              class="flex-1 rounded-lg border border-gray-900 px-3 py-1.5 text-xs font-medium text-gray-900 transition-colors hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-60"
              @click="publishPage(page)"
            >
              {{ publishing[page.id] ? 'Publishing…' : 'Publish' }}
            </button>
            <button
              class="flex-1 rounded-lg bg-black px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-gray-800"
              @click="editPage(page)"
            >
              Edit →
            </button>
          </div>
        </div>
      </div>

      <!-- New Page card -->
      <button
        class="flex min-h-[220px] w-full flex-col items-center justify-center rounded-xl border-2 border-dashed border-gray-200 transition-colors hover:border-gray-400 hover:bg-gray-50"
        @click="openNewPageModal"
      >
        <span class="text-4xl font-light leading-none text-gray-300">+</span>
        <span class="mt-2 text-sm text-gray-400">New Page</span>
      </button>
    </div>

    <!-- Preview modal -->
    <Teleport to="body">
      <div
        v-if="showPreviewModal"
        class="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4 py-4"
        @click.self="closePreview"
      >
        <div
          class="flex h-full w-full max-w-[1600px] flex-col overflow-hidden rounded-2xl bg-white shadow-xl"
        >
          <div
            class="flex shrink-0 items-center justify-between border-b border-gray-200 px-4 py-3"
          >
            <span class="text-sm font-semibold text-gray-900">{{
              previewPageName
            }}</span>
            <button
              class="rounded-lg p-1.5 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-700"
              title="Close preview"
              @click="closePreview"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                class="h-5 w-5"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  stroke-width="2"
                  d="M6 18L18 6M6 6l12 12"
                />
              </svg>
            </button>
          </div>
          <iframe
            :srcdoc="previewHtml"
            title="Page preview"
            class="min-h-0 flex-1 border-0"
            sandbox="allow-same-origin"
          />
        </div>
      </div>
    </Teleport>

    <!-- New Page modal -->
    <Teleport to="body">
      <div
        v-if="showNewPageModal"
        class="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4"
        @click.self="closeNewPageModal"
      >
        <div
          class="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl"
          @keydown="handleModalKeydown"
        >
          <h2 class="text-base font-semibold text-gray-900">New Page</h2>
          <p class="mt-1 text-xs text-gray-500">
            Choose a page type, or give your page a name to get started.
          </p>

          <div class="mt-4">
            <template v-if="roleGroups.length">
              <label
                for="new-page-role-group"
                class="mb-1 block text-xs font-medium text-gray-700"
                >Shown to</label
              >
              <select
                id="new-page-role-group"
                v-model="newPageRoleGroupId"
                class="mb-3 w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-gray-900 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900"
              >
                <option value="">Everyone (normal page)</option>
                <optgroup label="Role group">
                  <option v-for="g in roleGroups" :key="g.id" :value="g.id">
                    {{ g.name }}
                  </option>
                </optgroup>
              </select>
            </template>
            <select
              v-model="newPageType"
              class="mb-3 w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-gray-900 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900"
              @change="newPageError = ''"
            >
              <option value="" disabled>Select a page type…</option>
              <option :value="NEW_PAGE_TYPE">New page</option>
              <optgroup
                v-for="group in PAGE_TYPE_GROUPS_ALL"
                :key="group"
                :label="group"
              >
                <option
                  v-for="opt in PAGE_TYPE_OPTIONS_ALL.filter(
                    (o) => o.group === group
                  )"
                  :key="opt.slug"
                  :value="opt.slug"
                  :disabled="pageKeyTaken(opt.slug)"
                >
                  {{ opt.name
                  }}{{ pageKeyTaken(opt.slug) ? ' (already created)' : '' }}
                </option>
              </optgroup>
            </select>
            <input
              v-if="isCustomPage"
              ref="newPageNameInput"
              v-model="newPageName"
              type="text"
              placeholder="e.g. About Us"
              class="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm text-gray-900 placeholder-gray-400 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900"
              @input="newPageError = ''"
            />
            <!-- Slug preview -->
            <p
              v-if="
                newPageRoleGroupId !== '' &&
                (selectedPreset || (isCustomPage && newPageName.trim()))
              "
              class="mt-1.5 text-xs text-gray-400"
            >
              <template
                v-if="
                  pages.some(
                    (p) =>
                      p.id === (selectedPreset?.slug ?? toSlug(newPageName))
                  )
                "
              >
                Starts as a copy of
                {{ selectedPreset?.name ?? newPageName.trim() }}.
              </template>
              Once published, members of
              {{ roleGroupName(Number(newPageRoleGroupId)) }} see it at
              <span class="font-mono text-gray-600"
                >/{{
                  selectedPreset?.slug === 'home'
                    ? ''
                    : (selectedPreset?.slug ?? toSlug(newPageName))
                }}</span
              >
              instead of the normal page.
            </p>
            <p v-else-if="selectedPreset" class="mt-1.5 text-xs text-gray-400">
              Slug:
              <span class="font-mono text-gray-600"
                >/{{ selectedPreset.slug }}</span
              >
            </p>
            <p
              v-else-if="isCustomPage && newPageName.trim()"
              class="mt-1.5 text-xs text-gray-400"
            >
              Slug:
              <span class="font-mono text-gray-600"
                >/{{ toSlug(newPageName) }}</span
              >
            </p>
            <!-- Error -->
            <p v-if="newPageError" class="mt-1.5 text-xs text-red-500">
              {{ newPageError }}
            </p>
          </div>

          <div class="mt-5 flex gap-2">
            <button
              class="flex-1 rounded-lg border border-gray-200 px-4 py-2 text-sm font-medium text-gray-600 transition-colors hover:bg-gray-50"
              @click="closeNewPageModal"
            >
              Cancel
            </button>
            <button
              class="flex-1 rounded-lg bg-black px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-gray-800 disabled:opacity-40"
              :disabled="!canCreatePage"
              @click="createNewPage"
            >
              Create Page
            </button>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- Delete confirmation modal -->
    <Teleport to="body">
      <Transition
        enter-active-class="transition duration-150 ease-out"
        enter-from-class="opacity-0"
        enter-to-class="opacity-100"
        leave-active-class="transition duration-100 ease-in"
        leave-from-class="opacity-100"
        leave-to-class="opacity-0"
      >
        <div
          v-if="showDeleteModal"
          class="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4"
          @click.self="closeDeleteModal"
        >
          <Transition
            appear
            enter-active-class="transition duration-150 ease-out"
            enter-from-class="opacity-0 scale-95"
            enter-to-class="opacity-100 scale-100"
            leave-active-class="transition duration-100 ease-in"
            leave-from-class="opacity-100 scale-100"
            leave-to-class="opacity-0 scale-95"
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="delete-modal-title"
              class="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl"
            >
              <div class="flex items-start gap-3">
                <span
                  class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-red-50 text-red-500"
                >
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    class="h-4.5 w-4.5"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path
                      stroke-linecap="round"
                      stroke-linejoin="round"
                      stroke-width="2"
                      d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                    />
                  </svg>
                </span>
                <div class="min-w-0 pt-0.5">
                  <h3
                    id="delete-modal-title"
                    class="text-base font-semibold text-gray-900"
                  >
                    Delete page
                  </h3>
                  <p class="mt-0.5 text-sm text-gray-500">
                    <span class="font-medium text-gray-900">{{
                      pageToDelete?.name
                    }}</span>
                    will be permanently removed. This cannot be undone.
                  </p>
                </div>
              </div>

              <div
                v-if="deletableVersions.length > 1"
                class="mt-5"
                :class="{ 'pointer-events-none opacity-60': deleteInFlight }"
              >
                <label
                  class="flex cursor-pointer items-center justify-between rounded-lg border border-gray-200 px-3 py-2 hover:bg-gray-50"
                >
                  <span class="flex items-center gap-2.5">
                    <input
                      ref="selectAllCheckboxRef"
                      type="checkbox"
                      :checked="allDeleteVersionsSelected"
                      class="cursor-pointer accent-gray-900"
                      @change="toggleSelectAllDeleteVersions"
                    />
                    <span class="text-sm font-medium text-gray-900"
                      >Select all</span
                    >
                  </span>
                  <span class="text-xs text-gray-400"
                    >{{ selectedDeleteVersions.length }} of
                    {{ deletableVersions.length }} selected</span
                  >
                </label>

                <div
                  class="mt-2 max-h-44 space-y-1 overflow-y-auto rounded-lg border border-gray-100 p-1.5"
                >
                  <label
                    v-for="v in deletableVersions"
                    :key="v.version"
                    class="flex cursor-pointer items-center justify-between gap-2 rounded-md border px-2.5 py-2 transition-colors"
                    :class="
                      selectedDeleteVersions.includes(v.version)
                        ? 'border-gray-900 bg-gray-50'
                        : 'border-transparent hover:bg-gray-50'
                    "
                  >
                    <span class="flex items-center gap-2.5">
                      <input
                        type="checkbox"
                        :checked="selectedDeleteVersions.includes(v.version)"
                        class="cursor-pointer accent-gray-900"
                        @change="toggleDeleteVersion(v.version)"
                      />
                      <span class="text-sm text-gray-900"
                        >v{{ v.version }}</span
                      >
                    </span>
                    <span
                      class="rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-700"
                    >
                      {{ v.status }}
                    </span>
                  </label>
                </div>
              </div>

              <!-- The published version, if any, is never listed above at all —
                   it can only be deleted after being unpublished first. -->
              <p
                v-if="
                  pageToDelete &&
                  pageToDelete.versions.length > deletableVersions.length
                "
                class="mt-3 text-xs text-gray-400"
              >
                The published version isn't shown here — unpublish it first to
                delete it.
              </p>

              <!-- Full page removal: every version is going, so the page
                   comes off the site entirely — the most destructive path
                   through this modal, so it gets a harder-to-miss warning
                   and a type-to-confirm gate instead of just a note. Only
                   possible when there's no published version to begin with,
                   since one can never be selected above. -->
              <div
                v-if="isFullPageRemoval"
                class="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-3"
              >
                <div class="flex items-start gap-2">
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    class="mt-0.5 h-4 w-4 shrink-0 text-red-500"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path
                      stroke-linecap="round"
                      stroke-linejoin="round"
                      stroke-width="2"
                      d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z"
                    />
                  </svg>
                  <p class="text-xs font-medium leading-relaxed text-red-700">
                    This permanently deletes
                    <span class="font-semibold">{{ pageToDelete?.name }}</span>
                    and removes it from your live site.
                  </p>
                </div>
                <div class="mt-2.5">
                  <label class="block text-xs text-red-700">
                    Type
                    <span class="font-mono font-semibold">{{
                      pageToDelete?.name
                    }}</span>
                    to confirm
                  </label>
                  <input
                    v-model="deleteConfirmText"
                    type="text"
                    autocomplete="off"
                    :disabled="deleteInFlight"
                    class="mt-1.5 w-full rounded-lg border border-red-300 bg-white px-2.5 py-1.5 text-sm text-gray-900 focus:border-red-500 focus:outline-none focus:ring-1 focus:ring-red-500"
                  />
                </div>
              </div>

              <p v-if="deleteError" class="mt-4 text-xs text-red-600">
                {{ deleteError }}
              </p>

              <div class="mt-6 flex gap-2">
                <button
                  class="flex-1 rounded-lg border border-gray-200 px-4 py-2 text-sm font-medium text-gray-600 transition-colors hover:bg-gray-50 disabled:opacity-40"
                  :disabled="deleteInFlight"
                  @click="closeDeleteModal"
                >
                  Cancel
                </button>
                <button
                  class="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-red-500 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-red-600 disabled:opacity-40"
                  :disabled="deleteConfirmDisabled"
                  @click="deletePage()"
                >
                  <span
                    v-if="deleteInFlight"
                    class="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/30 border-t-white"
                  />
                  {{ deleteInFlight ? 'Deleting…' : 'Delete' }}
                </button>
              </div>
            </div>
          </Transition>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>
