import { afterEach, describe, expect, it, vi } from 'vitest'
import { useCallPip } from '@/features/calls/services/useCallPip'

function createFakeDocument() {
  const listeners = new Map<string, Array<() => void>>()
  const headChildren: Array<Record<string, unknown>> = []
  const bodyChildren: Array<Record<string, unknown>> = []

  const makeEl = (tag: string) => ({
    tagName: tag.toUpperCase(),
    id: '',
    className: '',
    rel: '',
    href: '',
    textContent: '',
    style: {} as Record<string, string>,
  })

  return {
    documentElement: { className: 'dark' },
    styleSheets: [{ cssRules: [{ cssText: 'body { color: #fff; }' }] }],
    head: {
      appendChild: (node: Record<string, unknown>) => headChildren.push(node),
      children: headChildren,
    },
    body: {
      style: {} as Record<string, string>,
      appendChild: (node: Record<string, unknown>) => bodyChildren.push(node),
      children: bodyChildren,
    },
    pictureInPictureEnabled: true,
    pictureInPictureElement: null as unknown,
    exitPictureInPicture: vi.fn().mockResolvedValue(undefined),
    createElement: vi.fn(makeEl),
    addEventListener: (event: string, cb: () => void) => {
      listeners.set(event, [...(listeners.get(event) ?? []), cb])
    },
    listeners,
  }
}

describe('useCallPip', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('usa Document Picture-in-Picture quando disponível e fecha no pagehide', async () => {
    const mainDoc = createFakeDocument()
    const pipDoc = createFakeDocument()
    const winListeners = new Map<string, () => void>()
    const fakePipWindow = {
      document: pipDoc,
      close: vi.fn(),
      addEventListener: vi.fn((event: string, cb: () => void) => {
        winListeners.set(event, cb)
      }),
    }

    vi.stubGlobal('document', mainDoc)
    vi.stubGlobal('getComputedStyle', () => ({ fontFamily: 'sans-serif' }))
    vi.stubGlobal('window', {
      documentPictureInPicture: {
        requestWindow: vi.fn().mockResolvedValue(fakePipWindow),
      },
    })

    const pip = useCallPip()
    expect(pip.canUsePip.value).toBe(true)
    expect(pip.supportsDocumentPip.value).toBe(true)

    const opened = await pip.togglePip()
    expect(opened).toBe(true)
    expect(pip.isPipOpen.value).toBe(true)
    expect(pip.pipContainer.value).not.toBeNull()
    expect(pipDoc.head.children.length).toBe(1)

    winListeners.get('pagehide')?.()
    expect(pip.isPipOpen.value).toBe(false)
    expect(pip.pipContainer.value).toBeNull()
  })

  it('faz fallback para Video Picture-in-Picture quando Document PiP não existe', async () => {
    const mainDoc = createFakeDocument()
    const videoListeners = new Map<string, () => void>()
    const fakeVideo = {
      requestPictureInPicture: vi.fn().mockResolvedValue({}),
      addEventListener: vi.fn((event: string, cb: () => void) => {
        videoListeners.set(event, cb)
      }),
    } as unknown as HTMLVideoElement

    vi.stubGlobal('document', mainDoc)
    vi.stubGlobal('getComputedStyle', () => ({ fontFamily: 'sans-serif' }))
    vi.stubGlobal('window', {})

    const pip = useCallPip()
    expect(pip.canUsePip.value).toBe(true)
    expect(pip.supportsDocumentPip.value).toBe(false)

    const opened = await pip.togglePip(fakeVideo)
    expect(opened).toBe(true)
    expect(pip.isPipOpen.value).toBe(true)
    expect(fakeVideo.requestPictureInPicture).toHaveBeenCalledTimes(1)

    videoListeners.get('leavepictureinpicture')?.()
    expect(pip.isPipOpen.value).toBe(false)
  })

  it('abre janela flutuante hermes-pip quando rodando no Electron desktop', async () => {
    const mainDoc = createFakeDocument()
    const pipDoc = createFakeDocument()
    const winListeners = new Map<string, () => void>()
    const fakePipWindow = {
      document: pipDoc,
      close: vi.fn(),
      addEventListener: vi.fn((event: string, cb: () => void) => {
        winListeners.set(event, cb)
      }),
    }
    const openSpy = vi.fn().mockReturnValue(fakePipWindow)

    vi.stubGlobal('document', mainDoc)
    vi.stubGlobal('getComputedStyle', () => ({ fontFamily: 'sans-serif' }))
    vi.stubGlobal('window', {
      hermesDesktop: { isElectron: true },
      open: openSpy,
    })

    const pip = useCallPip()
    expect(pip.canUsePip.value).toBe(true)

    const opened = await pip.togglePip()
    expect(opened).toBe(true)
    expect(openSpy).toHaveBeenCalledWith('', 'hermes-pip', 'width=420,height=260')
    expect(pip.isPipOpen.value).toBe(true)
    expect(pip.pipContainer.value).not.toBeNull()

    winListeners.get('beforeunload')?.()
    expect(pip.isPipOpen.value).toBe(false)
    expect(pip.pipContainer.value).toBeNull()
  })
})
