import { useCallback, useEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import {
  FaArrowLeft,
  FaArrowRight,
  FaChartBar,
  FaCheck,
  FaEye,
  FaEyeSlash,
  FaHome,
  FaLock,
  FaRedo,
  FaSearch,
  FaShieldAlt,
  FaSignOutAlt,
  FaUsers,
  FaHistory,
} from "react-icons/fa";
import { adminApi } from "../lib/adminApi";
import "./Admin.css";

const sections = [
  { path: "", name: "Resumen", icon: FaHome },
  { path: "users", name: "Usuarios", icon: FaUsers },
  { path: "listings", name: "Anuncios", icon: FaHome },
  { path: "traffic", name: "Tráfico", icon: FaChartBar },
  { path: "activity", name: "Actividad", icon: FaHistory },
];
const formatNumber = (value) =>
  new Intl.NumberFormat("es-CL").format(value || 0);
const formatDate = (value) =>
  value
    ? new Intl.DateTimeFormat("es-CL", {
        dateStyle: "medium",
        timeStyle: "short",
      }).format(new Date(value))
    : "Sin registro";

function Empty({ title, children }) {
  return (
    <div className="admin-empty">
      <FaSearch aria-hidden="true" />
      <h3>{title}</h3>
      <p>{children}</p>
    </div>
  );
}

function Status({ value }) {
  return (
    <span className={`admin-status ${value === "hidden" ? "is-hidden" : ""}`}>
      {value === "hidden" ? "Oculto" : "Publicado"}
    </span>
  );
}

function Stat({ label, value, detail, icon, accent }) {
  const Icon = icon;
  return (
    <article className={`admin-stat ${accent ? "admin-stat-accent" : ""}`}>
      <div className="admin-stat-top">
        <span>{label}</span>
        <Icon aria-hidden="true" />
      </div>
      <strong>{formatNumber(value)}</strong>
      <p>{detail}</p>
    </article>
  );
}

function Pagination({ data, page, onChange }) {
  const pages = Math.max(1, Math.ceil(data.total / data.limit));
  return (
    <div className="admin-pagination">
      <span>
        {formatNumber(data.total)} resultados · Página {page} de {pages}
      </span>
      <div>
        <button
          type="button"
          className="admin-button secondary"
          disabled={page <= 1}
          onClick={() => onChange(page - 1)}
        >
          <FaArrowLeft /> Anterior
        </button>
        <button
          type="button"
          className="admin-button secondary"
          disabled={page >= pages}
          onClick={() => onChange(page + 1)}
        >
          Siguiente <FaArrowRight />
        </button>
      </div>
    </div>
  );
}

function AdminLogin({ onLogin }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const session = await adminApi("/login", {
        method: "POST",
        body: { username, password },
      });
      setPassword("");
      onLogin(session);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="admin-login-page">
      <div className="admin-login-card">
        <Link to="/" className="admin-back">
          <FaArrowLeft /> Volver al sitio
        </Link>
        <div className="admin-login-emblem">
          <FaShieldAlt />
        </div>
        <p className="admin-eyebrow">DOBLE GESTIÓN · ADMINISTRACIÓN</p>
        <h1>Tu espacio de control.</h1>
        <p className="admin-muted">
          Gestiona tus propiedades y conoce la actividad del sitio.
        </p>
        <form onSubmit={submit} className="admin-login-form">
          <label htmlFor="admin-username">Usuario administrador</label>
          <input
            id="admin-username"
            name="username"
            autoComplete="username"
            value={username}
            onChange={(event) => setUsername(event.target.value)}
            maxLength={80}
            required
            autoFocus
          />
          <label htmlFor="admin-password">Contraseña</label>
          <input
            id="admin-password"
            name="password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            maxLength={128}
            required
          />
          {error && (
            <p className="admin-error" role="alert">
              {error}
            </p>
          )}
          <button className="admin-button primary" disabled={busy}>
            <FaLock /> {busy ? "Verificando…" : "Entrar al panel"}
          </button>
        </form>
        <p className="admin-login-note">
          Acceso exclusivo para la administración de Doble Gestión.
        </p>
      </div>
      <div className="admin-login-message">
        <div className="admin-login-wordmark">
          DG<span>PROPIEDADES</span>
        </div>
        <div>
          <p className="admin-eyebrow">TODO EN UN SOLO LUGAR</p>
          <h2>
            Una mirada clara
            <br />a tu negocio.
          </h2>
          <p>
            Personas, propiedades y actividad.
            <br />
            Las herramientas para cuidar cada detalle.
          </p>
        </div>
        <span className="admin-login-location">Concepción, Chile</span>
      </div>
    </main>
  );
}

