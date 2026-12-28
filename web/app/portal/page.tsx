import type { Metadata } from "next";
import { getCustomFields, getTiers } from "@/lib/catalog";
import { config } from "@/lib/config";
import { Portal } from "./Portal";

export const metadata: Metadata = { title: "Member portal" };
export const dynamic = "force-dynamic";

export default async function PortalPage() {
  const clientId = config.oidcClientId;
  if (!clientId) {
    return (
      <p className="notice">
        Member sign-in is not configured. Set <code>MEMBERSHIP_CORE_OIDC_CLIENT_ID</code>.
      </p>
    );
  }
  const [{ tiers }, fields] = await Promise.all([getTiers(), getCustomFields()]);

  return (
    <section>
      <h1>Member portal</h1>
      <Portal
        settings={{ apiBaseUrl: config.baseUrl, tenantSlug: config.tenantSlug, clientId }}
        fields={(fields ?? []).filter((field) => field.isMemberEditable)}
        tierNames={Object.fromEntries(tiers.flatMap((t) => (t.tierId ? [[t.tierId, t.name]] : [])))}
      />
    </section>
  );
}
