import type { Metadata } from "next";
import type { Prisma } from "@prisma/client";
import { Users } from "lucide-react";
import { z } from "zod";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { requireRole } from "@/lib/auth/guards";
import { ROLE_LABELS } from "@/lib/auth/roles";
import { formatDate } from "@/lib/dates";
import { db } from "@/lib/db";
import { formatNumber } from "@/lib/money";

export const metadata: Metadata = { title: "Usuarios" };
export const dynamic = "force-dynamic";

const filtersSchema = z.object({
  q: z.string().trim().max(100).optional().catch(undefined),
  rol: z.enum(["ADVERTISER", "CLIPPER", "ADMIN"]).optional().catch(undefined),
});

export default async function UsuariosPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireRole("ADMIN");
  const raw = await searchParams;
  const f = filtersSchema.parse({
    q: typeof raw.q === "string" && raw.q ? raw.q : undefined,
    rol: typeof raw.rol === "string" && raw.rol ? raw.rol : undefined,
  });
  const where: Prisma.UserWhereInput = {
    ...(f.rol ? { roles: { has: f.rol } } : {}),
    ...(f.q
      ? {
          OR: [
            { email: { contains: f.q, mode: "insensitive" } },
            { name: { contains: f.q, mode: "insensitive" } },
            { publicCode: { equals: f.q.toUpperCase() } },
          ],
        }
      : {}),
  };
  const [users, total, deletions] = await Promise.all([
    db.user.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: 100,
      include: {
        clipperProfile: {
          select: {
            level: true,
            trustScore: true,
            socialAccounts: { where: { status: "ACTIVE" }, select: { username: true }, take: 1 },
          },
        },
        advertiserProfile: { select: { companyName: true } },
        _count: { select: { submissions: true, campaigns: true } },
      },
    }),
    db.user.count({ where }),
    db.auditLog.findMany({
      where: { action: "user.deletion_requested" },
      orderBy: { createdAt: "desc" },
      take: 20,
      include: { actor: { select: { email: true, publicCode: true } } },
    }),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Usuarios"
        description={`${formatNumber(total)} usuarios con estos filtros.`}
      />

      {deletions.length > 0 && (
        <section className="border-warning/50 bg-warning/10 rounded-2xl border p-4 text-sm">
          <h2 className="mb-2 font-semibold">Solicitudes de eliminación ({deletions.length})</h2>
          <ul className="space-y-1">
            {deletions.map((d) => (
              <li key={d.id}>
                <span className="font-mono">{d.actor?.publicCode}</span> · {d.actor?.email} ·{" "}
                {formatDate(d.createdAt)}
              </li>
            ))}
          </ul>
          <p className="text-muted-foreground mt-2 text-xs">
            Procesar en ≤30 días: retirar saldo pendiente, desconectar TikTok y anonimizar nombre y
            correo. Los asientos del ledger se conservan.
          </p>
        </section>
      )}

      <form method="get" className="flex flex-wrap items-end gap-3">
        <div className="space-y-1">
          <label htmlFor="q" className="text-sm font-medium">
            Buscar
          </label>
          <input
            id="q"
            name="q"
            defaultValue={f.q ?? ""}
            placeholder="Correo, nombre o código"
            className="border-input h-10 w-64 rounded-lg border bg-transparent px-3 text-sm"
          />
        </div>
        <div className="space-y-1">
          <label htmlFor="rol" className="text-sm font-medium">
            Rol
          </label>
          <select
            id="rol"
            name="rol"
            defaultValue={f.rol ?? ""}
            className="border-input h-10 rounded-lg border bg-transparent px-3 text-sm"
          >
            <option value="">Todos</option>
            <option value="CLIPPER">Cliperos</option>
            <option value="ADVERTISER">Anunciantes</option>
            <option value="ADMIN">Admins</option>
          </select>
        </div>
        <Button type="submit" variant="outline" className="h-10">
          Filtrar
        </Button>
      </form>

      {users.length === 0 ? (
        <EmptyState
          icon={Users}
          title="Sin resultados"
          description="Prueba con otro correo, nombre o código."
        />
      ) : (
        <div className="border-border bg-card overflow-x-auto rounded-2xl border">
          <table className="w-full text-sm">
            <thead className="text-muted-foreground border-border border-b text-left text-xs">
              <tr>
                <th scope="col" className="px-4 py-3 font-medium">
                  Usuario
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  Roles
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  Detalle
                </th>
                <th scope="col" className="px-4 py-3 text-right font-medium">
                  Actividad
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  Alta
                </th>
              </tr>
            </thead>
            <tbody className="divide-border divide-y">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="px-4 py-3">
                    <p className="font-medium">{u.name ?? "Sin nombre"}</p>
                    <p className="text-muted-foreground text-xs">{u.email}</p>
                    <p className="text-muted-foreground font-mono text-xs">{u.publicCode}</p>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1">
                      {u.roles.length === 0 && (
                        <span className="text-muted-foreground text-xs">Sin rol</span>
                      )}
                      {u.roles.map((r) => (
                        <span key={r} className="bg-muted rounded-full px-2 py-0.5 text-xs">
                          {ROLE_LABELS[r]}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td className="text-muted-foreground px-4 py-3 text-xs">
                    {u.advertiserProfile && <p>{u.advertiserProfile.companyName}</p>}
                    {u.clipperProfile && (
                      <p>
                        {u.clipperProfile.socialAccounts[0]
                          ? `@${u.clipperProfile.socialAccounts[0].username}`
                          : "Sin TikTok"}{" "}
                        · confianza {u.clipperProfile.trustScore}
                      </p>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right text-xs tabular-nums">
                    {u._count.campaigns > 0 && <p>{u._count.campaigns} campañas</p>}
                    {u._count.submissions > 0 && <p>{u._count.submissions} clips</p>}
                  </td>
                  <td className="text-muted-foreground px-4 py-3 text-xs whitespace-nowrap">
                    {formatDate(u.createdAt)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
