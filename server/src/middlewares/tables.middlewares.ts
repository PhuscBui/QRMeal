import { checkSchema, ParamSchema } from 'express-validator'

import { TABLES_MESSAGES } from '~/constants/messages'
import { TableStatusValues } from '~/constants/type'
import tablesService from '~/services/tables.service'
import { validate } from '~/utils/validation'

const capacitySchema: ParamSchema = {
  notEmpty: {
    errorMessage: TABLES_MESSAGES.TABLE_CAPACITY_IS_REQUIRED
  },
  isNumeric: {
    errorMessage: TABLES_MESSAGES.TABLE_CAPACITY_MUST_BE_A_NUMBER
  },
  isInt: {
    options: { min: 1 },
    errorMessage: TABLES_MESSAGES.TABLE_CAPACITY_MUST_BE_GREATER_THAN_0
  }
}

const statusSchema: ParamSchema = {
  notEmpty: {
    errorMessage: TABLES_MESSAGES.TABLE_STATUS_IS_REQUIRED
  },
  isString: {
    errorMessage: TABLES_MESSAGES.TABLE_STATUS_MUST_BE_A_STRING
  },
  isLength: {
    options: { min: 1 },
    errorMessage: TABLES_MESSAGES.TABLE_STATUS_LENGTH_MUST_BE_GREATER_THAN_0
  },
  isIn: {
    options: [TableStatusValues],
    errorMessage: TABLES_MESSAGES.TABLE_STATUS_MUST_BE_AVAILABLE_OR_HIDDEN_OR_RESERVED_OR_OCCUPIED
  }
}

export const createTableValidator = validate(
  checkSchema(
    {
      number: {
        notEmpty: {
          errorMessage: TABLES_MESSAGES.TABLE_NUMBER_IS_REQUIRED
        },
        isNumeric: {
          errorMessage: TABLES_MESSAGES.TABLE_NUMBER_MUST_BE_A_NUMBER
        },
        isInt: {
          options: { min: 1 },
          errorMessage: TABLES_MESSAGES.TABLE_NUMBER_MUST_BE_GREATER_THAN_0
        },
        custom: {
          options: async (value) => {
            const isExists = await tablesService.checkTableExist(Number(value))
            if (isExists) {
              return Promise.reject(TABLES_MESSAGES.TABLE_NUMBER_IS_EXISTS)
            }
            return Promise.resolve()
          }
        }
      },
      capacity: capacitySchema,
      status: statusSchema
    },
    ['body']
  )
)

export const updateTableValidator = validate(
  checkSchema(
    {
      capacity: capacitySchema,
      status: statusSchema,
      changeToken: {
        optional: true,
        isBoolean: {
          errorMessage: TABLES_MESSAGES.CHANGE_TOKEN_MUST_BE_A_BOOLEAN
        }
      }
    },
    ['body']
  )
)

export const reserveTableValidator = validate(
  checkSchema(
    {
      table_number: {
        notEmpty: {
          errorMessage: TABLES_MESSAGES.TABLE_NUMBER_IS_REQUIRED
        },
        isNumeric: {
          errorMessage: TABLES_MESSAGES.TABLE_NUMBER_MUST_BE_A_NUMBER
        },
        isInt: {
          errorMessage: TABLES_MESSAGES.TABLE_NUMBER_MUST_BE_A_NUMBER
        },
        custom: {
          options: async (value) => {
            const isExists = await tablesService.checkTableExist(Number(value))
            if (!isExists) {
              return Promise.reject(TABLES_MESSAGES.TABLE_NOT_FOUND)
            }
            return Promise.resolve()
          }
        }
      },
      reservation_time: {
        notEmpty: {
          errorMessage: TABLES_MESSAGES.RESERVATION_TIME_IS_REQUIRED
        }
      },
      note: {
        optional: true,
        isString: {
          errorMessage: TABLES_MESSAGES.NOTE_MUST_BE_A_STRING
        }
      }
    },
    ['body']
  )
)

export const updateStatusTableValidator = validate(
  checkSchema(
    {
      status: statusSchema
    },
    ['body']
  )
)

export const verifyTableTokenValidator = validate(
  checkSchema(
    {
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
      token: {
        notEmpty: {
          errorMessage: 'Table token is required'
        },
        isString: {
          errorMessage: 'Table token must be a string'
        },
        trim: true
      }
    },
    ['body']
  )
)

export const publicReserveTableValidator = validate(
  checkSchema(
    {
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
          errorMessage: 'Name is required'
        },
        isString: {
          errorMessage: 'Name must be a string'
        },
        isLength: {
          options: { min: 1, max: 100 },
          errorMessage: 'Name length must be between 1 and 100'
        },
        trim: true
      },
      phone: {
        notEmpty: {
          errorMessage: 'Phone is required'
        },
        isString: {
          errorMessage: 'Phone must be a string'
        },
        isLength: {
          options: { min: 10, max: 11 },
          errorMessage: 'Phone length must be between 10 and 11'
        },
        trim: true
      },
      reservation_time: {
        notEmpty: {
          errorMessage: TABLES_MESSAGES.RESERVATION_TIME_IS_REQUIRED
        }
      },
      note: {
        optional: true,
        isString: {
          errorMessage: TABLES_MESSAGES.NOTE_MUST_BE_A_STRING
        }
      }
    },
    ['body']
  )
)
