import { NextFunction, Request, Response } from 'express'
import { checkSchema } from 'express-validator'
import { ObjectId } from 'mongodb'
import HTTP_STATUS from '~/constants/httpStatus'
import { DeliveryStatusValues, OrderStatusValues, OrderTypeValues } from '~/constants/type'
import { ErrorWithStatus } from '~/models/Error'
import { validate } from '~/utils/validation'

export const createOrderGroupValidator = validate(
  checkSchema(
    {
      order_type: {
        notEmpty: {
          errorMessage: 'order_type is required'
        },
        isIn: {
          options: [OrderTypeValues],
          errorMessage: 'Invalid order_type'
        }
      },
      table_number: {
        optional: { options: { nullable: true } },
        isInt: {
          options: { min: 1 },
          errorMessage: 'table_number must be a positive integer'
        },
        toInt: true
      },
      customer_id: {
        optional: { options: { nullable: true } },
        isString: true,
        custom: {
          options: (value: string) => {
            if (!ObjectId.isValid(value)) {
              throw new ErrorWithStatus({
                message: 'Invalid customer_id',
                status: HTTP_STATUS.BAD_REQUEST
              })
            }
            return true
          }
        }
      },
      guest_id: {
        optional: { options: { nullable: true } },
        isString: true,
        custom: {
          options: (value: string) => {
            if (!ObjectId.isValid(value)) {
              throw new ErrorWithStatus({
                message: 'Invalid guest_id',
                status: HTTP_STATUS.BAD_REQUEST
              })
            }
            return true
          }
        }
      },
      orders: {
        isArray: {
          options: { min: 1 },
          errorMessage: 'orders must be a non-empty array'
        },
        custom: {
          options: (items: unknown[]) => {
            for (const item of items) {
              if (!item || typeof item !== 'object') {
                throw new ErrorWithStatus({
                  message: 'Each order item must be an object',
                  status: HTTP_STATUS.BAD_REQUEST
                })
              }
              const { dish_id, quantity } = item as { dish_id?: unknown; quantity?: unknown }
              if (typeof dish_id !== 'string' || !ObjectId.isValid(dish_id)) {
                throw new ErrorWithStatus({
                  message: 'Each order item must have a valid dish_id',
                  status: HTTP_STATUS.BAD_REQUEST
                })
              }
              if (typeof quantity !== 'number' || !Number.isInteger(quantity) || quantity < 1 || quantity > 100) {
                throw new ErrorWithStatus({
                  message: 'Order quantity must be an integer between 1 and 100',
                  status: HTTP_STATUS.BAD_REQUEST
                })
              }
            }
            return true
          }
        }
      }
    },
    ['body']
  )
)

export const updateOrderValidator = validate(
  checkSchema(
    {
      order_id: {
        in: ['params'],
        custom: {
          options: (value: string) => {
            if (!ObjectId.isValid(value)) {
              throw new ErrorWithStatus({
                message: 'Invalid order_id',
                status: HTTP_STATUS.BAD_REQUEST
              })
            }
            return true
          }
        }
      },
      status: {
        in: ['body'],
        notEmpty: {
          errorMessage: 'status is required'
        },
        isIn: {
          options: [OrderStatusValues],
          errorMessage: 'Invalid order status'
        }
      },
      dish_id: {
        in: ['body'],
        optional: true,
        isString: true,
        custom: {
          options: (value: string) => {
            if (!ObjectId.isValid(value)) {
              throw new ErrorWithStatus({
                message: 'Invalid dish_id',
                status: HTTP_STATUS.BAD_REQUEST
              })
            }
            return true
          }
        }
      },
      quantity: {
        in: ['body'],
        notEmpty: {
          errorMessage: 'quantity is required'
        },
        isInt: {
          options: { min: 1, max: 100 },
          errorMessage: 'quantity must be an integer between 1 and 100'
        },
        toInt: true
      }
    },
    ['params', 'body']
  )
)

export const payOrdersValidator = validate(
  checkSchema(
    {
      customer_id: {
        optional: { options: { nullable: true } },
        isString: true,
        custom: {
          options: (value: string) => {
            if (!ObjectId.isValid(value)) {
              throw new ErrorWithStatus({
                message: 'Invalid customer_id',
                status: HTTP_STATUS.BAD_REQUEST
              })
            }
            return true
          }
        }
      },
      guest_id: {
        optional: { options: { nullable: true } },
        isString: true,
        custom: {
          options: (value: string) => {
            if (!ObjectId.isValid(value)) {
              throw new ErrorWithStatus({
                message: 'Invalid guest_id',
                status: HTTP_STATUS.BAD_REQUEST
              })
            }
            return true
          }
        }
      },
      is_customer: {
        optional: true,
        isBoolean: true
      }
    },
    ['body']
  )
)

export const updateDeliveryStatusValidator = validate(
  checkSchema(
    {
      order_group_id: {
        in: ['params'],
        custom: {
          options: (value: string) => {
            if (!ObjectId.isValid(value)) {
              throw new ErrorWithStatus({
                message: 'Invalid order_group_id',
                status: HTTP_STATUS.BAD_REQUEST
              })
            }
            return true
          }
        }
      },
      delivery_status: {
        in: ['body'],
        notEmpty: {
          errorMessage: 'delivery_status is required'
        },
        isIn: {
          options: [DeliveryStatusValues],
          errorMessage: 'Invalid delivery_status'
        }
      }
    },
    ['params', 'body']
  )
)

export const guestCreateOrderValidator = (req: Request, res: Response, next: NextFunction) => {
  const items = req.body
  if (!Array.isArray(items) || items.length === 0) {
    res.status(HTTP_STATUS.BAD_REQUEST).json({
      message: 'orders must be a non-empty array'
    })
    return
  }

  for (const item of items) {
    if (!item || typeof item !== 'object') {
      res.status(HTTP_STATUS.BAD_REQUEST).json({
        message: 'Each order item must be an object'
      })
      return
    }
    const { dish_id, quantity } = item as { dish_id?: unknown; quantity?: unknown }
    if (typeof dish_id !== 'string' || !ObjectId.isValid(dish_id)) {
      res.status(HTTP_STATUS.BAD_REQUEST).json({
        message: 'Each order item must have a valid dish_id'
      })
      return
    }
    if (typeof quantity !== 'number' || !Number.isInteger(quantity) || quantity < 1 || quantity > 100) {
      res.status(HTTP_STATUS.BAD_REQUEST).json({
        message: 'Order quantity must be an integer between 1 and 100'
      })
      return
    }
  }

  next()
}
