// Creates the Boreal Cloudspotters tiers and custom fields. Safe to re-run: existing names are skipped.
// Needs a temporary key with: tiers:read tiers:write custom-fields:read custom-fields:write
//   $env:MEMBERSHIP_CORE_SEED_KEY="<API_KEY>"; npm run seed
const base = (process.env.MEMBERSHIP_CORE_BASE_URL || "https://www.membershipcore.com").replace(/\/+$/, "");
const key = process.env.MEMBERSHIP_CORE_SEED_KEY;
if (!key) {
  console.error("Set MEMBERSHIP_CORE_SEED_KEY to a key with tier and custom field read/write scopes.");
  process.exit(1);
}

async function api(path, body) {
  const response = await fetch(`${base}/api/v1/management/${path}`, {
    method: body ? "POST" : "GET",
    headers: { "X-Api-Key": key, ...(body && { "Content-Type": "application/json" }) },
    body: body && JSON.stringify(body),
  });
  if (!response.ok) throw new Error(`${path}: ${response.status} ${await response.text()}`);
  return response.json();
}

const rolling = { renewalMode: "Rolling", durationMonths: 12, fixedRenewalMonth: null, fixedRenewalDay: null };
const tiers = [
  { name: "Daydreamer", priceCents: 0, description: "Look up, sip, repeat. Free.", ...rolling },
  {
    name: "Stratus Fellow",
    priceCents: 4000,
    description: "A full season of steady overcast and steadier tea.",
    renewalMode: "FixedDate",
    durationMonths: null,
    fixedRenewalMonth: 9,
    fixedRenewalDay: 1,
  },
  { name: "Cumulus Patron", priceCents: 12000, description: "Fluffy benefits for serious kettle owners.", ...rolling },
];

const fields = [
  { name: "favorite_cloud_type", dataType: "Text", isRequired: false },
  { name: "kettle_capacity_liters", dataType: "Number", isRequired: false },
  { name: "chapter_region", dataType: "Text", isRequired: false },
  { name: "waiver_signed", dataType: "Boolean", isRequired: true },
];

const existingTiers = new Set((await api("tiers?includeInactive=true")).map((t) => t.name));
for (const tier of tiers) {
  if (existingTiers.has(tier.name)) console.log(`skip  tier ${tier.name}`);
  else {
    await api("tiers", { ...tier, currencyCode: "CAD", isActive: true });
    console.log(`added tier ${tier.name}`);
  }
}

const existingFields = new Set((await api("custom-fields")).map((f) => f.name));
for (const [displayOrder, field] of fields.entries()) {
  if (existingFields.has(field.name)) console.log(`skip  field ${field.name}`);
  else {
    await api("custom-fields", { ...field, isMemberEditable: true, displayOrder });
    console.log(`added field ${field.name}`);
  }
}
