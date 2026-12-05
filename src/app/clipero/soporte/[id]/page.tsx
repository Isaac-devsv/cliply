import type { Metadata } from "next";
import { TicketDetailView } from "@/components/support/support-views";
import { requireRole } from "@/lib/auth/guards";

export const metadata: Metadata = { title: "Ticket de soporte" };
export const dynamic = "force-dynamic";

export default async function TicketPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireRole("CLIPPER");
  const { id } = await params;
  return <TicketDetailView role="CLIPPER" userId={user.id} ticketId={id} />;
}
