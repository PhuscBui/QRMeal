'use client'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useForm } from 'react-hook-form'
import { Form, FormField, FormItem, FormMessage } from '@/components/ui/form'
import { zodResolver } from '@hookform/resolvers/zod'
import { GuestLoginBody, GuestLoginBodyType } from '@/schemaValidations/guest.schema'
import { useParams, useRouter, useSearchParams } from 'next/navigation'
import { useEffect } from 'react'
import { useGuestLoginMutation } from '@/queries/useGuest'
import { useAppContext } from '@/components/app-provider'
import { generateSocket, handleErrorApi } from '@/lib/utils'
import { useUpdateTableStatusMutation } from '@/queries/useTable'
import { TableStatus } from '@/constants/type'
import { useTranslations } from 'next-intl'

export default function GuestLoginForm() {
  const { setRole, setSocket } = useAppContext()
  const searchParams = useSearchParams()
  const params = useParams()
  const table_number = Number(params.number)
  const token = searchParams.get('token')
  const updateTableStatusMutation = useUpdateTableStatusMutation()
  const router = useRouter()
  const loginMutation = useGuestLoginMutation()
  const t = useTranslations('guestLogin')
  const tAuth = useTranslations('auth')
  const tCommon = useTranslations('common')

  const form = useForm<GuestLoginBodyType>({
    resolver: zodResolver(GuestLoginBody),
    defaultValues: {
      name: '',
      phone: undefined,
      token: token ?? '',
      table_number
    }
  })

  useEffect(() => {
    if (!token) {
      router.push('/')
    }
  }, [token, router])

  async function onSubmit(values: GuestLoginBodyType) {
    if (loginMutation.isPending) return
    try {
      const result = await loginMutation.mutateAsync(values)
      setRole(result.payload.result.guest.role)
      setSocket(generateSocket(result.payload.result.access_token))
      await updateTableStatusMutation.mutateAsync({
        id: table_number,
        status: TableStatus.Occupied
      })
      router.push('/guest/menu')
    } catch (error) {
      handleErrorApi({
        error,
        setError: form.setError
      })
    }
  }

  return (
    <Card className='mx-auto max-w-sm'>
      <CardHeader>
        <CardTitle className='text-2xl'>{t('title')}</CardTitle>
      </CardHeader>
      <CardContent>
        <Form {...form}>
          <form
            className='space-y-2 max-w-[600px] flex-shrink-0 w-full'
            noValidate
            onSubmit={form.handleSubmit(onSubmit, console.log)}
          >
            <div className='grid gap-4'>
              <FormField
                control={form.control}
                name='name'
                render={({ field }) => (
                  <FormItem>
                    <div className='grid gap-2'>
                      <Label htmlFor='name'>{tCommon('name')}</Label>
                      <Input id='name' type='text' required {...field} />
                      <FormMessage />
                    </div>
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name='phone'
                render={({ field }) => (
                  <FormItem>
                    <div className='grid gap-2'>
                      <Label htmlFor='phone'>{tAuth('phone')}</Label>
                      <Input id='phone' type='text' required {...field} value={field.value ?? ''} />
                      <FormMessage />
                    </div>
                  </FormItem>
                )}
              />

              <Button
                type='submit'
                className='w-full'
                disabled={loginMutation.isPending || updateTableStatusMutation.isPending}
              >
                {loginMutation.isPending || updateTableStatusMutation.isPending ? t('loggingIn') : tAuth('login')}
              </Button>

              <Button
                type='button'
                variant='outline'
                className='w-full'
                disabled={loginMutation.isPending || updateTableStatusMutation.isPending}
                onClick={() => router.push('/customer/login')}
              >
                {t('loginAsCustomer')}
              </Button>
            </div>
          </form>
        </Form>
      </CardContent>
    </Card>
  )
}

