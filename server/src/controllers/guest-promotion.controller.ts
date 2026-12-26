import { Request, Response } from 'express'
import { ParamsDictionary } from 'express-serve-static-core'
import { ObjectId } from 'mongodb'
import HTTP_STATUS from '~/constants/httpStatus'
import { GUEST_PROMOTION_MESSAGE, USERS_MESSAGES } from '~/constants/messages'
import { Role } from '~/constants/type'
import { TokenPayload } from '~/models/requests/Account.request'
import {
  CreateGuestPromotionReqBody,
  DeleteGuestPromotionReqBody,
  GuestPromotionByPhoneReqParams,
  GuestPromotionReqParams,
  UsedPromotionReqBody
} from '~/models/requests/GuestPromotion.request'
import databaseService from '~/services/databases.service'
import guestPromotionService from '~/services/guest-promotion.service'

const isStaffRole = (role: string) => role === Role.Owner || role === Role.Employee

export const getGuestPromotionByGuestIdController = async (req: Request<GuestPromotionReqParams>, res: Response) => {
  const { account_id, role } = req.decoded_authorization as TokenPayload
  if (!isStaffRole(role) && req.params.guestId !== account_id) {
    res.status(HTTP_STATUS.FORBIDDEN).json({
      message: USERS_MESSAGES.UNAUTHORIZED
    })
    return
  }

  const result = req.guestPromotions

  res.json({
    message: GUEST_PROMOTION_MESSAGE.GUEST_PROMOTIONS_FETCHED,
    result: result
  })
}

export const getGuestPromotionByPhoneController = async (
  req: Request<GuestPromotionByPhoneReqParams>,
  res: Response
) => {
  const { account_id, role } = req.decoded_authorization as TokenPayload
  const { guestPhone } = req.params

  if (!isStaffRole(role)) {
    if (role !== Role.Guest || !ObjectId.isValid(account_id)) {
      res.status(HTTP_STATUS.FORBIDDEN).json({
        message: USERS_MESSAGES.UNAUTHORIZED
      })
      return
    }
    const guest = await databaseService.guests.findOne({ _id: new ObjectId(account_id) })
    if (!guest || guest.phone !== guestPhone) {
      res.status(HTTP_STATUS.FORBIDDEN).json({
        message: USERS_MESSAGES.UNAUTHORIZED
      })
      return
    }
  }

  const result = await guestPromotionService.getGuestPromotionByPhone(guestPhone)
  if (!result) {
    res.status(HTTP_STATUS.NOT_FOUND).json({
      message: GUEST_PROMOTION_MESSAGE.GUEST_PROMOTION_NOT_FOUND
    })
    return
  }
  res.json({
    message: GUEST_PROMOTION_MESSAGE.GUEST_PROMOTIONS_FETCHED,
    result: result
  })
}

export const createGuestPromotionController = async (
  req: Request<ParamsDictionary, unknown, CreateGuestPromotionReqBody>,
  res: Response
) => {
  const { account_id, role } = req.decoded_authorization as TokenPayload
  if (!isStaffRole(role) && req.body.guest_id !== account_id) {
    res.status(HTTP_STATUS.FORBIDDEN).json({
      message: USERS_MESSAGES.UNAUTHORIZED
    })
    return
  }

  const result = await guestPromotionService.createGuestPromotion(req.body)

  res.json({
    message: GUEST_PROMOTION_MESSAGE.GUEST_PROMOTION_CREATED,
    result: result
  })
}

export const usedPromotionController = async (
  req: Request<ParamsDictionary, unknown, UsedPromotionReqBody>,
  res: Response
) => {
  const { account_id, role } = req.decoded_authorization as TokenPayload
  const { guest_id, promotion_id } = req.body
  if (!isStaffRole(role) && guest_id !== account_id) {
    res.status(HTTP_STATUS.FORBIDDEN).json({
      message: USERS_MESSAGES.UNAUTHORIZED
    })
    return
  }

  const result = await guestPromotionService.usedPromotion(guest_id, promotion_id)

  if (!result) {
    res.status(HTTP_STATUS.NOT_FOUND).json({
      message: GUEST_PROMOTION_MESSAGE.GUEST_PROMOTION_NOT_FOUND
    })
    return
  }

  res.json({
    message: GUEST_PROMOTION_MESSAGE.GUEST_PROMOTION_USED,
    result: result
  })
}

export const deleteGuestPromotionController = async (
  req: Request<ParamsDictionary, unknown, DeleteGuestPromotionReqBody>,
  res: Response
) => {
  const { account_id, role } = req.decoded_authorization as TokenPayload
  const { guest_id, promotion_id } = req.body
  if (!isStaffRole(role) && guest_id !== account_id) {
    res.status(HTTP_STATUS.FORBIDDEN).json({
      message: USERS_MESSAGES.UNAUTHORIZED
    })
    return
  }

  const result = await guestPromotionService.deleteGuestPromotion(guest_id, promotion_id)

  if (!result) {
    res.status(HTTP_STATUS.NOT_FOUND).json({
      message: GUEST_PROMOTION_MESSAGE.GUEST_PROMOTION_NOT_FOUND
    })
    return
  }

  res.json({
    message: GUEST_PROMOTION_MESSAGE.GUEST_PROMOTION_DELETED
  })
}
