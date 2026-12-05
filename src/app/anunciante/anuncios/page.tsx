import type { Metadata } from "next";
import { AnnouncementsFeed } from "@/components/announcements/announcements-feed";
import { requireRole } from "@/lib/auth/guards";

export const metadata: Metadata = { title: "Anuncios" };
export const dynamic = "force-dynamic";

export default async function AnunciosPage() {
  const user = await requireRole("ADVERTISER");
  return <AnnouncementsFeed role="ADVERTISER" user={user} />;
}
