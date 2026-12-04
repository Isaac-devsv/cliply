/** Correo del magic link, en español. */
export function magicLinkEmail(url: string) {
  const subject = "Tu enlace para entrar a Cliply";
  const text = `Hola:\n\nUsa este enlace para entrar a Cliply:\n${url}\n\nVence en 24 horas. Si no lo pediste, ignora este correo.\n`;
  const html = `<!doctype html>
<html lang="es"><body style="font-family:system-ui,sans-serif;background:#f6f6f4;padding:32px">
  <table role="presentation" style="max-width:480px;margin:auto;background:#fff;border-radius:12px;padding:32px">
    <tr><td>
      <p style="font-size:20px;font-weight:700;margin:0 0 16px">Cliply</p>
      <p style="margin:0 0 24px;color:#333">Haz clic en el botón para entrar a tu cuenta.</p>
      <a href="${url}" style="display:inline-block;background:#18181b;color:#fff;text-decoration:none;padding:12px 20px;border-radius:8px;font-weight:600">Entrar a Cliply</a>
      <p style="margin:24px 0 0;font-size:13px;color:#777">El enlace vence en 24 horas. Si no lo pediste, ignora este correo.</p>
    </td></tr>
  </table>
</body></html>`;
  return { subject, text, html };
}
