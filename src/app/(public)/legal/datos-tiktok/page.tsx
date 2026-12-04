import type { Metadata } from "next";
import { LegalPage } from "@/components/legal-page";

export const metadata: Metadata = { title: "Uso de datos de TikTok" };

export default function DatosTikTokPage() {
  return (
    <LegalPage title="Uso de datos de TikTok" updated="[fecha]">
      <p>
        Cliply se conecta a TikTok únicamente a través de las APIs oficiales (TikTok Login Kit y
        Display API) y solo cuando tú lo autorizas. Cliply no está afiliado ni respaldado por
        TikTok.
      </p>
      <h2>1. Permisos que solicitamos</h2>
      <ul>
        <li>
          <strong>user.info.basic</strong>: tu identificador, nombre de usuario y foto de perfil,
          para vincular tu cuenta.
        </li>
        <li>
          <strong>video.list</strong>: la lista de tus videos públicos con sus métricas (vistas, me
          gusta), para verificar las vistas de los clips que envías a campañas.
        </li>
      </ul>
      <h2>2. Qué hacemos con esos datos</h2>
      <ul>
        <li>Verificar que el clip enviado pertenece a tu cuenta.</li>
        <li>
          Registrar periódicamente las vistas de los clips aprobados para calcular tus ganancias.
        </li>
        <li>Detectar actividad anómala o fraude.</li>
      </ul>
      <h2>3. Qué NO hacemos</h2>
      <ul>
        <li>No publicamos nada en tu cuenta ni actuamos en tu nombre.</li>
        <li>No hacemos scraping ni usamos navegadores automatizados.</li>
        <li>No vendemos tus datos de TikTok a terceros.</li>
        <li>No conocemos ni guardamos tu contraseña de TikTok.</li>
      </ul>
      <h2>4. Almacenamiento</h2>
      <p>
        Los tokens de acceso se guardan cifrados y se usan solo para las consultas descritas. Las
        métricas se conservan mientras sean necesarias para pagos, auditoría y prevención de fraude.
        [Definir plazos.]
      </p>
      <h2>5. Cómo revocar el acceso</h2>
      <p>
        Puedes desconectar tu cuenta desde tu panel de Cliply o desde la configuración de TikTok
        (Aplicaciones con acceso). Al revocarlo dejaremos de consultar tus videos; las ganancias ya
        verificadas se conservan.
      </p>
    </LegalPage>
  );
}
