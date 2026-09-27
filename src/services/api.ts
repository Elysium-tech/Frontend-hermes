import axios, { AxiosError, type AxiosResponse } from 'axios'
import { networkError } from '@/shared/types/api'

export const TOKEN_STORAGE_KEY = 'hermes:token'

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL ?? '/api',
  timeout: 8000,
})

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_STORAGE_KEY)
  if (token) {
    config.headers = config.headers ?? {}
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

api.interceptors.response.use(
  (res) => {
    if (res.status === 401) {
      localStorage.removeItem(TOKEN_STORAGE_KEY)
    }
    return res
  },
  (err: AxiosError) => {
    if (err.response) {
      if (err.response.status === 401) {
        localStorage.removeItem(TOKEN_STORAGE_KEY)
      }
      return err.response
    }
    const synthetic: AxiosResponse = {
      data: networkError(),
      status: 0,
      statusText: 'Network Error',
      headers: {},
      config: err.config ?? {},
    } as AxiosResponse
    return synthetic
  },
)

export function mockDelay<T>(data: T, ms = 250): Promise<T> {
  return new Promise((resolve) => setTimeout(() => resolve(data), ms))
}
