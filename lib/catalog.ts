import "server-only";
import { mc } from "./mc";
import type { CustomField, Tier } from "./types";

// Shown when the tenant cannot be reached, so the public site still renders.
const preview = (name: string, priceCents: number, description: string, fixed = false): Tier => ({
  tierId: null,
  name,
  description,
  priceCents,
  currencyCode: "CAD",
  durationMonths: fixed ? null : 12,
  isActive: true,
  renewalMode: fixed ? "FixedDate" : "Rolling",
  fixedRenewalMonth: fixed ? 9 : null,
  fixedRenewalDay: fixed ? 1 : null,
});

const PREVIEW_TIERS = [
  preview("Daydreamer", 0, "Look up, sip, repeat. Free."),
  preview("Stratus Fellow", 4000, "A full season of steady overcast and steadier tea.", true),
  preview("Cumulus Patron", 12000, "Fluffy benefits for serious kettle owners."),
];

export async function getTiers(): Promise<{ tiers: Tier[]; live: boolean }> {
  try {
    const result = await mc<Tier[]>("/api/v1/management/tiers", { revalidate: 300 });
    if (result.ok) {
      const tiers = result.body.filter((t) => t.isActive).sort((a, b) => a.priceCents - b.priceCents);
      return { tiers, live: true };
    }
    console.warn(`Tier list failed with ${result.status}`);
  } catch (error) {
    console.warn("Tier list unavailable:", (error as Error).message);
  }
  return { tiers: PREVIEW_TIERS, live: false };
}

export async function getCustomFields(): Promise<CustomField[] | null> {
  try {
    const result = await mc<CustomField[]>("/api/v1/management/custom-fields", { revalidate: 300 });
    if (result.ok) return result.body.sort((a, b) => a.displayOrder - b.displayOrder);
    console.warn(`Custom field list failed with ${result.status}`);
  } catch (error) {
    console.warn("Custom fields unavailable:", (error as Error).message);
  }
  return null;
}