function Overview({ data, openOwner }) {
  return (
    <>
      <div className="admin-stats">
        <Stat
          label="Usuarios registrados"
          value={data.users}
          detail={`${formatNumber(data.registrations)} nuevos en los últimos 7 días`}
          icon={FaUsers}
          accent
        />
        <Stat
          label="Anuncios publicados"
          value={data.published}
          detail={`${formatNumber(data.listings)} anuncios en total`}
          icon={FaHome}
        />
        <Stat
          label="Anuncios ocultos"
          value={data.hidden}
          detail="Fuera del catálogo público"
          icon={FaEyeSlash}
        />
        <Stat
          label="Usuarios con ingreso"
          value={data.signedIn}
          detail="Al menos un ingreso en los últimos 7 días"
          icon={FaLock}
        />
      </div>
      <div className="admin-two-columns">
        <section className="admin-panel">
          <div className="admin-panel-heading">
            <h2>Últimos registros</h2>
            <Link to="/admin/users">
              Ver usuarios <FaArrowRight />
            </Link>
          </div>
          {data.recentUsers.length ? (
            <div className="admin-recent-list">
              {data.recentUsers.map((user) => (
                <button
                  key={user._id}
                  className="admin-recent-item"
                  onClick={() => openOwner(user._id)}
                >
                  <span className="admin-initial">
                    {user.username?.slice(0, 1).toUpperCase()}
                  </span>
                  <span className="admin-recent-text">
                    <strong>{user.username}</strong>
                    <span>{user.email || "Sin correo"}</span>
                  </span>
                  <span className="admin-recent-date">
                    {formatDate(user.createdAt)}
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <Empty title="Aún no hay usuarios">
              Los nuevos registros aparecerán aquí.
            </Empty>
          )}
        </section>
        <section className="admin-panel">
          <div className="admin-panel-heading">
            <h2>Últimos anuncios</h2>
            <Link to="/admin/listings">
              Ver anuncios <FaArrowRight />
            </Link>
          </div>
          {data.recentListings.length ? (
            <div className="admin-recent-list">
              {data.recentListings.map((listing) => (
                <div className="admin-recent-item" key={listing._id}>
                  <span className="admin-initial">
                    <FaHome />
                  </span>
                  <span className="admin-recent-text">
                    <strong>{listing.name}</strong>
                    <span>
                      {listing.currency || "UF"} {formatNumber(listing.regularPrice)} ·{" "}
                      {listing.type === "rent" ? "Arriendo" : "Venta"}
                    </span>
                  </span>
                  <Status value={listing.visibility} />
                </div>
              ))}
            </div>
          ) : (
            <Empty title="Tu catálogo comienza aquí">
              Los anuncios creados en el sitio aparecerán aquí.
            </Empty>
          )}
        </section>
      </div>
      <div className="admin-info">
        <FaChartBar />
        <div>
          <strong>Convierte la actividad en información útil.</strong>
          <p>
            En Tráfico puedes ver las páginas consultadas y los clics para ver
            los datos de contacto de una propiedad.
          </p>
        </div>
        <Link to="/admin/traffic" className="admin-button secondary">
          Ver tráfico <FaArrowRight />
        </Link>
      </div>
    </>
  );
}

function Users({ data, page, setPage, openOwner }) {
  return (
    <section className="admin-panel">
      {data.items.length ? (
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Usuario</th>
                <th>Contacto</th>
                <th>Registro</th>
                <th>Último ingreso</th>
                <th>Anuncios</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((user) => (
                <tr key={user._id}>
                  <td>
                    <strong>{user.username}</strong>
                    <small className="admin-id">{user._id}</small>
                  </td>
                  <td>
                    {user.email || "Sin correo"}
                    <small>{user.phone || "Sin teléfono"}</small>
                  </td>
                  <td>{formatDate(user.createdAt)}</td>
                  <td>{formatDate(user.lastLoginAt)}</td>
                  <td>
                    <button
                      className="admin-text-button"
                      onClick={() => openOwner(user._id)}
                    >
                      {formatNumber(user.listingCount)} anuncios{" "}
                      <FaArrowRight />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <Empty title="No encontramos usuarios">
          Prueba otro nombre, correo o teléfono.
        </Empty>
      )}
      <Pagination data={data} page={page} onChange={setPage} />
    </section>
  );
}

function Listings({ data, page, setPage, onModerate }) {
  return (
    <section className="admin-panel">
      {data.items.length ? (
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Propiedad</th>
                <th>Propietario</th>
                <th>Precio</th>
                <th>Estado</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((listing) => (
                <tr key={listing._id}>
                  <td>
                    <strong>{listing.name}</strong>
                    <small>{listing.address}</small>
                    <details className="admin-listing-details">
                      <summary>Ver descripción</summary>
                      <p>{listing.description}</p>
                    </details>
                  </td>
                  <td>
                    {listing.owner?.username || "Cuenta eliminada"}
                    <small>{listing.owner?.email || "Sin correo"}</small>
                  </td>
                  <td className="admin-nowrap">
                    {listing.currency || "UF"} {formatNumber(listing.regularPrice)}
                    <small>
                      {listing.type === "rent" ? "Arriendo" : "Venta"}
                    </small>
                  </td>
                  <td>
                    <Status value={listing.visibility} />
                  </td>
                  <td>
                    <div className="admin-row-actions">
                      <button
                        className="admin-button secondary"
                        onClick={() => onModerate(listing)}
                      >
                        {listing.visibility === "hidden" ? (
                          <FaEye />
                        ) : (
                          <FaEyeSlash />
                        )}
                        {listing.visibility === "hidden"
                          ? "Restaurar"
                          : "Ocultar"}
                      </button>
                      {listing.visibility !== "hidden" && (
                        <Link
                          to={`/listing/${listing._id}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="admin-text-button"
                        >
                          Abrir <FaArrowRight />
                        </Link>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <Empty title="No encontramos anuncios">
          Prueba otros filtros o vuelve al catálogo completo.
        </Empty>
      )}
      <Pagination data={data} page={page} onChange={setPage} />
    </section>
  );
}

function Traffic({ data }) {
  const max = Math.max(1, ...data.daily.map((day) => day.views));
  return (
    <>
      <div className="admin-stats traffic-stats">
        <Stat
          label="Páginas vistas"
          value={data.views}
          detail={`Últimos ${data.days} días · incluye visitas repetidas`}
          icon={FaEye}
          accent
        />
        <Stat
          label="Clics de contacto"
          value={data.contacts}
          detail="Clics en «Ver datos del propietario»"
          icon={FaUsers}
        />
        <article className="admin-stat">
          <div className="admin-stat-top">
            <span>Acerca de estos datos</span>
            <FaChartBar />
          </div>
          <p className="admin-metric-note">
            Son conteos aproximados, no personas únicas ni contactos
            confirmados. No incluyen páginas privadas.
          </p>
        </article>
      </div>
      <section className="admin-panel admin-chart-panel">
        <div className="admin-panel-heading">
          <div>
            <h2>Actividad del sitio</h2>
            <p className="admin-muted">Páginas vistas por día · horario UTC</p>
          </div>
          <span className="admin-chart-legend">
            <i /> Páginas vistas
          </span>
        </div>
        {data.views ? (
          <div
            className="admin-chart"
            role="img"
            aria-label={`${formatNumber(data.views)} páginas vistas en ${data.days} días. Tabla diaria disponible debajo.`}
          >
            {data.daily.map((day) => (
              <div
                key={day.day}
                className="admin-chart-column"
                title={`${day.day}: ${day.views} vistas, ${day.contacts} clics`}
              >
                <span className="admin-chart-value">{day.views || ""}</span>
                <div className="admin-chart-track">
                  <div
                    className="admin-chart-bar"
                    style={{ height: `${(day.views / max) * 100}%` }}
                  />
                </div>
                <span className="admin-chart-label">{day.day.slice(8)}</span>
              </div>
            ))}
          </div>
        ) : (
          <Empty title="Aún no hay tráfico en este período">
            Las visitas al sitio comenzarán a llenar este gráfico. No se
            reconstruyen visitas anteriores.
          </Empty>
        )}
        <details className="admin-daily-data">
          <summary>Ver tabla diaria accesible</summary>
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Día (UTC)</th>
                  <th>Vistas</th>
                  <th>Clics de contacto</th>
                </tr>
              </thead>
              <tbody>
                {data.daily.map((day) => (
                  <tr key={day.day}>
                    <td>{day.day}</td>
                    <td>{day.views}</td>
                    <td>{day.contacts}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      </section>
      <section className="admin-panel">
        <div className="admin-panel-heading">
          <h2>Propiedades con más interés</h2>
          <span className="admin-muted">Últimos {data.days} días</span>
        </div>
        {data.top.length ? (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Propiedad</th>
                  <th>Vistas</th>
                  <th>Clics de contacto</th>
                </tr>
              </thead>
              <tbody>
                {data.top.map((item, i) => (
                  <tr key={item._id}>
                    <td>
                      <span className="admin-rank">
                        {String(i + 1).padStart(2, "0")}
                      </span>
                      <strong>{item.name}</strong>
                    </td>
                    <td>{formatNumber(item.views)}</td>
                    <td>{formatNumber(item.contacts)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty title="Las propiedades más vistas aparecerán aquí">
            Los clics de contacto te ayudan a reconocer el interés de los
            visitantes.
          </Empty>
        )}
      </section>
      <p className="admin-footnote">
        {data.firstRecordedAt
          ? `Primer evento conservado: ${formatDate(data.firstRecordedAt)}. `
          : ""}
        Se conservan agregados diarios durante 90 días. No almacenamos IP,
        identidad, términos de búsqueda ni historial individual. Los
        bloqueadores y las preferencias de privacidad pueden reducir los
        conteos.
      </p>
    </>
  );
}

function Activity({ data, page, setPage }) {
  return (
    <section className="admin-panel">
      <div className="admin-panel-heading">
        <div>
          <h2>Historial de moderación</h2>
          <p className="admin-muted">
            Últimas 100 acciones por anuncio existente. Al eliminar el anuncio
            se elimina su historial.
          </p>
        </div>
      </div>
      {data.items.length ? (
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Acción</th>
                <th>Anuncio y motivo</th>
                <th>Administrador</th>
                <th>Fecha</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((item, i) => (
                <tr key={`${item.listingId}-${item.at}-${i}`}>
                  <td>
                    <Status value={item.action} />
                  </td>
                  <td>
                    <strong>{item.name}</strong>
                    <small>{item.reason}</small>
                  </td>
                  <td>{item.actor}</td>
                  <td>{formatDate(item.at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <Empty title="Todavía no hay cambios de moderación">
          Cuando ocultes o restaures un anuncio, verás el motivo y la fecha
          aquí.
        </Empty>
      )}
      <Pagination data={data} page={page} onChange={setPage} />
    </section>
  );
}

function ModerationDialog({ listing, session, onClose, onSaved, onExpired }) {
  const dialog = useRef(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const hiding = listing.visibility !== "hidden";
  useEffect(() => {
    dialog.current.showModal();
  }, []);
  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await adminApi(`/listings/${listing._id}/visibility`, {
        method: "PATCH",
        csrfToken: session.csrfToken,
        body: { visibility: hiding ? "hidden" : "published", reason },
      });
      onSaved(
        hiding
          ? "Anuncio oculto del catálogo público."
          : "Anuncio restaurado en el catálogo público.",
      );
    } catch (err) {
      if (err.status === 401) onExpired();
      else setError(err.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <dialog
      ref={dialog}
      className="admin-dialog"
      aria-labelledby="moderation-title"
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onClose();
      }}
    >
      <form onSubmit={submit}>
        <div className="admin-dialog-icon">
          {hiding ? <FaEyeSlash /> : <FaEye />}
        </div>
        <h2 id="moderation-title">
          {hiding ? "Ocultar anuncio" : "Restaurar anuncio"}
        </h2>
        <p>
          <strong>{listing.name}</strong>
        </p>
        <p className="admin-muted">
          {hiding
            ? "Dejará de aparecer en búsquedas y en su enlace público. El propietario podrá seguir editándolo."
            : "Volverá a estar disponible para todos los visitantes."}
        </p>
        <label htmlFor="moderation-reason">Motivo del cambio</label>
        <textarea
          id="moderation-reason"
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          required
          minLength={3}
          maxLength={300}
          placeholder="Escribe un motivo para el historial…"
          autoFocus
          rows={3}
        />
        {error && (
          <p className="admin-error" role="alert">
            {error}
          </p>
        )}
        <div className="admin-dialog-actions">
          <button
            type="button"
            className="admin-button secondary"
            onClick={onClose}
            disabled={busy}
          >
            Cancelar
          </button>
          <button
            className="admin-button primary"
            disabled={busy || reason.trim().length < 3}
          >
            {busy
              ? "Guardando…"
              : hiding
                ? "Confirmar ocultar"
                : "Confirmar restaurar"}
          </button>
        </div>
      </form>
    </dialog>
  );
}

export default function Admin() {
  const [session, setSession] = useState(undefined);
  const [sessionError, setSessionError] = useState("");
  const [sessionRetry, setSessionRetry] = useState(0);
  const [data, setData] = useState(null);
  const [dataView, setDataView] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [visibility, setVisibility] = useState("all");
  const [days, setDays] = useState(14);
  const [refresh, setRefresh] = useState(0);
  const [moderating, setModerating] = useState(null);
  const [loggingOut, setLoggingOut] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const route = location.pathname.split("/")[2] || "";
  const section = sections.find((item) => item.path === route) || sections[0];
  const view = section.path || "overview";
  const owner = new URLSearchParams(location.search).get("owner") || "";
  const expired = useCallback(() => {
    setSession(null);
    setData(null);
    setModerating(null);
    setNotice("");
    navigate("/admin", { replace: true });
  }, [navigate]);

  useEffect(() => {
    const controller = new AbortController();
    setSessionError("");
    adminApi("/session", { signal: controller.signal })
      .then(setSession)
      .catch((err) => {
        if (err.name === "AbortError") return;
        if (err.status === 401) setSession(null);
        else setSessionError(err.message);
      });
    return () => controller.abort();
  }, [sessionRetry]);

  useEffect(() => {
    setPage(1);
    setSearch("");
    setQuery("");
    setVisibility("all");
    setNotice("");
  }, [view, owner]);

  useEffect(() => {
    if (!session) return;
    const controller = new AbortController();
    setLoading(true);
    setError("");
    const params = new URLSearchParams({
      page,
      q: query,
      visibility,
      days,
      ...(owner ? { owner } : {}),
    });
    adminApi(`/${view}?${params}`, { signal: controller.signal })
      .then((value) => {
        setData(value);
        setDataView(view);
        setLoading(false);
      })
      .catch((err) => {
        if (err.name === "AbortError") return;
        if (err.status === 401) expired();
        else {
          setError(err.message);
          setLoading(false);
        }
      });
    return () => controller.abort();
  }, [session, view, page, query, visibility, days, owner, refresh, expired]);

  async function logout() {
    setLoggingOut(true);
    try {
      await adminApi("/logout", {
        method: "POST",
        csrfToken: session.csrfToken,
      });
      expired();
    } catch (err) {
      if (err.status === 401) expired();
      else setError(err.message);
    } finally {
      setLoggingOut(false);
    }
  }
  function openOwner(id) {
    navigate(`/admin/listings?owner=${encodeURIComponent(id)}`);
  }

  if (session === undefined)
    return (
      <main className="admin-initial-loading">
        {sessionError ? (
          <div>
            <p role="alert">{sessionError}</p>
            <button
              className="admin-button primary"
              onClick={() => setSessionRetry((value) => value + 1)}
            >
              Reintentar
            </button>
          </div>
        ) : (
          <p role="status">Verificando acceso…</p>
        )}
      </main>
    );
  if (!session)
    return (
      <AdminLogin
        onLogin={(value) => {
          setSession(value);
          navigate("/admin", { replace: true });
        }}
      />
    );

  return (
    <div className="admin-app">
      <aside className="admin-sidebar">
        <Link to="/admin" className="admin-brand">
          <span className="admin-brand-mark">DG</span>
          <span>
            Doble Gestión<small>ADMINISTRACIÓN</small>
          </span>
        </Link>
        <p className="admin-nav-label">TU ESPACIO DE TRABAJO</p>
        <nav aria-label="Administración">
          {sections.map(({ path, name, icon }) => {
            const Icon = icon;
            return (
              <NavLink key={path} end to={`/admin${path ? `/${path}` : ""}`}>
                <Icon aria-hidden="true" />
                {name}
              </NavLink>
            );
          })}
        </nav>
        <div className="admin-sidebar-bottom">
          <Link to="/" className="admin-site-link">
            <FaArrowLeft /> Ir al sitio público
          </Link>
          <div className="admin-account">
            <span className="admin-account-avatar">
              <FaShieldAlt />
            </span>
            <div>
              <strong>{session.username}</strong>
              <small>Administrador</small>
            </div>
            <button
              onClick={logout}
              disabled={loggingOut}
              title="Cerrar sesión"
              aria-label="Cerrar sesión"
            >
              <FaSignOutAlt />
            </button>
          </div>
        </div>
      </aside>
      <main className="admin-main">
        <header className="admin-main-header">
          <div>
            <p className="admin-eyebrow">PANEL DE ADMINISTRACIÓN</p>
            <h1>{section.name}</h1>
            <p className="admin-muted">
              {view === "overview"
                ? "Una mirada a las personas y propiedades de tu sitio."
                : view === "users"
                  ? "Conoce quién se ha registrado y sus publicaciones."
                  : view === "listings"
                    ? "Revisa el catálogo y controla qué propiedades están visibles."
                    : view === "traffic"
                      ? "Descubre qué páginas y propiedades generan interés."
                      : "Consulta los cambios realizados en tus anuncios."}
            </p>
          </div>
          <button
            className="admin-button secondary"
            onClick={() => setRefresh((value) => value + 1)}
            disabled={loading}
            aria-label="Actualizar datos"
          >
            <FaRedo className={loading ? "admin-spin" : ""} /> Actualizar
          </button>
        </header>
        {notice && (
          <div className="admin-success" role="status">
            <FaCheck />
            {notice}
            <button onClick={() => setNotice("")} aria-label="Cerrar aviso">
              ×
            </button>
          </div>
        )}
        {(view === "users" || view === "listings") && (
          <form
            className="admin-toolbar"
            onSubmit={(event) => {
              event.preventDefault();
              setPage(1);
              setQuery(search.trim());
            }}
          >
            <label className="admin-search">
              <FaSearch aria-hidden="true" />
              <input
                aria-label={
                  view === "users" ? "Buscar usuarios" : "Buscar anuncios"
                }
                placeholder={
                  view === "users"
                    ? "Buscar nombre, correo o teléfono…"
                    : "Buscar propiedad o dirección…"
                }
                value={search}
                maxLength={100}
                onChange={(event) => setSearch(event.target.value)}
              />
            </label>
            {view === "listings" && (
              <select
                aria-label="Estado del anuncio"
                value={visibility}
                onChange={(event) => {
                  setVisibility(event.target.value);
                  setPage(1);
                }}
              >
                <option value="all">Todos los estados</option>
                <option value="published">Publicados</option>
                <option value="hidden">Ocultos</option>
              </select>
            )}
            <button className="admin-button primary">Buscar</button>
            {owner && (
              <Link to="/admin/listings" className="admin-text-button">
                Quitar filtro de propietario ×
              </Link>
            )}
          </form>
        )}
        {view === "users" && (
          <p className="admin-footnote">
            El último ingreso se registra desde esta actualización. «Sin
            registro» también puede corresponder a una cuenta antigua.
          </p>
        )}
        {view === "traffic" && (
          <div className="admin-periods" aria-label="Período de tráfico">
            {[7, 14, 30].map((value) => (
              <button
                key={value}
                aria-pressed={days === value}
                className={days === value ? "active" : ""}
                onClick={() => setDays(value)}
              >
                Últimos {value} días
              </button>
            ))}
          </div>
        )}
        {error ? (
          <div className="admin-error admin-error-panel" role="alert">
            <p>{error}</p>
            <button
              className="admin-button secondary"
              onClick={() => setRefresh((value) => value + 1)}
            >
              Reintentar
            </button>
          </div>
        ) : loading || !data || dataView !== view ? (
          <div className="admin-loading" role="status">
            <span className="admin-loading-dot" /> Cargando datos…
          </div>
        ) : (
          <>
            {view === "overview" && (
              <Overview data={data} openOwner={openOwner} />
            )}
            {view === "users" && (
              <Users
                data={data}
                page={page}
                setPage={setPage}
                openOwner={openOwner}
              />
            )}
            {view === "listings" && (
              <Listings
                data={data}
                page={page}
                setPage={setPage}
                onModerate={setModerating}
              />
            )}
            {view === "traffic" && <Traffic data={data} />}
            {view === "activity" && (
              <Activity data={data} page={page} setPage={setPage} />
            )}
          </>
        )}
        <footer className="admin-footer">
          Doble Gestión Propiedades
          <span>Panel privado · Concepción, Chile</span>
        </footer>
      </main>
      {moderating && (
        <ModerationDialog
          listing={moderating}
          session={session}
          onClose={() => setModerating(null)}
          onExpired={expired}
          onSaved={(message) => {
            setModerating(null);
            setNotice(message);
            setRefresh((value) => value + 1);
          }}
        />
      )}
    </div>
  );
}
