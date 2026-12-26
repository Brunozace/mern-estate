import { Link } from "react-router-dom";
import { Brand } from "./Header";
import { FaEnvelope, FaPhoneAlt } from "react-icons/fa";

export function Footer() {
  return (
    <footer>
      <div className="wrap foot">
        <div>
          <Brand />
          <p>
            Venta y arriendo de propiedades en el Gran Concepción, Región del
            Biobío, Chile.
          </p>
        </div>
        <div>
          <strong>Navegación</strong>
          <Link to="/">Inicio</Link>
          <Link to="/search?type=sale">Comprar</Link>
          <Link to="/search?type=rent">Arrendar</Link>
          <Link to="/about">Sobre nosotros</Link>
        </div>
        <div>
          <strong>Explorar</strong>
          <Link to="/search?propertyType=house&type=sale&searchTerm=San+Pedro+de+la+Paz">
            Casas en venta en San Pedro de la Paz
          </Link>
          <Link to="/search?propertyType=apartment&type=rent&searchTerm=Concepci%C3%B3n">
            Departamentos en arriendo en Concepción
          </Link>
          <Link to="/search?propertyType=land&type=sale">
            Terrenos en venta
          </Link>
        </div>
        <div>
          <strong>Ayuda</strong>
          <Link to="/contacto">Contacto</Link>
          <Link to="/terminos">Términos y condiciones</Link>
          <Link to="/privacidad">Política de privacidad</Link>
        </div>
      </div>
      <div className="wrap copyright">
        © {new Date().getFullYear()} Doble Gestión Propiedades
      </div>
    </footer>
  );
}

const pages = {
  "/contacto": [
    "Contacto",
    [
      "Consultar por una propiedad",
      "Abre el anuncio y selecciona «Ver datos del propietario». Allí puedes copiar el correo o el teléfono disponible para coordinar una visita.",
    ],
    [
      "Publicar una propiedad",
      "Ingresa a tu cuenta y selecciona la opción para crear un anuncio desde tu perfil. Revisa tus datos de contacto antes de publicar.",
    ],
  ],
  "/terminos": [
    "Términos y condiciones",
    [
      "Uso del portal",
      "Doble Gestión Propiedades permite buscar y publicar inmuebles. La consulta de una ficha no reserva la propiedad ni celebra un contrato. Confirma el precio en UF o CLP, la disponibilidad, los gastos y las condiciones directamente con el anunciante.",
    ],
    [
      "Cuentas y publicaciones",
      "Resguarda tu clave. Publica solo información veraz, actualizada y fotografías que estés autorizado a utilizar. Evita incluir documentos personales o datos de terceros. Puedes editar o eliminar tus anuncios desde el perfil. La administración puede ocultar y restaurar avisos.",
    ],
    [
      "Contacto y derechos",
      "Usa los datos del anunciante solo para consultas sobre la propiedad. Antes de transferir dinero comprueba la identidad y facultades de la contraparte. Se mantienen los derechos irrenunciables que reconoce la legislación chilena.",
    ],
  ],
  "/privacidad": [
    "Política de privacidad",
    [
      "Información de cuenta y anuncios",
      "Usamos nombre de usuario, correo, teléfono, foto y credenciales de acceso para gestionar cuentas y permitir consultas. Guardamos la contraseña como hash y registramos el último ingreso. Los anuncios incluyen dirección, descripción, precio y fotos. Los visitantes pueden consultar los datos de contacto del anunciante.",
    ],
    [
      "Servicios y almacenamiento",
      "MongoDB almacena cuentas y anuncios. Cloudinary recibe las imágenes que subes. Si eliges Google, Firebase interviene en el inicio de sesión y recibimos nombre, correo y foto. Usamos cookies de sesión y almacenamiento local para mantener el acceso. En equipos compartidos, cierra sesión al terminar.",
    ],
    [
      "Medición y moderación",
      "Contamos visitas y clics de contacto por página y día. Los totales se conservan durante 90 días. Respetamos las señales de privacidad DNT y GPC. El panel administrativo permite consultar cuentas, anuncios y el historial de moderación asociado a cada anuncio.",
    ],
    [
      "Control de tus datos",
      "En tu perfil puedes revisar y corregir tus datos, retirar anuncios y eliminar tu cuenta. Retira tus publicaciones antes de borrar la cuenta. La legislación chilena contempla derechos de acceso, rectificación, supresión, oposición, portabilidad y bloqueo en los casos aplicables.",
    ],
  ],
};
export default function Info({ path }) {
  const [title, ...parts] = pages[path] || ["Página no encontrada"];
  return (
    <main className="wrap article">
      <h1>{title}</h1>
      {path === "/contacto" && (
        <address className="soft-card mt-6 p-5 not-italic">
          <strong className="text-xl">Carolina Acevedo</strong>
          <div className="mb-3 text-slate-600">Corredora de propiedades</div>
          <a className="more hover:underline" href="tel:+56999695715">
            <FaPhoneAlt aria-hidden="true" /> +56 9 9969 5715
          </a>
          <div className="my-4 border-y border-slate-200 py-4">
            <strong className="mb-2 block text-xl">Richard Oliva</strong>
            <a className="more hover:underline" href="tel:+56975794007">
              <FaPhoneAlt aria-hidden="true" /> +56 9 7579 4007
            </a>
          </div>
          <div>
            <a className="more max-w-full hover:underline" href="mailto:doblegestionpropiedades@gmail.com">
              <FaEnvelope className="shrink-0" aria-hidden="true" />
              <span>doblegestionpropiedades@gmail.com</span>
            </a>
          </div>
        </address>
      )}
      {["/terminos", "/privacidad"].includes(path) && (
        <p>
          <b>Borrador para revisión.</b> Falta confirmar la identificación del
          responsable y el canal para ejercer derechos.
        </p>
      )}
      {parts.map(([heading, text]) => (
        <section key={heading}>
          <h2>{heading}</h2>
          <p>{text}</p>
        </section>
      ))}
      <Link className="cta" to="/search">
        Buscar propiedades
      </Link>{" "}
      {path === "/contacto" && (
        <Link className="outline-link" to="/profile">
          Mi perfil
        </Link>
      )}
    </main>
  );
}
