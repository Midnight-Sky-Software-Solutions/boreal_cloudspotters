import "server-only";

const env = (name: string) => process.env[name]?.trim() || undefined;

export const config = {
  get baseUrl() {
    return (env("MEMBERSHIP_CORE_BASE_URL") ?? "https://www.membershipcore.com").replace(/\/+$/, "");
  },
  get tenantSlug() {
    return env("MEMBERSHIP_CORE_TENANT_SLUG") ?? "boreal-cloudspotters";
  },
  get apiKey() {
    return env("MEMBERSHIP_CORE_API_KEY");
  },
  get oidcClientId() {
    return env("MEMBERSHIP_CORE_OIDC_CLIENT_ID");
  },
  get webhookSecret() {
    return env("MEMBERSHIP_CORE_WEBHOOK_SECRET");
  },
  get sandbox() {
    return env("MEMBERSHIP_CORE_SANDBOX") === "true";
  },
  get signupRequiresApproval() {
    return env("SIGNUP_REQUIRES_APPROVAL") !== "false";
  },
  get labAccessCode() {
    return env("LAB_ACCESS_CODE");
  },
};
