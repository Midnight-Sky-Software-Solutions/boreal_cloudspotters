"use client";

// Sessions for both sign-in paths (hosted page with PKCE, or emailed code): https://www.membershipcore.com/docs/member-api
import { User, UserManager, WebStorageStateStore, type StateStore } from "oidc-client-ts";
import type { ProblemDetails } from "@/lib/types";

export type AuthSettings = { apiBaseUrl: string; tenantSlug: string; clientId: string };

/** Keeps the access token in memory; only what is needed to refresh and sign out survives a reload. */
function userStore(): StateStore {
  const memory = new Map<string, string>();
  return {
    async set(key, value) {
      memory.set(key, value);
      sessionStorage.setItem(key, JSON.stringify({ ...JSON.parse(value), access_token: "", expires_at: 0 }));
    },
    async get(key) {
      return memory.get(key) ?? sessionStorage.getItem(key);
    },
    async remove(key) {
      const value = memory.get(key) ?? sessionStorage.getItem(key);
      memory.delete(key);
      sessionStorage.removeItem(key);
      return value;
    },
    async getAllKeys() {
      return [...new Set([...memory.keys(), ...Object.keys(sessionStorage)])];
    },
  };
}

let manager: UserManager | undefined;

export function userManager({ apiBaseUrl, tenantSlug, clientId }: AuthSettings) {
  return (manager ??= new UserManager({
    authority: `${apiBaseUrl}/accounts/${tenantSlug}`,
    client_id: clientId,
    redirect_uri: `${window.location.origin}/portal/callback`,
    post_logout_redirect_uri: `${window.location.origin}/portal`,
    response_type: "code",
    scope: "openid profile email offline_access",
    userStore: userStore(),
    stateStore: new WebStorageStateStore({ store: sessionStorage }),
    // Renewal happens on demand so that a rotating refresh token is never used twice at once.
    automaticSilentRenew: false,
    // signOut revokes explicitly so that a failure can be reported.
    revokeTokensOnSignout: false,
  }));
}

const METHOD_KEY = "boreal:signin";
const SPENT_PREFIX = "boreal:spent:";
const REFRESH_LIFETIME_MS = 14 * 24 * 60 * 60 * 1000;

/** Serialises session changes across tabs, including a duplicated tab holding the same refresh token. */
function withSessionLock<T>(task: () => Promise<T>): Promise<T> {
  return navigator.locks ? (navigator.locks.request("boreal:session", task) as Promise<T>) : task();
}

/** Only a hash of a used refresh token is shared between tabs, never the token. */
async function spentKey(token: string) {
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return SPENT_PREFIX + Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, "0")).join("");
}

function markSpent(key: string) {
  for (const old of Object.keys(localStorage)) {
    if (old.startsWith(SPENT_PREFIX) && Date.now() - Number(localStorage.getItem(old)) > REFRESH_LIFETIME_MS)
      localStorage.removeItem(old);
  }
  localStorage.setItem(key, String(Date.now()));
}

export type CodeTokens = {
  access_token: string;
  refresh_token?: string;
  token_type: string;
  scope?: string;
  expires_in: number;
};

export function storeCodeSession(settings: AuthSettings, tokens: CodeTokens) {
  return withSessionLock(async () => {
    await userManager(settings).storeUser(
      new User({
        access_token: tokens.access_token,
        refresh_token: tokens.refresh_token,
        token_type: tokens.token_type,
        scope: tokens.scope ?? "openid profile email offline_access",
        profile: {} as User["profile"],
        expires_at: Math.floor(Date.now() / 1000) + tokens.expires_in,
      }),
    );
    sessionStorage.setItem(METHOD_KEY, "code");
  });
}

export async function signInHosted(settings: AuthSettings) {
  sessionStorage.removeItem(METHOD_KEY);
  await userManager(settings).signinRedirect();
}

/** Always clears this tab. Returns a warning when the server session may still be alive. */
export async function signOut(settings: AuthSettings): Promise<string | undefined> {
  const um = userManager(settings);
  const hosted = sessionStorage.getItem(METHOD_KEY) !== "code";

  const { idToken, warning } = await withSessionLock(async () => {
    const user = await um.getUser();
    let warning: string | undefined;
    try {
      if (user?.refresh_token) {
        if (localStorage.getItem(await spentKey(user.refresh_token)))
          warning =
            "Signed out in this tab only. Its session had moved to another tab, which may still be signed in. Sign out there too.";
        else await um.revokeTokens(["refresh_token"]);
      }
    } catch {
      warning =
        "Signed out in this browser tab, but Membership Core could not confirm that the session was revoked. It may stay valid for up to 14 days.";
    } finally {
      await um.removeUser();
      sessionStorage.removeItem(METHOD_KEY);
    }
    return { idToken: user?.id_token, warning };
  });

  // The hosted page has its own sign-in cookie, which only its logout endpoint ends.
  if (!hosted) return warning;
  if (warning) return `${warning} The hosted sign-in page may also still remember you.`;
  try {
    await um.signoutRedirect({ id_token_hint: idToken });
  } catch {
    return "Your session was revoked, but the hosted sign-in page could not be reached and may still remember you.";
  }
}

let refreshing: Promise<User | null> | undefined;

export async function freshUser(settings: AuthSettings, force = false): Promise<User | null> {
  const um = userManager(settings);
  const user = await um.getUser();
  if (!user) return null;
  if (!force && user.access_token && (user.expires_in ?? 0) > 60) return user;
  if (!user.refresh_token) return null;

  refreshing ??= withSessionLock(async () => {
    const current = await um.getUser();
    if (!current?.refresh_token) return null;
    const key = await spentKey(current.refresh_token);
    // Replaying a used token would revoke the other tab's session too.
    if (localStorage.getItem(key)) {
      await um.removeUser();
      return null;
    }
    try {
      const renewed = await um.signinSilent();
      if (renewed?.refresh_token !== current.refresh_token) markSpent(key);
      return renewed;
    } catch (error) {
      // An invalid or reused refresh token ends the session; network errors do not.
      if ((error as { error?: string })?.error !== "invalid_grant") throw error;
      await um.removeUser();
      return null;
    }
  }).finally(() => (refreshing = undefined));
  return refreshing;
}

export class SignedOutError extends Error {}

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

const GENERIC: Record<number, string> = {
  404: "That item was not found.",
  409: "That is not possible right now. Refresh and check the current state.",
  429: "Too many requests. Please wait a moment and try again.",
  502: "The payment provider rejected the request.",
  503: "Online payments are not available right now.",
};

export async function memberApi<T>(settings: AuthSettings, path: string, init: RequestInit = {}): Promise<T> {
  const call = async (force: boolean) => {
    const user = await freshUser(settings, force);
    if (!user) throw new SignedOutError();
    return fetch(`${settings.apiBaseUrl}/api/v1/member${path}`, {
      ...init,
      headers: {
        Authorization: `Bearer ${user.access_token}`,
        ...(init.body ? { "Content-Type": "application/json" } : {}),
      },
    });
  };

  let response = await call(false);
  if (response.status === 401) response = await call(true);
  if (response.status === 401) throw new SignedOutError();
  if (!response.ok) {
    const problem: ProblemDetails = await response.json().catch(() => ({}));
    const fields = Object.values(problem.errors ?? {}).flat().join(" ");
    console.warn("Member API error", response.status, problem.traceId);
    throw new ApiError(response.status, fields || GENERIC[response.status] || "Something went wrong.");
  }
  return response.json() as Promise<T>;
}
