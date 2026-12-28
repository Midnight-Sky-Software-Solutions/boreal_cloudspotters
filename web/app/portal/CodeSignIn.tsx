"use client";

import { useEffect, useState } from "react";
import type { AuthSettings } from "./auth";
import { requestCode, SignInError, signInWithCode } from "./code";

// Membership Core sends a member at most one code a minute and answers 202 either way.
const RESEND_SECONDS = 60;

export function CodeSignIn({ settings, onSignedIn }: { settings: AuthSettings; onSignedIn: () => void }) {
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const [wait, setWait] = useState(0);
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (wait <= 0) return;
    const timer = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError(undefined);
    try {
      await action();
    } catch (failure) {
      setError(failure instanceof SignInError ? failure.message : "Sign-in did not complete. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  const send = () =>
    run(async () => {
      await requestCode(settings, email.trim());
      setSent(true);
      setCode("");
      setWait(RESEND_SECONDS);
    });

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!sent) return void send();
    void run(async () => {
      await signInWithCode(settings, email.trim(), code);
      onSignedIn();
    });
  }

  return (
    <form className="stack" onSubmit={submit}>
      {sent ? (
        <>
          <p className="notice ok" role="status">
            If that address is a member, we sent a code.
          </p>
          <label>
            Six-digit code for {email.trim()}
            <input
              key="code"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]{6}"
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
              autoFocus
              required
            />
          </label>
        </>
      ) : (
        <label>
          Email
          <input
            key="email"
            type="email"
            autoComplete="email"
            maxLength={254}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </label>
      )}
      {error && (
        <p className="notice error" role="alert">
          {error}
        </p>
      )}
      <div className="row">
        <button disabled={busy}>{sent ? "Sign in with code" : "Email me a code"}</button>
        {sent && (
          <>
            <button type="button" className="secondary" disabled={busy || wait > 0} onClick={send}>
              {wait > 0 ? `Send a new code (${wait}s)` : "Send a new code"}
            </button>
            <button
              type="button"
              className="secondary"
              disabled={busy}
              onClick={() => {
                setSent(false);
                setCode("");
                setError(undefined);
                setWait(0);
              }}
            >
              Change email
            </button>
          </>
        )}
      </div>
    </form>
  );
}
