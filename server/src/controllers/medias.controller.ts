import { Request, Response } from 'express'
import path from 'path'
import { UPLOAD_IMAGE_DIR } from '~/constants/dir'
import HTTP_STATUS from '~/constants/httpStatus'
import { COMMON_MESSAGES } from '~/constants/messages'
import { uploadBufferToCloudinary } from '~/middlewares/upload.middlewares'

export const uploadImageController = async (req: Request, res: Response) => {
  try {
    if (!req.file || !req.file.buffer) {
      res.status(HTTP_STATUS.BAD_REQUEST).json({
        message: 'No file uploaded'
      })
      return
    }

    const url = await uploadBufferToCloudinary(req.file.buffer)

    res.status(HTTP_STATUS.OK).json({
      message: 'File uploaded successfully',
      result: url
    })
  } catch (error) {
    console.error('Upload error:', error)
    res.status(HTTP_STATUS.INTERNAL_SERVER_ERROR).json({
      message: 'Error uploading file'
    })
  }
}

export const serveImageController = (req: Request, res: Response) => {
  const name = req.params.name
  if (
    !name ||
    typeof name !== 'string' ||
    path.basename(name) !== name ||
    name.includes('..') ||
    name.includes('\0')
  ) {
    res.status(HTTP_STATUS.BAD_REQUEST).send({
      message: COMMON_MESSAGES.IMAGE_NOT_FOUND
    })
    return
  }

  const baseDir = path.resolve(UPLOAD_IMAGE_DIR)
  const targetPath = path.resolve(baseDir, name)
  if (!targetPath.startsWith(baseDir + path.sep)) {
    res.status(HTTP_STATUS.BAD_REQUEST).send({
      message: COMMON_MESSAGES.IMAGE_NOT_FOUND
    })
    return
  }

  res.sendFile(targetPath, (err) => {
    if (err) {
      res.status(HTTP_STATUS.NOT_FOUND).send({
        message: COMMON_MESSAGES.IMAGE_NOT_FOUND
      })
    }
  })
}
