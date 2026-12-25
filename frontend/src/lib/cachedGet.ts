import { api, NetworkError } from './api'
import { readCache, writeCache } from './db'

/** The server's copy, kept on the device; with no connection, the copy kept last time. */
export async function cachedGet<T>(shopId: string, key: string, path: string): Promise<T> {
  const cacheKey = `${shopId}:${key}`
  try {
    const data = await api<T>(path)
    await writeCache(cacheKey, data)
    return data
  } catch (error) {
    if (error instanceof NetworkError) {
      const cached = await readCache<T>(cacheKey)
      if (cached !== undefined) return cached
    }
    throw error
  }
}
