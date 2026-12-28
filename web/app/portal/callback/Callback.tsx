"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { userManager, type AuthSettings } from "../auth";

// The authorization code is single use; React may run effects twice.
let exchange: Promise<unknown> | undefined;

export function Callback({ settings }: { settings: AuthSettings }) {
  const router = useRouter();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    exchange ??= userManager(settings).signinRedirectCallback();
    exchange.then(
      () => router.replace("/portal"),
      (error) => {
        console.warn("Sign-in failed:", error?.message);
        setFailed(true);
      },
    ).finally(() => (exchange = undefined));
  }, [settings, router]);

  return failed ? (
    <p className="notice error">
      Sign-in did not complete. <a href="/portal">Try again</a>
    </p>
  ) : (
    <p>Completing sign-in…</p>
  );
}
