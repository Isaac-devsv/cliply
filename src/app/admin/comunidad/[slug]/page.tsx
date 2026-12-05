import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CommunityView } from "@/components/community/community-view";
import { requireRole } from "@/lib/auth/guards";

export const metadata: Metadata = { title: "Comunidad" };
export const dynamic = "force-dynamic";

export default async function AdminCanalPage({ params }: { params: Promise<{ slug: string }> }) {
  const user = await requireRole("ADMIN");
  const { slug } = await params;
  if (!/^[a-z0-9-]{1,60}$/.test(slug)) notFound();
  return <CommunityView role="ADMIN" userId={user.id} slug={slug} />;
}
