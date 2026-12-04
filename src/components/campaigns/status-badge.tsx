import type { CampaignStatus } from "@prisma/client";
import { CAMPAIGN_STATUS_LABELS, CAMPAIGN_STATUS_TONE } from "@/lib/campaigns/status";
import { cn } from "@/lib/utils";

const TONE_CLASS = {
  neutral: "bg-secondary text-secondary-foreground",
  warning: "bg-warning/20 text-foreground border-warning/50",
  success: "bg-success/15 text-success border-success/30",
  muted: "bg-muted text-muted-foreground",
  danger: "bg-destructive/10 text-destructive",
} as const;

export function CampaignStatusBadge({
  status,
  className,
}: {
  status: CampaignStatus;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex h-6 items-center rounded-full border border-transparent px-2.5 text-xs font-medium whitespace-nowrap",
        TONE_CLASS[CAMPAIGN_STATUS_TONE[status]],
        className,
      )}
    >
      {CAMPAIGN_STATUS_LABELS[status]}
    </span>
  );
}
