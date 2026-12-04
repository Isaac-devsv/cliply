import { AppShell } from "@/components/layout/app-shell";
import { requireRole } from "@/lib/auth/guards";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requireRole("ADMIN", "/admin");
  return (
    <AppShell user={user} role="ADMIN">
      {children}
    </AppShell>
  );
}
