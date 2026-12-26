import { NextFunction, Response, Request } from 'express'
import { checkSchema, ParamSchema } from 'express-validator'
import { JsonWebTokenError } from 'jsonwebtoken'
import { capitalize } from 'lodash'
import { envConfig } from '~/config'
import HTTP_STATUS from '~/constants/httpStatus'
import { USERS_MESSAGES } from '~/constants/messages'
import { TokenType } from '~/constants/type'
import { ErrorWithStatus } from '~/models/Error'
import databaseService from '~/services/databases.service'
import { verifyAccessToken } from '~/utils/common'
import { hashPassword, verifyPassword } from '~/utils/crypto'
import { verifyToken } from '~/utils/jwt'
import { validate } from '~/utils/validation'

const passwordSchema: ParamSchema = {
  notEmpty: {
    errorMessage: USERS_MESSAGES.PASSWORD_IS_REQUIRED
  },
  isString: {
    errorMessage: USERS_MESSAGES.PASSWORD_IS_MUST_BE_A_STRING
  },
  isLength: {
    options: { min: 6, max: 100 },
    errorMessage: USERS_MESSAGES.PASSWORD_LENGTH_MUST_BE_FROM_6_TO_50
  },
  isStrongPassword: {
    options: {
      minLength: 6,
      minLowercase: 1,
      minUppercase: 1,
      minNumbers: 1,
      minSymbols: 1
    },
    errorMessage: USERS_MESSAGES.PASSWORD_MUST_BE_A_STRONG
  }
}

export const loginValidator = validate(
  checkSchema(
    {
      email: {
        isEmail: {
          errorMessage: USERS_MESSAGES.EMAIL_IS_VALID
        },
        notEmpty: {
          errorMessage: USERS_MESSAGES.EMAIL_IS_REQUIRED
        },
        trim: true,
        custom: {
          options: async (value, { req }) => {
            const user = await databaseService.accounts.findOne({ email: value })
            if (user === null) {
              return Promise.reject(new Error(USERS_MESSAGES.EMAIL_OR_PASSWORD_IS_INCORRECT))
            }
            const { isValid, needsRehash } = verifyPassword(req.body.password, user.password)
            if (!isValid) {
              return Promise.reject(new Error(USERS_MESSAGES.EMAIL_OR_PASSWORD_IS_INCORRECT))
            }
            if (needsRehash) {
              // Transparently upgrade legacy SHA-256 hash to scrypt on successful login
              databaseService.accounts
                .updateOne({ _id: user._id }, { $set: { password: hashPassword(req.body.password) } })
                .catch((err) => console.error('Failed to rehash password:', err))
            }
            req.user = user
            return Promise.resolve()
          }
        }
      },
      password: passwordSchema
    },
    ['body']
  )
)

export const accessTokenValidator = validate(
  checkSchema(
    {
      Authorization: {
        notEmpty: {
          errorMessage: USERS_MESSAGES.ACCESS_TOKEN_IS_REQUIRED
        },
        custom: {
          options: async (value: string, { req }) => {
            const access_token = value.split(' ')[1]
            return await verifyAccessToken(access_token, req as Request)
          }
        }
      }
    },
    ['headers']
  )
)

export const refreshTokenValidator = validate(
  checkSchema(
    {
      refresh_token: {
        notEmpty: {
          errorMessage: USERS_MESSAGES.REFRESH_TOKEN_IS_REQUIRED
        },
        isString: {
          errorMessage: USERS_MESSAGES.REFRESH_TOKEN_IS_MUST_BE_A_STRING
        },
        custom: {
          options: async (value, { req }) => {
            try {
              const [decoded_refresh_token, refresh_token] = await Promise.all([
                verifyToken({ token: value, secretOrPublicKey: envConfig.refreshTokenSecret }),
                databaseService.refreshTokens.findOne({ token: value })
              ])
              if (decoded_refresh_token.token_type !== TokenType.RefreshToken) {
                throw new ErrorWithStatus({
                  message: USERS_MESSAGES.USED_REFRESH_TOKEN_OR_NOT_EXISTS,
                  status: HTTP_STATUS.UNAUTHORIZED
                })
              }
              if (!refresh_token) {
                throw new ErrorWithStatus({
                  message: USERS_MESSAGES.USED_REFRESH_TOKEN_OR_NOT_EXISTS,
                  status: HTTP_STATUS.UNAUTHORIZED
                })
              }
              req.decoded_refresh_token = decoded_refresh_token
            } catch (error) {
              if (error instanceof JsonWebTokenError) {
                throw new ErrorWithStatus({
                  message: capitalize(error.message),
                  status: HTTP_STATUS.UNAUTHORIZED
                })
              }

              throw error
            }
            return true
          }
        }
      }
    },
    ['body']
  )
)

export const optionalAccessTokenValidator = async (req: Request, res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization

  // If no valid Bearer Authorization header, just continue as unauthenticated
  if (typeof authHeader !== 'string' || !authHeader.startsWith('Bearer ')) {
    return next()
  }

  const accessToken = authHeader.slice('Bearer '.length).trim()

  try {
    if (accessToken) {
      const decodedAccessToken = await verifyToken({
        token: accessToken,
        secretOrPublicKey: envConfig.accessTokenSecret
      })

      if (decodedAccessToken.token_type === TokenType.AccessToken) {
        req.decoded_authorization = decodedAccessToken
      }
    }
  } catch {
    // Optional auth: continue without attaching decoded_authorization
  }

  next()
}
