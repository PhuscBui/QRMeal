import { Router } from 'express'
import {
  addChatMessageController,
  createChatSessionController,
  endChatSessionController,
  getOrCreateGuestSessionController,
  getOrCreateCustomerSessionController,
  getOrCreateAnonymousSessionController,
  listChatMessagesController,
  listChatSessionsController,
  testGPTController
} from '~/controllers/chat.controller'
import { isAdminValidator, isEmployeeValidator } from '~/middlewares/account.middlewares'
import { accessTokenValidator, optionalAccessTokenValidator } from '~/middlewares/auth.middlewares'
import { aiRateLimiter } from '~/middlewares/rate-limit.middlewares'
import { wrapRequestHandler } from '~/utils/handlers'

const chatRouter = Router()

// Staff list sessions (requires staff auth)
chatRouter.get('/sessions', accessTokenValidator, isEmployeeValidator, wrapRequestHandler(listChatSessionsController))

// Create session - optional auth (allows anonymous users, rate-limited)
chatRouter.post(
  '/sessions',
  aiRateLimiter,
  optionalAccessTokenValidator,
  wrapRequestHandler(createChatSessionController)
)

// Guest get or create current session (requires auth)
chatRouter.get('/sessions/me', accessTokenValidator, wrapRequestHandler(getOrCreateGuestSessionController))

// Customer get or create current session (requires auth)
chatRouter.get('/sessions/me/customer', accessTokenValidator, wrapRequestHandler(getOrCreateCustomerSessionController))

// Anonymous get or create session (no auth required, rate-limited)
chatRouter.post('/sessions/anonymous', aiRateLimiter, wrapRequestHandler(getOrCreateAnonymousSessionController))

// End session (requires auth + ownership/staff check in controller)
chatRouter.post('/sessions/:sessionId/end', accessTokenValidator, wrapRequestHandler(endChatSessionController))

// Messages - optional auth (allows anonymous users for anonymous-only sessions)
chatRouter.get(
  '/sessions/:sessionId/messages',
  optionalAccessTokenValidator,
  wrapRequestHandler(listChatMessagesController)
)
chatRouter.post(
  '/sessions/:sessionId/messages',
  aiRateLimiter,
  optionalAccessTokenValidator,
  wrapRequestHandler(addChatMessageController)
)

// Debug endpoint for testing GPT (Admin only, disabled in production)
chatRouter.post(
  '/test-gpt',
  accessTokenValidator,
  isAdminValidator,
  aiRateLimiter,
  wrapRequestHandler(testGPTController)
)

export default chatRouter
