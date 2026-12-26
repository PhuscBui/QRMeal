import { Router } from 'express'
import {
  deleteLoyaltyController,
  getAllLoyaltyController,
  getLoyaltyByCustomerIdController,
  updateLoyaltyController
} from '~/controllers/loyalties.controller'
import { isAdminValidator, isEmployeeValidator } from '~/middlewares/account.middlewares'
import { accessTokenValidator } from '~/middlewares/auth.middlewares'
import { customerIdValidator, updateLoyaltyValidator } from '~/middlewares/loyalties.middlewares'
import { wrapRequestHandler } from '~/utils/handlers'

const loyaltiesRouter = Router()

loyaltiesRouter.get('/', accessTokenValidator, isEmployeeValidator, wrapRequestHandler(getAllLoyaltyController))

loyaltiesRouter.get(
  '/:customerId',
  accessTokenValidator,
  customerIdValidator,
  wrapRequestHandler(getLoyaltyByCustomerIdController)
)

loyaltiesRouter.put(
  '/:customerId',
  accessTokenValidator,
  isEmployeeValidator,
  updateLoyaltyValidator,
  customerIdValidator,
  wrapRequestHandler(updateLoyaltyController)
)

loyaltiesRouter.delete(
  '/:customerId',
  accessTokenValidator,
  isAdminValidator,
  customerIdValidator,
  wrapRequestHandler(deleteLoyaltyController)
)

export default loyaltiesRouter
