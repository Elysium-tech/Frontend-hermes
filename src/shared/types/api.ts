export interface ApiResponseSuccess<T> {
  success: true
  status: number
  message: string
  body: T
}

export interface ApiErrorPayload {
  code: string
  details?: unknown
}

export interface ApiResponseError<E = ApiErrorPayload> {
  success: false
  status: number
  message: string
  error: E
}

export type ApiResponse<T, E = ApiErrorPayload> = ApiResponseSuccess<T> | ApiResponseError<E>

export const NETWORK_ERROR_MESSAGE = 'Sem conexão com o servidor. Tente novamente.'

export function networkError(): ApiResponseError {
  return {
    success: false,
    status: 0,
    message: NETWORK_ERROR_MESSAGE,
    error: { code: 'NETWORK_ERROR' },
  }
}
