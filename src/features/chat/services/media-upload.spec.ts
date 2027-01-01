import { beforeEach, describe, expect, it, vi } from 'vitest'

const { postMock } = vi.hoisted(() => ({
  postMock: vi.fn(),
}))

vi.mock('@/services/api', () => ({
  api: {
    post: postMock,
  },
}))

import {
  IMAGE_MAX_BYTES,
  VIDEO_MAX_BYTES,
  uploadChatMedia,
  uploadImage,
  validateMediaFile,
} from './media-upload'

function makeFile(name: string, type: string, size: number): File {
  return {
    name,
    type,
    size,
  } as unknown as File
}

describe('media-upload', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('valida tipos e limites de imagem e vídeo no cliente', () => {
    expect(validateMediaFile(makeFile('foto.png', 'image/png', 1024))).toBe('IMAGE')
    expect(validateMediaFile(makeFile('video.mp4', 'video/mp4', 2048))).toBe('VIDEO')

    expect(() => validateMediaFile(makeFile('doc.pdf', 'application/pdf', 100))).toThrow(
      /Formato não suportado/,
    )
    expect(() =>
      validateMediaFile(makeFile('grande.png', 'image/png', IMAGE_MAX_BYTES + 1)),
    ).toThrow(/Imagem muito grande/)
    expect(() =>
      validateMediaFile(makeFile('grande.mp4', 'video/mp4', VIDEO_MAX_BYTES + 1)),
    ).toThrow(/Vídeo muito grande/)
  })

  it('faz upload de imagem para /media/image e retorna anexo estruturado', async () => {
    postMock.mockResolvedValueOnce({
      data: {
        success: true,
        status: 201,
        message: 'Imagem enviada',
        body: {
          url: '/media/image/11111111-2222-3333-4444-555555555555.png',
          mimeType: 'image/png',
          size: 512,
        },
      },
    })

    const file = makeFile('foto.png', 'image/png', 512)
    const result = await uploadImage(file)

    expect(postMock).toHaveBeenCalledWith(
      '/media/image',
      file,
      expect.objectContaining({
        headers: { 'Content-Type': 'image/png' },
      }),
    )
    expect(result).toEqual({
      type: 'IMAGE',
      url: '/media/image/11111111-2222-3333-4444-555555555555.png',
      mimeType: 'image/png',
      size: 512,
      width: null,
      height: null,
    })
  })

  it('roteia vídeo para /media/video via uploadChatMedia', async () => {
    postMock.mockResolvedValueOnce({
      data: {
        success: true,
        status: 201,
        message: 'Vídeo enviado',
        body: {
          url: '/media/video/aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee.mp4',
          mimeType: 'video/mp4',
          size: 4096,
        },
      },
    })

    const file = makeFile('clip.mp4', 'video/mp4', 4096)
    const result = await uploadChatMedia(file)

    expect(postMock).toHaveBeenCalledWith(
      '/media/video',
      file,
      expect.objectContaining({
        headers: { 'Content-Type': 'video/mp4' },
      }),
    )
    expect(result.type).toBe('VIDEO')
    expect(result.url).toBe('/media/video/aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee.mp4')
  })
})
