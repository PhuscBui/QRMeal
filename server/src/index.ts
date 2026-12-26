import express from 'express'
import { createServer } from 'http'
import { envConfig } from '~/config'
import { initOwnerAccount } from '~/controllers/accounts.controller'
import { defaultErrorHandler } from '~/middlewares/error.middlewares'
import accountsRouter from '~/routes/accounts.routes'
import authRouter from '~/routes/auth.routes'
import dishesRouter from '~/routes/dishes.routes'
import guestsRouter from '~/routes/guests.routes'
import mediasRouter from '~/routes/medias.routes'
import ordersRouter from '~/routes/orders.routes'
import staticRouter from '~/routes/static.routes'
import tablesRouter from '~/routes/tables.routes'
import databaseService from '~/services/databases.service'
import { initFolder } from '~/utils/file'
import socketService from '~/utils/socket'
import cors from 'cors'
import helmet from 'helmet'
import promotionsRoutes from '~/routes/promotion.routes'
import chatRouter from '~/routes/chat.routes'
import guest_promotionRouter from '~/routes/guest-promotion.routes'
import revenuesRouter from '~/routes/revenues.routes'
import reportsRouter from '~/routes/reports.routes'
import indicatorsRouter from '~/routes/indicators.routes'
import categoriesRouter from '~/routes/categories.routes'
import dishReviewsRouter from '~/routes/dish-reviews.routes'
import loyaltiesRouter from '~/routes/loyalty.routes'
import customer_promotionRouter from '~/routes/customer-promotion.routes'
import shiftsRouter from '~/routes/shifts.routes'
import attendanceRouter from '~/routes/attendance.routes'
import webhooksRouter from '~/routes/webhooks.routes'

initFolder()

const app = express()
const httpServer = createServer(app)
const port = envConfig.port
const allowedOrigins = envConfig.clientUrl
  ? envConfig.clientUrl.split(',').map((u) => u.trim()).filter(Boolean)
  : ['http://localhost:3000']

app.use(
  cors({
    origin: allowedOrigins,
    credentials: true
  })
)
app.use(helmet())

app.get('/', (req, res) => {
  res.send('Hello World!')
})

app.get('/health', (req, res) => {
  res.status(200).json({ status: 'ok', uptime: process.uptime() })
})
app.use((req, res, next) => {
  res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin')
  next()
})
app.use(express.json({ limit: '10mb' }))
app.use(express.urlencoded({ limit: '10mb', extended: true }))

app.use('/auth', authRouter)
app.use('/accounts', accountsRouter)
app.use('/dishes', dishesRouter)
app.use('/medias', mediasRouter)
app.use('/static', staticRouter)
app.use('/tables', tablesRouter)
app.use('/guest', guestsRouter)
app.use('/orders', ordersRouter)
app.use('/chat', chatRouter)
app.use('/indicators', indicatorsRouter)
app.use('/promotions', promotionsRoutes)
app.use('/loyalties', loyaltiesRouter)
app.use('/customer-promotion', customer_promotionRouter)
app.use('/guest-promotion', guest_promotionRouter)
app.use('/revenues', revenuesRouter)
app.use('/reports', reportsRouter)
app.use('/categories', categoriesRouter)
app.use('/dish-reviews', dishReviewsRouter)
app.use('/shifts', shiftsRouter)
app.use('/attendance', attendanceRouter)
app.use('/webhooks', webhooksRouter)

app.use(defaultErrorHandler)

const bootstrap = async () => {
  await databaseService.connect()
  await initOwnerAccount()
  socketService.initialize(httpServer)

  httpServer.listen(port, () => {
    console.log(`Server listening at http://localhost:${port}`)
  })
}

const shutdown = (signal: string) => {
  console.log(`Received ${signal}, shutting down gracefully...`)
  httpServer.close(async () => {
    try {
      await databaseService.clientInstance.close()
    } catch (err) {
      console.error('Error closing MongoDB connection:', err)
    }
    process.exit(0)
  })
}

process.on('SIGINT', () => shutdown('SIGINT'))
process.on('SIGTERM', () => shutdown('SIGTERM'))

bootstrap().catch((err) => {
  console.error('Failed to start server:', err)
  process.exit(1)
})
