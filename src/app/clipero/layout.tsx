import { AppShell } from "@/components/layout/app-shell";
import { requireRole } from "@/lib/auth/guards";

export default async function CliperoLayout({ children }: { children: React.ReactNode }) {
  const user = await requireRole("CLIPPER", "/clipero");
  return (
    <AppShell user={user} role="CLIPPER">
      {children}
    </AppShell>
  );
}
