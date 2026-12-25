import { useState } from 'react';
import { GoogleAuthProvider, getAuth, signInWithPopup } from 'firebase/auth';
import { FaGoogle } from 'react-icons/fa';
import { useDispatch } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { app } from '../firebase.js';
import { signInSuccess } from '../redux/user/userSlice.js';

const OAuth = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  const handleGoogleClick = async () => {
    setBusy(true);
    setMessage('');
    try {
      const provider = new GoogleAuthProvider();
      const auth = getAuth(app);
      const result = await signInWithPopup(auth, provider);
      const idToken = await result.user.getIdToken();

      const res = await fetch('/api/auth/google', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ idToken }),
      });

      if (!res.ok) {
        setMessage(res.status === 409
          ? 'Ya existe una cuenta con este correo. Si tienes contraseña, úsala para ingresar. Si antes entrabas con Google, contáctanos para recuperar el acceso.'
          : res.status === 401
            ? 'No pudimos verificar tu cuenta de Google. Vuelve a intentarlo.'
            : 'El servidor no pudo iniciar la sesión. Inténtalo de nuevo en unos minutos.');
        return;
      }
      const data = await res.json();
      dispatch(signInSuccess(data));
      navigate('/');
    } catch (error) {
      setMessage(error.code === 'auth/popup-blocked'
        ? 'Permite las ventanas emergentes para iniciar sesión con Google.'
        : 'No se completó el inicio de sesión con Google. Vuelve a intentarlo.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
    <button
      disabled={busy}
      onClick={handleGoogleClick}
      type="button"
      className="inline-flex w-full items-center justify-center gap-3 rounded-full border border-slate-200 bg-white px-6 py-4 text-sm font-bold uppercase tracking-[0.18em] text-slate-700 hover:border-emerald-500 hover:text-emerald-700"
    >
      <FaGoogle />
      {busy ? 'Iniciando sesión…' : 'Continuar con Google'}
    </button>
    {message && <p role="alert" className="mt-3 text-sm text-red-700">{message}</p>}
    </>
  );
};

export default OAuth;
