import { v2 as cloudinary } from 'cloudinary';
import env from './env.js';
import AppError from '../utils/AppError.js';

export function isCloudinaryConfigured() {
  return Boolean(
    env.CLOUDINARY_CLOUD_NAME && env.CLOUDINARY_API_KEY && env.CLOUDINARY_API_SECRET
  );
}

if (isCloudinaryConfigured()) {
  cloudinary.config({
    cloud_name: env.CLOUDINARY_CLOUD_NAME,
    api_key: env.CLOUDINARY_API_KEY,
    api_secret: env.CLOUDINARY_API_SECRET,
    secure: true,
  });
}

export async function uploadToCloudinary(filePathOrBuffer, { folder = 'khelsetu', resourceType = 'auto' } = {}) {
  if (!isCloudinaryConfigured()) {
    throw new AppError('Cloudinary storage is not configured in environment variables', 503, {
      code: 'CLOUDINARY_NOT_CONFIGURED',
    });
  }

  if (Buffer.isBuffer(filePathOrBuffer)) {
    return new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        { folder, resource_type: resourceType },
        (error, result) => {
          if (error) return reject(error);
          resolve(result);
        }
      );
      stream.end(filePathOrBuffer);
    });
  }

  return cloudinary.uploader.upload(filePathOrBuffer, {
    folder,
    resource_type: resourceType,
  });
}

export async function deleteFromCloudinary(publicId, { resourceType = 'image' } = {}) {
  if (!isCloudinaryConfigured() || !publicId) return null;
  return cloudinary.uploader.destroy(publicId, { resource_type: resourceType });
}

export { cloudinary };
export default cloudinary;
