import type { Metadata } from "next";
import { SupportListView } from "@/components/support/support-views";
import { requireRole } from "@/lib/auth/guards";

export const metadata: Metadata = { title: "Soporte" };
export const dynamic = "force-dynamic";

export default async function SoportePage({
  searchParams,
}: {
  searchParams: Promise<{ estado?: string }>;
}) {
  const user = await requireRole("ADVERTISER");
  const { estado } = await searchParams;
  return <SupportListView role="ADVERTISER" userId={user.id} tab={estado} />;
}
