import axios from 'axios'

export const api = axios.create({
  baseURL: '/api',
  timeout: 8000,
})

api.interceptors.response.use(
  (res) => res,
  (err) => Promise.reject(err),
)

// Mock helper: simula latência de rede para os services mockados
export function mockDelay<T>(data: T, ms = 250): Promise<T> {
  return new Promise((resolve) => setTimeout(() => resolve(data), ms))
}
