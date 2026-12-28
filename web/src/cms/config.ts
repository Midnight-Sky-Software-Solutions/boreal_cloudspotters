// Pure and free of "server-only" so that next.config.ts can import it too.
type Env = Record<string, string | undefined>;

export function resolveStudioUrl(env: Env): string | undefined {
  const value = env.SANITY_STUDIO_URL?.trim() || (env.NODE_ENV === "development" ? "http://localhost:3333" : "");
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? value.replace(/\/+$/, "") : undefined;
  } catch {
    return undefined;
  }
}

/** Returns null when Sanity is not configured, so the CMS pages can switch off instead of throwing. */
export function resolveCmsEnv(env: Env) {
  const projectId = env.SANITY_PROJECT_ID?.trim();
  const dataset = env.SANITY_DATASET?.trim();
  if (!projectId || !/^[a-z0-9-]+$/.test(projectId)) return null;
  if (!dataset || !/^[a-z0-9_-]{1,64}$/.test(dataset)) return null;
  return {
    projectId,
    dataset,
    readToken: env.SANITY_API_READ_TOKEN?.trim() || undefined,
    studioUrl: resolveStudioUrl(env),
  };
}
