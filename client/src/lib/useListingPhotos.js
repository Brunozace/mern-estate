import { useEffect, useRef, useState } from 'react';
import { compressPhoto, photoLimit, uploadPhoto } from './listingPhotos';

export function useListingPhotos(formData, setFormData) {
  const [progress, setProgress] = useState('');
  const [imageUploadError, setImageUploadError] = useState('');
  const drafts = useRef(new Map());
  const active = useRef(true);

  useEffect(() => {
    const photos = drafts.current;
    active.current = true;
    return () => {
      active.current = false;
      for (const url of photos.keys()) URL.revokeObjectURL(url);
      photos.clear();
    };
  }, []);

  async function addPhotos(event) {
    const files = Array.from(event.target.files);
    event.target.value = '';
    const available = photoLimit - formData.imageUrls.length;
    if (files.length > available) {
      setImageUploadError(`Puedes agregar hasta ${available} fotos más.`);
      return;
    }
    setImageUploadError('');
    const failed = [];
    try {
      // Decode one original at a time to limit memory use on phones.
      for (const [index, file] of files.entries()) {
        setProgress(`Preparando foto ${index + 1} de ${files.length}…`);
        try {
          const blob = await compressPhoto(file);
          if (!active.current) return;
          const url = URL.createObjectURL(blob);
          drafts.current.set(url, { blob });
          setFormData(prev => ({ ...prev, imageUrls: [...prev.imageUrls, url] }));
        } catch {
          failed.push(file.name);
        }
      }
      if (failed.length) setImageUploadError('No se pudo procesar: ' + failed.join(', '));
    } finally {
      setProgress('');
    }
  }

  function removePhoto(index) {
    const url = formData.imageUrls[index];
    if (drafts.current.delete(url)) URL.revokeObjectURL(url);
    setImageUploadError('');
    setFormData(prev => ({ ...prev, imageUrls: prev.imageUrls.filter((_, i) => i !== index) }));
  }

  async function savePhotos() {
    const urls = [];
    try {
      for (const [index, url] of formData.imageUrls.entries()) {
        const draft = drafts.current.get(url);
        if (draft) {
          setProgress(`Subiendo foto ${index + 1} de ${formData.imageUrls.length}…`);
          // A retry reuses completed uploads and preserves the cover order.
          draft.remoteUrl ??= await uploadPhoto(draft.blob);
          if (!active.current) throw new Error('Carga cancelada');
        }
        urls.push(draft?.remoteUrl ?? url);
      }
      return urls;
    } finally {
      setProgress('');
    }
  }

  return { addPhotos, removePhoto, savePhotos, progress, imageUploadError };
}
