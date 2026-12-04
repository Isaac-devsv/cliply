import { redirect } from "next/navigation";
import { AppShell } from "@/components/layout/app-shell";
import { getActiveRole, requireUser } from "@/lib/auth/guards";

/** Páginas de cuenta (perfil, ajustes, privacidad): compartidas por todos los roles. */
export default async function CuentaLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser("/cuenta/perfil");
  const role = await getActiveRole(user);
  if (!role) redirect("/onboarding");
  return (
    <AppShell user={user} role={role}>
      {children}
    </AppShell>
  );
}
