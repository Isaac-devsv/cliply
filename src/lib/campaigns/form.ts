import type { Campaign, Vertical } from "@prisma/client";
import type { WizardInitial } from "@/components/campaigns/campaign-wizard";
import { addDays, toLocalDateInput } from "@/lib/dates";
import { briefSchema } from "./schema";

const money = (c: number) => (c / 100).toFixed(2);

export function newCampaignInitial(vertical: Vertical | null, now = new Date()): WizardInitial {
  return {
    title: "",
    objective: "",
    description: "",
    vertical: vertical ?? "",
    rules: "",
    assets: [""],
    hashtags: "",
    brief: null,
    budget: "500.00",
    cpm: "3.00",
    perClipCap: "100.00",
    minFollowers: "0",
    startDate: toLocalDateInput(now),
    endDate: toLocalDateInput(addDays(now, 30)),
    declaration: false,
    politicalAck: false,
    confidential: false,
    publicTitle: "",
    publicBrief: "",
    communityChat: false,
  };
}

export function campaignToInitial(c: Campaign): WizardInitial {
  const brief = briefSchema.safeParse(c.aiBrief);
  return {
    title: c.title,
    objective: c.objective,
    description: c.description,
    vertical: c.vertical,
    rules: c.rules,
    assets: c.sourceAssets.length ? c.sourceAssets : [""],
    hashtags: c.hashtags.join(" "),
    brief: brief.success ? brief.data : null,
    budget: money(c.budgetCents),
    cpm: money(c.cpmCents),
    perClipCap: money(c.perClipCapCents),
    minFollowers: String(c.minFollowers),
    startDate: toLocalDateInput(c.startsAt),
    endDate: toLocalDateInput(c.endsAt),
    declaration: c.notPoliticalDeclaration,
    politicalAck: c.politicalContent,
    confidential: c.confidential,
    publicTitle: c.publicTitle ?? "",
    publicBrief: c.publicBrief ?? "",
    communityChat: c.communityChatRequested,
  };
}
