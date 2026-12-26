import "server-only";
import { config } from "./config";

export type McResult<T = unknown> = {
  status: number;
  ok: boolean;
  headers: Record<string, string>;
  body: T;
  durationMs: number;
};

export type McRequest = {
  method?: "GET" | "POST";
  body?: unknown;
  /** Overrides the configured key; `null` sends no credential (used by the Lab's error demos). */
  apiKey?: string | null;
  revalidate?: number;
};

const SHOWN_HEADERS = ["content-type", "retry-after", "date"];

export async function mc<T = unknown>(path: string, request: McRequest = {}): Promise<McResult<T>> {
  const apiKey = request.apiKey === undefined ? config.apiKey : request.apiKey;
  if (request.apiKey === undefined && !apiKey) throw new Error("MEMBERSHIP_CORE_API_KEY is not configured");

  const headers: Record<string, string> = { Accept: "application/json" };
  if (apiKey) headers["X-Api-Key"] = apiKey;
  if (request.body !== undefined) headers["Content-Type"] = "application/json";

  const started = Date.now();
  const response = await fetch(`${config.baseUrl}${path}`, {
    method: request.method ?? "GET",
    headers,
    body: request.body === undefined ? undefined : JSON.stringify(request.body),
    signal: AbortSignal.timeout(8000),
    ...(request.revalidate ? { next: { revalidate: request.revalidate } } : { cache: "no-store" as const }),
  });
  const text = await response.text();
  let body: unknown = text || null;
  try {
    if (text) body = JSON.parse(text);
  } catch {
    // Non-JSON bodies are shown as text.
  }
  return {
    status: response.status,
    ok: response.ok,
    headers: Object.fromEntries(SHOWN_HEADERS.flatMap((h) => (response.headers.has(h) ? [[h, response.headers.get(h)!]] : []))),
    body: body as T,
    durationMs: Date.now() - started,
  };
}
