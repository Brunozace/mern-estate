import { useRef, useState } from 'react';
import {
  FaArrowRight,
  FaCamera,
  FaEdit,
  FaPlus,
  FaSignOutAlt,
  FaTrashAlt,
} from 'react-icons/fa';
import { useDispatch, useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import {
  deleteUserFailure,
  deleteUserStart,
  deleteUserSuccess,
  signOutUserFailure,
  signOutUserStart,
  signOutUserSuccess,
  updateUserFailure,
  updateUserStart,
  updateUserSuccess,
} from '../redux/user/userSlice.js';

const DEFAULT_AVATAR =
  'https://cdn.pixabay.com/photo/2015/10/05/22/37/blank-profile-picture-973460_960_720.png';
const CLOUDINARY_CLOUD_NAME = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME;
const CLOUDINARY_UPLOAD_PRESET = import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET;
const CLOUDINARY_FOLDER = 'mern-estate/avatars';

const Profile = () => {
  const { currentUser, loading, error } = useSelector((state) => state.user);
  const [formData, setFormData] = useState({});
  const [updateSuccess, setUpdateSuccess] = useState(false);
  const [showListingsError, setShowListingsError] = useState(false);
  const [userListings, setUserListings] = useState(null);
  const [avatarUploading, setAvatarUploading] = useState(false);
  const [avatarUploadError, setAvatarUploadError] = useState('');
  const [dragActive, setDragActive] = useState(false);
  const fileRef = useRef(null);
  const dispatch = useDispatch();

  const uploadAvatar = async (file) =>
    new Promise((resolve, reject) => {
      const uploadData = new FormData();
      uploadData.append('file', file);
      uploadData.append('upload_preset', CLOUDINARY_UPLOAD_PRESET);
      uploadData.append('folder', CLOUDINARY_FOLDER);

      fetch(`https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/image/upload`, {
        method: 'POST',
        body: uploadData,
      })
        .then(async (res) => {
          const data = await res.json();
          if (!res.ok) {
            reject(new Error(data.error?.message || 'No se pudo subir la imagen'));
            return;
          }
          resolve(data.secure_url);
        })
        .catch(reject);
    });

  const saveProfileData = async (payload, successMessage = 'Perfil actualizado con éxito.') => {
    dispatch(updateUserStart());
    const res = await fetch(`/api/user/update/${currentUser._id}`, {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    const data = await res.json();

    if (!res.ok || data.success === false) {
      throw new Error(data.message || 'No se pudo actualizar el perfil');
    }

    dispatch(updateUserSuccess(data));
    setUpdateSuccess(successMessage);
    return data;
  };

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.id]: e.target.value,
    });
  };

  const handleAvatarFile = async (file) => {
    if (!file) return;

    if (!CLOUDINARY_CLOUD_NAME || !CLOUDINARY_UPLOAD_PRESET) {
      setAvatarUploadError('Falta configurar Cloudinary para subir el perfil');
      return;
    }

    if (!file.type.startsWith('image/')) {
      setAvatarUploadError('Selecciona un archivo de imagen válido');
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      setAvatarUploadError('La foto de perfil debe pesar menos de 2 MB');
      return;
    }

    try {
      setAvatarUploading(true);
      setAvatarUploadError('');
      setUpdateSuccess(false);

      const avatarUrl = await uploadAvatar(file);
      await saveProfileData({ avatar: avatarUrl }, 'Foto de perfil actualizada.');

      setFormData((prev) => ({
        ...prev,
        avatar: avatarUrl,
      }));
    } catch (err) {
      dispatch(updateUserFailure(err.message));
      setAvatarUploadError(err.message || 'No se pudo subir la foto de perfil');
    } finally {
      setAvatarUploading(false);
    }
  };

  const handleAvatarInputChange = async (e) => {
    const file = e.target.files?.[0];
    await handleAvatarFile(file);
    e.target.value = '';
  };

  const handleDrop = async (e) => {
    e.preventDefault();
    setDragActive(false);
    const file = e.dataTransfer.files?.[0];
    await handleAvatarFile(file);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setUpdateSuccess(false);

    try {
      await saveProfileData(formData);
    } catch (err) {
      dispatch(updateUserFailure(err.message));
    }
  };

  const handleDeleteUser = async () => {
    try {
      dispatch(deleteUserStart());
      const res = await fetch(`/api/user/delete/${currentUser._id}`, {
        method: 'DELETE',
        credentials: 'include',
      });

      const data = await res.json();

      if (data.success === false) {
        dispatch(deleteUserFailure(data.message));
        return;
      }

      dispatch(deleteUserSuccess());
    } catch (err) {
      dispatch(deleteUserFailure(err.message));
    }
  };

  const handleSignOut = async () => {
    try {
      dispatch(signOutUserStart());
      const res = await fetch('/api/auth/signout', {
        method: 'POST',
        credentials: 'include',
      });

      if (!res.ok) {
        const text = await res.text();
        throw new Error(text || 'No se pudo cerrar sesión');
      }

      const data = await res.json();

      if (data.success === false) {
        dispatch(signOutUserFailure(data.message));
        return;
      }

      dispatch(signOutUserSuccess());
    } catch (err) {
      dispatch(signOutUserFailure(err.message));
    }
  };

  const handleShowListings = async () => {
    try {
      setShowListingsError(false);
      const res = await fetch(`/api/user/listings/${currentUser._id}`, {
        credentials: 'include',
      });
      const data = await res.json();

      if (data.success === false) {
        setShowListingsError(true);
        return;
      }

      setUserListings(data);
    } catch {
      setShowListingsError(true);
    }
  };

  const handleListingDelete = async (listingId) => {
    try {
      const res = await fetch(`/api/listing/delete/${listingId}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      const data = await res.json();

      if (data.success === false) {
        console.log(data.message);
        return;
      }

      setUserListings((prev) => prev.filter((listing) => listing._id !== listingId));
    } catch (err) {
      console.log(err.message);
    }
  };

  const getListingPrice = (listing) => {
    if (listing.offer && Number.isFinite(Number(listing.discountPrice))) {
      return Number(listing.discountPrice);
    }
    return Number(listing.regularPrice) || 0;
  };

  return (
    <main className="page-shell py-8">
      <div className="grid gap-8 xl:grid-cols-[0.95fr_1.05fr]">
        <section className="glass-panel rounded-[36px] p-6 md:p-8">
          <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.3em] text-emerald-700">
                Cuenta
              </p>
              <h1 className="mt-3 text-4xl font-bold text-slate-900">Mi perfil</h1>
              <p className="mt-3 max-w-xl text-sm leading-7 text-slate-600">
                Ajusta tus datos, actualiza tu contacto y mantén visible una identidad clara para
                quienes revisan tus anuncios.
              </p>
            </div>
            <div className="soft-card rounded-[28px] p-4 text-center md:min-w-[220px]">
              <input
                ref={fileRef}
                type="file" aria-label="Seleccionar imágenes"
                accept="image/*"
                className="hidden"
                onChange={handleAvatarInputChange}
              />

              <div
                onClick={() => fileRef.current?.click()}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragActive(true);
                }}
                onDragLeave={(e) => {
                  e.preventDefault();
                  setDragActive(false);
                }}
                onDrop={handleDrop}
                className={`mx-auto flex w-full max-w-[220px] cursor-pointer flex-col items-center rounded-[28px] border-2 border-dashed p-4 transition ${
                  dragActive
                    ? 'border-emerald-500 bg-emerald-50'
                    : 'border-slate-200 bg-white/70 hover:border-emerald-400 hover:bg-emerald-50/70'
                }`}
              >
                <img
                  src={formData.avatar || currentUser.avatar}
                  alt="perfil"
                  className="h-24 w-24 rounded-[28px] object-cover ring-4 ring-white"
                  onError={(e) => {
                    e.currentTarget.src = DEFAULT_AVATAR;
                  }}
                />
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    fileRef.current?.click();
                  }}
                  className="mt-4 inline-flex items-center justify-center gap-2 rounded-full border border-slate-200 px-4 py-2 text-xs font-bold uppercase tracking-[0.18em] text-slate-700 hover:border-emerald-500 hover:text-emerald-700"
                >
                  <FaCamera />
                  {avatarUploading ? 'Subiendo...' : 'Cambiar foto'}
                </button>
                <p className="mt-3 text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-500">
                  Arrastra una imagen o haz clic
                </p>
                <p className="mt-2 text-xs text-slate-500">La foto se guarda automáticamente</p>
              </div>

              <p className="mt-4 font-['Space_Grotesk'] text-xl font-bold text-slate-900">
                {currentUser.username}
              </p>
              <p className="mt-1 text-sm text-slate-500">{currentUser.email}</p>
              {avatarUploadError && (
                <p className="mt-3 text-xs font-semibold text-red-700">{avatarUploadError}</p>
              )}
            </div>
          </div>

          <form onSubmit={handleSubmit} className="mt-8 space-y-5">
            <div className="grid gap-5 md:grid-cols-2">
              <label className="field-name" htmlFor="username">Nombre de usuario</label><input
                type="text"
                placeholder="Nombre de usuario"
                id="username"
                defaultValue={currentUser.username}
                onChange={handleChange}
                className="field-shell"
              />

              <label className="field-name" htmlFor="email">Email</label><input
                type="text"
                placeholder="nombre@ejemplo.cl"
                id="email"
                defaultValue={currentUser.email}
                onChange={handleChange}
                className="field-shell"
              />

              <label className="field-name" htmlFor="phone">Teléfono</label><input
                type="text"
                placeholder="Teléfono"
                id="phone"
                defaultValue={currentUser.phone || ''}
                onChange={handleChange}
                className="field-shell"
              />

              <label className="field-name" htmlFor="password">Contraseña</label><input
                type="password"
                placeholder="Contraseña"
                id="password"
                onChange={handleChange}
                className="field-shell"
              />
            </div>

            <button className="inline-flex w-full items-center justify-center gap-3 rounded-full bg-slate-900 px-6 py-4 text-sm font-bold uppercase tracking-[0.2em] text-white shadow-xl shadow-slate-900/15 hover:-translate-y-0.5 hover:bg-emerald-700">
              {loading ? 'Actualizando...' : 'Guardar cambios'}
            </button>

            <Link
              className="inline-flex w-full items-center justify-center gap-3 rounded-full border border-emerald-700 px-6 py-4 text-sm font-bold uppercase tracking-[0.2em] text-emerald-700 hover:bg-emerald-700 hover:text-white"
              to="/create-listing"
            >
              <FaPlus />
              Crear anuncio
            </Link>
          </form>

          {updateSuccess && (
            <p className="mt-5 rounded-2xl bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-700">
              {updateSuccess}
            </p>
          )}
          {error && (
            <p role="alert" className="mt-5 rounded-2xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">
              {error}
            </p>
          )}

          <div className="mt-8 border-t pt-6 flex flex-col-reverse gap-3">
            <button
              type="button"
              onClick={()=>{if(window.confirm('¿Eliminar tu cuenta de forma permanente?'))handleDeleteUser()}}
              className="inline-flex items-center justify-center gap-2 rounded-full border border-red-200 px-5 py-3 text-sm font-bold uppercase tracking-[0.18em] text-red-700 hover:bg-red-50"
            >
              <FaTrashAlt />
              Eliminar cuenta
            </button>
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center justify-center gap-2 rounded-full border border-slate-300 px-5 py-3 text-sm font-bold uppercase tracking-[0.18em] text-slate-700 hover:bg-white"
            >
              <FaSignOutAlt />
              Cerrar sesión
            </button>
          </div>
        </section>

        <section className="space-y-6">
          <div className="glass-panel rounded-[36px] p-6 md:p-8">
            <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.3em] text-emerald-700">
                  Mis anuncios
                </p>
                <h2 className="mt-3 text-3xl font-bold text-slate-900">Tus publicaciones</h2>
                <p className="mt-3 max-w-xl text-sm leading-7 text-slate-600">
                  Revisa lo que ya publicaste y edita rápido lo que necesita mejorar.
                </p>
              </div>
              <button
                onClick={handleShowListings}
                className="inline-flex items-center justify-center gap-3 rounded-full bg-emerald-700 px-5 py-3 text-sm font-bold uppercase tracking-[0.18em] text-white hover:bg-emerald-800"
              >
                Mostrar anuncios
                <FaArrowRight />
              </button>
            </div>

            {showListingsError && (
              <p role="alert" className="mt-5 rounded-2xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">
                Error al mostrar anuncios.
              </p>
            )}
          </div>

          {userListings?.length===0&&<p role="status">Todavía no tienes anuncios.</p>}
          {userListings && userListings.length > 0 && (
            <div className="space-y-4">
              {userListings.map((listing) => (
                <div
                  key={listing._id}
                  className="soft-card flex flex-col gap-4 rounded-[30px] p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <Link to={listing.visibility === 'hidden' ? `/update-listing/${listing._id}` : `/listing/${listing._id}`} className="flex items-center gap-4 min-w-0">
                    <img
                      src={listing.imageUrls?.[0] || '/logo.png'}
                      alt={listing.name}
                      className="h-24 w-24 rounded-[22px] object-cover"
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-bold uppercase tracking-[0.22em] text-slate-400">
                        Anuncio
                      </p>
                      <p className="mt-2 truncate font-['Space_Grotesk'] text-xl font-bold text-slate-900">
                        {listing.name}
                      </p>
                      {listing.visibility === 'hidden' && (
                        <p className="mt-1 text-xs font-semibold text-amber-700">Oculto por administración · puedes seguir editándolo</p>
                      )}
                      <p className="mt-2 text-sm text-slate-500">
                        {listing.currency || "UF"} {getListingPrice(listing).toLocaleString('es-CL')}
                      </p>
                    </div>
                  </Link>

                  <div className="flex gap-3 sm:flex-col">
                    <button
                      onClick={() => {if(window.confirm('¿Eliminar este anuncio?'))handleListingDelete(listing._id)}}
                      className="inline-flex items-center justify-center gap-2 rounded-full border border-red-200 px-4 py-2 text-xs font-bold uppercase tracking-[0.18em] text-red-700 hover:bg-red-50"
                    >
                      <FaTrashAlt />
                      Eliminar
                    </button>
                    <Link
                      to={`/update-listing/${listing._id}`}
                      className="inline-flex items-center justify-center gap-2 rounded-full border border-emerald-200 px-4 py-2 text-xs font-bold uppercase tracking-[0.18em] text-emerald-700 hover:bg-emerald-50"
                    >
                      <FaEdit />
                      Editar
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
};

export default Profile;
