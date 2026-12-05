"use client";

import { useState } from "react";
import { ChevronRight } from "lucide-react";
import { formatCompactNumber } from "@/lib/money";
import { cn } from "@/lib/utils";
import { UserAvatar } from "@/components/user-avatar";
import { ClipperProfileDialog } from "./clipper-profile-dialog";

type Row = {
  userId: string;
  publicCode: string;
  name: string | null;
  image?: string | null;
  username: string | null;
  views: number;
};

/** Ranking de cliperos: cada fila abre su perfil público en un widget. */
export function RankingList({
  rows,
  viewerId,
  canMessage,
}: {
  rows: Row[];
  viewerId: string;
  canMessage: boolean;
}) {
  const [openId, setOpenId] = useState<string | null>(null);
  return (
    <>
      <ol className="space-y-1 text-sm">
        {rows.map((r, i) => {
          const label = r.username ? `@${r.username}` : (r.name ?? "Clipero");
          const self = r.userId === viewerId;
          return (
            <li key={r.userId}>
              <button
                type="button"
                onClick={() => setOpenId(r.userId)}
                aria-label={`Ver perfil de ${label}, puesto ${i + 1}`}
                className={cn(
                  "group hover:bg-muted focus-visible:ring-ring/50 flex w-full items-center gap-3 rounded-lg px-2 py-1.5 text-left outline-none focus-visible:ring-3",
                  self && "bg-accent text-accent-foreground",
                )}
              >
                <span className="text-muted-foreground w-5 text-right tabular-nums">{i + 1}</span>
                <UserAvatar image={r.image} name={label} className="size-7 text-[10px]" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">
                    {label}
                    {self && " (tú)"}
                  </span>
                  <span className="text-muted-foreground block font-mono text-[11px]">
                    {r.publicCode}
                  </span>
                </span>
                <span className="font-semibold tabular-nums">{formatCompactNumber(r.views)}</span>
                <ChevronRight
                  className="text-muted-foreground size-4 opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100"
                  aria-hidden="true"
                />
              </button>
            </li>
          );
        })}
      </ol>
      <ClipperProfileDialog
        clipperId={openId}
        onOpenChange={(o) => !o && setOpenId(null)}
        canMessage={canMessage}
      />
    </>
  );
}
