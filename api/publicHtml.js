import { readFileSync } from "node:fs";
import Listing from "./models/listing.model.js";
import { metadata, pages } from "../client/src/lib/seo.js";

const escape = (value) =>
  String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
const visible = { visibility: { $ne: "hidden" } };
const publicPaths = Object.keys(pages);

export function publicHtml(app, file) {
  const configured = process.env.SITE_URL || process.env.RENDER_EXTERNAL_URL;
  const origin = configured ? new URL(configured).origin : "";
  const template = readFileSync(file, "utf8").replace(
    /<meta data-seo [^>]*>/,
    "",
  );
  app.get("/robots.txt", (req, res) =>
    res
      .type("text/plain")
      .send(
        "User-agent: *\nAllow: /\nDisallow: /api/\n" +
          (origin ? "Sitemap: " + origin + "/sitemap.xml\n" : ""),
      ),
  );
  app.get("/sitemap.xml", async (req, res) => {
    if (!origin) return res.status(503).type("text").send("SITE_URL required");
    const rows = await Listing.find(visible).select("_id").lean();
    const paths = [...publicPaths, ...rows.map((row) => "/listing/" + row._id)];
    res
      .type("application/xml")
      .set("Cache-Control", "public, max-age=300")
      .send(
        '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
          paths
            .map((p) => "<url><loc>" + escape(origin + p) + "</loc></url>")
            .join("") +
          "</urlset>",
      );
  });
  app.get("/{*splat}", async (req, res) => {
    const path = req.path === "/" ? "/" : req.path.replace(/\/$/, "");

    const id = path.match(/^\/listing\/([a-f0-9]{24})$/i)?.[1];
    const item = id
      ? await Listing.findOne({ ...visible, _id: id })
          .select(
            "name description address type imageUrls currency regularPrice discountPrice offer userRef propertyType bedrooms bathrooms parking furnished createdAt",
          )
          .lean()
      : null;
    const m = metadata(path, origin, item);
    if (!m.indexable) {
      res.set("X-Robots-Tag", "noindex, follow");
      if (
        !/^\/(admin(\/.*)?|profile|create-listing|update-listing\/[^/]+|sign-in|sign-up|search|privacidad|terminos)$/.test(
          path,
        )
      )
        res.status(404);
    }
    const tags = [
      "<title>" + escape(m.title) + "</title>",
      '<meta name="site-origin" content="' + escape(origin) + '">',
      '<meta data-seo name="description" content="' +
        escape(m.description) +
        '">',
      '<meta data-seo name="robots" content="' +
        (m.indexable ? "index, follow" : "noindex, follow") +
        '">',
    ];
    if (item) {
      tags.push(
        '<script data-seo type="application/json" id="public-listing">' +
          JSON.stringify(item).replaceAll("<", "\\u003c") +
          "</script>",
      );
    }
    if (m.url)
      tags.push('<link data-seo rel="canonical" href="' + escape(m.url) + '">');
    if (m.indexable) {
      for (const [key, value] of Object.entries({
        title: m.title,
        description: m.description,
        url: m.url,
        image: m.image,
        type: "website",
        locale: "es_CL",
      }))
        if (value)
          tags.push(
            '<meta data-seo property="og:' +
              key +
              '" content="' +
              escape(value) +
              '">',
          );
      tags.push(
        '<script data-seo type="application/ld+json">' +
          JSON.stringify(m.schema).replaceAll("<", "\\u003c") +
          "</script>",
      );
    }
    if (path === "/")
      tags.push(
        '<link rel="preload" as="image" href="/dg1.webp" media="(min-width: 801px)"><link rel="preload" as="image" href="/hero-small.webp" media="(max-width: 800px)">',
      );
    // React replaces this text fallback at mount. Keep the interactive UI client-rendered.
    const price =
      item &&
      (item.offer && item.discountPrice != null
        ? item.discountPrice
        : item.regularPrice);
    const fallback = m.indexable
      ? '<main class="wrap article"><h1>' +
        escape(
          item?.name ||
            (path === "/"
              ? "Encuentra tu próximo hogar en Concepción"
              : pages[path][0]),
        ) +
        "</h1><p>" +
        escape(item?.description || m.description) +
        "</p>" +
        (item
          ? "<p>" +
            escape(item.address) +
            (item.currency === "CLP" ? " · CLP " : " · UF ") +
            Number(price).toLocaleString("es-CL") +
            "</p>"
          : "") +
        '<a href="/">Inicio</a> · <a href="/about">Sobre nosotros</a> · <a href="/contacto">Contacto</a></main>'
      : "";
    res
      .set("Cache-Control", "no-cache")
      .type("html")
      .send(
        template
          .replace(/<title>.*?<\/title>/, () => tags.join("\n"))
          .replace('<div id="root">', () => '<div id="root">' + fallback),
      );
  });
}
