import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { InboxView } from "@/components/messages/inbox-view";
import { requireRole } from "@/lib/auth/guards";

export const metadata: Metadata = { title: "Mensajes" };
export const dynamic = "force-dynamic";

export default async function ConversacionPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireRole("CLIPPER");
  const { id } = await params;
  if (!/^[a-z0-9]{1,40}$/i.test(id)) notFound();
  return <InboxView side="CLIPPER" userId={user.id} activeId={id} />;
}
