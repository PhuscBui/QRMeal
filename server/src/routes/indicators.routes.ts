import { Router } from 'express'
import { getIndicatorsController } from '~/controllers/indicators.controller'
import { isAdminValidator } from '~/middlewares/account.middlewares'
import { accessTokenValidator } from '~/middlewares/auth.middlewares'
import { dateQueryValidator } from '~/middlewares/common.middlewares'
import { wrapRequestHandler } from '~/utils/handlers'

const indicatorsRouter = Router()

indicatorsRouter.get(
  '/dashboard',
  accessTokenValidator,
  isAdminValidator,
  dateQueryValidator,
  wrapRequestHandler(getIndicatorsController)
)

export default indicatorsRouter
