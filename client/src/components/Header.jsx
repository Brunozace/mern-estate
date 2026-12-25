import { useState, useEffect, useRef } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";
import { FaBars, FaTimes, FaSearch, FaSlidersH } from "react-icons/fa";

export function Brand() {
  return (
    <Link className="brand" to="/">
      <img src="/logo.png" alt="Doble Gestión Propiedades" />
    </Link>
  );
}
export default function Header() {
  const { currentUser } = useSelector((s) => s.user);
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const [panel, setPanel] = useState("");
  const menu = useRef(null);
  useEffect(() => {
    if (panel === "menu") menu.current.querySelector("a").focus();
  }, [panel]);
  const toggle = (name) => setPanel(panel === name ? "" : name);
  function submit(e) {
    e.preventDefault();
    const params = new URLSearchParams(pathname === "/search" ? search : "");
    params.delete("startIndex");
    params.set("searchTerm", e.target.keyword.value.trim());
    const openFilters = e.nativeEvent.submitter?.value === "filters";
    navigate("/search?" + params, { state: { openFilters } });
    setPanel("");
  }
  return (
    <header
      className="mast"
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.currentTarget.querySelector("[aria-expanded=true]")?.focus();
          setPanel("");
        }
      }}
    >
      <a className="skip" href="#contenido">
        Saltar al contenido
      </a>
      <div className="wrap bar">
        <Brand />
        <nav
          ref={menu}
          className={panel === "menu" ? "expanded" : ""}
          aria-label="Principal"
        >
          <NavLink to="/">Inicio</NavLink>
          <Link to="/search?type=sale">Comprar</Link>
          <Link to="/search?type=rent">Arrendar</Link>
          <NavLink to="/about">Sobre nosotros</NavLink>
          <Link to="/contacto">Contacto</Link>
          <Link
            className="mobile-account"
            to={currentUser ? "/profile" : "/sign-in"}
          >
            {currentUser ? "Mi perfil" : "Ingresar"}
          </Link>
        </nav>
        <div className="actions">
          <button
            aria-label="Buscar"
            aria-expanded={panel === "search"}
            onClick={() => toggle("search")}
          >
            <FaSearch />
          </button>
          <Link className="login" to={currentUser ? "/profile" : "/sign-in"}>
            {currentUser ? (
              <>
                <img src={currentUser.avatar || "/logo.png"} alt="" /> Mi perfil
              </>
            ) : (
              "Ingresar"
            )}
          </Link>
          <button
            className="menu"
            aria-label="Menú"
            aria-expanded={panel === "menu"}
            onClick={() => toggle("menu")}
          >
            {panel === "menu" ? <FaTimes /> : <FaBars />}
          </button>
        </div>
      </div>
      {panel === "search" && (
        <form className="wrap quick" onSubmit={submit}>
          <input
            autoFocus
            className="field-shell"
            aria-label="Palabra clave"
            name="keyword"
            defaultValue={new URLSearchParams(search).get("searchTerm") || ""}
            placeholder="Ciudad, dirección o palabra clave"
          />
          <button className="cta" type="submit">Buscar</button>
          <button className="outline-link" type="submit" value="filters">
            <FaSlidersH aria-hidden="true" /> Filtros
          </button>
        </form>
      )}
    </header>
  );
}
