"use client";

import { useTransition } from "react";
import type { Role } from "@prisma/client";
import { Check, ChevronsUpDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ROLE_LABELS } from "@/lib/auth/roles";
import { switchRoleAction } from "@/server/actions/role";

export function RoleSwitcher({ roles, active }: { roles: Role[]; active: Role }) {
  const [pending, startTransition] = useTransition();

  if (roles.length < 2) {
    return (
      <span className="bg-accent text-accent-foreground rounded-full px-3 py-1 text-xs font-medium">
        {ROLE_LABELS[active]}
      </span>
    );
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" className="h-9 gap-2 rounded-full px-3" disabled={pending}>
          <span className="text-muted-foreground text-xs">Modo</span>
          <span className="font-medium">{ROLE_LABELS[active]}</span>
          <ChevronsUpDown className="size-3.5 opacity-60" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-48">
        <DropdownMenuLabel>Cambiar de modo</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {roles.map((role) => (
          <DropdownMenuItem
            key={role}
            onSelect={() => startTransition(() => switchRoleAction(role))}
            className="justify-between"
          >
            {ROLE_LABELS[role]}
            {role === active && <Check className="size-4" />}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
