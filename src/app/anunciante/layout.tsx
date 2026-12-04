import { AppShell } from "@/components/layout/app-shell";
import { requireRole } from "@/lib/auth/guards";

export default async function AnuncianteLayout({ children }: { children: React.ReactNode }) {
  const user = await requireRole("ADVERTISER", "/anunciante");
  return (
    <AppShell user={user} role="ADVERTISER">
      {children}
    </AppShell>
  );
}
