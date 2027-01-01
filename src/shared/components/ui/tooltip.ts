import type { Directive, DirectiveBinding } from 'vue'
import { MOTION } from '../../motion/tokens'

export type TooltipOptions =
  | string
  | {
      content: string
      side?: 'top' | 'bottom'
      delay?: number
    }

interface TooltipState {
  text: string
  side: 'top' | 'bottom'
  delay: number
  tip: HTMLDivElement | null
  showTimer: ReturnType<typeof setTimeout> | null
  hideTimer: ReturnType<typeof setTimeout> | null
  cleanup: (() => void) | null
}

const states = new WeakMap<HTMLElement, TooltipState>()
let tooltipId = 0

function normalize(value: TooltipOptions | null | undefined): {
  text: string
  side: 'top' | 'bottom'
  delay: number
} {
  if (typeof value === 'string') return { text: value, side: 'top', delay: 180 }
  return {
    text: value?.content ?? '',
    side: value?.side ?? 'top',
    delay: value?.delay ?? 180,
  }
}

function clearTimers(state: TooltipState) {
  if (state.showTimer) {
    clearTimeout(state.showTimer)
    state.showTimer = null
  }
  if (state.hideTimer) {
    clearTimeout(state.hideTimer)
    state.hideTimer = null
  }
}

function removeGlobalListeners(state: TooltipState) {
  state.cleanup?.()
  state.cleanup = null
}

function positionTip(el: HTMLElement, state: TooltipState) {
  const tip = state.tip
  if (!tip) return
  const rect = el.getBoundingClientRect()
  const tipRect = tip.getBoundingClientRect()
  const margin = 8
  let side = state.side
  if (side === 'top' && rect.top - tipRect.height - margin < margin) side = 'bottom'
  else if (side === 'bottom' && rect.bottom + tipRect.height + margin > window.innerHeight - margin) {
    side = 'top'
  }
  const rawLeft = rect.left + rect.width / 2 - tipRect.width / 2
  const left = Math.min(
    Math.max(margin, rawLeft),
    Math.max(margin, window.innerWidth - tipRect.width - margin),
  )
  const top =
    side === 'top'
      ? Math.max(margin, rect.top - tipRect.height - margin)
      : Math.min(window.innerHeight - tipRect.height - margin, rect.bottom + margin)
  tip.style.left = `${Math.round(left)}px`
  tip.style.top = `${Math.round(top)}px`
}

function hideTip(state: TooltipState) {
  clearTimers(state)
  removeGlobalListeners(state)
  if (state.tip) {
    state.tip.style.opacity = '0'
    const tip = state.tip
    window.setTimeout(() => {
      if (tip.style.opacity === '0') tip.style.display = 'none'
    }, MOTION.durationFast)
  }
}

function showTip(el: HTMLElement, state: TooltipState) {
  if (!state.text || !el.isConnected) return
  removeGlobalListeners(state)
  if (!state.tip) {
    tooltipId += 1
    const tip = document.createElement('div')
    tip.id = `hermes-tooltip-${tooltipId}`
    tip.setAttribute('role', 'tooltip')
    tip.className =
      'pointer-events-none fixed z-[120] max-w-64 rounded-md border border-border bg-popover px-2 py-1 text-[11px] leading-snug font-medium text-popover-foreground shadow-lg'
    tip.style.opacity = '0'
    tip.style.transition =
      'opacity var(--motion-duration-fast) var(--motion-ease-out)'
    document.body.appendChild(tip)
    state.tip = tip
  }
  const tip = state.tip
  const isDark =
    Boolean(el.closest('.dark')) || document.documentElement.classList.contains('dark')
  tip.classList.toggle('dark', isDark)
  tip.textContent = state.text
  tip.style.display = 'block'
  tip.style.left = '0px'
  tip.style.top = '0px'
  positionTip(el, state)
  requestAnimationFrame(() => {
    tip.style.opacity = '1'
  })

  const onViewportChange = () => positionTip(el, state)
  const onKeydown = (event: KeyboardEvent) => {
    if (event.key === 'Escape') hideTip(state)
  }
  window.addEventListener('scroll', onViewportChange, true)
  window.addEventListener('resize', onViewportChange)
  window.addEventListener('keydown', onKeydown)
  state.cleanup = () => {
    window.removeEventListener('scroll', onViewportChange, true)
    window.removeEventListener('resize', onViewportChange)
    window.removeEventListener('keydown', onKeydown)
  }
}

function scheduleShow(el: HTMLElement, state: TooltipState, immediate = false) {
  clearTimers(state)
  if (state.tip) removeGlobalListeners(state)
  state.showTimer = setTimeout(
    () => {
      state.showTimer = null
      showTip(el, state)
    },
    immediate ? 0 : state.delay,
  )
}

function scheduleHide(state: TooltipState) {
  clearTimers(state)
  state.hideTimer = setTimeout(() => {
    state.hideTimer = null
    hideTip(state)
  }, 60)
}

function bindEvents(el: HTMLElement, state: TooltipState) {
  const onEnter = () => scheduleShow(el, state)
  const onLeave = () => scheduleHide(state)
  const onFocus = () => scheduleShow(el, state, true)
  const onBlur = () => scheduleHide(state)
  const onDown = () => hideTip(state)

  el.addEventListener('mouseenter', onEnter)
  el.addEventListener('mouseleave', onLeave)
  el.addEventListener('focusin', onFocus)
  el.addEventListener('focusout', onBlur)
  el.addEventListener('pointerdown', onDown)

  return () => {
    el.removeEventListener('mouseenter', onEnter)
    el.removeEventListener('mouseleave', onLeave)
    el.removeEventListener('focusin', onFocus)
    el.removeEventListener('focusout', onBlur)
    el.removeEventListener('pointerdown', onDown)
  }
}

export const vTooltip: Directive<HTMLElement, TooltipOptions> = {
  mounted(el, binding: DirectiveBinding<TooltipOptions>) {
    el.removeAttribute('title')
    const normalized = normalize(binding.value)
    const state: TooltipState = {
      ...normalized,
      tip: null,
      showTimer: null,
      hideTimer: null,
      cleanup: null,
    }
    const unbindEvents = bindEvents(el, state)
    states.set(el, state)
    ;(el as HTMLElement & { __hermesTooltipCleanup?: () => void }).__hermesTooltipCleanup =
      () => {
        clearTimers(state)
        unbindEvents()
        removeGlobalListeners(state)
        state.tip?.remove()
        state.tip = null
      }
  },
  updated(el, binding: DirectiveBinding<TooltipOptions>) {
    const state = states.get(el)
    if (!state) return
    el.removeAttribute('title')
    const normalized = normalize(binding.value)
    state.text = normalized.text
    state.side = normalized.side
    state.delay = normalized.delay
    if (!state.text) hideTip(state)
    else if (state.tip && state.tip.style.display !== 'none') {
      state.tip.textContent = state.text
      positionTip(el, state)
    }
  },
  beforeUnmount(el) {
    const extended = el as HTMLElement & { __hermesTooltipCleanup?: () => void }
    extended.__hermesTooltipCleanup?.()
    delete extended.__hermesTooltipCleanup
    states.delete(el)
  },
}
