import type { Metadata } from "next";
import { InboxView } from "@/components/messages/inbox-view";
import { requireRole } from "@/lib/auth/guards";

export const metadata: Metadata = { title: "Mensajes" };
export const dynamic = "force-dynamic";

export default async function MensajesPage() {
  const user = await requireRole("ADVERTISER");
  return <InboxView side="ADVERTISER" userId={user.id} />;
}
