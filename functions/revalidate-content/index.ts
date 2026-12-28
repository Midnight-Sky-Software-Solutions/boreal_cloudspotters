import { documentEventHandler } from "@sanity/functions";

export const handler = documentEventHandler<{ _type: string }>(async ({ event }) => {
  const siteUrl = process.env.SITE_URL?.replace(/\/+$/, "");
  const secret = process.env.SANITY_REVALIDATE_SECRET;
  if (!siteUrl || !secret) throw new Error("SITE_URL and SANITY_REVALIDATE_SECRET must be set on this function");

  const response = await fetch(`${siteUrl}/api/revalidate`, {
    method: "POST",
    headers: { Authorization: `Bearer ${secret}`, "Content-Type": "application/json" },
    body: JSON.stringify({ type: event.data._type }),
    // A redirect would mean SITE_URL is wrong; fail loudly instead of reporting success.
    redirect: "error",
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error(`Revalidation failed with HTTP ${response.status}`);
  console.log(`Revalidated ${event.data._type}`);
});
