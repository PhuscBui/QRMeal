import { Role } from '@/constants/type'
import { verifyStaffSession } from '@/lib/server-auth'
import { NextResponse } from 'next/server'

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await verifyStaffSession([Role.Owner, Role.Employee])
  if (!auth.ok) {
    return NextResponse.json({ message: auth.message }, { status: auth.status })
  }

  const token = process.env.SEPAY_API_TOKEN
  const baseUrl = process.env.SEPAY_BASE_URL

  if (!token || !baseUrl) {
    return NextResponse.json({ message: 'SePay is not configured' }, { status: 500 })
  }

  const { id } = await params
  if (!id || !/^[a-zA-Z0-9_-]+$/.test(id)) {
    return NextResponse.json({ message: 'Invalid transaction ID' }, { status: 400 })
  }

  try {
    const res = await fetch(`${baseUrl}/transactions/details/${encodeURIComponent(id)}`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: 'no-store'
    })

    if (!res.ok) {
      return NextResponse.json({ message: 'Failed to fetch from SePay' }, { status: res.status })
    }

    const data = await res.json()
    return NextResponse.json(data)
  } catch {
    return NextResponse.json({ message: 'Failed to fetch from SePay' }, { status: 502 })
  }
}
