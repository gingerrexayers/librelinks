export const PROFILE_IMAGE_MAX_BYTES = 5 * 1024 * 1024;
export const PROFILE_IMAGE_MAX_DATA_URL_LENGTH = 750000;

// Preserve the photo's aspect ratio while leaving ample room for profile JSON.
export async function prepareProfileImage(file) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file?.type))
    throw new Error('Choose a JPEG, PNG or WebP image.');
  if (file.size > PROFILE_IMAGE_MAX_BYTES)
    throw new Error('Choose an image under 5 MB.');
  const bitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    let width = Math.max(1, Math.round(bitmap.width * scale));
    let height = Math.max(1, Math.round(bitmap.height * scale));
    for (let attempt = 0; attempt < 8; attempt++) {
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext('2d');
      if (!context) throw new Error('Unable to prepare this image.');
      context.fillStyle = '#000';
      context.fillRect(0, 0, width, height);
      context.drawImage(bitmap, 0, 0, width, height);
      for (const quality of [0.86, 0.72, 0.58]) {
        const data = canvas.toDataURL('image/jpeg', quality);
        if (
          data.startsWith('data:image/jpeg;base64,') &&
          data.length <= PROFILE_IMAGE_MAX_DATA_URL_LENGTH
        )
          return data;
      }
      width = Math.max(1, Math.round(width * 0.75));
      height = Math.max(1, Math.round(height * 0.75));
    }
    throw new Error('Unable to compress this image. Try a smaller version.');
  } finally {
    bitmap.close();
  }
}
