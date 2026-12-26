// routes/webhooks.routes.ts
import { Router } from 'express'
import { sepayWebhookController } from '~/controllers/sepay-webhook.controller'
import { webhookRateLimiter } from '~/middlewares/rate-limit.middlewares'
import { wrapRequestHandler } from '~/utils/handlers'

const webhooksRouter = Router()

// SePay webhook endpoint
webhooksRouter.post('/sepay', webhookRateLimiter, wrapRequestHandler(sepayWebhookController))

export default webhooksRouter
