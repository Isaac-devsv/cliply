import type { Metadata } from "next";
import { LegalPage } from "@/components/legal-page";

export const metadata: Metadata = { title: "Términos y condiciones" };

export default function TerminosPage() {
  return (
    <LegalPage title="Términos y condiciones" updated="[fecha]">
      <p>
        Estos términos regulan el uso de Cliply (&quot;la Plataforma&quot;), operada por [razón
        social], con domicilio en [dirección], República de El Salvador. Al crear una cuenta aceptas
        estos términos.
      </p>
      <h2>1. Qué es Cliply</h2>
      <p>
        Cliply es un marketplace que conecta a anunciantes, que financian campañas, con cliperos,
        que crean y publican clips en sus propias cuentas de redes sociales. Cliply verifica las
        vistas mediante las APIs oficiales de cada plataforma y administra los pagos.
      </p>
      <h2>2. Cuentas y roles</h2>
      <ul>
        <li>Debes ser mayor de 18 años y dar información veraz.</li>
        <li>Puedes usar Cliply como anunciante, como clipero o ambos.</li>
        <li>Eres responsable de la actividad realizada con tu cuenta.</li>
      </ul>
      <h2>3. Anunciantes</h2>
      <ul>
        <li>
          El presupuesto depositado queda en garantía y solo se usa para pagar vistas verificadas y
          la comisión de Cliply.
        </li>
        <li>El saldo no utilizado se devuelve al cerrar o cancelar la campaña.</li>
        <li>
          Garantizas que tienes los derechos sobre el material fuente que entregas a los cliperos.
        </li>
        <li>
          Las campañas de gobierno y las de contenido político o electoral solo las publican cuentas
          verificadas por Cliply, con revisión humana reforzada.
        </li>
      </ul>
      <h2>4. Cliperos</h2>
      <ul>
        <li>
          Los clips deben ser originales y cumplir el brief y las normas de la plataforma donde se
          publican.
        </li>
        <li>Debes activar la etiqueta de contenido de marca o pagado al publicar.</li>
        <li>
          Las ganancias se retienen [7] días para revisión antifraude antes de quedar disponibles.
        </li>
        <li>Cliply puede anular ganancias obtenidas mediante vistas artificiales o fraude.</li>
      </ul>
      <h2>5. Comisiones y pagos</h2>
      <p>
        Cliply retiene una comisión de [25 %] sobre cada pago por vistas. Los retiros tienen un
        mínimo de [US$20] y se procesan por los métodos disponibles. [Detallar impuestos y
        retenciones aplicables.]
      </p>
      <h2>6. Contenido prohibido</h2>
      <p>
        [Listar: contenido político, ilegal, discriminatorio, engañoso, que infrinja derechos de
        terceros, etc.]
      </p>
      <h2>7. Suspensión y terminación</h2>
      <p>[Condiciones bajo las cuales Cliply puede suspender cuentas.]</p>
      <h2>8. Limitación de responsabilidad</h2>
      <p>[Cláusula a redactar por el asesor legal.]</p>
      <h2>9. Ley aplicable</h2>
      <p>
        Estos términos se rigen por las leyes de la República de El Salvador. [Jurisdicción
        competente.]
      </p>
      <h2>10. Contacto</h2>
      <p>[correo de contacto]</p>
    </LegalPage>
  );
}
