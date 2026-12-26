import { Request, Response } from 'express'
import { ParamsDictionary } from 'express-serve-static-core'
import HTTP_STATUS from '~/constants/httpStatus'
import { CUSTOMER_PROMOTION_MESSAGE, USERS_MESSAGES } from '~/constants/messages'
import { Role } from '~/constants/type'
import { TokenPayload } from '~/models/requests/Account.request'
import {
  CreateCustomerPromotionReqBody,
  CustomerPromotionReqParams,
  DeleteCustomerPromotionReqBody,
  UsedPromotionReqBody
} from '~/models/requests/CustomerPromotion.request'
import customerPromotionService from '~/services/customer-promotion.service'

const isStaffRole = (role: string) => role === Role.Owner || role === Role.Employee

export const getCustomerPromotionByCustomerIdController = async (
  req: Request<CustomerPromotionReqParams>,
  res: Response
) => {
  const { account_id, role } = req.decoded_authorization as TokenPayload
  if (!isStaffRole(role) && req.params.customerId !== account_id) {
    res.status(HTTP_STATUS.FORBIDDEN).json({
      message: USERS_MESSAGES.UNAUTHORIZED
    })
    return
  }

  const result = req.customerPromotions

  res.json({
    message: CUSTOMER_PROMOTION_MESSAGE.CUSTOMER_PROMOTIONS_FETCHED,
    result: result
  })
}

export const createCustomerPromotionController = async (
  req: Request<ParamsDictionary, unknown, CreateCustomerPromotionReqBody>,
  res: Response
) => {
  const { account_id, role } = req.decoded_authorization as TokenPayload
  if (!isStaffRole(role) && req.body.customer_id !== account_id) {
    res.status(HTTP_STATUS.FORBIDDEN).json({
      message: USERS_MESSAGES.UNAUTHORIZED
    })
    return
  }

  const result = await customerPromotionService.createCustomerPromotion(req.body)

  res.json({
    message: CUSTOMER_PROMOTION_MESSAGE.CUSTOMER_PROMOTION_CREATED,
    result: result
  })
}

export const usedPromotionController = async (
  req: Request<ParamsDictionary, unknown, UsedPromotionReqBody>,
  res: Response
) => {
  const { account_id, role } = req.decoded_authorization as TokenPayload
  const { customer_id, promotion_id, order_group_ids } = req.body
  if (!isStaffRole(role) && customer_id !== account_id) {
    res.status(HTTP_STATUS.FORBIDDEN).json({
      message: USERS_MESSAGES.UNAUTHORIZED
    })
    return
  }

  const result = await customerPromotionService.usedPromotion(customer_id, promotion_id, order_group_ids)

  if (!result) {
    res.status(HTTP_STATUS.NOT_FOUND).json({
      message: CUSTOMER_PROMOTION_MESSAGE.CUSTOMER_PROMOTION_NOT_FOUND
    })
    return
  }

  res.json({
    message: CUSTOMER_PROMOTION_MESSAGE.CUSTOMER_PROMOTION_USED,
    result: result
  })
}

export const deleteCustomerPromotionController = async (
  req: Request<ParamsDictionary, unknown, DeleteCustomerPromotionReqBody>,
  res: Response
) => {
  const { account_id, role } = req.decoded_authorization as TokenPayload
  const { customer_id, promotion_id } = req.body
  if (!isStaffRole(role) && customer_id !== account_id) {
    res.status(HTTP_STATUS.FORBIDDEN).json({
      message: USERS_MESSAGES.UNAUTHORIZED
    })
    return
  }

  const result = await customerPromotionService.deleteCustomerPromotion(customer_id, promotion_id)

  if (!result) {
    res.status(HTTP_STATUS.NOT_FOUND).json({
      message: CUSTOMER_PROMOTION_MESSAGE.CUSTOMER_PROMOTION_NOT_FOUND
    })
    return
  }

  res.json({
    message: CUSTOMER_PROMOTION_MESSAGE.CUSTOMER_PROMOTION_DELETED
  })
}
