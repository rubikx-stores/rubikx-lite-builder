<script setup lang="ts">
// Drag-to-reposition + zoom control for an 'image' field with
// field.focalPoint: true (see FieldConfig in useBlockRegistry.ts). Lets an
// admin pick which part of the image stays visible once the render function
// crops it with object-fit:cover (e.g. Ru3-Banner's bannerImage) — drag the
// crosshair to move the focal point, use +/- (or the slider) to zoom in
// toward it. Values are plain numbers so they round-trip through
// updateBlockField like any other field, not a nested object.
import { ref } from 'vue'

const props = defineProps<{
  imageUrl: string
  focalX: number
  focalY: number
  zoom: number
}>()
const emit = defineEmits<{
  'update:focalX': [number]
  'update:focalY': [number]
  'update:zoom': [number]
}>()

const ZOOM_MIN = 100
const ZOOM_MAX = 300
const ZOOM_STEP = 10

function clamp(v: number, min: number, max: number) {
  return Math.min(max, Math.max(min, v))
}

const boxEl = ref<HTMLElement | null>(null)
const dragging = ref(false)

function posFromEvent(e: PointerEvent): { x: number, y: number } | null {
  const box = boxEl.value
  if (!box) return null
  const rect = box.getBoundingClientRect()
  if (!rect.width || !rect.height) return null
  return {
    x: clamp(Math.round(((e.clientX - rect.left) / rect.width) * 100), 0, 100),
    y: clamp(Math.round(((e.clientY - rect.top) / rect.height) * 100), 0, 100),
  }
}

function applyPos(e: PointerEvent) {
  const pos = posFromEvent(e)
  if (!pos) return
  emit('update:focalX', pos.x)
  emit('update:focalY', pos.y)
}

function onPointerDown(e: PointerEvent) {
  if (!props.imageUrl) return
  dragging.value = true
  ;(e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId)
  applyPos(e)
}

function onPointerMove(e: PointerEvent) {
  if (!dragging.value) return
  applyPos(e)
}

function onPointerUp() {
  dragging.value = false
}

function setZoom(next: number) {
  emit('update:zoom', clamp(next, ZOOM_MIN, ZOOM_MAX))
}
</script>

<template>
  <div class="mt-1.5">
    <div class="flex items-center justify-between mb-1">
      <label class="text-sm text-gray-400">Focal Point</label>
      <span class="text-xs text-gray-400">{{ imageUrl ? 'Drag to focus' : 'Add an image first' }}</span>
    </div>
    <div
      ref="boxEl"
      class="relative w-full h-20 rounded-md overflow-hidden border border-gray-200 bg-gray-100 touch-none select-none"
      :class="imageUrl ? 'cursor-crosshair' : 'cursor-not-allowed'"
      @pointerdown="onPointerDown"
      @pointermove="onPointerMove"
      @pointerup="onPointerUp"
      @pointercancel="onPointerUp"
    >
      <img v-if="imageUrl" :src="imageUrl" alt="" draggable="false"
        class="absolute inset-0 w-full h-full pointer-events-none"
        :style="{ objectFit: 'cover', objectPosition: `${focalX}% ${focalY}%`, transform: `scale(${zoom / 100})`, transformOrigin: `${focalX}% ${focalY}%` }" />
      <div v-if="imageUrl" class="absolute w-4 h-4 pointer-events-none" :style="{ left: `${focalX}%`, top: `${focalY}%`, transform: 'translate(-50%, -50%)' }">
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
          <circle cx="8" cy="8" r="6.5" fill="rgba(0,0,0,0.25)" stroke="white" stroke-width="1.5"/>
          <line x1="8" y1="3" x2="8" y2="13" stroke="white" stroke-width="1.5"/>
          <line x1="3" y1="8" x2="13" y2="8" stroke="white" stroke-width="1.5"/>
        </svg>
      </div>
    </div>

    <div class="flex items-center gap-1.5 mt-1.5">
      <span class="text-xs text-gray-400 shrink-0">Zoom</span>
      <button type="button"
        class="w-6 h-6 rounded border border-gray-200 flex items-center justify-center text-gray-600 hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors text-base leading-none cursor-pointer shrink-0"
        :disabled="!imageUrl || zoom <= ZOOM_MIN"
        @click="setZoom(zoom - ZOOM_STEP)">&minus;</button>
      <input type="range" :min="ZOOM_MIN" :max="ZOOM_MAX" :step="ZOOM_STEP" :value="zoom"
        class="flex-1"
        :disabled="!imageUrl"
        @input="setZoom(Number(($event.target as HTMLInputElement).value))" />
      <button type="button"
        class="w-6 h-6 rounded border border-gray-200 flex items-center justify-center text-gray-600 hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors text-base leading-none cursor-pointer shrink-0"
        :disabled="!imageUrl || zoom >= ZOOM_MAX"
        @click="setZoom(zoom + ZOOM_STEP)">+</button>
      <span class="text-xs text-gray-500 font-semibold w-10 text-right shrink-0">{{ zoom }}%</span>
    </div>
  </div>
</template>
