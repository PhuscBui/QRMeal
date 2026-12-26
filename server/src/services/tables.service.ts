import { ObjectId } from 'mongodb'
import HTTP_STATUS from '~/constants/httpStatus'
import { TABLES_MESSAGES } from '~/constants/messages'
import { Role, TableStatus } from '~/constants/type'
import { ErrorWithStatus } from '~/models/Error'
import {
  CancelReservationReqBody,
  CreateTableReqBody,
  PublicReserveTableReqBody,
  ReserveTableReqBody,
  UpdateStatusTableReqBody,
  UpdateTableReqBody
} from '~/models/requests/Table.request'
import Guest from '~/models/schemas/Guest.schema'
import { Table } from '~/models/schemas/Table.schema'
import { TableReservation } from '~/models/schemas/TableReservation.schema'
import databaseService from '~/services/databases.service'
import { randomId } from '~/utils/common'

class TablesService {
  async checkTableExist(number: number) {
    const result = await databaseService.tables.findOne({ number })
    return Boolean(result)
  }

  async createTable(payload: CreateTableReqBody) {
    const token = randomId()
    const result = await databaseService.tables.insertOne(
      new Table({
        number: payload.number,
        capacity: payload.capacity,
        status: payload.status,
        token,
        location: payload.location,
        reservation: null,
        x: payload.x,
        y: payload.y,
        shape: payload.shape
      })
    )
    return await databaseService.tables.findOne({ _id: result.insertedId })
  }

  async getTables(includeToken = false) {
    return await databaseService.tables
      .find({}, includeToken ? {} : { projection: { token: 0 } })
      .toArray()
  }

  async getTable(number: number, includeToken = false) {
    return await databaseService.tables.findOne(
      { number },
      includeToken ? {} : { projection: { token: 0 } }
    )
  }

  async verifyTableToken(number: number, token: string) {
    return await databaseService.tables.findOne(
      { number, token },
      { projection: { token: 0 } }
    )
  }

  async updateTable(number: number, payload: UpdateTableReqBody) {
    const updateFields: any = {
      capacity: payload.capacity,
      status: payload.status,
      location: payload.location
    }
    
    // Only update x, y, shape if they are provided
    if (payload.x !== undefined) updateFields.x = payload.x
    if (payload.y !== undefined) updateFields.y = payload.y
    if (payload.shape !== undefined) updateFields.shape = payload.shape
    
    if (payload.changeToken) {
      const token = randomId()
      const [table] = await Promise.all([
        databaseService.tables.findOneAndUpdate(
          {
            number
          },
          {
            $set: {
              ...updateFields,
              token
            },
            $currentDate: { updated_at: true }
          },
          { returnDocument: 'after' }
        ),
        databaseService.guests.updateMany(
          { table_number: number },
          {
            $set: {
              refresh_token: null,
              refresh_token_exp: null
            }
          }
        )
      ])
      return table
    }
    return await databaseService.tables.findOneAndUpdate(
      {
        number
      },
      {
        $set: updateFields,
        $currentDate: { updated_at: true }
      },
      { returnDocument: 'after' }
    )
  }

  async deleteTable(number: number) {
    return await databaseService.tables.findOneAndDelete({ number })
  }

  async reserveTable(payload: ReserveTableReqBody, account_id: string, role: string) {
    const table = await databaseService.tables.findOne({ number: payload.table_number })
    if (!table) {
      throw new ErrorWithStatus({
        message: TABLES_MESSAGES.TABLE_NOT_FOUND,
        status: HTTP_STATUS.NOT_FOUND
      })
    }
    if (table.status !== TableStatus.Available) {
      throw new ErrorWithStatus({
        message: TABLES_MESSAGES.TABLE_NOT_AVAILABLE,
        status: HTTP_STATUS.BAD_REQUEST
      })
    }

    const isStaff = role === Role.Owner || role === Role.Employee
    let reservation: TableReservation
    if (role === Role.Customer) {
      reservation = new TableReservation({
        customer_id: new ObjectId(account_id),
        guest_id: null,
        reservation_time: payload.reservation_time,
        note: payload.note,
        is_customer: true
      })
    } else if (role === Role.Guest) {
      reservation = new TableReservation({
        customer_id: null,
        guest_id: new ObjectId(account_id),
        reservation_time: payload.reservation_time,
        note: payload.note,
        is_customer: false
      })
    } else if (payload.is_customer && payload.customer_id) {
      reservation = new TableReservation({
        customer_id: new ObjectId(payload.customer_id),
        guest_id: null,
        reservation_time: payload.reservation_time,
        note: payload.note,
        is_customer: true
      })
    } else if (payload.guest_id) {
      reservation = new TableReservation({
        customer_id: null,
        guest_id: new ObjectId(payload.guest_id),
        reservation_time: payload.reservation_time,
        note: payload.note,
        is_customer: false
      })
    } else {
      throw new ErrorWithStatus({
        message: TABLES_MESSAGES.TABLE_NOT_AVAILABLE,
        status: HTTP_STATUS.BAD_REQUEST
      })
    }

    const result = await databaseService.tables.findOneAndUpdate(
      { number: payload.table_number, status: TableStatus.Available },
      { $set: { reservation, status: TableStatus.Reserved }, $currentDate: { updated_at: true } },
      { returnDocument: 'after', projection: isStaff ? {} : { token: 0 } }
    )
    if (!result) {
      throw new ErrorWithStatus({
        message: TABLES_MESSAGES.TABLE_NOT_AVAILABLE,
        status: HTTP_STATUS.BAD_REQUEST
      })
    }
    return result
  }

