// controllers/webhooks.controller.ts
import { timingSafeEqual } from 'crypto'
import { Request, Response } from 'express'
import HTTP_STATUS from '~/constants/httpStatus'
import { envConfig } from '~/config'
import { ErrorWithStatus } from '~/models/Error'
import paymentsService from '~/services/payments.service'

const safeCompare = (a: string, b: string): boolean => {
  const bufA = Buffer.from(a, 'utf8')
  const bufB = Buffer.from(b, 'utf8')
  if (bufA.length !== bufB.length) return false
  return timingSafeEqual(bufA, bufB)
}

export const sepayWebhookController = async (req: Request, res: Response) => {
  try {
    // Fail closed if webhook API key is not configured
    if (!envConfig.sepayApiKey) {
      console.error('SePay webhook rejected: SEPAY_API_KEY is not configured')
      res.status(HTTP_STATUS.INTERNAL_SERVER_ERROR).json({
        success: false,
        message: 'SePay webhook not configured'
      })
      return
    }

    // SePay uses Authorization header with "Apikey <key>"
    const authHeader = req.headers.authorization
    if (typeof authHeader !== 'string' || !authHeader.startsWith('Apikey ')) {
      res.status(HTTP_STATUS.UNAUTHORIZED).json({
        success: false,
        message: 'Invalid API Key'
      })
      return
    }

    const apiKey = authHeader.slice('Apikey '.length).trim()
    if (!apiKey || !safeCompare(apiKey, envConfig.sepayApiKey)) {
      res.status(HTTP_STATUS.UNAUTHORIZED).json({
        success: false,
        message: 'Invalid API Key'
      })
      return
    }

    const webhookData = req.body
    if (
      !webhookData ||
      typeof webhookData !== 'object' ||
      typeof webhookData.id !== 'number' ||
      typeof webhookData.transferType !== 'string' ||
      typeof webhookData.transferAmount !== 'number' ||
      !Number.isFinite(webhookData.transferAmount) ||
      webhookData.transferAmount <= 0 ||
      typeof webhookData.content !== 'string'
    ) {
      res.status(HTTP_STATUS.BAD_REQUEST).json({
        success: false,
        message: 'Invalid webhook payload'
      })
      return
    }

    console.log('Received SePay webhook:', {
      id: webhookData.id,
      transferType: webhookData.transferType,
      transferAmount: webhookData.transferAmount
    })

    // Only process incoming transactions
    if (webhookData.transferType !== 'in') {
      res.status(HTTP_STATUS.OK).json({
        success: true,
        message: 'Not an incoming transaction'
      })
      return
    }

    await paymentsService.handleSepayWebhook(webhookData)

    res.status(HTTP_STATUS.OK).json({
      success: true,
      message: 'Webhook received'
    })
  } catch (error) {
    if (error instanceof ErrorWithStatus) {
      res.status(error.status).json({
        success: false,
        message: error.message
      })
      return
    }
    console.error('SePay webhook error:', error)
    res.status(HTTP_STATUS.INTERNAL_SERVER_ERROR).json({
      success: false,
      message: 'Webhook processing failed'
    })
  }
}
