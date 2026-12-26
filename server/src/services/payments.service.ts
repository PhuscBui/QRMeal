// services/payments.service.ts - Enhanced version
import { ClientSession, ObjectId, WithId } from 'mongodb'
import Payment from '~/models/schemas/Payment.schema'
import Revenue from '~/models/schemas/Revenue.schema'
import databaseService from '~/services/databases.service'
import { ErrorWithStatus } from '~/models/Error'
import HTTP_STATUS from '~/constants/httpStatus'
import socketService from '~/utils/socket'
import { ManagerRoom, OrderStatus, TableStatus } from '~/constants/type'
import OrderGroup from '~/models/schemas/OrderGroup.schema'
import { envConfig } from '~/config'

interface SepayWebhookData {
  id: number
  gateway: string
  transactionDate: string
  accountNumber: string
  code: string | null
  content: string
  transferType: 'in' | 'out'
  transferAmount: number
  accumulated: number
  subAccount: string | null
  referenceCode: string
  description: string
}

class PaymentsService {
  private async calculateOrderGroupsSubtotal(orderGroupIds: ObjectId[], session?: ClientSession): Promise<number> {
    const result = await databaseService.orders
      .aggregate<{ subtotal: number }>(
        [
          {
            $match: {
              order_group_id: { $in: orderGroupIds },
              status: { $ne: OrderStatus.Cancelled }
            }
          },
          {
            $lookup: {
              from: envConfig.dbDishSnapshotsCollection || 'dish_snapshots',
              localField: 'dish_snapshot_id',
              foreignField: '_id',
              as: 'dish_snapshot'
            }
          },
          { $unwind: '$dish_snapshot' },
          {
            $group: {
              _id: null,
              subtotal: {
                $sum: { $multiply: ['$quantity', '$dish_snapshot.price'] }
              }
            }
          }
        ],
        session ? { session } : undefined
      )
      .toArray()

    return result[0]?.subtotal ?? 0
  }

  private async calculateMaxValidDiscount(
    subtotal: number,
    customerId?: ObjectId | null,
    guestId?: ObjectId | null,
    session?: ClientSession
  ): Promise<number> {
    const now = new Date()
    let promotionIds: ObjectId[] = []

    if (customerId) {
      const records = await databaseService.customer_promotions
        .find({ customer_id: customerId, used: false }, session ? { session } : undefined)
        .toArray()
      promotionIds = records.map((r) => new ObjectId(r.promotion_id))
    } else if (guestId) {
      const records = await databaseService.guest_promotions
        .find({ guest_id: guestId, used: false }, session ? { session } : undefined)
        .toArray()
      promotionIds = records.map((r) => new ObjectId(r.promotion_id))
    }

    if (promotionIds.length === 0) return 0

    const promotions = await databaseService.promotions
      .find({ _id: { $in: promotionIds }, is_active: true }, session ? { session } : undefined)
      .toArray()

    let totalDiscount = 0
    for (const promo of promotions) {
      const startDate = promo.start_date ? new Date(promo.start_date) : null
      const endDate = promo.end_date ? new Date(promo.end_date) : null
      if (startDate && startDate > now) continue
      if (endDate && endDate < now) continue

      const minSpend = promo.conditions?.min_spend ?? 0
      if (subtotal < minSpend) continue

      const value = promo.discount_value ?? 0
      if (promo.discount_type === 'percentage') {
        totalDiscount += (subtotal * Math.min(Math.max(value, 0), 100)) / 100
      } else if (promo.discount_type === 'fixed') {
        totalDiscount += Math.max(value, 0)
      }
    }

    return Math.min(Math.round(totalDiscount), subtotal)
  }

  private async verifyPayableAmount(
    orderGroupIds: ObjectId[],
    requestedAmount?: number,
    session?: ClientSession
  ): Promise<number> {
    const subtotal = await this.calculateOrderGroupsSubtotal(orderGroupIds, session)
    if (subtotal <= 0) {
      throw new ErrorWithStatus({
        message: 'Order subtotal must be greater than 0',
        status: HTTP_STATUS.BAD_REQUEST
      })
    }

    if (requestedAmount === undefined) {
      return subtotal
    }

    const orderGroups = await databaseService.orderGroups
      .find({ _id: { $in: orderGroupIds } }, session ? { session } : undefined)
      .toArray()

    const firstGroup = orderGroups[0]
    const maxDiscount = await this.calculateMaxValidDiscount(
      subtotal,
      firstGroup?.customer_id ?? null,
      firstGroup?.guest_id ?? null,
      session
    )
    const minAllowedAmount = Math.max(0, subtotal - maxDiscount)

    if (requestedAmount < minAllowedAmount || requestedAmount > subtotal) {
      throw new ErrorWithStatus({
        message: `Invalid payment amount: expected between ${minAllowedAmount} and ${subtotal}`,
        status: HTTP_STATUS.BAD_REQUEST
      })
    }

    return Math.round(requestedAmount)
  }

