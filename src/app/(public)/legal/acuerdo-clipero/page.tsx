import type { Metadata } from "next";
import { LegalPage } from "@/components/legal-page";

export const metadata: Metadata = { title: "Acuerdo del Clipero" };

export default function AcuerdoClipero() {
  return (
    <LegalPage title="Acuerdo del Clipero" updated="[fecha]">
      <p>
        Este acuerdo complementa los Términos y condiciones y regula tu participación como clipero
        en Cliply. Borrador para revisión legal antes del lanzamiento público.
      </p>
      <h2>1. Requisitos</h2>
      <ul>
        <li>Ser mayor de 18 años y dar información veraz.</li>
        <li>
          Publicar desde una cuenta de TikTok propia, conectada con el login oficial de TikTok.
        </li>
        <li>Durante la beta, entrar solo con una cuenta admitida por el equipo de Cliply.</li>
      </ul>
      <h2>2. Clips</h2>
      <ul>
        <li>Crea contenido original a partir del material que entrega el anunciante.</li>
        <li>
          Activa la etiqueta de contenido de marca de TikTok en cada clip y respeta las reglas de la
          campaña.
        </li>
        <li>Cada clip lo revisa una persona antes de contar vistas.</li>
        <li>
          En campañas confidenciales no compartas la marca, el material ni el brief fuera de Cliply
          antes de que el anunciante los publique.
        </li>
      </ul>
      <h2>3. Pagos</h2>
      <ul>
        <li>
          Solo se pagan vistas verificadas con la API oficial de TikTok, hasta el tope por clip.
        </li>
        <li>Cada ganancia queda retenida 7 días por revisión antifraude.</li>
        <li>
          Las vistas compradas, bots o cualquier manipulación anulan las ganancias y la cuenta.
        </li>
        <li>Los retiros se pagan al método que registres, con el mínimo publicado en tu panel.</li>
      </ul>
      <h2>4. Datos</h2>
      <p>
        Leemos de TikTok solo tu perfil básico y la lista de tus videos públicos para verificar
        vistas. Nunca publicamos por ti. Detalles en la Política de privacidad.
      </p>
    </LegalPage>
  );
}
