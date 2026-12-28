import { revalidateTag } from "next/cache";
import { afterEach, describe, expect, it, vi } from "vitest";
import { revalidateContent } from "../src/cms/revalidate";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidateTag: vi.fn() }));

const call = (authorization: string, body = '{"type":"post"}') =>
  revalidateContent(new Request("http://site/api/revalidate", { method: "POST", headers: { authorization }, body }));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

describe("content revalidation", () => {
  it("stays closed without a configured secret", async () => {
    vi.stubEnv("SANITY_REVALIDATE_SECRET", "");
    expect((await call("Bearer ")).status).toBe(503);
    expect(revalidateTag).not.toHaveBeenCalled();
  });

  it("rejects a wrong secret and unknown types", async () => {
    vi.stubEnv("SANITY_REVALIDATE_SECRET", "s3cret");
    expect((await call("Bearer nope")).status).toBe(401);
    expect((await call("Bearer s3cret", '{"type":"member"}')).status).toBe(400);
    expect((await call("Bearer s3cret", "not json")).status).toBe(400);
    expect(revalidateTag).not.toHaveBeenCalled();
  });

  it("expires the changed type immediately", async () => {
    vi.stubEnv("SANITY_REVALIDATE_SECRET", "s3cret");
    expect((await call("Bearer s3cret")).status).toBe(200);
    expect(revalidateTag).toHaveBeenCalledWith("sanity:post", { expire: 0 });
  });
});
