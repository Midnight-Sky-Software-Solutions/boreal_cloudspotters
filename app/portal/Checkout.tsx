"use client";

import { Elements, PaymentElement, useElements, useStripe } from "@stripe/react-stripe-js";
import { loadStripe } from "@stripe/stripe-js/pure";
import { useState } from "react";
import { money } from "@/lib/format";
import type { Checkout as CheckoutInfo } from "@/lib/types";

/** Direct Charge: Stripe.js is initialised for the association's connected account. */
export function Checkout({ checkout, onDone }: { checkout: CheckoutInfo; onDone: (submitted: boolean) => void }) {
  const [stripe] = useState(() =>
    loadStripe(checkout.publishableKey, { stripeAccount: checkout.stripeAccountId }),
  );
  return (
    <Elements stripe={stripe} options={{ clientSecret: checkout.clientSecret }}>
      <PaymentForm checkout={checkout} onDone={onDone} />
    </Elements>
  );
}

function PaymentForm({ checkout, onDone }: { checkout: CheckoutInfo; onDone: (submitted: boolean) => void }) {
  const stripe = useStripe();
  const elements = useElements();
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  async function pay(event: React.FormEvent) {
    event.preventDefault();
    if (!stripe || !elements) return;
    setBusy(true);
    const result = await stripe.confirmPayment({
      elements,
      confirmParams: { return_url: `${window.location.origin}/portal` },
      redirect: "if_required",
    });
    setBusy(false);
    if (result.error) setError(result.error.message);
    else onDone(true);
  }

  return (
    <form onSubmit={pay} className="card stack">
      <h3>Pay {money(checkout.amountCents, checkout.currencyCode)}</h3>
      <PaymentElement onLoadError={() => setError("The payment form could not be loaded. Please try again later.")} />
      {error && (
        <p className="notice error" role="alert">
          {error}
        </p>
      )}
      <div className="row">
        <button disabled={!stripe || busy}>{busy ? "Processing…" : "Pay now"}</button>
        <button type="button" className="secondary" disabled={busy} onClick={() => onDone(false)}>
          Cancel
        </button>
      </div>
    </form>
  );
}
