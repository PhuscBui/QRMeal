import { Role } from '@/constants/type'
import { TokenPayload } from '@/types/jwt.types'
import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import createMiddleware from 'next-intl/middleware'
import { routing } from './i18n/routing'

const decodeToken = (token: string): TokenPayload | null => {
  try {
    const parts = token.split('.')
    if (parts.length !== 3) return null
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/')
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=')
    const payload = JSON.parse(atob(padded))
    if (!payload || typeof payload !== 'object') return null
    return payload as TokenPayload
  } catch {
    return null
  }
}

const managePaths = ['/manage']
const guestPaths = ['/guest']
const customerPaths = ['/customer']
const ownerPaths = ['/manage/accounts', '/manage/dashboard', '/manage/shifts', '/manage/attendance-management']
const privatePaths = [...managePaths, ...guestPaths, ...customerPaths]
const unAuthPaths = ['/login', '/customer/login', '/customer/register']

// Tạo i18n middleware
const intlMiddleware = createMiddleware(routing)

// This function can be marked `async` if using `await` inside
export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl

  // Bỏ qua các route API và static files
  if (
    pathname.startsWith('/api') ||
    pathname.startsWith('/_next') ||
    pathname.startsWith('/static') ||
    pathname.includes('/favicon.ico') ||
    pathname.includes('.')
  ) {
    return NextResponse.next()
  }

  // Extract locale prefix cleanly to preserve it on redirects
  const localeMatch = pathname.match(/^\/(vi|en)(?=\/|$)/)
  const localePrefix = localeMatch ? localeMatch[0] : ''
  const buildLocalizedUrl = (targetPath: string) => new URL(`${localePrefix}${targetPath}`, request.url)

  // Xóa locale prefix để check paths
  const pathnameWithoutLocale = pathname.replace(/^\/(vi|en)(?=\/|$)/, '') || '/'
  const isCustomerAuthPath =
    pathnameWithoutLocale === '/customer/login' || pathnameWithoutLocale === '/customer/register'
  const isPrivatePath = privatePaths.some((path) => pathnameWithoutLocale.startsWith(path)) && !isCustomerAuthPath

  const accessToken = request.cookies.get('access_token')?.value
  const refreshToken = request.cookies.get('refresh_token')?.value

  const decodedRefresh = refreshToken ? decodeToken(refreshToken) : null
  const isRefreshTokenValid = Boolean(
    decodedRefresh?.role && (!decodedRefresh.exp || decodedRefresh.exp * 1000 > Date.now())
  )

  // If refresh_token cookie exists but is malformed/expired, clear stale cookies
  if (refreshToken && !isRefreshTokenValid) {
    if (isPrivatePath) {
      const loginTarget = pathnameWithoutLocale.startsWith('/customer') ? '/customer/login' : '/login'
      const url = buildLocalizedUrl(loginTarget)
      url.searchParams.set('clearTokens', 'true')
      const response = NextResponse.redirect(url)
      response.cookies.delete('access_token')
      response.cookies.delete('refresh_token')
      return response
    }
    const response = intlMiddleware(request)
    response.cookies.delete('access_token')
    response.cookies.delete('refresh_token')
    return response
  }

  // 1. Chưa đăng nhập thì không cho vào private paths
  if (isPrivatePath && !isRefreshTokenValid) {
    const loginTarget = pathnameWithoutLocale.startsWith('/customer') ? '/customer/login' : '/login'
    const url = buildLocalizedUrl(loginTarget)
    url.searchParams.set('clearTokens', 'true')
    return NextResponse.redirect(url)
  }

  // 2. Trường hợp đã đăng nhập
  if (isRefreshTokenValid && decodedRefresh) {
    // 2.1 Nếu cố tình vào trang login sẽ redirect về trang chủ
    if (unAuthPaths.some((path) => pathnameWithoutLocale.startsWith(path))) {
      return NextResponse.redirect(buildLocalizedUrl('/'))
    }

    // 2.2 Nhưng access token lại hết hạn
    if (isPrivatePath && !accessToken) {
      const url = buildLocalizedUrl('/refresh-token')
      url.searchParams.set('redirect', pathnameWithoutLocale)
      return NextResponse.redirect(url)
    }

    // 2.3 Vào không đúng role, redirect về trang chủ
    const role = decodedRefresh.role
    // Guest nhưng cố vào route manage
    const isGuestGoToManagePath =
      role === Role.Guest && managePaths.some((path) => pathnameWithoutLocale.startsWith(path))
    // Không phải Guest nhưng cố vào route guest
    const isNotGuestGoToGuestPath =
      role !== Role.Guest && guestPaths.some((path) => pathnameWithoutLocale.startsWith(path))
    // Không phải Owner nhưng cố vào route owner
    const isNotOwnerGoToOwnerPath =
      role !== Role.Owner && ownerPaths.some((path) => pathnameWithoutLocale.startsWith(path))
    // Customer nếu cố vào route manage hoặc guest
    const isCustomerGoToManagePath =
      role === Role.Customer && managePaths.some((path) => pathnameWithoutLocale.startsWith(path))
    const isCustomerGoToGuestPath =
      role === Role.Customer && guestPaths.some((path) => pathnameWithoutLocale.startsWith(path))
    // Không phải Customer nhưng cố vào route customer (ngoài login/register)
    const isNotCustomerGoToCustomerPath =
      role !== Role.Customer &&
      customerPaths.some((path) => pathnameWithoutLocale.startsWith(path)) &&
      !isCustomerAuthPath

    if (
      isGuestGoToManagePath ||
      isNotGuestGoToGuestPath ||
      isNotOwnerGoToOwnerPath ||
      isCustomerGoToManagePath ||
      isCustomerGoToGuestPath ||
      isNotCustomerGoToCustomerPath
    ) {
      return NextResponse.redirect(buildLocalizedUrl('/'))
    }
  }

  // Áp dụng i18n middleware cho tất cả requests
  return intlMiddleware(request)
}

// See "Matching Paths" below to learn more
export const config = {
  matcher: [
    // Match all pathnames except for
    // - … if they start with `/api`, `/_next` or `/_vercel`
    // - … the ones containing a dot (e.g. `favicon.ico`)
    '/((?!api|_next|_vercel|.*\\..*).*)',
    // However, match all pathnames within `/api`, except for the ones
    // that contain a dot
    '/api/(.*)'
  ]
}
