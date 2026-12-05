import { z } from "zod";
import { isValidDui } from "@/lib/advertiser/fiscal";

export const ID_DOC_TYPES = ["DUI", "PASSPORT"] as const;
export const ID_DOC_LABELS: Record<(typeof ID_DOC_TYPES)[number], string> = {
  DUI: "DUI",
  PASSPORT: "Pasaporte",
};

export const IDENTITY_STATUS_LABELS = {
  PENDING: "En revisión",
  APPROVED: "Verificada",
  REJECTED: "Rechazada",
} as const;

function ageOn(birth: Date, now: Date) {
  let a = now.getUTCFullYear() - birth.getUTCFullYear();
  const m = now.getUTCMonth() - birth.getUTCMonth();
  if (m < 0 || (m === 0 && now.getUTCDate() < birth.getUTCDate())) a -= 1;
  return a;
}

/** Datos del formulario (los archivos se validan aparte, por su firma real). */
export const identitySchema = (now = new Date()) =>
  z
    .object({
      fullName: z
        .string()
        .trim()
        .min(5, { error: "Escribe tu nombre completo como aparece en tu documento" })
        .max(120, { error: "Máximo 120 caracteres" }),
      docType: z.enum(ID_DOC_TYPES, { error: "Elige el tipo de documento" }),
      docNumber: z.string().trim().toUpperCase().min(1, { error: "Escribe el número" }),
      birthDate: z.iso.date({ error: "Escribe tu fecha de nacimiento" }),
    })
    .superRefine((v, ctx) => {
      if (v.docType === "DUI" && !isValidDui(v.docNumber)) {
        ctx.addIssue({
          code: "custom",
          path: ["docNumber"],
          message: "El DUI no es válido (formato 00000000-0)",
        });
      }
      if (v.docType === "PASSPORT" && !/^[A-Z0-9]{6,12}$/.test(v.docNumber)) {
        ctx.addIssue({
          code: "custom",
          path: ["docNumber"],
          message: "El pasaporte debe tener de 6 a 12 letras o números",
        });
      }
      const birth = new Date(`${v.birthDate}T00:00:00Z`);
      if (Number.isNaN(birth.getTime()) || ageOn(birth, now) < 18) {
        ctx.addIssue({
          code: "custom",
          path: ["birthDate"],
          message: "Debes ser mayor de 18 años",
        });
      }
    })
    .transform((v) => ({
      ...v,
      docNumber:
        v.docType === "DUI" ? v.docNumber.replace(/^(\d{8})-?(\d)$/, "$1-$2") : v.docNumber,
      birthDate: new Date(`${v.birthDate}T00:00:00Z`),
    }));

export type IdentityInput = z.output<ReturnType<typeof identitySchema>>;
