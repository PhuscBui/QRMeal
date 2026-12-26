import { NextFunction, Request, Response } from 'express'
import { checkSchema } from 'express-validator'
import { TokenPayload } from '~/models/requests/Account.request'
import databaseService from '~/services/databases.service'
import { ObjectId } from 'mongodb'
import HTTP_STATUS from '~/constants/httpStatus'
import { COMMON_MESSAGES, TABLES_MESSAGES, USERS_MESSAGES } from '~/constants/messages'
import { Role } from '~/constants/type'
import { validate } from '~/utils/validation'

export const loginGuestValidator = validate(
  checkSchema(
    {
      token: {
        notEmpty: {
          errorMessage: 'Table token is required'
        },
        isString: {
          errorMessage: 'Table token must be a string'
        },
        trim: true
      },
      table_number: {
        notEmpty: {
          errorMessage: TABLES_MESSAGES.TABLE_NUMBER_IS_REQUIRED
        },
        isInt: {
          options: { min: 1 },
          errorMessage: TABLES_MESSAGES.TABLE_NUMBER_MUST_BE_GREATER_THAN_0
        },
        toInt: true
      },
      name: {
        notEmpty: {
          errorMessage: COMMON_MESSAGES.NAME_IS_REQUIRED
        },
        isString: {
          errorMessage: COMMON_MESSAGES.NAME_MUST_BE_A_STRING
        },
        isLength: {
          options: { min: 1, max: 100 },
          errorMessage: COMMON_MESSAGES.NAME_LENGTH_MUST_BE_FROM_3_TO_100
        },
        trim: true
      },
      phone: {
        optional: { options: { nullable: true } },
        isString: {
          errorMessage: USERS_MESSAGES.PHONE_MUST_BE_A_STRING
        },
        isLength: {
          options: { min: 0, max: 20 },
          errorMessage: USERS_MESSAGES.PHONE_LENGTH_MUST_BE_FROM_10_TO_11
        },
        trim: true
      }
    },
    ['body']
  )
)

export const isGuestValidator = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const account_id = req.decoded_authorization?.account_id
    if (!account_id || !ObjectId.isValid(account_id)) {
      res.status(HTTP_STATUS.FORBIDDEN).json({
        message: USERS_MESSAGES.UNAUTHORIZED
      })
      return
    }
    const user = await databaseService.guests.findOne({ _id: new ObjectId(account_id) })
    if (!user || user.role !== Role.Guest) {
      res.status(HTTP_STATUS.FORBIDDEN).json({
        message: USERS_MESSAGES.UNAUTHORIZED
      })
      return
    }

    next()
  } catch (error) {
    next(error)
  }
}
