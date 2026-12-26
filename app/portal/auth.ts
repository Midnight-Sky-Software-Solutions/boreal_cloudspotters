"use client";

// Authorization code + PKCE against the tenant issuer: https://www.membershipcore.com/docs/member-api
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
    revokeTokensOnSignout: true,
  }));
}

let refreshing: Promise<User | null> | undefined;

export async function freshUser(settings: AuthSettings, force = false): Promise<User | null> {
  const um = userManager(settings);
  const user = await um.getUser();
  if (!user) return null;
  if (!force && user.access_token && (user.expires_in ?? 0) > 60) return user;
  if (!user.refresh_token) return null;

  refreshing ??= um
    .signinSilent()
    .catch(async (error) => {
      // An invalid or reused refresh token ends the session; network errors do not.
      if (error?.error !== "invalid_grant") throw error;
      await um.removeUser();
      return null;
    })
    .finally(() => (refreshing = undefined));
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
