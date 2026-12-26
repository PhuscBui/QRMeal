import { Request, Response } from 'express'
import { ObjectId } from 'mongodb'
import chatService from '~/services/chat.service'
import gptService from '~/services/gpt.service'
import HTTP_STATUS from '~/constants/httpStatus'
import { CHAT_MESSAGES, USERS_MESSAGES } from '~/constants/messages'
import { ErrorWithStatus } from '~/models/Error'
import { TokenPayload } from '~/models/requests/Account.request'
import socketService from '~/utils/socket'
import { ManagerRoom, Role } from '~/constants/type'

async function assertCanAccessSession(sessionId: string, decoded?: TokenPayload) {
  if (!sessionId || typeof sessionId !== 'string' || !ObjectId.isValid(sessionId)) {
    throw new ErrorWithStatus({
      message: 'Invalid session ID',
      status: HTTP_STATUS.BAD_REQUEST
    })
  }

  const session = await chatService.getSessionById(sessionId)
  if (!session) {
    throw new ErrorWithStatus({
      message: 'Session not found',
      status: HTTP_STATUS.NOT_FOUND
    })
  }

  const isStaff = decoded?.role === Role.Owner || decoded?.role === Role.Employee

  if (session.guest_id) {
    if (!isStaff && decoded?.account_id !== session.guest_id.toString()) {
      throw new ErrorWithStatus({
        message: USERS_MESSAGES.UNAUTHORIZED,
        status: HTTP_STATUS.FORBIDDEN
      })
    }
  } else if (session.customer_id) {
    if (!isStaff && decoded?.account_id !== session.customer_id.toString()) {
      throw new ErrorWithStatus({
        message: USERS_MESSAGES.UNAUTHORIZED,
        status: HTTP_STATUS.FORBIDDEN
      })
    }
  }

  return { session, isStaff }
}

export const createChatSessionController = async (req: Request, res: Response) => {
  const decoded = req.decoded_authorization

  let accountId: string | undefined
  let accountType: 'guest' | 'customer' | 'anonymous' = 'anonymous'

  if (decoded) {
    accountId = decoded.account_id
    accountType = decoded.role === Role.Customer ? 'customer' : 'guest'
  }

  const session = await chatService.createSession(accountId, accountType)

  res.json({
    message: CHAT_MESSAGES.CREATE_SESSION_SUCCESS,
    result: session
  })
}

export const getOrCreateGuestSessionController = async (req: Request, res: Response) => {
  const { account_id } = req.decoded_authorization as TokenPayload
  const session = await chatService.getOrCreateSessionForGuest(account_id)

  res.json({
    message: CHAT_MESSAGES.GET_SESSION_SUCCESS,
    result: session
  })
}

export const getOrCreateCustomerSessionController = async (req: Request, res: Response) => {
  const { account_id } = req.decoded_authorization as TokenPayload
  const session = await chatService.getOrCreateSessionForCustomer(account_id)

  res.json({
    message: CHAT_MESSAGES.GET_SESSION_SUCCESS,
    result: session
  })
}

export const getOrCreateAnonymousSessionController = async (req: Request, res: Response) => {
  const { anonymousId } = req.body

  if (typeof anonymousId !== 'string' || anonymousId.trim().length === 0 || anonymousId.length > 128) {
    res.status(HTTP_STATUS.BAD_REQUEST).json({
      message: 'Valid anonymous ID string is required'
    })
    return
  }

  const session = await chatService.getOrCreateAnonymousSession(anonymousId.trim())

  res.json({
    message: CHAT_MESSAGES.GET_SESSION_SUCCESS,
    result: session
  })
}

export const listChatSessionsController = async (req: Request, res: Response) => {
  const limit = Math.min(Math.max(Number(req.query.limit) || 20, 1), 100)
  const page = Math.max(Number(req.query.page) || 1, 1)

  const result = await chatService.listSessions(limit, page)

  res.json({
    message: CHAT_MESSAGES.LIST_SESSIONS_SUCCESS,
    result
  })
}

export const endChatSessionController = async (req: Request, res: Response) => {
  const { sessionId } = req.params
  await assertCanAccessSession(sessionId, req.decoded_authorization)
  await chatService.endSession(sessionId)

  res.json({
    message: CHAT_MESSAGES.END_SESSION_SUCCESS
  })
}

export const listChatMessagesController = async (req: Request, res: Response) => {
  const { sessionId } = req.params
  await assertCanAccessSession(sessionId, req.decoded_authorization)

  const limit = Math.min(Math.max(Number(req.query.limit) || 100, 1), 200)
  const before = typeof req.query.before === 'string' && ObjectId.isValid(req.query.before) ? req.query.before : undefined

  const messages = await chatService.listMessages(sessionId, limit, before)

  res.json({
    message: CHAT_MESSAGES.LIST_MESSAGES_SUCCESS,
    result: messages
  })
}

export const addChatMessageController = async (req: Request, res: Response) => {
  const { sessionId } = req.params
  const { message, sender = 'user' } = req.body

  const { isStaff } = await assertCanAccessSession(sessionId, req.decoded_authorization)

  if (typeof message !== 'string' || message.trim().length === 0 || message.length > 4000) {
    res.status(HTTP_STATUS.BAD_REQUEST).json({
      message: 'Message must be a non-empty string up to 4000 characters'
    })
    return
  }

  // Only verified staff may send messages as 'staff'
  const safeSender: 'user' | 'staff' = isStaff && sender === 'staff' ? 'staff' : 'user'

  const result = await chatService.addMessageWithGPT(sessionId, safeSender, message.trim())

  try {
    const serializeMessage = (msg: any) => ({
      _id: msg._id?.toString(),
      session_id: msg.session_id?.toString(),
      sender_type: msg.sender_type,
      message: msg.message,
      created_at: msg.created_at instanceof Date ? msg.created_at.toISOString() : msg.created_at
    })

    const userMessageSerialized = serializeMessage(result.userMessage)
    socketService.emitToRoom(ManagerRoom, 'chat:new-message', userMessageSerialized)

    if (result.botMessage) {
      const botMessageSerialized = serializeMessage(result.botMessage)
      socketService.emitToRoom(ManagerRoom, 'chat:new-message', botMessageSerialized)
    }
  } catch (error) {
    console.error('Failed to broadcast message to managers:', error)
  }

  res.json({
    message: CHAT_MESSAGES.SEND_MESSAGE_SUCCESS,
    result: result.userMessage,
    ...(result.botMessage && { botMessage: result.botMessage })
  })
}

// Debug endpoint for testing GPT (Admin only, disabled in production)
export const testGPTController = async (req: Request, res: Response) => {
  if (process.env.NODE_ENV === 'production') {
    res.status(HTTP_STATUS.NOT_FOUND).json({
      message: 'Not found'
    })
    return
  }

  const { message } = req.body

  if (typeof message !== 'string' || message.trim().length === 0 || message.length > 2000) {
    res.status(HTTP_STATUS.BAD_REQUEST).json({
      message: 'Message is required'
    })
    return
  }

  try {
    const response = await gptService.generateResponse(message.trim(), 'test-session')
    res.json({
      message: 'GPT test successful',
      result: response
    })
  } catch {
    res.status(HTTP_STATUS.INTERNAL_SERVER_ERROR).json({
      message: 'GPT test failed'
    })
  }
}
