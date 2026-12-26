import { NextFunction, Request, Response } from 'express'
import HTTP_STATUS from '~/constants/httpStatus'

interface RateLimiterOptions {
  windowMs: number
  max: number
  message?: string
  keyPrefix?: string
}

interface RateLimitEntry {
  timestamps: number[]
}

const MAX_STORE_SIZE = 10000

export function createRateLimiter({
  windowMs,
  max,
  message = 'Too many requests, please try again later.',
  keyPrefix = 'rl'
}: RateLimiterOptions) {
  const store = new Map<string, RateLimitEntry>()

  // Periodically prune expired entries to prevent unbounded memory growth
  const cleanupTimer = setInterval(() => {
    const cutoff = Date.now() - windowMs
    for (const [key, entry] of store.entries()) {
      const fresh = entry.timestamps.filter((t) => t > cutoff)
      if (fresh.length === 0) {
        store.delete(key)
      } else {
        entry.timestamps = fresh
      }
    }
  }, Math.max(windowMs, 60_000))
  cleanupTimer.unref?.()

  return (req: Request, res: Response, next: NextFunction) => {
    const now = Date.now()
    const cutoff = now - windowMs
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown'
    const key = `${keyPrefix}:${clientIp}`

    // Safety cap on map size
    if (!store.has(key) && store.size >= MAX_STORE_SIZE) {
      const oldestKey = store.keys().next().value
      if (oldestKey) {
        store.delete(oldestKey)
      }
    }

    const entry = store.get(key) || { timestamps: [] }
    entry.timestamps = entry.timestamps.filter((t) => t > cutoff)

    if (entry.timestamps.length >= max) {
      const retryAfterSeconds = Math.max(1, Math.ceil((entry.timestamps[0] + windowMs - now) / 1000))
      res.setHeader('Retry-After', String(retryAfterSeconds))
      res.status(HTTP_STATUS.TOO_MANY_REQUESTS).json({
        message
      })
      return
    }

    entry.timestamps.push(now)
    store.set(key, entry)
    next()
  }
}

export const authRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 20,
  keyPrefix: 'auth',
  message: 'Too many authentication attempts, please try again later.'
})

export const aiRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 30,
  keyPrefix: 'ai',
  message: 'Too many AI or search requests, please try again later.'
})

export const webhookRateLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 120,
  keyPrefix: 'webhook',
  message: 'Too many webhook requests.'
})
