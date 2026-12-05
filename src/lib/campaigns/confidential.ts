/**
 * Campañas confidenciales: el anunciante publica un título y un brief poco explícitos; el
 * detalle (marca, descripción, material, brief con IA) solo lo ven los cliperos que admite.
 */

type Visible = {
  title: string;
  objective: string;
  confidential: boolean;
  publicTitle: string | null;
  publicBrief: string | null;
};

/** Título y resumen que puede ver alguien que NO fue admitido en la campaña. */
export function publicCampaignView(c: Visible): { title: string; summary: string } {
  if (!c.confidential) return { title: c.title, summary: c.objective };
  return {
    title: c.publicTitle?.trim() || "Campaña confidencial",
    summary:
      c.publicBrief?.trim() || "El anunciante comparte los detalles con los cliperos que admite.",
  };
}

export const CONFIDENTIAL_ADVERTISER_LABEL = "Anunciante confidencial";
