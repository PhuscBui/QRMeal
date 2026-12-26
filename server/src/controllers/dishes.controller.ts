import { Request, Response } from 'express'
import { ParamsDictionary } from 'express-serve-static-core'
import HTTP_STATUS from '~/constants/httpStatus'
import { DISHES_MESSAGE } from '~/constants/messages'
import { Role } from '~/constants/type'
import { TokenPayload } from '~/models/requests/Account.request'
import {
  CreateDishReqBody,
  DeleteDishParam,
  GetDishParam,
  ImageSearchReqBody,
  UpdateDishParam,
  UpdateDishReqBody
} from '~/models/requests/Dishes.request'
import dishesService from '~/services/dishes.service'
import recommendationsService from '~/services/recommendations.service'

export const getDishesController = async (req: Request<ParamsDictionary>, res: Response) => {
  const result = await dishesService.getDishes()
  res.json({
    message: DISHES_MESSAGE.DISHES_FETCHED,
    result: result
  })
}

export const getDishController = async (req: Request<GetDishParam>, res: Response) => {
  const result = req.dish
  res.json({
    message: DISHES_MESSAGE.DISH_FETCHED,
    result: result
  })
}

export const createDishController = async (
  req: Request<ParamsDictionary, unknown, CreateDishReqBody>,
  res: Response
) => {
  const result = await dishesService.createDish(req.body)
  res.status(HTTP_STATUS.CREATED).json({
    message: DISHES_MESSAGE.DISH_CREATED,
    result: result
  })
}

export const updateDishController = async (
  req: Request<UpdateDishParam, unknown, UpdateDishReqBody>,
  res: Response
) => {
  const result = await dishesService.updateDish(req.params.dishId, req.body)
  if (!result) {
    res.status(HTTP_STATUS.NOT_FOUND).json({
      message: DISHES_MESSAGE.DISH_NOT_FOUND
    })
    return
  }
  res.json({
    message: DISHES_MESSAGE.DISH_UPDATED,
    result: result
  })
}

export const deleteDishController = async (req: Request<DeleteDishParam>, res: Response) => {
  const result = await dishesService.deleteDish(req.params.dishId)
  if (!result) {
    res.status(HTTP_STATUS.NOT_FOUND).json({
      message: DISHES_MESSAGE.DISH_NOT_FOUND
    })
    return
  }
  res.json({
    message: DISHES_MESSAGE.DISH_DELETED,
    result: result
  })
}

const isSafePublicHttpUrl = (rawUrl: string): boolean => {
  try {
    const parsed = new URL(rawUrl)
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false
    const host = parsed.hostname.toLowerCase()
    if (
      host === 'localhost' ||
      host === '::1' ||
      host === '[::1]' ||
      host === '0.0.0.0' ||
      host.startsWith('127.') ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      host.startsWith('169.254.') ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host)
    ) {
      return false
    }
    return true
  } catch {
    return false
  }
}

export const imageSearchController = async (
  req: Request<ParamsDictionary, unknown, ImageSearchReqBody>,
  res: Response
) => {
  const { image_url, image_base64, maxResults } = req.body

  if (!image_url && !image_base64) {
    res.status(HTTP_STATUS.BAD_REQUEST).json({
      message: 'Either image_url or image_base64 is required'
    })
    return
  }

  if (image_url !== undefined) {
    if (typeof image_url !== 'string' || !isSafePublicHttpUrl(image_url)) {
      res.status(HTTP_STATUS.BAD_REQUEST).json({
        message: 'Invalid image_url'
      })
      return
    }
  }

  if (image_base64 !== undefined) {
    if (typeof image_base64 !== 'string' || image_base64.length === 0 || image_base64.length > 7_000_000) {
      res.status(HTTP_STATUS.BAD_REQUEST).json({
        message: 'Invalid image_base64 payload'
      })
      return
    }
  }

  const safeMaxResults = Math.min(Math.max(Number(maxResults) || 10, 1), 20)

  const result = await dishesService.searchDishByImage({
    image_url,
    image_base64,
    maxResults: safeMaxResults
  })

  res.json({
    message: DISHES_MESSAGE.DISH_IMAGE_SEARCH_SUCCESS,
    result
  })
}

export const getDishRecommendationsForMeController = async (req: Request, res: Response) => {
  const { account_id, role } = req.decoded_authorization as TokenPayload

  if (role !== Role.Customer) {
    res.status(HTTP_STATUS.FORBIDDEN).json({
      message: 'Chỉ khách hàng mới có lịch sử đặt hàng để gợi ý món'
    })
    return
  }

  const result = await recommendationsService.getRecommendationsForCustomer(account_id)

  res.json({
    message: 'Gợi ý món ăn theo lịch sử đặt hàng',
    result
  })
}
