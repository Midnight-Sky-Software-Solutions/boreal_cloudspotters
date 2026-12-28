import "server-only";

import { createClient, type QueryParams } from "next-sanity";
import { draftMode } from "next/headers";
import { cms } from "./env";
import { cmsTag, type CmsType } from "./tags";

export const apiVersion = "2026-12-28";

export const client = cms
  ? createClient({
      projectId: cms.projectId,
      dataset: cms.dataset,
      apiVersion,
      // Next.js does the caching. The Sanity CDN could hand back old content right after a revalidation.
      useCdn: false,
      perspective: "published",
      token: cms.readToken,
      stega: { studioUrl: cms.studioUrl },
    })
  : null;

export async function isPreview() {
  return Boolean(cms?.readToken) && (await draftMode()).isEnabled;
}

/**
 * Published content is refreshed on publish through its type's tag, or within a minute without that.
 * Draft Mode reads drafts and is never cached.
 */
export async function cmsFetch<const Query extends string>(
  type: CmsType,
  query: Query,
  params: QueryParams = {},
  { stega = true }: { stega?: boolean } = {},
) {
  if (!client) return null;
  if (!(await isPreview())) return client.fetch(query, params, { next: { revalidate: 60, tags: [cmsTag(type)] } });
  return client.fetch(query, params, {
    perspective: "drafts",
    stega: stega && Boolean(cms?.studioUrl),
    cache: "no-store",
  });
}
