import { FIELD_LIMITS } from '../types';

export async function compressImageFileToDataUrl(
  file: File,
  maxBytes: number = FIELD_LIMITS.journalPhotoDataMax,
  maxSide: number = 900,
): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('please select an image file (jpg, png, or webp).');
  }

  const bitmapUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('could not read that photo file.'));
      el.src = bitmapUrl;
    });

    const scale = Math.min(1, maxSide / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
    const width = Math.max(1, Math.round((img.naturalWidth || 1) * scale));
    const height = Math.max(1, Math.round((img.naturalHeight || 1) * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('your browser could not process this photo.');
    }
    ctx.drawImage(img, 0, 0, width, height);

    for (const quality of [0.8, 0.65, 0.5, 0.38]) {
      const dataUrl = canvas.toDataURL('image/jpeg', quality);
      if (dataUrl.length <= maxBytes) {
        return dataUrl;
      }
    }
    throw new Error('photo is still too large after compression. try a smaller image.');
  } finally {
    URL.revokeObjectURL(bitmapUrl);
  }
}
