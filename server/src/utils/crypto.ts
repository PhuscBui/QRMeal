import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'crypto'
import { envConfig } from '~/config'

const SCRYPT_KEYLEN = 64
const SCRYPT_PREFIX = 'scrypt$'

export function sha256(content: string) {
  return createHash('sha256').update(content).digest('hex')
}

export function hashPassword(password: string) {
  const salt = randomBytes(16).toString('hex')
  const derivedKey = scryptSync(password, salt, SCRYPT_KEYLEN).toString('hex')
  return `${SCRYPT_PREFIX}${salt}$${derivedKey}`
}

export function verifyPassword(password: string, storedHash: string): { isValid: boolean; needsRehash: boolean } {
  if (!storedHash || typeof storedHash !== 'string') {
    return { isValid: false, needsRehash: false }
  }

  if (storedHash.startsWith(SCRYPT_PREFIX)) {
    const parts = storedHash.split('$')
    if (parts.length !== 3) {
      return { isValid: false, needsRehash: false }
    }
    const [, salt, keyHex] = parts
    try {
      const derivedKey = scryptSync(password, salt, SCRYPT_KEYLEN)
      const storedKey = Buffer.from(keyHex, 'hex')
      if (derivedKey.length !== storedKey.length) {
        return { isValid: false, needsRehash: false }
      }
      return { isValid: timingSafeEqual(derivedKey, storedKey), needsRehash: false }
    } catch {
      return { isValid: false, needsRehash: false }
    }
  }

  // Legacy SHA-256 fallback so existing accounts continue working and auto-rehash on login
  const legacyHash = sha256(password + envConfig.passwordSecret)
  const legacyBuf = Buffer.from(legacyHash, 'utf8')
  const storedBuf = Buffer.from(storedHash, 'utf8')
  if (legacyBuf.length !== storedBuf.length) {
    return { isValid: false, needsRehash: false }
  }
  const isValid = timingSafeEqual(legacyBuf, storedBuf)
  return { isValid, needsRehash: isValid }
}
