"use client";

import { useTransition } from "react";
import Link from "next/link";
import type { Role } from "@prisma/client";
import {
  Check,
  ChevronsUpDown,
  LogOut,
  Settings,
  ShieldCheck,
  UserPlus,
  UserRound,
  Wallet,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { initials } from "@/lib/account/initials";
import { avatarSrc } from "@/lib/uploads";
import { ROLE_LABELS } from "@/lib/auth/roles";
import { cn } from "@/lib/utils";
import { signOutAction } from "@/server/actions/auth";
import { switchRoleAction } from "@/server/actions/role";

export type AccountMenuProps = {
  name: string | null;
  email: string;
  image: string | null;
  roles: Role[];
  activeRole: Role;
  moneyHref: string | null;
  canAddRole: boolean;
  /** "sidebar": botón ancho al pie de la barra lateral. "compact": solo el avatar (celular). */
  variant: "sidebar" | "compact";
};

function Avatar({
  text,
  image,
  className,
}: {
  text: string;
  image?: string | null;
  className?: string;
}) {
  const src = avatarSrc(image);
  if (src) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- avatar privado
      <img
        src={src}
        alt=""
        aria-hidden="true"
        className={cn("size-9 shrink-0 rounded-full object-cover", className)}
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      className={cn(
        "bg-brand text-brand-foreground grid size-9 shrink-0 place-items-center rounded-full text-xs font-bold",
        className,
      )}
    >
      {text}
    </span>
  );
}

const SECTION =
  "text-muted-foreground px-1.5 pt-1 text-[10px] font-semibold tracking-wider uppercase";

export function AccountMenu(props: AccountMenuProps) {
  const { name, email, image, roles, activeRole, moneyHref, canAddRole, variant } = props;
  const [pending, startTransition] = useTransition();
  const label = name?.trim() || email.split("@")[0];
  const avatar = initials(name, email);
  const otherRoles = roles.filter((r) => r !== activeRole);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label="Menú de tu cuenta"
        className={cn(
          "focus-visible:ring-ring outline-none focus-visible:ring-2",
          variant === "sidebar"
            ? "border-border bg-card hover:bg-muted flex w-full items-center gap-3 rounded-xl border p-2.5 text-left transition-colors"
            : "rounded-full",
        )}
      >
        <Avatar image={image} text={avatar} />
        {variant === "sidebar" && (
          <>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold">{label}</span>
              <span className="text-muted-foreground block truncate text-xs">
                {ROLE_LABELS[activeRole]}
              </span>
            </span>
            <ChevronsUpDown className="text-muted-foreground size-4" aria-hidden="true" />
          </>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent
        side={variant === "sidebar" ? "top" : "bottom"}
        align={variant === "sidebar" ? "start" : "end"}
        className="w-64"
      >
        <DropdownMenuLabel className="flex items-center gap-3 py-2 font-normal">
          <Avatar image={image} text={avatar} />
          <span className="min-w-0">
            <span className="block truncate text-sm font-semibold">{label}</span>
            <span className="text-muted-foreground block text-xs">{ROLE_LABELS[activeRole]}</span>
            <span className="text-muted-foreground block truncate text-xs">{email}</span>
          </span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuItem asChild>
            <Link href="/cuenta/perfil">
              <UserRound /> Perfil
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <Link href="/cuenta/ajustes">
              <Settings /> Ajustes
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <Link href="/cuenta/privacidad">
              <ShieldCheck /> Privacidad
            </Link>
          </DropdownMenuItem>
        </DropdownMenuGroup>
        {moneyHref && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuLabel className={SECTION}>Tu actividad</DropdownMenuLabel>
            <DropdownMenuItem asChild>
              <Link href={moneyHref}>
                <Wallet /> Dinero
              </Link>
            </DropdownMenuItem>
          </>
        )}
        {(otherRoles.length > 0 || canAddRole) && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuLabel className={SECTION}>Cambiar de cuenta</DropdownMenuLabel>
            <DropdownMenuItem disabled className="justify-between opacity-100">
              <span>{ROLE_LABELS[activeRole]}</span>
              <Check className="text-success" />
            </DropdownMenuItem>
            {otherRoles.map((role) => (
              <DropdownMenuItem
                key={role}
                disabled={pending}
                onSelect={() => startTransition(() => switchRoleAction(role))}
              >
                <ChevronsUpDown /> Usar como {ROLE_LABELS[role].toLowerCase()}
              </DropdownMenuItem>
            ))}
            {canAddRole && (
              <DropdownMenuItem asChild>
                <Link href="/onboarding">
                  <UserPlus /> Agregar cuenta
                </Link>
              </DropdownMenuItem>
            )}
          </>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onSelect={() => signOutAction()}>
          <LogOut /> Cerrar sesión
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
