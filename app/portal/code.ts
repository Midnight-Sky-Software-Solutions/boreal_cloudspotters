// Emailed-code sign-in. These calls go from the member's browser, which is what Membership Core rate limits.
import { storeCodeSession, type AuthSettings } from "./auth";

/** The message is safe to show and never says whether an address belongs to a member. */
export class SignInError extends Error {}

const UNREACHABLE = "Membership Core could not be reached. Check your connection and try again.";
const UNAVAILABLE = "Sign-in is not available right now. Please try again later.";

async function post(settings: AuthSettings, endpoint: "email-code" | "token", fields: Record<string, string>) {
  let response: Response;
  try {
    response = await fetch(`${settings.apiBaseUrl}/accounts/${settings.tenantSlug}/connect/${endpoint}`, {
      method: "POST",
      body: new URLSearchParams({ client_id: settings.clientId, ...fields }),
    });
  } catch {
    throw new SignInError(UNREACHABLE);
  }
  if (response.ok) return response;

  if (response.status === 429) {
    // Cross-origin scripts only see Retry-After when the server exposes it.
    const seconds = Number(response.headers.get("Retry-After"));
    const wait = seconds > 0 ? `${seconds} seconds` : "a few minutes";
    throw new SignInError(`Too many attempts. Please wait ${wait} and try again.`);
  }
  const { error } = await response.json().catch(() => ({ error: undefined }));
  if (error === "unauthorized_client")
    throw new SignInError("Emailed-code sign-in is not turned on for this site. Use the hosted sign-in page instead.");
  if (error === "invalid_grant")
    throw new SignInError("That code did not work. It may be wrong or expired. Try again or send a new code.");
  throw new SignInError(UNAVAILABLE);
}

export async function requestCode(settings: AuthSettings, email: string) {
  await post(settings, "email-code", { email });
}

export async function signInWithCode(settings: AuthSettings, email: string, code: string) {
  const response = await post(settings, "token", {
    grant_type: "urn:membershipcore:grant-type:email-code",
    email,
    code,
    scope: "openid profile email offline_access",
  });
  const tokens = await response.json().catch(() => undefined);
  if (!tokens?.access_token) throw new SignInError(UNAVAILABLE);
  await storeCodeSession(settings, tokens);
}
