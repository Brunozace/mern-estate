const brand = "Doble Gestión Propiedades";
export const pages = {
  "/": [
    "Propiedades en venta y arriendo en Concepción",
    "Descubre casas, departamentos y terrenos en venta y arriendo en Concepción, San Pedro de la Paz y todo el Gran Concepción.",
  ],
  "/about": [
    "Sobre nosotros",
    "Conoce Doble Gestión Propiedades y cómo comparar viviendas y terrenos en el Gran Concepción.",
  ],
  "/contacto": [
    "Contacto",
    "Cómo consultar por una propiedad, contactar al anunciante o publicar un aviso.",
  ],
};
const privateTitles = {
  "/search": "Buscar propiedades",
  "/sign-in": "Iniciar sesión",
  "/sign-up": "Crear cuenta",
  "/profile": "Mi perfil",
  "/create-listing": "Publicar propiedad",
  "/privacidad": "Política de privacidad",
  "/terminos": "Términos y condiciones",
};
export function metadata(path, origin, item) {
  const page = pages[path];
  const sale = item?.type === "rent" ? "Arriendo" : "Venta";
  const title = item
    ? [item.name, sale, item.address].join(" · ")
    : page?.[0] ||
      privateTitles[path] ||
      {
        admin: "Administración",
        listing: "Propiedad",
        "update-listing": "Editar propiedad",
      }[path.split("/")[1]] ||
      "Página no encontrada";
  const description = item
    ? String(item.description).slice(0, 160)
    : page?.[1] || title;
  const indexable = !!(page || item);
  const url =
    origin && indexable ? origin + (item ? "/listing/" + item._id : path) : "";
  const photo = item?.imageUrls?.[0];
  const image =
    typeof photo === "string" && /^https?:\/\//i.test(photo)
      ? photo
      : origin + (item ? "/logo.png" : "/dg1.webp");
  const schema = {
    "@context": "https://schema.org",
    "@type": item ? "RealEstateListing" : path === "/" ? "WebSite" : "WebPage",
    name: item ? item.name : path === "/" ? brand : title,
    description,
    url: url || undefined,
    image: image || undefined,
  };
  if (path === "/")
    schema.publisher = {
      "@type": "Organization",
      name: brand,
      logo: origin + "/logo.png",
    };
  return {
    title: title + " | " + brand,
    description,
    url,
    image,
    indexable,
    schema,
  };
}

export function updateHead(path, item) {
  const origin =
    document.querySelector('meta[name="site-origin"]')?.content ||
    location.origin;
  const m = metadata(path, origin, item);
  document.title = m.title;
  document.head.querySelectorAll("[data-seo]").forEach((node) => node.remove());
  function append(tag, attrs, content) {
    const node = document.createElement(tag);
    node.dataset.seo = "";
    for (const [key, value] of Object.entries(attrs))
      node.setAttribute(key, value);
    if (content) node.textContent = content;
    document.head.append(node);
  }
  append("meta", { name: "description", content: m.description });
  append("meta", {
    name: "robots",
    content: m.indexable ? "index, follow" : "noindex, follow",
  });
  if (!m.indexable) return;
  append("link", { rel: "canonical", href: m.url });
  for (const [key, content] of Object.entries({
    title: m.title,
    description: m.description,
    url: m.url,
    image: m.image,
    type: "website",
    locale: "es_CL",
  }))
    append("meta", { property: "og:" + key, content });
  append("script", { type: "application/ld+json" }, JSON.stringify(m.schema));
}
