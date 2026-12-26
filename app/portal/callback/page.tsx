import { config } from "@/lib/config";
import { Callback } from "./Callback";

export const dynamic = "force-dynamic";

export default function CallbackPage() {
  const clientId = config.oidcClientId;
  if (!clientId) return <p className="notice">Member sign-in is not configured.</p>;
  return <Callback settings={{ apiBaseUrl: config.baseUrl, tenantSlug: config.tenantSlug, clientId }} />;
}
