import imageCompression from 'browser-image-compression';

export const MAX_STORY_PHOTOS = 5;
export const MAX_STORY_PHOTO_WIDTH = 1280;
export const MAX_STORY_PHOTO_SIZE_MB = 0.3;

export async function compressStoryPhoto(file: File): Promise<File> {
  const compressed = await imageCompression(file, {
    maxWidthOrHeight: MAX_STORY_PHOTO_WIDTH,
    maxSizeMB: MAX_STORY_PHOTO_SIZE_MB,
    fileType: 'image/webp',
    useWebWorker: true,
  });

  const baseName = file.name.replace(/\.[^.]+$/, '') || 'story-photo';
  return new File([compressed], `${baseName}.webp`, {
    type: 'image/webp',
    lastModified: Date.now(),
  });
}

export async function compressStoryPhotos(files: File[]): Promise<File[]> {
  return Promise.all(files.map((file) => compressStoryPhoto(file)));
}
