'use client'

import { Button } from '@/components/ui/button'
import { Form, FormField, FormItem, FormMessage } from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { handleErrorApi } from '@/lib/utils'
import { PublicReserveTableBody, type PublicReserveTableBodyType } from '@/schemaValidations/table.schema'
import { CalendarIcon } from 'lucide-react'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Calendar } from '@/components/ui/calendar'
import { cn } from '@/lib/utils'
import { format } from 'date-fns'
import { usePublicReserveTableMutation } from '@/queries/useTable'
import { useTranslations } from 'next-intl'
import { TimePicker } from '@/features/guests/booking-tables/time-picker'

export default function ReserveForm({
  table_number,
  onSuccess
}: {
  table_number: number
  onSuccess?: () => void
}) {
  const router = useRouter()
  const reserveMutation = usePublicReserveTableMutation()
  const t = useTranslations('reserveForm')
  const tAuth = useTranslations('auth')
  const tCommon = useTranslations('common')

  const form = useForm<PublicReserveTableBodyType>({
    resolver: zodResolver(PublicReserveTableBody),
    defaultValues: {
      name: '',
      phone: '',
      table_number: table_number,
      reservation_time: new Date(),
      note: ''
    }
  })

  const onSubmit = async (data: PublicReserveTableBodyType) => {
    try {
      await reserveMutation.mutateAsync({
        table_number: data.table_number,
        name: data.name,
        phone: data.phone,
        reservation_time: data.reservation_time,
        note: data.note
      })

      toast.success(t('tableReservedSuccess'))
      if (onSuccess) {
        onSuccess()
      } else {
        router.push('/')
      }
    } catch (error) {
      handleErrorApi({
        error,
        setError: form.setError
      })
    }
  }

  return (
    <Form {...form}>
      <form className='space-y-4' noValidate onSubmit={form.handleSubmit(onSubmit)}>
        <div className='grid gap-4'>
          <FormField
            control={form.control}
            name='name'
            render={({ field }) => (
              <FormItem>
                <Label className='text-sm font-medium' htmlFor='name'>
                  {tCommon('name')}
                </Label>
                <Input id='name' type='text' placeholder={t('enterName')} className='mt-1.5' {...field} />
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name='phone'
            render={({ field }) => (
              <FormItem>
                <Label className='text-sm font-medium' htmlFor='phone'>
                  {tAuth('phone')}
                </Label>
                <Input
                  id='phone'
                  type='tel'
                  placeholder={t('enterPhone')}
                  className='mt-1.5'
                  {...field}
                  value={field.value ?? ''}
                />
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name='table_number'
            render={({ field }) => (
              <FormItem>
                <Label className='text-sm font-medium' htmlFor='table_number'>
                  {t('tableNumber')}
                </Label>
                <Input
                  id='table_number'
                  type='number'
                  placeholder={t('enterTableNumber')}
                  className='mt-1.5'
                  required
                  disabled
                  {...field}
                  onChange={(e) => field.onChange(Number(e.target.value))}
                />
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name='reservation_time'
            render={({ field }) => (
              <FormItem className='flex flex-col'>
                <Label className='text-sm font-medium'>{t('reservationDateTime')}</Label>
                <div className='grid grid-cols-2 gap-2 mt-1.5'>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button
                        variant={'outline'}
                        className={cn('justify-start text-left font-normal', !field.value && 'text-muted-foreground')}
                      >
                        <CalendarIcon className='mr-2 h-4 w-4' />
                        {field.value ? format(field.value, 'PPP') : <span>{t('pickDate')}</span>}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className='w-auto p-0' align='start'>
                      <Calendar
                        mode='single'
                        selected={field.value}
                        onSelect={(date) => {
                          if (date) {
                            const currentDate = new Date(field.value)
                            date.setHours(currentDate.getHours())
                            date.setMinutes(currentDate.getMinutes())
                            field.onChange(date)
                          }
                        }}
                        initialFocus
                      />
                    </PopoverContent>
                  </Popover>

                  <div className='flex items-center'>
                    <TimePicker setDate={(date) => field.onChange(date)} date={field.value} />
                  </div>
                </div>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name='note'
            render={({ field }) => (
              <FormItem>
                <Label className='text-sm font-medium' htmlFor='note'>
                  {t('specialRequests')}
                </Label>
                <Textarea
                  id='note'
                  placeholder={t('dietaryRequirements')}
                  className='mt-1.5 resize-none'
                  rows={3}
                  {...field}
                />
                <FormMessage />
              </FormItem>
            )}
          />

          <div className='flex gap-3 pt-2'>
            <Button type='submit' className='flex-1' disabled={reserveMutation.isPending}>
              {reserveMutation.isPending ? t('submitting') : t('confirmReservation')}
            </Button>
            <Button type='button' variant='outline' className='flex-1' onClick={() => router.push('/')}>
              {tCommon('cancel')}
            </Button>
          </div>
        </div>
      </form>
    </Form>
  )
}
