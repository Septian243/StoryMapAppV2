import { v2 as cloudinary } from 'cloudinary';
import { env } from './env';
import { AppError } from '../middlewares/error.middleware';

cloudinary.config({
  cloud_name: env.CLOUDINARY_CLOUD_NAME,
  api_key: env.CLOUDINARY_API_KEY,
  api_secret: env.CLOUDINARY_API_SECRET,
});

export interface UploadedImageResult {
  imageUrl: string;
  publicId: string;
}

export async function uploadImageBuffer(
  buffer: Buffer,
  folder = 'storymapapp/stories',
): Promise<UploadedImageResult> {
  if (!env.CLOUDINARY_CLOUD_NAME || !env.CLOUDINARY_API_KEY || !env.CLOUDINARY_API_SECRET) {
    throw new AppError(500, 'CLOUDINARY_NOT_CONFIGURED', 'Cloudinary credentials are not configured');
  }

  return new Promise<UploadedImageResult>((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder,
        resource_type: 'image',
        format: 'webp',
      },
      (error, result) => {
        if (error || !result) {
          reject(
            new AppError(
              502,
              'MEDIA_UPLOAD_FAILED',
              error?.message ?? 'Failed to upload image to Cloudinary',
            ),
          );
          return;
        }
        resolve({
          imageUrl: result.secure_url,
          publicId: result.public_id,
        });
      },
    );

    stream.end(buffer);
  });
}

export async function destroyImage(publicId: string): Promise<void> {
  if (!publicId) return;
  if (!env.CLOUDINARY_CLOUD_NAME || !env.CLOUDINARY_API_KEY || !env.CLOUDINARY_API_SECRET) {
    return;
  }
  await cloudinary.uploader.destroy(publicId, { resource_type: 'image' });
}
