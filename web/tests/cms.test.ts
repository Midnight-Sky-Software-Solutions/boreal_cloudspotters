import { afterEach, describe, expect, it, vi } from "vitest";
import config from "../next.config";
import { resolveCmsEnv } from "../src/cms/config";

const configured = { SANITY_PROJECT_ID: "abc123", SANITY_DATASET: "production" };

afterEach(() => vi.unstubAllEnvs());

describe("CMS configuration", () => {
  it("is off when the variables are missing or malformed", () => {
    expect(resolveCmsEnv({})).toBeNull();
    expect(resolveCmsEnv({ SANITY_PROJECT_ID: "abc123" })).toBeNull();
    expect(resolveCmsEnv({ ...configured, SANITY_PROJECT_ID: "<PROJECT_ID>" })).toBeNull();
  });

  it("drops an unusable Studio URL", () => {
    expect(resolveCmsEnv({ ...configured, SANITY_STUDIO_URL: "javascript:alert(1)" })?.studioUrl).toBeUndefined();
    expect(resolveCmsEnv({ ...configured, NODE_ENV: "production" })?.studioUrl).toBeUndefined();
  });

  it("lets only the Studio origin frame content pages", async () => {
    vi.stubEnv("SANITY_PROJECT_ID", "abc123");
    vi.stubEnv("SANITY_DATASET", "production");
    vi.stubEnv("SANITY_STUDIO_URL", "https://studio.example.com/base/");
    const rules = await config.headers!();
    const framed = rules.filter((rule) => rule.headers.some((h) => h.key === "Content-Security-Policy"));
    expect(framed.map((rule) => rule.source)).toEqual(["/posts/:path*", "/pages/:path*", "/faq"]);
    expect(framed[0].headers[0].value).toBe("frame-ancestors https://studio.example.com");
  });
});
