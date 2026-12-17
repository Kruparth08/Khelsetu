import multer from 'multer';
import AppError from '../utils/AppError.js';

const MAX_IMAGE_BYTES = 2 * 1024 * 1024; // 2 MB
const ALLOWED_IMAGE_MIME = new Set(['image/jpeg', 'image/png', 'image/webp']);

const imageUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_IMAGE_BYTES,
    files: 1,
  },
  fileFilter(_req, file, cb) {
    if (!ALLOWED_IMAGE_MIME.has(file.mimetype)) {
      return cb(
        new AppError('Only JPEG, PNG, and WebP images are permitted', 400, {
          code: 'INVALID_FILE_TYPE',
        })
      );
    }
    return cb(null, true);
  },
});

export function createImageUploadMiddleware(fieldName = 'image') {
  return (req, res, next) => {
    imageUpload.single(fieldName)(req, res, (err) => {
      if (!err) return next();
      if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
          return next(
            new AppError('Uploaded image must be 2 MB or smaller', 400, {
              code: 'FILE_TOO_LARGE',
            })
          );
        }
        return next(new AppError(err.message, 400, { code: 'INVALID_FILE_UPLOAD' }));
      }
      return next(err);
    });
  };
}

export const handleAvatarUpload = createImageUploadMiddleware('photo');
export const handleAdminImageUpload = createImageUploadMiddleware('image');

const bulkImageUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_IMAGE_BYTES, files: 10 },
  fileFilter(_req, file, cb) {
    if (!ALLOWED_IMAGE_MIME.has(file.mimetype)) {
      return cb(
        new AppError('Only JPEG, PNG, and WebP images are permitted', 400, {
          code: 'INVALID_FILE_TYPE',
        })
      );
    }
    return cb(null, true);
  },
});

export function handleBulkGalleryUpload(req, res, next) {
  bulkImageUpload.array('images', 10)(req, res, (err) => {
    if (!err) return next();
    if (err instanceof multer.MulterError) {
      return next(new AppError(err.message, 400, { code: 'INVALID_FILE_UPLOAD' }));
    }
    return next(err);
  });
}

const DOC_MIME = new Set(['application/pdf', 'image/jpeg', 'image/png', 'image/webp']);
const docUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter(_req, file, cb) {
    if (!DOC_MIME.has(file.mimetype)) {
      return cb(
        new AppError('Only PDF, JPEG, PNG, and WebP verification documents are permitted', 400, {
          code: 'INVALID_FILE_TYPE',
        })
      );
    }
    return cb(null, true);
  },
});

export function handleVerificationDocUpload(req, res, next) {
  docUpload.single('document')(req, res, (err) => {
    if (!err) return next();
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return next(
          new AppError('Verification document must be 5 MB or smaller', 400, {
            code: 'FILE_TOO_LARGE',
          })
        );
      }
      return next(new AppError(err.message, 400, { code: 'INVALID_FILE_UPLOAD' }));
    }
    return next(err);
  });
}
