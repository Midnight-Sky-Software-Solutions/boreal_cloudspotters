"use client";

import Link from "next/link";
import { startTransition, useActionState } from "react";
import { money } from "@/lib/format";
import type { CustomField, Tier } from "@/lib/types";
import { CustomFieldInput } from "../fields";
import { join } from "./actions";

export function JoinForm({ tiers, fields, selected }: { tiers: Tier[]; fields: CustomField[]; selected?: string }) {
  const [state, action, pending] = useActionState(join, {});

  if (state.done) {
    return (
      <div className="notice ok" role="status">
        <h2>{state.done.requiresApproval ? "Application received" : "Welcome aboard"}</h2>
        <p>
          {state.done.requiresApproval
            ? "Your membership is pending approval by a volunteer."
            : "Your membership is set up."}{" "}
          Check your email for a link to set your password. If nothing arrives, use “forgot password” on the sign-in page.
        </p>
        <p>Prefer no password? On the member portal, enter your email under “Emailed code” instead.</p>
        {state.done.paid && <p>Once signed in, you can pay your dues from the member portal.</p>}
        <Link className="button" href="/portal">
          Go to the member portal
        </Link>
      </div>
    );
  }

  return (
    <form
      className="card stack"
      // Submitting by hand keeps what was typed when validation fails.
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        startTransition(() => action(data));
      }}
    >
      <fieldset className="stack">
        <legend>Membership tier</legend>
        {tiers.map((tier, index) => (
          <label key={tier.tierId} className="check">
            <input
              type="radio"
              name="tierId"
              value={tier.tierId!}
              defaultChecked={selected ? tier.tierId === selected : index === 0}
              required
            />
            <span>
              <strong>{tier.name}</strong> · {tier.priceCents ? money(tier.priceCents, tier.currencyCode) : "Free"}
            </span>
          </label>
        ))}
      </fieldset>
      <div className="row">
        <label>
          First name
          <input name="firstName" autoComplete="given-name" maxLength={100} required />
        </label>
        <label>
          Last name
          <input name="lastName" autoComplete="family-name" maxLength={100} required />
        </label>
      </div>
      <label>
        Email
        <input name="email" type="email" autoComplete="email" maxLength={254} required />
      </label>
      {fields
        .filter((field) => field.isMemberEditable)
        .map((field) => (
          <CustomFieldInput key={field.fieldId} field={field} name={`cf:${field.fieldId}`} />
        ))}
      <input className="hp" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" />
      {state.errors && (
        <ul className="notice error" role="alert">
          {state.errors.map((error) => (
            <li key={error}>{error}</li>
          ))}
        </ul>
      )}
      <button disabled={pending}>{pending ? "Sending…" : "Join the society"}</button>
    </form>
  );
}
