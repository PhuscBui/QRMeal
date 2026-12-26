import { Role } from '@/constants/type'
import { verifyStaffSession } from '@/lib/server-auth'
import { NextRequest, NextResponse } from 'next/server'
import { revalidateTag } from 'next/cache'

const ALLOWED_TAGS = new Set(['categories', 'dishes', 'promotions', 'tables'])

export async function GET(request: NextRequest) {
  const auth = await verifyStaffSession([Role.Owner, Role.Employee])
  if (!auth.ok) {
    return NextResponse.json({ message: auth.message }, { status: auth.status })
  }

  const tag = request.nextUrl.searchParams.get('tag')
  if (!tag || !ALLOWED_TAGS.has(tag)) {
    return NextResponse.json({ message: 'Invalid cache tag' }, { status: 400 })
  }

  revalidateTag(tag, 'max')
  return Response.json({ revalidated: true, now: Date.now() })
}
