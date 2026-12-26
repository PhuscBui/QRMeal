'use client'

import {
  checkAndRefreshToken,
  getRefreshTokenFromLocalStorage
} from '@/lib/utils'
import { useRouter, useSearchParams } from 'next/navigation'
import { Suspense, useEffect } from 'react'
import { useTranslations } from 'next-intl'

function RefreshToken() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const redirectPathname = searchParams.get('redirect')
  const tCommon = useTranslations('common')

  useEffect(() => {
    const safeRedirect =
      redirectPathname && redirectPathname.startsWith('/') && !redirectPathname.startsWith('//')
        ? redirectPathname
        : '/'

    if (getRefreshTokenFromLocalStorage()) {
      checkAndRefreshToken({
        force: true,
        onSuccess: () => {
          router.push(safeRedirect)
        },
        onError: () => {
          router.push('/login')
        }
      })
    } else {
      router.push('/login')
    }
  }, [router, redirectPathname])
  return <div>{tCommon('loading')}</div>
}

export default function RefreshTokenPage() {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <RefreshToken />
    </Suspense>
  )
}

