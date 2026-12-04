import type { Metadata } from "next";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { requireRole } from "@/lib/auth/guards";
import { db } from "@/lib/db";
import { formatNumber } from "@/lib/money";

export const metadata: Metadata = { title: "Admin" };

export default async function AdminPage() {
  await requireRole("ADMIN");
  const [users, advertisers, clippers, campaigns] = await Promise.all([
    db.user.count(),
    db.user.count({ where: { roles: { has: "ADVERTISER" } } }),
    db.user.count({ where: { roles: { has: "CLIPPER" } } }),
    db.campaign.count(),
  ]);
  const stats = [
    { label: "Usuarios", value: users },
    { label: "Anunciantes", value: advertisers },
    { label: "Cliperos", value: clippers },
    { label: "Campañas", value: campaigns },
  ];
  return (
    <>
      <PageHeader title="Administración" description="Resumen general de la plataforma." />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map((s) => (
          <Card key={s.label}>
            <CardHeader className="pb-1">
              <CardTitle className="text-muted-foreground text-sm font-medium">{s.label}</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="font-heading text-3xl font-bold tabular-nums">
                {formatNumber(s.value)}
              </p>
            </CardContent>
          </Card>
        ))}
      </div>
    </>
  );
}
