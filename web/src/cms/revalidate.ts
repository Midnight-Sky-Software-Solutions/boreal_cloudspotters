import "server-only";

import { createHash, timingSafeEqual } from "node:crypto";
import { revalidateTag } from "next/cache";
import { CMS_TYPES, cmsTag } from "./tags";

const digest = (value: string) => createHash("sha256").update(value).digest();

/** Called by the Sanity Function in functions/revalidate-content when content changes. */
export async function revalidateContent(request: Request) {
  const secret = process.env.SANITY_REVALIDATE_SECRET?.trim();
  if (!secret) return new Response("Revalidation is not configured.", { status: 503 });
  if (!timingSafeEqual(digest(request.headers.get("authorization") ?? ""), digest(`Bearer ${secret}`))) {
    return new Response("Unauthorized", { status: 401 });
  }

  const body = (await request.json().catch(() => null)) as { type?: unknown } | null;
  const type = CMS_TYPES.find((known) => known === body?.type);
  if (!type) return new Response("Unknown content type.", { status: 400 });

  // Expire at once: the default stale-while-revalidate would serve the old content one more time.
  revalidateTag(cmsTag(type), { expire: 0 });
  return Response.json({ revalidated: type });
}
