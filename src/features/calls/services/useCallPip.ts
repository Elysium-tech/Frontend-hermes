import { computed, onBeforeUnmount, ref, shallowRef } from 'vue'

interface DocumentPictureInPictureApi {
  requestWindow(options?: { width?: number; height?: number }): Promise<Window>
  readonly window: Window | null
}

function getDocumentPip(): DocumentPictureInPictureApi | undefined {
  if (typeof window === 'undefined') return undefined
  return (window as Window & { documentPictureInPicture?: DocumentPictureInPictureApi })
    .documentPictureInPicture
}

function isElectronDesktop(): boolean {
  if (typeof window === 'undefined') return false
  return Boolean((window as Window & { hermesDesktop?: { isElectron?: boolean } }).hermesDesktop?.isElectron)
}

function copyStylesToWindow(targetDoc: Document) {
  targetDoc.documentElement.className = document.documentElement.className
  targetDoc.body.style.margin = '0'
  targetDoc.body.style.height = '100vh'
  targetDoc.body.style.overflow = 'hidden'
  targetDoc.body.style.backgroundColor = '#0a0a0a'
  targetDoc.body.style.color = '#ffffff'
  targetDoc.body.style.fontFamily = getComputedStyle(document.body).fontFamily

  if (typeof document.head?.querySelectorAll === 'function') {
    for (const node of Array.from(document.head.querySelectorAll('style, link[rel="stylesheet"]'))) {
      targetDoc.head.appendChild(node.cloneNode(true))
    }
  }

  for (const sheet of Array.from(document.styleSheets)) {
    try {
      const cssText = Array.from(sheet.cssRules)
        .map((rule) => rule.cssText)
        .join('\n')
      if (!cssText) continue
      const style = targetDoc.createElement('style')
      style.textContent = cssText
      targetDoc.head.appendChild(style)
    } catch {
      if (sheet.href) {
        const link = targetDoc.createElement('link')
        link.rel = 'stylesheet'
        link.href = sheet.href
        targetDoc.head.appendChild(link)
      }
    }
  }
}

export function useCallPip() {
  const isPipOpen = ref(false)
  const pipContainer = shallowRef<HTMLElement | null>(null)
  let pipWindow: Window | null = null
  let activeVideoEl: HTMLVideoElement | null = null

  const supportsDocumentPip = computed(() => Boolean(getDocumentPip()))
  const supportsVideoPip = computed(
    () => typeof document !== 'undefined' && Boolean(document.pictureInPictureEnabled),
  )
  const canUsePip = computed(
    () => supportsDocumentPip.value || isElectronDesktop() || supportsVideoPip.value,
  )

  function clearPipState() {
    pipWindow = null
    pipContainer.value = null
    activeVideoEl = null
    isPipOpen.value = false
  }

  function mountPipWindow(win: Window) {
    pipWindow = win
    copyStylesToWindow(win.document)
    const root = win.document.createElement('div')
    root.id = 'hermes-pip-root'
    root.className = 'dark flex h-full w-full flex-col'
    root.style.height = '100%'
    root.style.width = '100%'
    root.style.display = 'flex'
    root.style.flexDirection = 'column'
    win.document.body.appendChild(root)
    pipContainer.value = root
    isPipOpen.value = true
    win.addEventListener('pagehide', clearPipState, { once: true })
    win.addEventListener('beforeunload', clearPipState, { once: true })
  }

  function closePip() {
    if (pipWindow) {
      const win = pipWindow
      pipWindow = null
      try {
        win.close()
      } catch {
        // Janela já fechada.
      }
    }
    if (typeof document !== 'undefined' && document.pictureInPictureElement) {
      void document.exitPictureInPicture().catch(() => undefined)
    }
    clearPipState()
  }

  async function togglePip(fallbackVideo?: HTMLVideoElement | null): Promise<boolean> {
    if (isPipOpen.value) {
      closePip()
      return false
    }

    if (isElectronDesktop()) {
      try {
        const win = window.open('', 'hermes-pip', 'width=420,height=260')
        if (win) {
          mountPipWindow(win)
          return true
        }
      } catch {
        // Fallback caso window.open falhe.
      }
    }

    const docPip = getDocumentPip()
    if (docPip) {
      try {
        const win = await docPip.requestWindow({ width: 420, height: 260 })
        mountPipWindow(win)
        return true
      } catch {
        // Fallback para Video PiP caso Document PiP seja bloqueado.
      }
    }

    if (supportsVideoPip.value && fallbackVideo) {
      try {
        await fallbackVideo.requestPictureInPicture()
        activeVideoEl = fallbackVideo
        isPipOpen.value = true
        activeVideoEl.addEventListener('leavepictureinpicture', clearPipState, { once: true })
        return true
      } catch {
        clearPipState()
      }
    }

    return false
  }

  onBeforeUnmount(closePip)

  return {
    canUsePip,
    supportsDocumentPip,
    isPipOpen,
    pipContainer,
    togglePip,
    closePip,
  }
}
