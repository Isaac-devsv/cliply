import type { Metadata } from "next";
import { LegalPage } from "@/components/legal-page";

export const metadata: Metadata = { title: "Política de privacidad" };

export default function PrivacidadPage() {
  return (
    <LegalPage title="Política de privacidad" updated="[fecha]">
      <p>
        En Cliply protegemos tus datos personales. Esta política explica qué datos recopilamos, para
        qué los usamos y qué derechos tienes. Responsable del tratamiento: [razón social],
        [dirección], El Salvador.
      </p>
      <h2>1. Datos que recopilamos</h2>
      <ul>
        <li>Datos de cuenta: correo electrónico, nombre y rol.</li>
        <li>
          Datos de anunciante: nombre de la empresa, tipo de anunciante y, opcionalmente, NIT o NRC.
        </li>
        <li>Datos de clipero: cuentas de redes sociales conectadas y método de retiro.</li>
        <li>Datos de uso: registros técnicos y de seguridad.</li>
      </ul>
      <h2>2. Para qué los usamos</h2>
      <ul>
        <li>Prestar el servicio: campañas, verificación de vistas, pagos y retiros.</li>
        <li>Prevenir fraude y cumplir obligaciones legales y contables.</li>
        <li>Comunicarnos contigo sobre tu cuenta.</li>
      </ul>
      <h2>3. Inteligencia artificial</h2>
      <p>
        Usamos un proveedor de IA (Anthropic) para generar briefs y revisar descripciones de clips.
        Solo enviamos la información necesaria para esa tarea. Las decisiones finales las toma una
        persona.
      </p>
      <h2>4. Seguridad</h2>
      <p>
        Los tokens de acceso a redes sociales y los datos de pago se guardan cifrados (AES-256-GCM).
        [Detallar otras medidas.]
      </p>
      <h2>5. Con quién compartimos datos</h2>
      <p>
        [Proveedores de infraestructura, pagos, correo e IA; autoridades cuando la ley lo exija.]
      </p>
      <h2>6. Conservación</h2>
      <p>[Plazos de conservación por tipo de dato, incluidos los registros contables.]</p>
      <h2>7. Tus derechos</h2>
      <p>
        Puedes solicitar acceso, rectificación, cancelación u oposición al tratamiento de tus datos
        escribiendo a [correo de contacto]. [Ajustar a la normativa salvadoreña vigente de
        protección de datos.]
      </p>
    </LegalPage>
  );
}
