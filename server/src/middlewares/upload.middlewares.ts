import multer from 'multer'
import cloudinary from '../config/cloudinary'

// Use memory storage and stream directly to Cloudinary v2 (replaces unmaintained multer-storage-cloudinary)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB file size limit
    files: 1
  },
  fileFilter: (req, file, cb) => {
    if (!file.mimetype.match(/^image\/(jpeg|jpg|png)$/)) {
      return cb(new Error('Only jpeg, jpg and png files are allowed'))
    }
    cb(null, true)
  }
})

export const uploadBufferToCloudinary = (buffer: Buffer): Promise<string> => {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: 'uploads',
        allowed_formats: ['jpg', 'jpeg', 'png'],
        resource_type: 'image',
        transformation: [
          {
            width: 1000,
            height: 1000,
            crop: 'limit',
            quality: 'auto:good',
            fetch_format: 'auto'
          }
        ],
        eager: [
          {
            width: 300,
            height: 300,
            crop: 'pad',
            background: 'white',
            format: 'jpg',
            quality: 'auto:good'
          }
        ],
        eager_async: true
      },
      (error, result) => {
        if (error || !result?.secure_url) {
          return reject(error || new Error('Failed to upload image to Cloudinary'))
        }
        resolve(result.secure_url)
      }
    )

    stream.end(buffer)
  })
}

export default upload