  async handleSepayWebhook(webhookData: SepayWebhookData) {
    const { id, accountNumber, transferAmount, content, referenceCode, transactionDate } = webhookData
    const transactionId = `SEPAY_${id}`

    // Idempotency: ignore duplicate webhook deliveries for an already-processed transaction
    const alreadyProcessed = await databaseService.payments.findOne({
      transaction_id: transactionId,
      status: 'success'
    })
    if (alreadyProcessed) {
      console.log(`Duplicate SePay webhook ignored: ${transactionId}`)
      return { duplicate: true, transaction_id: transactionId }
    }

    // Verify destination bank account matches configured merchant account
    if (envConfig.sepayAccountNumber && accountNumber && accountNumber !== envConfig.sepayAccountNumber) {
      throw new ErrorWithStatus({
        message: 'Invalid destination account',
        status: HTTP_STATUS.BAD_REQUEST
      })
    }

    // Parse unique order_group_ids from content
    const orderGroupIds = Array.from(new Set(this.extractOrderGroupIds(content)))

    if (orderGroupIds.length === 0) {
      throw new ErrorWithStatus({
        message: 'Cannot extract order_group_id from payment content',
        status: HTTP_STATUS.BAD_REQUEST
      })
    }

    const orderGroupObjectIds = orderGroupIds.map((gid) => new ObjectId(gid))
    const session = databaseService.clientInstance.startSession()

    try {
      session.startTransaction()

      // Fetch referenced unpaid order groups first
      const orderGroups = await databaseService.orderGroups
        .find({ _id: { $in: orderGroupObjectIds } }, { session })
        .toArray()

      const unpaidGroups: WithId<OrderGroup>[] = []
      for (const orderGroup of orderGroups) {
        if (orderGroup.status === OrderStatus.Paid) {
          continue
        }
        const existingPayment = await databaseService.payments.findOne(
          {
            order_group_ids: orderGroup._id,
            status: 'success'
          },
          { session }
        )
        if (!existingPayment) {
          unpaidGroups.push(orderGroup)
        }
      }

      if (unpaidGroups.length === 0) {
        await session.commitTransaction()
        return { updatedOrderGroups: [], transaction: { id, amount: transferAmount, method: 'bank' } }
      }

      const unpaidIds = unpaidGroups.map((og) => og._id)
      const unpaidIdSet = new Set(unpaidIds.map((oid) => oid.toString()))

      // Look up latest pending payment covering the exact set of unpaid order groups
      const pendingPayment = await databaseService.payments.findOne(
        {
          order_group_ids: { $all: unpaidIds },
          status: 'pending'
        },
        { session, sort: { created_at: -1 } }
      )

      const pendingMatchesExactSet =
        pendingPayment &&
        pendingPayment.amount > 0 &&
        pendingPayment.order_group_ids.length === unpaidIdSet.size &&
        pendingPayment.order_group_ids.every((oid) => unpaidIdSet.has(oid.toString()))

      const expectedAmount = pendingMatchesExactSet
        ? pendingPayment.amount
        : await this.calculateOrderGroupsSubtotal(unpaidIds, session)

      if (transferAmount < expectedAmount) {
        throw new ErrorWithStatus({
          message: `Insufficient transfer amount: expected ${expectedAmount}, got ${transferAmount}`,
          status: HTTP_STATUS.BAD_REQUEST
        })
      }

      const updatedOrderGroups: WithId<OrderGroup>[] = []
      const customerSocketIds = new Set<string>()

      for (const orderGroup of unpaidGroups) {
        await databaseService.orderGroups.updateOne(
          { _id: orderGroup._id },
          {
            $set: {
              status: OrderStatus.Paid,
              updated_at: new Date()
            }
          },
          { session }
        )

        await databaseService.orders.updateMany(
          { order_group_id: orderGroup._id },
          {
            $set: {
              status: OrderStatus.Paid,
              updated_at: new Date()
            }
          },
          { session }
        )

        if (orderGroup.table_number) {
          await databaseService.tables.updateOne(
            { number: orderGroup.table_number },
            {
              $set: { status: TableStatus.Available },
              $currentDate: { updated_at: true }
            },
            { session }
          )
        }

        const socketId = await this.getCustomerSocketId(orderGroup)
        if (socketId) {
          customerSocketIds.add(socketId)
        }

        // Push updated Paid status (not stale Pending) for Socket.IO broadcast
        updatedOrderGroups.push({
          ...orderGroup,
          status: OrderStatus.Paid
        })
      }

      // Update existing pending payment or insert a new success record
      if (pendingMatchesExactSet && pendingPayment?._id) {
        await databaseService.payments.updateOne(
          { _id: pendingPayment._id },
          {
            $set: {
              amount: transferAmount,
              method: 'bank',
              status: 'success',
              transaction_id: transactionId,
              reference_code: referenceCode,
              transaction_date: new Date(transactionDate),
              updated_at: new Date()
            }
          },
          { session }
        )
      } else {
        await databaseService.payments.insertOne(
          new Payment({
            order_group_ids: unpaidIds,
            amount: transferAmount,
            method: 'bank',
            status: 'success',
            transaction_id: transactionId,
            reference_code: referenceCode,
            transaction_date: new Date(transactionDate),
            payment_link: `https://qr.sepay.vn/img?acc=${envConfig.sepayAccountNumber}&bank=${envConfig.sepayBankName}&amount=${transferAmount}&des=${encodeURIComponent(content)}`
          }),
          { session }
        )
      }

      // Record Revenue server-side inside the transaction
      const primaryGroup = unpaidGroups[0]
      let guestPhone: string | null = null
      if (!primaryGroup.customer_id && primaryGroup.guest_id) {
        const guest = await databaseService.guests.findOne({ _id: primaryGroup.guest_id }, { session })
        guestPhone = guest?.phone ?? null
      }
      await databaseService.revenues.insertOne(
        new Revenue({
          customer_id: primaryGroup.customer_id?.toString(),
          guest_id: primaryGroup.guest_id?.toString(),
          guest_phone: guestPhone,
          total_amount: transferAmount
        }),
        { session }
      )

      await session.commitTransaction()

      // Broadcast updated order groups over Socket.IO
      if (updatedOrderGroups.length > 0) {
        socketService.emitToRoom(ManagerRoom, 'payment-received', {
          orderGroups: updatedOrderGroups,
          transaction: {
            id,
            amount: transferAmount,
            content,
            method: 'bank'
          }
        })

        customerSocketIds.forEach((socketId) => {
          socketService.getIO().to(socketId).emit('sepay-payment-success', {
            orderGroups: updatedOrderGroups,
            transaction: {
              id,
              amount: transferAmount,
              method: 'bank',
              status: 'success'
            }
          })
        })
      }

      return {
        updatedOrderGroups,
        transaction: {
          id,
          amount: transferAmount,
          method: 'bank'
        }
      }
    } catch (error) {
      await session.abortTransaction()
      throw error
    } finally {
      await session.endSession()
    }
  }

