import Link from "next/link";
import type { listConversations } from "@/server/messages/service";
import { formatChatTime } from "@/lib/messages/time";
import { cn } from "@/lib/utils";

type Item = Awaited<ReturnType<typeof listConversations>>[number];

export function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts[1]?.[0] ?? "")).toUpperCase() || "·";
}

/** Bandeja de entrada: una fila por conversación, la más reciente arriba. */
export function ConversationList({
  items,
  basePath,
  activeId,
}: {
  items: Item[];
  basePath: string;
  activeId?: string;
}) {
  return (
    <ul className="divide-border divide-y">
      {items.map((c) => (
        <li key={c.id}>
          <Link
            href={`${basePath}/${c.id}`}
            aria-current={activeId === c.id ? "page" : undefined}
            className={cn(
              "flex items-start gap-3 px-4 py-3.5 transition-colors",
              activeId === c.id ? "bg-sidebar-accent" : "hover:bg-muted/60",
            )}
          >
            <span
              aria-hidden="true"
              className={cn(
                "grid size-10 shrink-0 place-items-center rounded-full font-mono text-xs font-semibold",
                c.unread > 0 ? "bg-brand text-brand-foreground" : "bg-muted text-foreground",
              )}
            >
              {initials(c.name)}
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex items-baseline justify-between gap-2">
                <span className={cn("truncate", c.unread > 0 ? "font-semibold" : "font-medium")}>
                  {c.name}
                </span>
                <span className="text-muted-foreground shrink-0 text-xs tabular-nums">
                  {formatChatTime(c.lastMessageAt)}
                </span>
              </span>
              <span className="text-muted-foreground block truncate text-xs">
                {c.campaignTitle ?? "Mensaje directo · clipero"}
              </span>
              <span className="mt-0.5 flex items-center justify-between gap-2">
                <span
                  className={cn(
                    "truncate text-sm",
                    c.unread > 0 ? "text-foreground" : "text-muted-foreground",
                  )}
                >
                  {c.lastMessage
                    ? `${c.lastMessage.mine ? "Tú: " : ""}${c.lastMessage.preview}`
                    : "Sin mensajes todavía"}
                </span>
                {c.unread > 0 && (
                  <span className="bg-brand text-brand-foreground shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums">
                    {c.unread}
                    <span className="sr-only"> sin leer</span>
                  </span>
                )}
              </span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
