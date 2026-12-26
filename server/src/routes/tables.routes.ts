import { Router } from 'express'
import {
  cancelReservationController,
  createTableController,
  deleteTableController,
  getTableController,
  getTablesController,
  publicReserveTableController,
  reserveTableController,
  updateStatusTableController,
  updateTableController,
  verifyTableTokenController
} from '~/controllers/tables.controller'
import { isAdminValidator, isEmployeeValidator } from '~/middlewares/account.middlewares'
import { accessTokenValidator, optionalAccessTokenValidator } from '~/middlewares/auth.middlewares'
import { filterMiddleware } from '~/middlewares/common.middlewares'
import { authRateLimiter } from '~/middlewares/rate-limit.middlewares'
import {
  createTableValidator,
  publicReserveTableValidator,
  reserveTableValidator,
  updateStatusTableValidator,
  updateTableValidator,
  verifyTableTokenValidator
} from '~/middlewares/tables.middlewares'
import { UpdateTableReqBody } from '~/models/requests/Table.request'
import { wrapRequestHandler } from '~/utils/handlers'

const tablesRouter = Router()

/**
 * Description. Create table
 * Path:  /
 * Method: POST
 * Request: Body : Table
 */
tablesRouter.post(
  '/',
  accessTokenValidator,
  isAdminValidator,
  createTableValidator,
  wrapRequestHandler(createTableController)
)

/**
 * Description. Get all tables
 * Path:  /
 * Method: GET
 */
tablesRouter.get('/', optionalAccessTokenValidator, wrapRequestHandler(getTablesController))

/**
 * Description. Verify table QR token without exposing table tokens publicly
 * Path:  /verify-token
 * Method: POST
 */
tablesRouter.post(
  '/verify-token',
  authRateLimiter,
  verifyTableTokenValidator,
  wrapRequestHandler(verifyTableTokenController)
)

/**
 * Description. Public guest reservation (does not issue dine-in auth tokens)
 * Path:  /reserve-guest
 * Method: POST
 */
tablesRouter.post(
  '/reserve-guest',
  authRateLimiter,
  publicReserveTableValidator,
  wrapRequestHandler(publicReserveTableController)
)

/**
 * Description. Get detail table by number
 * Path:  /:number
 * Method: GET
 * Request: Params : number
 */
tablesRouter.get('/:number', optionalAccessTokenValidator, wrapRequestHandler(getTableController))

/**
 * Description. Update table by number
 * Path:  /:number
 * Method: PATCH
 * Request: Params : number
 * Request: Body : Table
 */
tablesRouter.put(
  '/:number',
  accessTokenValidator,
  isEmployeeValidator,
  updateTableValidator,
  filterMiddleware<UpdateTableReqBody>(['status', 'capacity', 'changeToken', 'location', 'x', 'y', 'shape']),
  wrapRequestHandler(updateTableController)
)

/**
 * Description. Delete table by number
 * Path:  /:number
 * Method: DELETE
 * Request: Params : number
 */
tablesRouter.delete('/:number', accessTokenValidator, isEmployeeValidator, wrapRequestHandler(deleteTableController))

/**
 * Description. Reserve table
 * Path:  /reserve
 * Method: POST
 * Request: Body : Table
 */
tablesRouter.post('/reserve', accessTokenValidator, reserveTableValidator, wrapRequestHandler(reserveTableController))

/**
 * Description. Cancel reservation
 * Path:  /cancel-reservation
 * Method: POST
 * Request: Body : Table
 */
tablesRouter.post('/cancel-reservation', accessTokenValidator, wrapRequestHandler(cancelReservationController))

/**
 * Description. Update table status
 * Path:  /:number/status
 * Method: PATCH
 * Request: Params : number
 * Request: Body : status
 */
tablesRouter.put(
  '/:number/status',
  accessTokenValidator,
  updateStatusTableValidator,
  wrapRequestHandler(updateStatusTableController)
)

export default tablesRouter
