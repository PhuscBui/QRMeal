import envConfig from '@/config'
import { Role } from '@/constants/type'
import { cookies } from 'next/headers'

export type StaffSessionResult =
  | { ok: true; account: { _id: string; role: string; [key: string]: unknown } }
  | { ok: false; status: 401 | 403; message: string }

export async function verifyStaffSession(
  allowedRoles: string[] = [Role.Owner, Role.Employee]
): Promise<StaffSessionResult> {
  const cookieStore = await cookies()
  const accessToken = cookieStore.get('access_token')?.value

  if (!accessToken) {
    return { ok: false, status: 401, message: 'Unauthorized' }
  }

  try {
    const apiBase = process.env.INTERNAL_API_ENDPOINT || envConfig.NEXT_PUBLIC_API_ENDPOINT
    const res = await fetch(`${apiBase}/accounts/me`, {
      headers: {
        Authorization: `Bearer ${accessToken}`
      },
      cache: 'no-store'
    })

    if (!res.ok) {
      return { ok: false, status: 401, message: 'Unauthorized' }
    }

    const data = await res.json()
    const account = data?.result

    if (!account?.role || !allowedRoles.includes(account.role)) {
      return { ok: false, status: 403, message: 'Forbidden' }
    }

    return { ok: true, account }
  } catch {
    return { ok: false, status: 401, message: 'Unauthorized' }
  }
}
