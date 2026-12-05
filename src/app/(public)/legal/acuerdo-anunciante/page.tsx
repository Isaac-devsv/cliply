import type { Metadata } from "next";
import { LegalPage } from "@/components/legal-page";

export const metadata: Metadata = { title: "Acuerdo del Anunciante" };

export default function AcuerdoAnunciante() {
  return (
    <LegalPage title="Acuerdo del Anunciante" updated="[fecha]">
      <p>
        Este acuerdo complementa los Términos y condiciones y regula tus campañas en Cliply.
        Borrador para revisión legal antes del lanzamiento público.
      </p>
      <h2>1. Cuenta y verificación de identidad</h2>
      <ul>
        <li>
          Antes de fondear una campaña debes verificar tu identidad con un documento válido y una
          selfie. Los datos deben ser veraces y corresponder a la persona responsable de la cuenta.
        </li>
        <li>
          Las cuentas de Gobierno/Sector público y de Campaña electoral/partido requieren
          verificación previa del equipo de Cliply.
        </li>
      </ul>
      <h2>2. Presupuesto</h2>
      <ul>
        <li>
          El presupuesto depositado queda en garantía y solo paga vistas verificadas y la comisión
          de Cliply.
        </li>
        <li>El saldo no utilizado se devuelve al cerrar o cancelar la campaña.</li>
      </ul>
      <h2>3. Contenido</h2>
      <ul>
        <li>Garantizas que tienes los derechos sobre el material que entregas a los cliperos.</li>
        <li>
          Las campañas confidenciales comparten el detalle solo con los cliperos que admites; tú
          decides la admisión.
        </li>
        <li>
          Las campañas políticas solo las publican cuentas verificadas, deben cumplir la ley
          electoral y las reglas de TikTok, y cada clip pasa por revisión humana. TikTok puede
          rechazar o retirar contenido político pagado; esas vistas no se cobran.
        </li>
      </ul>
      <h2>4. Medición</h2>
      <p>
        Las vistas se miden exclusivamente con la API oficial de TikTok. Nunca se cobran vistas
        estimadas.
      </p>
    </LegalPage>
  );
}
