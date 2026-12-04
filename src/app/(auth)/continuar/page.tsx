import { redirect } from "next/navigation";
import { getActiveRole, requireUser } from "@/lib/auth/guards";
import { ROLE_HOME, safeCallbackUrl } from "@/lib/auth/roles";

/** Destino tras iniciar sesión: decide a dónde va el usuario según sus roles. */
export default async function ContinuarPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string }>;
}) {
  const { callbackUrl } = await searchParams;
  const user = await requireUser();
  if (user.roles.length === 0) redirect("/onboarding");
  const role = await getActiveRole(user);
  redirect(safeCallbackUrl(callbackUrl, role ? ROLE_HOME[role] : "/onboarding"));
}
