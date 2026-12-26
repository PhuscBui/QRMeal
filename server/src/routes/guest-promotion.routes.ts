import { Router } from 'express'
import {
  createGuestPromotionController,
  deleteGuestPromotionController,
  getGuestPromotionByGuestIdController,
  getGuestPromotionByPhoneController,
  usedPromotionController
} from '~/controllers/guest-promotion.controller'
import { isEmployeeValidator } from '~/middlewares/account.middlewares'
import { accessTokenValidator } from '~/middlewares/auth.middlewares'
import { createGuestPromotionValidator, guestIdValidator } from '~/middlewares/guest-promotion.middlewares'
import { wrapRequestHandler } from '~/utils/handlers'

const guest_promotionRouter = Router()

guest_promotionRouter.get('/', accessTokenValidator, isEmployeeValidator, (req, res) => {
  res.status(200).json({ message: 'Get all guest promotions' })
})

guest_promotionRouter.get(
  '/:guestId',
  accessTokenValidator,
  guestIdValidator,
  wrapRequestHandler(getGuestPromotionByGuestIdController)
)

guest_promotionRouter.get(
  '/phone/:guestPhone',
  accessTokenValidator,
  wrapRequestHandler(getGuestPromotionByPhoneController)
)

guest_promotionRouter.post(
  '/',
  accessTokenValidator,
  createGuestPromotionValidator,
  wrapRequestHandler(createGuestPromotionController)
)

guest_promotionRouter.post('/used', accessTokenValidator, wrapRequestHandler(usedPromotionController))

guest_promotionRouter.post('/cancel', accessTokenValidator, wrapRequestHandler(deleteGuestPromotionController))

export default guest_promotionRouter
