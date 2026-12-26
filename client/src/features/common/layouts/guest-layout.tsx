import Layout from '@/app/[locale]/(public)/layout'

import React from 'react'

export default function GuestLayout({
  children
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <div>
      <Layout>{children}</Layout>
    </div>
  )
}