  async publicReserveTable(payload: PublicReserveTableReqBody) {
    const table = await databaseService.tables.findOne({ number: payload.table_number })
    if (!table) {
      throw new ErrorWithStatus({
        message: TABLES_MESSAGES.TABLE_NOT_FOUND,
        status: HTTP_STATUS.NOT_FOUND
      })
    }
    if (table.status !== TableStatus.Available) {
      throw new ErrorWithStatus({
        message: TABLES_MESSAGES.TABLE_NOT_AVAILABLE,
        status: HTTP_STATUS.BAD_REQUEST
      })
    }

    const guestResult = await databaseService.guests.insertOne(
      new Guest({
        name: payload.name,
        phone: payload.phone,
        table_number: payload.table_number,
        role: Role.Guest
      })
    )

    const reservation = new TableReservation({
      guest_id: guestResult.insertedId,
      customer_id: null,
      reservation_time: new Date(payload.reservation_time),
      note: payload.note || '',
      is_customer: false
    })

    const result = await databaseService.tables.findOneAndUpdate(
      { number: payload.table_number, status: TableStatus.Available },
      { $set: { reservation, status: TableStatus.Reserved }, $currentDate: { updated_at: true } },
      { returnDocument: 'after', projection: { token: 0 } }
    )
    if (!result) {
      // Clean up orphan guest if another request reserved the table concurrently
      await databaseService.guests.deleteOne({ _id: guestResult.insertedId })
      throw new ErrorWithStatus({
        message: TABLES_MESSAGES.TABLE_NOT_AVAILABLE,
        status: HTTP_STATUS.BAD_REQUEST
      })
    }
    return result
  }

  async cancelReservation(payload: CancelReservationReqBody, account_id: string, role: string) {
    const isStaff = role === Role.Employee || role === Role.Owner
    const table = await databaseService.tables.findOne({ number: payload.table_number })
    if (!table) {
      throw new ErrorWithStatus({
        message: TABLES_MESSAGES.TABLE_NOT_FOUND,
        status: HTTP_STATUS.NOT_FOUND
      })
    }

    if (!table.reservation) {
      throw new ErrorWithStatus({
        message: TABLES_MESSAGES.TABLE_NOT_RESERVED,
        status: HTTP_STATUS.BAD_REQUEST
      })
    }

    const isOwner =
      (table.reservation.is_customer && table.reservation.customer_id?.toString() === account_id) ||
      (!table.reservation.is_customer && table.reservation.guest_id?.toString() === account_id)

    if (!isStaff && !isOwner) {
      throw new ErrorWithStatus({
        message: TABLES_MESSAGES.YOU_ARE_NOT_ALLOWED_TO_CANCEL_THIS_RESERVATION,
        status: HTTP_STATUS.FORBIDDEN
      })
    }

    return await databaseService.tables.findOneAndUpdate(
      { number: payload.table_number },
      {
        $set: { reservation: null, status: TableStatus.Available, current_customer_id: null },
        $currentDate: { updated_at: true }
      },
      { returnDocument: 'after', projection: isStaff ? {} : { token: 0 } }
    )
  }

  async updateStatusTable(account_id: string, role: string, number: number, payload: UpdateStatusTableReqBody) {
    const isStaff = role === Role.Employee || role === Role.Owner
    const table = await databaseService.tables.findOne({ number })

    if (!table) {
      throw new ErrorWithStatus({
        message: TABLES_MESSAGES.TABLE_NOT_FOUND,
        status: HTTP_STATUS.NOT_FOUND
      })
    }

    if (!isStaff) {
      const isReservationOwner =
        table.reservation?.customer_id?.toString() === account_id ||
        table.reservation?.guest_id?.toString() === account_id
      const isCheckingInOwnReservation =
        table.status === TableStatus.Reserved && payload.status === TableStatus.Occupied && isReservationOwner

      let isGuestOccupyingOwnTable = false
      if (role === Role.Guest && payload.status === TableStatus.Occupied && ObjectId.isValid(account_id)) {
        const guest = await databaseService.guests.findOne({ _id: new ObjectId(account_id) })
        if (guest && guest.table_number === number) {
          if (table.status === TableStatus.Occupied) {
            return await databaseService.tables.findOne({ number }, { projection: { token: 0 } })
          }
          isGuestOccupyingOwnTable = table.status === TableStatus.Available
        }
      }

      if (!isCheckingInOwnReservation && !isGuestOccupyingOwnTable) {
        throw new ErrorWithStatus({
          message: TABLES_MESSAGES.YOU_ARE_NOT_ALLOWED_TO_UPDATE_THIS_TABLE_STATUS,
          status: HTTP_STATUS.FORBIDDEN
        })
      }
    }

    if (table.status === payload.status) {
      throw new ErrorWithStatus({
        message: TABLES_MESSAGES.TABLE_STATUS_NOT_CHANGED,
        status: HTTP_STATUS.BAD_REQUEST
      })
    }

    if (payload.status === TableStatus.Occupied && account_id === table.reservation?.customer_id?.toString()) {
      return await databaseService.tables.findOneAndUpdate(
        { number },
        {
          $set: { status: payload.status, reservation: null, current_customer_id: new ObjectId(account_id) },
          $currentDate: { updated_at: true }
        },
        { returnDocument: 'after', projection: isStaff ? {} : { token: 0 } }
      )
    }

    return await databaseService.tables.findOneAndUpdate(
      { number },
      { $set: { status: payload.status, reservation: null }, $currentDate: { updated_at: true } },
      { returnDocument: 'after', projection: isStaff ? {} : { token: 0 } }
    )
  }
}

const tablesService = new TablesService()
export default tablesService
