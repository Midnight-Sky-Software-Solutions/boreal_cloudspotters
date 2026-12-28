"use server";

import { revalidatePath } from "next/cache";
import { config } from "@/lib/config";
import { endLabSession, hasLabAccess, passcodeMatches, startLabSession } from "@/lib/lab-auth";
import { OPERATIONS } from "@/lib/lab-ops";
import { mc, type McResult } from "@/lib/mc";
import { rateLimited } from "@/lib/request";

export type Exchange = {
  request: { method: string; url: string; headers: Record<string, string>; body?: unknown };
  response: McResult;
};
export type RunState = { error?: string; exchange?: Exchange };

export async function unlock(_: { error?: string }, form: FormData) {
  if (await rateLimited("lab", 10, 600)) return { error: "Too many attempts. Try again later." };
  if (!passcodeMatches(String(form.get("passcode") ?? ""))) return { error: "That passcode is not right." };
  await startLabSession();
  revalidatePath("/lab");
  return {};
}

export async function lock() {
  await endLabSession();
  revalidatePath("/lab");
}

export async function run(_: RunState, form: FormData): Promise<RunState> {
  if (!(await hasLabAccess())) return { error: "Your Lab session has ended. Reload the page." };
  if (await rateLimited("lab-run", 60, 60)) return { error: "Slow down a little and try again." };

  const operation = OPERATIONS.find((o) => o.id === form.get("operation"));
  if (!operation) return { error: "Unknown operation." };

  try {
    const { path, request = {} } = operation.build(String(form.get("value") ?? "").trim());
    const response = await mc(path, request);

    // Only the key's environment prefix is ever echoed back.
    const key = request.apiKey === undefined ? config.apiKey : request.apiKey;
    const headers: Record<string, string> = { Accept: "application/json" };
    if (key) headers["X-Api-Key"] = `${key.match(/^mp_(live|test)_/)?.[0] ?? ""}••••••••`;
    if (request.body !== undefined) headers["Content-Type"] = "application/json";

    return {
      exchange: {
        request: { method: request.method ?? "GET", url: `${config.baseUrl}${path}`, headers, body: request.body },
        response,
      },
    };
  } catch (error) {
    return { error: (error as Error).message };
  }
}
