<script setup lang="ts">
// "Edit Categories" box (FieldConfig type 'category-picker') for a header's
// categories row — Ru1, Ru2, Ru4, Ru5, Ru7 and Ru8 (see
// renderStaticCategoriesRow in components.ts). Lists every top-level backend category — name exactly as
// the backend sends it, not editable — with a checkbox each (all checked by
// default) and drag-and-drop to reorder. Fills columns top-to-bottom, max 6
// names per column, then continues in the next column.
//
// Stored value is CategoryOverride[] (see categoryOverrides.ts) — each entry
// also snapshots its subcategory tree, because once the list is non-empty
// the header publishes the row as static HTML built from it (same idea as
// Ru3-Mega-Header's synced navLinks), so the live site shows exactly the
// checked categories. An empty stored value means "never configured": every
// category, backend order, row still filled live — and just opening the
// box then writes nothing. After the first tick/drop, opening the box
// (via its "Edit Categories" button) re-syncs the stored list with the
// backend (see load()).
import { computed, ref, watch } from 'vue'
import { buildCategoryTree } from '~/composables/categories/buildCategoryTree'
import { fetchCategoriesCached } from '~/composables/categories/fetchCategoriesCached'
import type { CategoryNode } from '~/composables/categories/buildCategoryTree'
import { mergeCategoryOverrides } from '~/composables/categories/categoryOverrides'
import type { CategoryOverride } from '~/composables/categories/categoryOverrides'

// plainCategoryNames: the block has no data-headless-categories (Ru5), so
// build the tree the way loadDynamicNav does for it — without atomicNames.
const props = defineProps<{ modelValue: CategoryOverride[], companyId?: number, plainCategoryNames?: boolean }>()
const emit = defineEmits<{ 'update:modelValue': [value: CategoryOverride[]] }>()

const ROWS_PER_COLUMN = 6

const roots = ref<CategoryNode[]>([])
const loading = ref(false)
const error = ref('')

// What the box shows: saved order/checks, refreshed against the live tree
// (new categories appended checked, deleted ones dropped).
const items = computed(() => mergeCategoryOverrides(props.modelValue, roots.value))

const checkedCount = computed(() => items.value.filter(i => i.visible).length)

async function load() {
  loading.value = true
  error.value = ''
  try {
    // Same tree loadDynamicNav builds for this block (atomicNames when the
    // section has data-headless-categories), so these are exactly the
    // row's roots.
    roots.value = buildCategoryTree(await fetchCategoriesCached(props.companyId), { atomicNames: !props.plainCategoryNames })
    // Once configured, the row is published as static HTML from the stored
    // list (see categoryOverrides.ts), so the stored list must track the
    // backend: new categories (appended, checked), deleted ones, or a
    // changed subcategory tree get written back here — which marks the page
    // changed, ready to save + publish. Never configured (empty) → nothing
    // written; the row is still fully live then.
    if (props.modelValue.length && JSON.stringify(items.value) !== JSON.stringify(props.modelValue)) {
      emit('update:modelValue', items.value)
    }
  } catch (e) {
    console.error('[Edit Categories] failed to load categories', e)
    error.value = 'Failed to load categories — check console.'
  } finally {
    loading.value = false
  }
}

// The box stays hidden behind the "Edit Categories" button — nothing is
// fetched or re-synced (and the page is never marked changed) until the
// user actually opens it.
const open = ref(false)

function toggleOpen() {
  open.value = !open.value
  if (open.value) load()
}

watch(() => props.companyId, () => { if (open.value) load() })

function toggle(idx: number) {
  const next = items.value.map((it, i) => (i === idx ? { ...it, visible: !it.visible } : it))
  emit('update:modelValue', next)
}

// ── Drag and drop (native HTML5) ────────────────────────────────────────────
const dragIdx = ref(-1)
const overIdx = ref(-1)

function onDragStart(idx: number, e: DragEvent) {
  dragIdx.value = idx
  e.dataTransfer?.setData('text/plain', String(idx))
  if (e.dataTransfer) e.dataTransfer.effectAllowed = 'move'
}

function onDragOver(idx: number, e: DragEvent) {
  if (dragIdx.value === -1) return
  e.preventDefault()
  if (e.dataTransfer) e.dataTransfer.dropEffect = 'move'
  overIdx.value = idx
}

function onDrop(idx: number, e: DragEvent) {
  e.preventDefault()
  const from = dragIdx.value
  dragIdx.value = -1
  overIdx.value = -1
  if (from === -1 || from === idx) return
  const next = [...items.value]
  const [moved] = next.splice(from, 1)
  next.splice(idx, 0, moved)
  emit('update:modelValue', next)
}

function onDragEnd() {
  dragIdx.value = -1
  overIdx.value = -1
}
</script>

<template>
  <button type="button"
    class="w-full rounded-lg border border-gray-300 bg-gray-50 hover:bg-gray-100 px-3 py-2 text-base font-semibold text-gray-800 transition-colors cursor-pointer"
    :class="open ? 'mb-1.5' : ''"
    :aria-expanded="open"
    @click="toggleOpen">
    {{ open ? 'Close Edit Categories' : 'Edit Categories' }}
  </button>

  <div v-if="open" class="rounded-lg border border-gray-300 bg-white p-2">
    <div class="flex items-center justify-between mb-1.5">
      <span class="text-xs text-gray-400">
        <template v-if="!loading && items.length">{{ checkedCount }} of {{ items.length }} shown · drag to reorder</template>
      </span>
      <button type="button"
        class="text-xs text-blue-500 hover:text-blue-700 bg-transparent border-none cursor-pointer px-0"
        :disabled="loading"
        @click="load">↻ Refresh</button>
    </div>

    <div v-if="loading" class="py-3 text-center text-sm text-gray-400">Loading categories…</div>
    <p v-else-if="error" class="py-2 text-sm text-red-500">{{ error }}</p>
    <div v-else-if="!items.length" class="py-3 text-center text-sm text-gray-400">No categories on the backend yet.</div>

    <div v-else class="overflow-x-auto">
      <div class="grid gap-x-3 gap-y-1.5 w-max"
        :style="{ gridTemplateRows: `repeat(${Math.min(ROWS_PER_COLUMN, items.length)}, auto)`, gridAutoFlow: 'column', gridAutoColumns: '9.5rem' }">
        <div v-for="(item, idx) in items" :key="item.id ?? item.backendName"
          draggable="true"
          class="flex items-center gap-1.5 min-w-0 rounded-md border px-2 py-1 cursor-grab select-none transition-colors"
          :class="[
            overIdx === idx && dragIdx !== idx ? 'border-blue-400 bg-blue-50' : 'border-gray-200 bg-white hover:border-gray-300',
            dragIdx === idx ? 'opacity-40' : '',
          ]"
          :title="item.backendName"
          @dragstart="onDragStart(idx, $event)"
          @dragover="onDragOver(idx, $event)"
          @dragleave="overIdx === idx && (overIdx = -1)"
          @drop="onDrop(idx, $event)"
          @dragend="onDragEnd">
          <span class="text-gray-300 text-xs shrink-0" aria-hidden="true">⋮⋮</span>
          <span class="flex-1 min-w-0 truncate text-sm" :class="item.visible ? 'text-gray-800' : 'text-gray-400 line-through'">{{ item.backendName }}</span>
          <input type="checkbox" class="shrink-0 cursor-pointer accent-violet-600 w-4 h-4"
            :checked="item.visible"
            :aria-label="`Show ${item.backendName}`"
            @mousedown.stop
            @change="toggle(idx)" />
        </div>
      </div>
    </div>
  </div>
</template>
