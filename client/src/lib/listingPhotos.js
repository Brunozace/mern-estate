export const photoLimit = 20;

export async function compressPhoto(file) {
  const image = await createImageBitmap(file);
  const canvas = document.createElement('canvas');
  try {
    const scale = Math.min(1, 1920 / Math.max(image.width, image.height));
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    const context = canvas.getContext('2d');
    context.imageSmoothingQuality = 'high';
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/webp', 0.82));
    if (!blob || blob.type !== 'image/webp') throw new Error('WebP no disponible');
    return blob;
  } finally {
    image.close();
    canvas.width = canvas.height = 0;
  }
}

export async function uploadPhoto(blob) {
  const cloud = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME;
  const preset = import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET;
  if (!cloud || !preset) throw new Error('Falta configurar el servicio de imágenes.');
  const body = new FormData();
  body.append('file', blob, 'propiedad.webp');
  body.append('upload_preset', preset);
  body.append('folder', 'mern-estate');
  const response = await fetch(`https://api.cloudinary.com/v1_1/${cloud}/image/upload`, {
    method: 'POST', body, signal: AbortSignal.timeout(60000),
  });
  const data = await response.json();
  if (!response.ok || !data.secure_url?.startsWith('https://')) {
    throw new Error('No se pudo subir la foto. Inténtalo de nuevo.');
  }
  return data.secure_url;
}
