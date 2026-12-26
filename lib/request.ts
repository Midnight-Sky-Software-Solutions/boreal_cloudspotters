import "server-only";
import { headers } from "next/headers";
import { store } from "./store";

/** Per-caller limit; Vercel sets x-forwarded-for to the client address. */
export async function rateLimited(bucket: string, limit: number, windowSeconds: number) {
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0].trim() ?? "local";
  return (await store.hit(`rate:${bucket}:${ip}`, windowSeconds)) > limit;
}
