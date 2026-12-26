import { propertyTypes } from '../lib/propertyTypes';
import { useEffect, useState } from 'react';
import { FaCheckCircle, FaCloudUploadAlt, FaPenFancy, FaTrashAlt } from 'react-icons/fa';
import { useNavigate, useParams } from 'react-router-dom';

import { useListingPhotos } from '../lib/useListingPhotos';
import { photoLimit } from '../lib/listingPhotos';

const UpdateListing = () => {
  const params = useParams();
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    imageUrls: [],
    name: '',
    description: '',
    address: '',
    propertyType: 'house',
    currency: 'UF',
    type: 'sale',
    parking: false,
    furnished: false,
    offer: false,
    bedrooms: 1,
    bathrooms: 1,
    regularPrice: 50,
    discountPrice: 0,
  });
  const { addPhotos, removePhoto, savePhotos, progress, imageUploadError } =
    useListingPhotos(formData, setFormData);
  const [error, setError] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const fetchListing = async () => {
      const res = await fetch(`/api/listing/own/${params.id}`, { credentials: 'include' });
      const data = await res.json();

      if (data.success === false) {
        setError(data.message);
        return;
      }

      setFormData({ currency: 'UF', ...data });
    };

    fetchListing();
  }, [params.id]);

  const handleChange = (e) => {
    const { id, checked, value, type } = e.target;

    if (id === 'sale' || id === 'rent') {
      setFormData((prev) => ({
        ...prev,
        type: id,
      }));
      return;
    }

    if (Object.hasOwn(propertyTypes, id)) {
      setFormData((prev) => ({
        ...prev,
        propertyType: id,
      }));
      return;
    }

    if (type === 'checkbox') {
      setFormData((prev) => ({
        ...prev,
        [id]: checked,
      }));
      return;
    }

    setFormData((prev) => ({
      ...prev,
      [id]: value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (loading || progress) return;

    if (formData.imageUrls.length < 1) {
      setError('Debes subir al menos una imagen');
      return;
    }

    if (Number(formData.regularPrice) < Number(formData.discountPrice)) {
      setError('El precio con descuento no puede ser mayor al precio regular');
      return;
    }

    try {
      setLoading(true);
      setError(false);

      const imageUrls = await savePhotos();
      const res = await fetch(`/api/listing/update/${params.id}`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ ...formData, imageUrls }),
      });

      const data = await res.json();

      if (data.success === false) {
        setError(data.message);
        setLoading(false);
        return;
      }

      setLoading(false);
      navigate(`/listing/${data._id}`);
    } catch (err) {
      setError(err.message);
      setLoading(false);
    }
  };

  const optionBase =
    'flex items-center gap-3 rounded-2xl border px-4 py-3 text-sm font-semibold text-slate-700 hover:border-emerald-500 hover:bg-emerald-50';

  return (
    <main className="page-shell py-8">
      <div className="grid gap-8 lg:grid-cols-[1.05fr_0.95fr]">
        <section className="glass-panel rounded-[36px] p-6 md:p-8">
          <div className="flex items-center gap-4">
            <div className="flex h-14 w-14 items-center justify-center rounded-[22px] bg-slate-900 text-white">
              <FaPenFancy />
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.3em] text-emerald-700">
                Edicion
              </p>
              <h1 className="mt-2 text-4xl font-bold text-slate-900">Editar propiedad</h1>
            </div>
          </div>

          <p className="mt-5 max-w-2xl text-sm leading-7 text-slate-600">
            Ajusta texto, imágenes y precio para mantener la propiedad competitiva y consistente
            con el resto del catalogo.
          </p>

          <form onSubmit={handleSubmit} className="mt-8 space-y-8">
            <div className="grid gap-5">
              <label className="field-name" htmlFor="name">Título del anuncio</label><input
                type="text"
                placeholder="Título del anuncio"
                className="field-shell"
                id="name"
                maxLength={62}
                minLength={10}
                required
                onChange={handleChange}
                value={formData.name}
              />

              <label className="field-name" htmlFor="description">Descripción del anuncio</label><textarea
                placeholder="Descripción del anuncio"
                className="field-shell min-h-[150px] resize-none"
                id="description"
                required
                onChange={handleChange}
                value={formData.description}
              />

              <label className="field-name" htmlFor="address">Ubicación</label><input
                type="text"
                placeholder="Ubicación"
                className="field-shell"
                id="address"
                required
                onChange={handleChange}
                value={formData.address}
              />
            </div>

            <div>
              <p className="mb-4 text-xs font-bold uppercase tracking-[0.24em] text-slate-500">
                Tipo y atributos
              </p>
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {Object.entries(propertyTypes).map(([key, label]) => (
                  <label key={key} className={optionBase + (formData.propertyType === key
                    ? ' border-emerald-600 bg-emerald-50'
                    : ' border-slate-200 bg-white/80')}>
                    <input
                      type="radio"
                      name="propertyType"
                      id={key}
                      className="h-4 w-4 accent-emerald-700"
                      onChange={handleChange}
                      checked={formData.propertyType === key}
                    />
                    {label}
                  </label>
                ))}
                <label
                  className={`${optionBase} ${formData.type === 'sale' ? 'border-emerald-600 bg-emerald-50' : 'border-slate-200 bg-white/80'}`}
                >
                  <input
                    type="checkbox"
                    id="sale"
                    className="h-4 w-4 accent-emerald-700"
                    onChange={handleChange}
                    checked={formData.type === 'sale'}
                  />
                  Venta
                </label>
                <label
                  className={`${optionBase} ${formData.type === 'rent' ? 'border-emerald-600 bg-emerald-50' : 'border-slate-200 bg-white/80'}`}
                >
                  <input
                    type="checkbox"
                    id="rent"
                    className="h-4 w-4 accent-emerald-700"
                    onChange={handleChange}
                    checked={formData.type === 'rent'}
                  />
                  Arriendo
                </label>
                <label
                  className={`${optionBase} ${formData.parking ? 'border-emerald-600 bg-emerald-50' : 'border-slate-200 bg-white/80'}`}
                >
                  <input
                    type="checkbox"
                    id="parking"
                    className="h-4 w-4 accent-emerald-700"
                    onChange={handleChange}
                    checked={formData.parking}
                  />
                  Estacionamiento
                </label>
                <label
                  className={`${optionBase} ${formData.furnished ? 'border-emerald-600 bg-emerald-50' : 'border-slate-200 bg-white/80'}`}
                >
                  <input
                    type="checkbox"
                    id="furnished"
                    className="h-4 w-4 accent-emerald-700"
                    onChange={handleChange}
                    checked={formData.furnished}
                  />
                  Amoblado
                </label>
                <label
                  className={`${optionBase} ${formData.offer ? 'border-emerald-600 bg-emerald-50' : 'border-slate-200 bg-white/80'}`}
                >
                  <input
                    type="checkbox"
                    id="offer"
                    className="h-4 w-4 accent-emerald-700"
                    onChange={handleChange}
                    checked={formData.offer}
                  />
                  Oferta activa
                </label>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <label className="soft-card rounded-[24px] p-4">
                <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-slate-500">
                  Habitaciones
                </span>
                <input
                  type="number"
                  id="bedrooms"
                  min="0"
                  max="10"
                  required
                  className="field-shell mt-3"
                  onChange={handleChange}
                  value={formData.bedrooms}
                />
              </label>

              <label className="soft-card rounded-[24px] p-4">
                <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-slate-500">
                  Baños
                </span>
                <input
                  type="number"
                  id="bathrooms"
                  min="0"
                  max="10"
                  required
                  className="field-shell mt-3"
                  onChange={handleChange}
                  value={formData.bathrooms}
                />
              </label>

              <label className="soft-card col-span-full rounded-[24px] p-4">
                <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-slate-500">Moneda</span>
                <select id="currency" className="field-shell mt-3" value={formData.currency} onChange={handleChange}>
                  <option value="UF">UF — Unidad de Fomento</option>
                  <option value="CLP">CLP — Pesos chilenos</option>
                </select>
              </label>

              <label className="soft-card rounded-[24px] p-4">
                <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-slate-500">
                  Precio normal ({formData.currency})
                </span>
                <input
                  type="number"
                  id="regularPrice"
                  min="1"
                  max="10000000000000"
                  required
                  className="field-shell mt-3"
                  onChange={handleChange}
                  value={formData.regularPrice}
                />
              </label>

              {formData.offer && (
                <label className="soft-card rounded-[24px] p-4">
                  <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-slate-500">
                    Precio de oferta ({formData.currency})
                  </span>
                  <input
                    type="number"
                    id="discountPrice"
                    min="0"
                    max="10000000000000"
                    className="field-shell mt-3"
                    onChange={handleChange}
                    value={formData.discountPrice}
                  />
                </label>
              )}
            </div>

            <button
              disabled={loading || Boolean(progress)}
              className="inline-flex w-full items-center justify-center gap-3 rounded-full bg-slate-900 px-6 py-4 text-sm font-bold uppercase tracking-[0.2em] text-white shadow-xl shadow-slate-900/15 hover:-translate-y-0.5 hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-70"
            >
              <FaCheckCircle />
              {loading ? 'Actualizando anuncio...' : 'Actualizar anuncio'}
            </button>

            {error && <p className="rounded-2xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">{error}</p>}
          </form>
        </section>

        <aside className="space-y-6">
          <div className="glass-panel rounded-[36px] p-6 md:p-8">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.24em] text-slate-500">
                  Galeria visual
                </p>
                <h2 className="mt-2 text-2xl font-bold text-slate-900">Renueva la percepcion del anuncio</h2>
              </div>
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-700 text-white">
                <FaCloudUploadAlt className="text-xl" />
              </div>
            </div>

            <p className="mt-4 text-sm leading-6 text-slate-600">
              {formData.imageUrls.length} de {photoLimit} fotos. La primera será la portada.
              Las fotos se optimizan automáticamente y se suben al guardar.
            </p>
            <input
              type="file"
              id="images"
              aria-label="Agregar fotos"
              accept="image/*"
              multiple
              disabled={loading || Boolean(progress) || formData.imageUrls.length >= photoLimit}
              className="field-shell mt-4"
              onChange={addPhotos}
            />
            {progress && <p role="status" className="mt-3 text-sm font-semibold">{progress}</p>}

            {imageUploadError && (
              <p role="alert" className="mt-4 rounded-2xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">
                {imageUploadError}
              </p>
            )}
          </div>

          <div className="space-y-4">
            {formData.imageUrls.map((url, index) => (
              <div
                key={url}
                className="soft-card flex items-center justify-between gap-4 rounded-[28px] p-4"
              >
                <div className="flex items-center gap-4">
                  <img loading="lazy" src={url} alt="" className="h-24 w-24 rounded-[20px] object-cover" />
                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.22em] text-slate-500">
                      Imagen {index + 1}
                    </p>
                    <p className="mt-2 text-sm text-slate-600">
                      {index === 0 ? 'Portada principal del anuncio' : 'Imagen complementaria'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={loading || Boolean(progress)}
                  aria-label={`Eliminar foto ${index + 1}`}
                  onClick={() => removePhoto(index)}
                  className="flex h-11 w-11 items-center justify-center rounded-2xl border border-red-200 text-red-600 hover:bg-red-50"
                >
                  <FaTrashAlt />
                </button>
              </div>
            ))}
          </div>
        </aside>
      </div>
    </main>
  );
};

export default UpdateListing;
