import { z } from "zod";
import { COUNTRY_CODES } from "@/lib/access/options";

/**
 * Información fiscal del anunciante: los datos con los que firma el contrato de servicios de
 * cada campaña. Se guarda cifrada (AES-256-GCM) y nunca se muestra completa.
 */

export const DOC_TYPES = [
  ["DUI", "DUI"],
  ["PASSPORT", "Pasaporte"],
  ["RESIDENT", "Carné de residente"],
  ["FOREIGN_ID", "Documento de identidad extranjero"],
  ["OTHER", "Otro"],
] as const;

export const TAX_ID_TYPES = [
  ["NIT", "NIT"],
  ["RUC", "RUC"],
  ["RFC", "RFC"],
  ["EIN", "EIN"],
  ["OTHER", "Otro"],
] as const;

export const SV_DEPARTMENTS = [
  "Ahuachapán",
  "Cabañas",
  "Chalatenango",
  "Cuscatlán",
  "La Libertad",
  "La Paz",
  "La Unión",
  "Morazán",
  "San Miguel",
  "San Salvador",
  "San Vicente",
  "Santa Ana",
  "Sonsonate",
  "Usulután",
] as const;

const DOC_VALUES = DOC_TYPES.map(([v]) => v) as [string, ...string[]];
const TAX_VALUES = TAX_ID_TYPES.map(([v]) => v) as [string, ...string[]];

const text = (label: string, min = 2, max = 120) =>
  z
    .string({ error: `Escribe ${label}` })
    .trim()
    .min(min, { error: `Escribe ${label}` })
    .max(max, { error: `Máximo ${max} caracteres` })
    .refine((v) => !/[<>]/.test(v), { error: "No uses < ni >" });

const docNumber = z
  .string({ error: "Escribe el número de documento" })
  .trim()
  .min(4, { error: "Escribe el número de documento" })
  .max(30, { error: "Máximo 30 caracteres" })
  .regex(/^[A-Za-z0-9-\s]+$/, { error: "Usa solo letras, números y guiones" });

const address = {
  country: z.enum(COUNTRY_CODES, { error: "Elige el país" }),
  department: text("el departamento o estado", 2, 60),
  city: text("la ciudad o municipio", 2, 80),
  street: text("la dirección", 5, 200),
  postalCode: z
    .string()
    .trim()
    .max(12)
    .optional()
    .transform((v) => v || undefined),
  email: z
    .string({ error: "Escribe el correo de contacto" })
    .trim()
    .toLowerCase()
    .pipe(z.email({ error: "Escribe un correo válido" })),
  phone: z
    .string({ error: "Escribe un teléfono" })
    .trim()
    .regex(/^\+?[0-9][0-9\s-]{6,19}$/, {
      error: "Escribe un teléfono válido (ej. +503 7000-0000)",
    }),
};

/** DUI salvadoreño: 8 dígitos, guion, dígito verificador. */
export function isValidDui(raw: string): boolean {
  const m = /^(\d{8})-?(\d)$/.exec(raw.trim());
  if (!m) return false;
  const digits = m[1]!.split("").map(Number);
  const sum = digits.reduce((acc, d, i) => acc + d * (9 - i), 0);
  const check = (10 - (sum % 10)) % 10;
  return check === Number(m[2]);
}

const naturalSchema = z
  .object({
    personType: z.literal("NATURAL"),
    firstNames: text("tus nombres", 2, 80),
    lastNames: text("tus apellidos", 2, 80),
    docType: z.enum(DOC_VALUES, { error: "Elige el tipo de documento" }),
    docNumber,
    docCountry: z.enum(COUNTRY_CODES, { error: "Elige el país que emitió el documento" }),
    ...address,
  })
  .superRefine((v, ctx) => {
    if (v.docType === "DUI" && !isValidDui(v.docNumber)) {
      ctx.addIssue({
        code: "custom",
        path: ["docNumber"],
        message: "El DUI no es válido (00000000-0)",
      });
    }
  });

const companySchema = z.object({
  personType: z.literal("COMPANY"),
  legalName: text("la razón social", 2, 160),
  incorporationCountry: z.enum(COUNTRY_CODES, { error: "Elige el país de constitución" }),
  taxIdType: z.enum(TAX_VALUES, { error: "Elige el tipo de identificación fiscal" }),
  taxIdNumber: docNumber,
  nrc: z
    .string()
    .trim()
    .max(20)
    .regex(/^[0-9-]*$/, { error: "El NRC solo lleva números y guiones" })
    .optional()
    .transform((v) => v || undefined),
  repName: text("el nombre del representante legal", 3, 120),
  repDocType: z.enum(DOC_VALUES, { error: "Elige el tipo de documento" }),
  repDocNumber: docNumber,
  repPosition: text("el cargo", 2, 80),
  ...address,
});

export const fiscalSchema = z.discriminatedUnion("personType", [naturalSchema, companySchema], {
  error: "Elige si contratas como persona natural o como empresa",
});
export type FiscalInfo = z.infer<typeof fiscalSchema>;

/** Nombre legal y documento enmascarado para mostrar sin exponer los datos. */
export function fiscalSummary(f: FiscalInfo): { legalName: string; idLabel: string } {
  const mask = (v: string) => `•••• ${v.replace(/[\s-]/g, "").slice(-4)}`;
  if (f.personType === "NATURAL") {
    const doc = DOC_TYPES.find(([v]) => v === f.docType)?.[1] ?? f.docType;
    return { legalName: `${f.firstNames} ${f.lastNames}`, idLabel: `${doc} ${mask(f.docNumber)}` };
  }
  const tax = TAX_ID_TYPES.find(([v]) => v === f.taxIdType)?.[1] ?? f.taxIdType;
  return { legalName: f.legalName, idLabel: `${tax} ${mask(f.taxIdNumber)}` };
}
