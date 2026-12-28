"use client";

import { useRouter } from "next/navigation";
import { useActionState, useState, useTransition } from "react";
import type { ProblemDetails } from "@/lib/types";
import { run, unlock } from "./actions";

export function Unlock() {
  const [state, action, pending] = useActionState(unlock, {});
  return (
    <form action={action} className="card stack narrow">
      <label>
        Lab passcode
        <input name="passcode" type="password" autoComplete="current-password" required />
      </label>
      {state.error && <p className="notice error">{state.error}</p>}
      <button disabled={pending}>Open the Lab</button>
    </form>
  );
}

export function Refresh() {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <button className="secondary" disabled={pending} onClick={() => start(() => router.refresh())}>
      {pending ? "Refreshing…" : "Refresh"}
    </button>
  );
}

type Choice = { id: string; title: string; group: string; expect?: string; param?: string };

const json = (value: unknown) => (typeof value === "string" ? value : JSON.stringify(value, null, 2));

export function Inspector({ operations }: { operations: Choice[] }) {
  const [state, action, pending] = useActionState(run, {});
  const [selected, setSelected] = useState(operations[0].id);
  const [value, setValue] = useState("");
  const operation = operations.find((o) => o.id === selected)!;
  const exchange = state.exchange;
  const failed = exchange && !exchange.response.ok;
  const problem = failed ? (exchange.response.body as ProblemDetails | null) : null;

  return (
    <div className="card stack">
      <form action={action} className="row">
        <label>
          Operation
          <select
            name="operation"
            value={selected}
            onChange={(event) => {
              setSelected(event.target.value);
              setValue("");
            }}
          >
            {[...new Set(operations.map((o) => o.group))].map((group) => (
              <optgroup key={group} label={group}>
                {operations
                  .filter((o) => o.group === group)
                  .map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.title}
                      {o.expect ? ` → ${o.expect}` : ""}
                    </option>
                  ))}
              </optgroup>
            ))}
          </select>
        </label>
        {operation.param === "invoiceStatus" && (
          <label>
            Status
            <select name="value" value={value} onChange={(e) => setValue(e.target.value)}>
              <option value="">Any</option>
              <option>Open</option>
              <option>Paid</option>
              <option>Void</option>
              <option>Uncollectible</option>
            </select>
          </label>
        )}
        {(operation.param === "memberId" || operation.param === "memberSearch") && (
          <label>
            {operation.param === "memberId" ? "Member id" : "Search (optional)"}
            <input name="value" value={value} onChange={(e) => setValue(e.target.value)} />
          </label>
        )}
        <button disabled={pending}>{pending ? "Sending…" : "Send"}</button>
      </form>

      {state.error && <p className="notice error">{state.error}</p>}

      {exchange && (
        <div aria-live="polite">
          <p>
            <span className={`badge ${failed ? "bad" : "good"}`}>{exchange.response.status}</span>{" "}
            <code>
              {exchange.request.method} {new URL(exchange.request.url).pathname}
            </code>{" "}
            <span className="muted">{exchange.response.durationMs} ms</span>
          </p>
          {failed && (
            <div className="notice error">
              <strong>{problem?.title ?? "Error with an empty body"}</strong>
              {problem?.detail && <div>{problem.detail}</div>}
              {Object.entries(problem?.errors ?? {}).map(([field, messages]) => (
                <div key={field}>
                  <code>{field}</code>: {messages.join(" ")}
                </div>
              ))}
              {problem?.traceId && <div className="muted">traceId {problem.traceId}</div>}
            </div>
          )}
          <details>
            <summary>Request</summary>
            <pre>{json(exchange.request)}</pre>
          </details>
          <details open>
            <summary>Response</summary>
            <pre>{json({ headers: exchange.response.headers, body: exchange.response.body })}</pre>
          </details>
        </div>
      )}
    </div>
  );
}
