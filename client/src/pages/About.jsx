import { Intro } from "./Home";
export default function About() {
  return (
    <main>
      <Intro about />
      <div className="wrap article">
        <h2>Cómo buscar en el Gran Concepción</h2>
        <p>
          Para comparar casas en San Pedro de la Paz, revisa el acceso al
          transporte y la disponibilidad de estacionamiento. Si prefieres un
          departamento en Concepción, pregunta por los gastos comunes y qué
          incluye el arriendo.
        </p>
        <h2>Antes de elegir un terreno en el Biobío</h2>
        <p>
          Consulta por el acceso al predio, la disponibilidad de agua y
          electricidad y el uso de suelo permitido en la municipalidad
          correspondiente.
        </p>
      </div>
    </main>
  );
}
