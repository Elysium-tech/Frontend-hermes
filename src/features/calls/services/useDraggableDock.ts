import { computed, onBeforeUnmount, onMounted, ref, watch, type CSSProperties, type Ref } from 'vue'
import { prefersReducedMotion } from '@/shared/motion/tokens'

export interface DockOffset {
  x: number
  y: number
}

export interface DraggableDockOptions {
  elRef: Ref<HTMLElement | null>
  enabled: Ref<boolean>
  margin?: number
  dragThreshold?: number
  storageKey?: string
}

const DEFAULT_STORAGE_KEY = 'hermes:call:dock-pos'
const INTERACTIVE_SELECTOR = 'button, a, input, select, textarea, [data-no-drag]'

export function loadDockPosition(storageKey = DEFAULT_STORAGE_KEY): DockOffset {
  if (typeof localStorage === 'undefined') return { x: 0, y: 0 }
  try {
    const raw = localStorage.getItem(storageKey)
    if (!raw) return { x: 0, y: 0 }
    const parsed = JSON.parse(raw) as Partial<DockOffset> | null
    if (
      parsed &&
      typeof parsed.x === 'number' &&
      Number.isFinite(parsed.x) &&
      typeof parsed.y === 'number' &&
      Number.isFinite(parsed.y)
    ) {
      return { x: parsed.x, y: parsed.y }
    }
  } catch {
  }
  return { x: 0, y: 0 }
}

export function clampDockOffset(
  candidate: DockOffset,
  baseRect: { left: number; top: number; width: number; height: number },
  viewport: { width: number; height: number },
  margin = 16,
): DockOffset {
  const minX = margin - baseRect.left
  const maxX = viewport.width - margin - (baseRect.left + baseRect.width)
  const minY = margin - baseRect.top
  const maxY = viewport.height - margin - (baseRect.top + baseRect.height)

  const x = minX > maxX ? 0 : Math.min(maxX, Math.max(minX, candidate.x))
  const y = minY > maxY ? 0 : Math.min(maxY, Math.max(minY, candidate.y))

  return { x: Math.round(x), y: Math.round(y) }
}

