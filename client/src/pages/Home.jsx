import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  FaSearch,
  FaArrowRight,
  FaMapMarkerAlt,
  FaTree,
  FaCity,
  FaWater,
  FaMountain,
} from "react-icons/fa";
import ListingItem from "../components/ListingItem";

const types = [
  ["house", "Casas", "Espacios para toda la familia", "dg2"],
  ["apartment", "Departamentos", "Vida urbana y conectividad", "dg3"],
  ["land", "Terrenos", "Sitios para tu proyecto", "dg4"],
  ["warehouse", "Galpones", "Talleres y espacios industriales", "galpones"],
  ["storage", "Bodegas", "Espacios para guardar tus cosas", "bodegas"],
];
const places = [
  "Concepción",
  "San Pedro de la Paz",
  "Chiguayante",
  "Hualpén",
  "Talcahuano",
];
const blocks = [
  [
    "offer=true",
    "oferta",
    "Ver todas las ofertas",
    "Explora los anuncios con descuento en el Gran Concepción.",
  ],
  [
    "type=sale",
    "venta",
    "Explorar ventas",
    "Casas, departamentos y sitios disponibles para comprar en Concepción y sus alrededores.",
  ],
  [
    "type=rent",
    "arriendo",
    "Explorar arriendos",
    "Encuentra un espacio para vivir en las comunas del Gran Concepción.",
  ],
];

function Finder() {
  const [type, setType] = useState("sale");
  const navigate = useNavigate();
  function submit(e) {
    e.preventDefault();
    const params = new URLSearchParams(new FormData(e.target));
    params.set("type", type);
    navigate("/search?" + params);
  }
  return (
    <form className="finder" onSubmit={submit}>
      <div className="tabs">
        {[
          ["sale", "Comprar"],
          ["rent", "Arrendar"],
        ].map(([key, label]) => (
          <button
            type="button"
            key={key}
            aria-pressed={type === key}
            onClick={() => setType(key)}
          >
            {label}
          </button>
        ))}
      </div>
      <label>
        Ubicación o palabra clave
        <input
          name="searchTerm"
          placeholder="Ej. San Pedro de la Paz, Lomas, Chiguayante"
        />
      </label>
      <label>
        Tipo de propiedad
        <select name="propertyType">
          <option value="all">Todos</option>
          {types.map(([k, t]) => (
            <option key={k} value={k}>
              {t}
            </option>
          ))}
        </select>
      </label>
      <button className="cta">
        <FaSearch />
        Buscar propiedades
      </button>
    </form>
  );
}

function Inventory() {
  const [groups, setGroups] = useState(null);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    Promise.allSettled(
      blocks.map(async ([query]) => {
        const res = await fetch("/api/listing/get?" + query + "&limit=3", {
          signal: controller.signal,
        });
        if (!res.ok) throw Error();
        return res.json();
      }),
    ).then((results) => {
      if (!controller.signal.aborted) setGroups(results);
    });
    return () => controller.abort();
  }, [retry]);
  if (!groups)
    return (
      <p role="status" className="wrap band">
        Cargando propiedades…
      </p>
    );
  const failed = groups.some((g) => g.status === "rejected");
  return (
    <>
      {groups.map(({ value: items }, i) => {
        if (!items?.length) return null;
        const [query, title, action, desc] = blocks[i];
        return (
          <section key={query} className={"band listings row" + i}>
            <div className="wrap">
              <div className="section-title">
                <div>
                  <h2>Propiedades en {title}</h2>
                  <p>{desc}</p>
                </div>
                <Link to={"/search?" + query}>
                  {action} <FaArrowRight />
                </Link>
              </div>
              <div className="cards">
                {items.map((item) => (
                  <ListingItem key={item._id} listing={item} />
                ))}
              </div>
            </div>
          </section>
        );
      })}
      {failed ? (
        <div role="alert" className="wrap band">
          No pudimos cargar todos los anuncios.{" "}
          <button
            className="underline"
            onClick={() => {
              setGroups(null);
              setRetry(retry + 1);
            }}
          >
            Reintentar
          </button>
        </div>
      ) : (
        groups.every((g) => !g.value.length) && (
          <div className="wrap band">
            <h2>Aún no hay anuncios publicados</h2>
            <Link className="more" to="/search">
              Explorar el buscador →
            </Link>
          </div>
        )
      )}
    </>
  );
}

export function Intro({ about = false }) {
  const Heading = about ? "h1" : "h2";
  return (
    <section className="wrap intro band">
      <img
        src="/dg11.webp"
        loading={about ? "eager" : "lazy"}
        alt="Interior de madera con ventanales al jardín"
      />
      <div>
        <Heading>
          Gestión inmobiliaria clara y cercana en el Gran Concepción
        </Heading>
        <p>
          En Doble Gestión Propiedades conectamos a quienes buscan una vivienda
          con quienes quieren vender o arrendar. Explora cada propiedad, compara
          sus características y conversa directamente con el anunciante.
        </p>
        <Link className="outline-link" to={about ? "/search" : "/about"}>
          {about ? "Explorar propiedades" : "Conocer más sobre nosotros"}{" "}
          <FaArrowRight />
        </Link>
      </div>
    </section>
  );
}

export default function Home() {
  return (
    <main className="home">
      <section className="wrap hero">
        <div>
          <h1>Encuentra tu próximo hogar en Concepción</h1>
          <p>
            Descubre casas, departamentos y terrenos en venta y arriendo en
            Concepción, San Pedro de la Paz y todo el Gran Concepción.
          </p>
          <Finder />
        </div>
        <picture className="self-stretch min-w-0">
          <source media="(max-width: 800px)" srcSet="/hero-small.webp" />
          <img
          className="hero-img"
          fetchPriority="high"
          src="/dg1.webp"
          alt="Casa contemporánea de madera entre árboles"
        /></picture>
      </section>
      <section className="white">
        <div className="wrap categories">
          <h2>Explorar por tipo de propiedad</h2>
          <div className="tiles">
            {types.map(([key, label, desc, image]) => (
              <Link key={key} to={"/search?propertyType=" + key}>
                <img src={`/${image}.webp`} alt="" loading="lazy" />
                <div>
                  <h3>{label}</h3>
                  <p>{desc}</p>
                </div>
                <FaArrowRight />
              </Link>
            ))}
          </div>
        </div>
      </section>
      <Inventory />
      <section className="wrap band places">
        <h2>Explora el Gran Concepción por comuna</h2>
        <p>
          Busca el nombre de la comuna en la dirección, el título o la
          descripción.
        </p>
        <div>
          {places.map((name, i) => {
            const Icon = [FaCity, FaTree, FaMountain, FaWater, FaMapMarkerAlt][
              i
            ];
            return (
              <Link
                key={name}
                to={"/search?searchTerm=" + encodeURIComponent(name)}
              >
                <Icon />
                {name}
                <small>Buscar anuncios →</small>
              </Link>
            );
          })}
        </div>
      </section>
      <div className="white">
        <Intro />
      </div>
      <div className="dark">
        <section className="wrap band section-title">
          <div>
            <h2>
              ¿Buscas una propiedad o necesitas ayuda para vender la tuya?
            </h2>
            <p>Conoce cómo contactar al anunciante o publicar tu propiedad.</p>
          </div>
          <Link className="cta" to="/contacto">
            Cómo contactar <FaArrowRight />
          </Link>
        </section>
      </div>
    </main>
  );
}
