import type { Metadata } from "next";
import { IdentityVerificationView } from "@/components/identity/verification-view";
import { requireRole } from "@/lib/auth/guards";

export const metadata: Metadata = { title: "Verificación de identidad" };
export const dynamic = "force-dynamic";

export default async function VerificacionAnunciantePage() {
  const user = await requireRole("ADVERTISER");
  return <IdentityVerificationView role="ADVERTISER" userId={user.id} userName={user.name} />;
}