export function useDraggableDock(options: DraggableDockOptions) {
  const margin = options.margin ?? 16
  const dragThreshold = options.dragThreshold ?? 5
  const storageKey = options.storageKey ?? DEFAULT_STORAGE_KEY

  const offset = ref<DockOffset>(loadDockPosition(storageKey))
  const isDragging = ref(false)

  let activePointerId: number | null = null
  let activeHandleEl: HTMLElement | null = null
  let startPointer = { x: 0, y: 0 }
  let startOffset: DockOffset = { x: 0, y: 0 }
  let resizeObserver: ResizeObserver | null = null

  function savePosition(pos: DockOffset) {
    if (typeof localStorage === 'undefined') return
    try {
      localStorage.setItem(storageKey, JSON.stringify(pos))
    } catch {
    }
  }

  function measureBaseRect() {
    const el = options.elRef.value
    if (!el) return null
    const rect = el.getBoundingClientRect()
    if (rect.width <= 0 || rect.height <= 0) return null
    return {
      left: rect.left - offset.value.x,
      top: rect.top - offset.value.y,
      width: rect.width,
      height: rect.height,
    }
  }

  function clampToViewport(persist = false) {
    if (!options.enabled.value || typeof window === 'undefined') return
    const baseRect = measureBaseRect()
    if (!baseRect) return
    const clamped = clampDockOffset(
      offset.value,
      baseRect,
      { width: window.innerWidth, height: window.innerHeight },
      margin,
    )
    if (clamped.x !== offset.value.x || clamped.y !== offset.value.y) {
      offset.value = clamped
      if (persist) savePosition(clamped)
    }
  }

  function detachWindowListeners() {
    if (typeof window === 'undefined') return
    window.removeEventListener('pointermove', onPointerMove)
    window.removeEventListener('pointerup', onPointerEnd)
    window.removeEventListener('pointercancel', onPointerEnd)
  }

  function onPointerMove(event: PointerEvent) {
    if (activePointerId === null || event.pointerId !== activePointerId) return
    const dx = event.clientX - startPointer.x
    const dy = event.clientY - startPointer.y

    if (!isDragging.value) {
      if (Math.hypot(dx, dy) < dragThreshold) return
      isDragging.value = true
    }

    const baseRect = measureBaseRect()
    const rawTarget = { x: startOffset.x + dx, y: startOffset.y + dy }
    if (!baseRect || typeof window === 'undefined') {
      offset.value = rawTarget
      return
    }
    offset.value = clampDockOffset(
      rawTarget,
      baseRect,
      { width: window.innerWidth, height: window.innerHeight },
      margin,
    )
  }

  function onPointerEnd(event: PointerEvent) {
    if (activePointerId === null || event.pointerId !== activePointerId) return
    if (activeHandleEl?.hasPointerCapture?.(event.pointerId)) {
      activeHandleEl.releasePointerCapture(event.pointerId)
    }
    detachWindowListeners()
    const wasDragging = isDragging.value
    activePointerId = null
    activeHandleEl = null
    isDragging.value = false
    if (wasDragging) {
      clampToViewport(false)
      savePosition(offset.value)
    }
  }

  function onHandlePointerDown(event: PointerEvent) {
    if (!options.enabled.value) return
    if (event.pointerType === 'mouse' && event.button !== 0) return
    const target = event.target as HTMLElement | null
    if (target?.closest(INTERACTIVE_SELECTOR)) return

    activePointerId = event.pointerId
    activeHandleEl = event.currentTarget as HTMLElement | null
    startPointer = { x: event.clientX, y: event.clientY }
    startOffset = { ...offset.value }

    try {
      activeHandleEl?.setPointerCapture?.(event.pointerId)
    } catch {
    }

    if (typeof window !== 'undefined') {
      window.addEventListener('pointermove', onPointerMove)
      window.addEventListener('pointerup', onPointerEnd)
      window.addEventListener('pointercancel', onPointerEnd)
    }
  }

  function onWindowResize() {
    clampToViewport(true)
  }

  watch(
    () => options.elRef.value,
    (el) => {
      resizeObserver?.disconnect()
      resizeObserver = null
      if (!el || typeof ResizeObserver === 'undefined') return
      resizeObserver = new ResizeObserver(() => {
        clampToViewport(false)
      })
      resizeObserver.observe(el)
      clampToViewport(false)
    },
    { immediate: true },
  )

  watch(
    () => options.enabled.value,
    (enabled) => {
      if (enabled) {
        clampToViewport(false)
      } else {
        detachWindowListeners()
        activePointerId = null
        activeHandleEl = null
        isDragging.value = false
      }
    },
  )

  onMounted(() => {
    if (typeof window !== 'undefined') {
      window.addEventListener('resize', onWindowResize)
      window.addEventListener('orientationchange', onWindowResize)
    }
    clampToViewport(false)
  })

  onBeforeUnmount(() => {
    detachWindowListeners()
    resizeObserver?.disconnect()
    resizeObserver = null
    if (typeof window !== 'undefined') {
      window.removeEventListener('resize', onWindowResize)
      window.removeEventListener('orientationchange', onWindowResize)
    }
  })

  const dockStyle = computed<CSSProperties>(() => {
    if (!options.enabled.value) return {}
    const transition =
      isDragging.value || prefersReducedMotion()
        ? 'none'
        : 'transform 160ms cubic-bezier(0.23, 1, 0.32, 1)'
    return {
      transform: `translate3d(${offset.value.x}px, ${offset.value.y}px, 0)`,
      transition,
    }
  })

  return {
    offset,
    isDragging,
    dockStyle,
    onHandlePointerDown,
    clampToViewport,
  }
}
