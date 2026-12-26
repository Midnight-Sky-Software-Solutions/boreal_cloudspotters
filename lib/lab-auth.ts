import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { config } from "./config";

const COOKIE = "boreal_lab";

const digest = (key: string, value: string) => createHmac("sha256", key).update(value).digest();

export const passcodeMatches = (attempt: string) => {
  const code = config.labAccessCode;
  return !!code && timingSafeEqual(digest("compare", attempt), digest("compare", code));
};

const sessionValue = (code: string) => digest(code, "boreal-lab-session").toString("hex");

export async function startLabSession() {
  (await cookies()).set(COOKIE, sessionValue(config.labAccessCode!), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: 8 * 60 * 60,
  });
}

export async function endLabSession() {
  (await cookies()).delete(COOKIE);
}

/** Closed when no passcode is configured. */
export async function hasLabAccess() {
  const code = config.labAccessCode;
  const value = (await cookies()).get(COOKIE)?.value;
  if (!code || !value) return false;
  const expected = Buffer.from(sessionValue(code));
  const received = Buffer.from(value);
  return received.length === expected.length && timingSafeEqual(received, expected);
}
