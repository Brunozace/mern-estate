import { propertyTypes } from '../lib/propertyTypes';
import { FaBath, FaBed } from "react-icons/fa";
import { Link } from "react-router-dom";
import { useState } from "react";


export function Photo({ src, alt, priority = false }) {
  const [failed, setFailed] = useState(null);
  return !src || failed === src ? (
    <span className="missing">Sin fotografía disponible</span>
  ) : (
    <img
      src={src}
      alt={alt}
      loading={priority ? "eager" : "lazy"}
      onError={() => setFailed(src)}
    />
  );
}
export default function ListingItem({ listing: l }) {
  const amount =
    l.offer && l.discountPrice != null ? l.discountPrice : l.regularPrice;
  return (
    <article className="property">
      <Link to={"/listing/" + l._id}>
        <div className="frame">
          <Photo src={l.imageUrls?.[0]} alt={l.name} />
        </div>
        <div className="summary">
          <div className="operation">
            {[
              l.type === "sale" ? "Venta" : l.type === "rent" ? "Arriendo" : "",
              propertyTypes[l.propertyType],
            ]
              .filter(Boolean)
              .join(" · ")}
            {l.offer && <span>En oferta</span>}
          </div>
          <strong>
            {amount != null
              ? (l.currency || "UF") + " " + Number(amount).toLocaleString("es-CL")
              : "Consultar precio"}
            {l.type === "rent" && " / mes"}
          </strong>
          <h3>{l.name}</h3>
          <p>{l.address}</p>
          {!["land", "storage", "warehouse"].includes(l.propertyType) && (
            <div className="specs">
              {l.bedrooms != null && (
                <span>
                  <FaBed /> {l.bedrooms} dorm.
                </span>
              )}
              {l.bathrooms != null && (
                <span>
                  <FaBath /> {l.bathrooms} baños
                </span>
              )}
            </div>
          )}
        </div>
      </Link>
    </article>
  );
}
