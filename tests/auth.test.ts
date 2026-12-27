import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const settings = { apiBaseUrl: "https://mc.test", tenantSlug: "club", clientId: "public-client" };
const issuer = "https://mc.test/accounts/club";

class MemoryStorage {
  [key: string]: unknown;
  getItem(key: string) {
    return (this[key] as string) ?? null;
  }
  setItem(key: string, value: string) {
    this[key] = value;
  }
  removeItem(key: string) {
    delete this[key];
  }
}

const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", ...headers } });

const tokens = (n: number, expiresIn = 900) => ({
  access_token: `access-${n}`,
  refresh_token: `refresh-${n}`,
  token_type: "Bearer",
  expires_in: expiresIn,
  scope: "openid profile email offline_access",
});

let sent: { url: string; body: URLSearchParams }[];
let token: () => Response;
let emailCode: () => Response;
let revocation: () => Response;

/** A fresh module instance is what a reloaded or duplicated tab gets. */
async function openTab() {
  vi.resetModules();
  return { auth: await import("../app/portal/auth"), code: await import("../app/portal/code") };
}

const to = (endpoint: string) => sent.filter((r) => r.url.endsWith(`/connect/${endpoint}`));
const storedSession = () => (sessionStorage as unknown as MemoryStorage).getItem(`user:${issuer}:public-client`);

beforeEach(() => {
  sent = [];
  token = () => json(tokens(1));
  emailCode = () => new Response(null, { status: 202 });
  revocation = () => new Response(null, { status: 200 });

  let queue: Promise<unknown> = Promise.resolve();
  vi.stubGlobal("window", { location: { origin: "https://site.test" } });
  vi.stubGlobal("sessionStorage", new MemoryStorage());
  vi.stubGlobal("localStorage", new MemoryStorage());
  vi.stubGlobal("navigator", {
    locks: {
      request: (_: string, task: () => Promise<unknown>) => {
        const result = queue.then(task);
        queue = result.catch(() => {});
        return result;
      },
    },
  });
  vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
    sent.push({ url, body: new URLSearchParams(init?.body as URLSearchParams) });
    if (url.endsWith("/.well-known/openid-configuration"))
      return json({ issuer, token_endpoint: `${issuer}/connect/token`, revocation_endpoint: `${issuer}/connect/revocation` });
    if (url.endsWith("/connect/token")) return token();
    if (url.endsWith("/connect/email-code")) return emailCode();
    if (url.endsWith("/connect/revocation")) return revocation();
    throw new Error(`Unexpected request: ${url}`);
  });
});

afterEach(() => vi.unstubAllGlobals());

describe("emailed code", () => {
  it("exchanges the code and persists only what renewal needs", async () => {
    const { auth, code } = await openTab();
    await code.signInWithCode(settings, "a@example.test", "123456");

    expect(Object.fromEntries(to("token")[0].body)).toEqual({
      client_id: "public-client",
      grant_type: "urn:membershipcore:grant-type:email-code",
      email: "a@example.test",
      code: "123456",
      scope: "openid profile email offline_access",
    });
    expect((await auth.freshUser(settings))?.access_token).toBe("access-1");
    expect(storedSession()).toContain("refresh-1");
    expect(storedSession()).not.toContain("access-1");
  });

  it.each([
    ["invalid_grant", "wrong or expired"],
    ["unauthorized_client", "not turned on"],
    ["server_error", "not available"],
  ])("explains %s without creating a session", async (error, message) => {
    const { code } = await openTab();
    token = () => json({ error }, 400);
    await expect(code.signInWithCode(settings, "a@example.test", "000000")).rejects.toThrow(message);
    expect(storedSession()).toBeNull();
  });

  it("can resend, and reports rate limits and network errors", async () => {
    const { code } = await openTab();
    await code.requestCode(settings, "a@example.test");
    await code.requestCode(settings, "a@example.test");
    expect(to("email-code")).toHaveLength(2);
    expect(Object.fromEntries(to("email-code")[1].body)).toEqual({ client_id: "public-client", email: "a@example.test" });

    emailCode = () => new Response(null, { status: 429, headers: { "Retry-After": "30" } });
    await expect(code.requestCode(settings, "a@example.test")).rejects.toThrow("wait 30 seconds");
    emailCode = () => {
      throw new TypeError("offline");
    };
    await expect(code.requestCode(settings, "a@example.test")).rejects.toThrow("could not be reached");
  });
});

describe("refresh", () => {
  async function signedInWithExpiredToken() {
    const tab = await openTab();
    token = () => json(tokens(1, 0));
    await tab.code.signInWithCode(settings, "a@example.test", "123456");
    token = () => json(tokens(2));
    sent = [];
    return tab;
  }

  it("runs once for concurrent requests and stores the rotated token", async () => {
    const { auth } = await signedInWithExpiredToken();
    const users = await Promise.all([1, 2, 3].map(() => auth.freshUser(settings)));
    expect(users.map((u) => u?.access_token)).toEqual(["access-2", "access-2", "access-2"]);
    expect(to("token")).toHaveLength(1);
    expect(to("token")[0].body.get("refresh_token")).toBe("refresh-1");
    expect(storedSession()).toContain("refresh-2");
  });

  it("never replays a token that a duplicated tab already used", async () => {
    const { auth } = await signedInWithExpiredToken();
    const copy = { ...(sessionStorage as unknown as Record<string, string>) };
    await auth.freshUser(settings);

    const duplicate = new MemoryStorage();
    Object.assign(duplicate, copy);
    vi.stubGlobal("sessionStorage", duplicate);
    const other = await openTab();

    expect(await other.auth.freshUser(settings)).toBeNull();
    expect(to("token")).toHaveLength(1);
    expect(storedSession()).toBeNull();
  });

  it("keeps the session after a network error and drops it on invalid_grant", async () => {
    const { auth } = await signedInWithExpiredToken();
    token = () => {
      throw new TypeError("offline");
    };
    await expect(auth.freshUser(settings)).rejects.toThrow();
    expect(storedSession()).toContain("refresh-1");

    token = () => json({ error: "invalid_grant" }, 400);
    expect(await auth.freshUser(settings)).toBeNull();
    expect(storedSession()).toBeNull();
  });
});

describe("sign-out", () => {
  it("revokes the refresh token and clears the session", async () => {
    const { auth, code } = await openTab();
    await code.signInWithCode(settings, "a@example.test", "123456");

    expect(await auth.signOut(settings)).toBeUndefined();
    expect(to("revocation").map((r) => r.body.get("token"))).toEqual(["refresh-1"]);
    expect(storedSession()).toBeNull();
  });

  it("clears the session but says when revocation failed", async () => {
    const { auth, code } = await openTab();
    await code.signInWithCode(settings, "a@example.test", "123456");
    revocation = () => json({ error: "server_error" }, 500);

    expect(await auth.signOut(settings)).toContain("could not confirm");
    expect(storedSession()).toBeNull();
  });
});
