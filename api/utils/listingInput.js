import { errorHandler } from './error.js';

const editable = [
  'name', 'description', 'address', 'propertyType', 'regularPrice', 'discountPrice',
  'bedrooms', 'bathrooms', 'parking', 'furnished', 'type', 'offer', 'imageUrls',
];

// Moderation state, history, ownership, timestamps and database operators are
// never accepted from normal listing forms (which may submit a whole document).
export function listingInput(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw errorHandler(400, 'Anuncio inválido');
  const result = {};
  for (const field of editable) {
    if (!Object.hasOwn(body, field)) continue;
    const value = body[field];
    if (field === 'imageUrls') {
      if (!Array.isArray(value) || value.length < 1 || value.length > 6 || value.some(url => typeof url !== 'string' || url.length > 2048)) {
        throw errorHandler(400, 'Incluye entre una y seis imágenes válidas');
      }
    } else if (value === null || !['string', 'number', 'boolean'].includes(typeof value)) {
      throw errorHandler(400, `Valor inválido: ${field}`);
    }
    result[field] = value;
  }
  return result;
}
