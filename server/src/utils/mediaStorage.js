import fs from 'node:fs/promises';
import path from 'node:path';
import { isCloudinaryConfigured, uploadToCloudinary } from '../config/cloudinary.js';
import AppError from './AppError.js';

const MIME_TO_EXT = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'application/pdf': 'pdf',
};

/**
 * Persists a validated image buffer via Cloudinary or local uploads/ storage in development.
 */
export async function saveUploadedImage(file, { folder = 'general', prefix = 'img' } = {}) {
  if (!file) {
    throw new AppError('Please attach an image file (JPEG, PNG, or WebP)', 400, {
      code: 'FILE_REQUIRED',
    });
  }

  if (isCloudinaryConfigured()) {
    const uploaded = await uploadToCloudinary(file.buffer, {
      folder: `khelsetu/${folder}`,
      resourceType: 'image',
    });
    return { url: uploaded.secure_url, storage: 'cloudinary' };
  }

  const targetDir = path.resolve(process.cwd(), 'uploads', folder);
  await fs.mkdir(targetDir, { recursive: true });
  const ext = MIME_TO_EXT[file.mimetype] || 'png';
  const filename = `${prefix}_${Date.now()}.${ext}`;
  await fs.writeFile(path.join(targetDir, filename), file.buffer);
  return { url: `/uploads/${folder}/${filename}`, storage: 'local' };
}

/**
 * Persists a validated document or invoice/receipt buffer (PDF, JPEG, PNG, or WebP).
 */
export async function saveUploadedDocument(file, { folder = 'documents', prefix = 'doc' } = {}) {
  if (!file) {
    throw new AppError('Please attach a valid PDF or image document', 400, {
      code: 'FILE_REQUIRED',
    });
  }

  if (isCloudinaryConfigured()) {
    const uploaded = await uploadToCloudinary(file.buffer, {
      folder: `khelsetu/${folder}`,
      resourceType: file.mimetype === 'application/pdf' ? 'raw' : 'image',
    });
    return { url: uploaded.secure_url, storage: 'cloudinary' };
  }

  const targetDir = path.resolve(process.cwd(), 'uploads', folder);
  await fs.mkdir(targetDir, { recursive: true });
  const ext = MIME_TO_EXT[file.mimetype] || 'pdf';
  const filename = `${prefix}_${Date.now()}.${ext}`;
  await fs.writeFile(path.join(targetDir, filename), file.buffer);
  return { url: `/uploads/${folder}/${filename}`, storage: 'local' };
}
