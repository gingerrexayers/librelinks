// Decode uploads on the server as well as the browser. Sharp is bundled by Next.
import sharp from 'sharp';
export async function validateArtwork(artwork) {
  if (!artwork.startsWith('data:')) return;
  try {
    const bytes = Buffer.from(artwork.split(',')[1], 'base64');
    const metadata = await sharp(bytes, {
      limitInputPixels: 40000000,
    }).metadata();
    const mime = artwork.slice(5, artwork.indexOf(';'));
    if (
      !['png', 'jpeg', 'webp'].includes(metadata.format) ||
      mime !== `image/${metadata.format}` ||
      metadata.width !== metadata.height ||
      metadata.width < 64 ||
      metadata.pages > 1
    )
      throw new Error();
    await sharp(bytes, { limitInputPixels: 40000000 }).raw().toBuffer();
  } catch {
    throw Object.assign(
      new Error(
        'Upload a valid square PNG, JPEG or WebP image (at least 64 × 64).'
      ),
      { status: 400 }
    );
  }
}