  private extractOrderGroupIds(content: string): string[] {
    const matches = content.match(/ORDER[_-]?([a-f0-9]{24})/gi)
    if (!matches) return []

    return matches
      .map((match) => {
        const id = match.match(/([a-f0-9]{24})/i)
        return id ? id[1] : null
      })
      .filter(Boolean) as string[]
  }

  private async getCustomerSocketId(orderGroup: OrderGroup): Promise<string | null> {
    if (orderGroup.customer_id) {
      const customer = await databaseService.sockets.findOne({ customer_id: orderGroup.customer_id })
      return customer?.socketId || null
    }

    if (orderGroup.guest_id) {
      const guest = await databaseService.sockets.findOne({ guest_id: orderGroup.guest_id })
      return guest?.socketId || null
    }

    return null
  }

  async createPaymentLink(orderGroupIds: string[], requestedAmount?: number) {
    const objectIds = orderGroupIds.map((id) => new ObjectId(id))
    const verifiedAmount = await this.verifyPayableAmount(objectIds, requestedAmount)

    const content = 'SEVQR ' + orderGroupIds.map((id) => `ORDER_${id}`).join(' ')
    const paymentLink = `https://qr.sepay.vn/img?acc=${envConfig.sepayAccountNumber}&bank=${envConfig.sepayBankName}&amount=${verifiedAmount}&des=${encodeURIComponent(content)}`

    const payment = await databaseService.payments.insertOne(
      new Payment({
        order_group_ids: objectIds,
        amount: verifiedAmount,
        method: 'bank',
        status: 'pending',
        payment_link: paymentLink
      })
    )

    return {
      payment_id: payment.insertedId.toString(),
      payment_info: {
        bank_name: envConfig.sepayBankName,
        account_number: envConfig.sepayAccountNumber,
        account_name: envConfig.sepayAccountName,
        amount: verifiedAmount,
        content,
        qr_code_url: paymentLink
      }
    }
  }

  async getPaymentsByOrderGroupIds(orderGroupIds: string[]) {
    const objectIds = orderGroupIds.map((id) => new ObjectId(id))
    const payments = await databaseService.payments
      .find({
        order_group_ids: { $in: objectIds }
      })
      .sort({ created_at: -1 })
      .toArray()
    return payments
  }

  async checkPaymentStatus(paymentId: string) {
    const payment = await databaseService.payments.findOne({
      _id: new ObjectId(paymentId)
    })
    return payment
  }
}

const paymentsService = new PaymentsService()
export default paymentsService
