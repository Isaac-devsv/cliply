import type { Metadata } from "next";
import { CommunityView } from "@/components/community/community-view";
import { requireRole } from "@/lib/auth/guards";

export const metadata: Metadata = { title: "Comunidad" };
export const dynamic = "force-dynamic";

export default async function ComunidadPage() {
  const user = await requireRole("ADVERTISER");
  return <CommunityView role="ADVERTISER" userId={user.id} />;
}
