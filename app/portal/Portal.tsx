"use client";

import { useCallback, useEffect, useState } from "react";
import { toCustomValues } from "@/lib/fields";
import { date, money } from "@/lib/format";
import type { Checkout as CheckoutInfo, CustomField, Member, MemberInvoice, MemberStatus } from "@/lib/types";
import { CustomFieldInput } from "../fields";
import { ApiError, freshUser, memberApi, SignedOutError, userManager, type AuthSettings } from "./auth";
import { Checkout } from "./Checkout";

const STATUS: Record<MemberStatus, { note: string; tone: string; canEdit: boolean; canPay: boolean }> = {
  Pending: { note: "Your application is waiting for approval. You can pay dues once approved.", tone: "", canEdit: true, canPay: false },
  Active: { note: "Your membership is in good standing.", tone: "good", canEdit: true, canPay: true },
  GracePeriod: { note: "Your membership period has ended. Renew soon to avoid lapsing.", tone: "", canEdit: true, canPay: true },
  Lapsed: { note: "Your membership has lapsed. Pay an open renewal invoice to come back.", tone: "bad", canEdit: true, canPay: true },
  Suspended: { note: "Your membership is suspended. Please contact a volunteer.", tone: "bad", canEdit: false, canPay: false },
  Cancelled: { note: "Your membership is cancelled. Contact a volunteer to re-apply.", tone: "bad", canEdit: false, canPay: false },
};

type Props = { settings: AuthSettings; fields: CustomField[]; tierNames: Record<string, string> };

type Data = { member: Member; invoices: MemberInvoice[] };

export function Portal({ settings, fields, tierNames }: Props) {
  const [data, setData] = useState<Data | "loading" | "signed-out">("loading");
  const [message, setMessage] = useState<{ text: string; ok: boolean }>();
  const [checkout, setCheckout] = useState<CheckoutInfo>();
  const [busy, setBusy] = useState(false);

  const report = useCallback((error: unknown) => {
    if (error instanceof SignedOutError) setData("signed-out");
    else {
      const text = error instanceof ApiError ? error.message : "Membership Core could not be reached.";
      setMessage({ text, ok: false });
    }
  }, []);

  const load = useCallback(async () => {
    try {
      if (!(await freshUser(settings))) return setData("signed-out");
      const [member, invoices] = await Promise.all([
        memberApi<Member>(settings, "/me"),
        memberApi<MemberInvoice[]>(settings, "/invoices"),
      ]);
      setData({ member, invoices });
      return invoices;
    } catch (error) {
      report(error);
      setData((current) => (current === "loading" ? "signed-out" : current));
    }
  }, [settings, report]);

  useEffect(() => {
    // Some payment methods leave the page and come back with redirect_status.
    if (new URLSearchParams(window.location.search).get("redirect_status") === "succeeded")
      setMessage({ text: "Payment submitted. It shows as paid once Membership Core confirms it.", ok: true });
    void load();
  }, [load]);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setMessage(undefined);
    try {
      await action();
    } catch (error) {
      report(error);
    } finally {
      setBusy(false);
    }
  }

  const signIn = () => run(() => userManager(settings).signinRedirect());

  if (data === "loading") return <p>Loading your membership…</p>;

  if (data === "signed-out") {
    return (
      <div className="card">
        <p>Sign in on the hosted page to see your membership. This site never sees your password.</p>
        {message && <p className="notice error">{message.text}</p>}
        <button onClick={signIn} disabled={busy}>
          Sign in
        </button>
      </div>
    );
  }

  const { member, invoices } = data;
  const status = STATUS[member.status];
  const values = new Map(member.customValues.map((v) => [v.fieldId, v.value]));

  async function save(form: FormData) {
    const { values: customValues, errors } = toCustomValues(fields, (id) => String(form.get(`cf:${id}`) ?? ""));
    if (errors.length) return setMessage({ text: errors.join(" "), ok: false });
    await run(async () => {
      await memberApi(settings, "/me", {
        method: "PATCH",
        body: JSON.stringify({
          email: form.get("email"),
          firstName: form.get("firstName"),
          lastName: form.get("lastName"),
          customValues,
        }),
      });
      await load();
      setMessage({ text: "Profile saved.", ok: true });
    });
  }

  /** Only Membership Core marks invoices paid, so poll until it does. */
  async function paymentFinished(invoiceId: string | undefined, submitted: boolean) {
    setCheckout(undefined);
    if (!submitted) return;
    setMessage({ text: "Payment processing. Waiting for Membership Core to confirm it…", ok: true });
    for (let attempt = 0; attempt < 10; attempt++) {
      await new Promise((resolve) => setTimeout(resolve, 3000));
      const latest = await load();
      if (latest?.find((i) => i.invoiceId === invoiceId)?.status === "Paid")
        return setMessage({ text: "Payment confirmed. Thank you!", ok: true });
    }
    setMessage({ text: "Still processing. Refresh this page in a few minutes.", ok: true });
  }

  return (
    <>
      <div className="card">
        <h2>
          {member.firstName} {member.lastName} <span className={`badge ${status.tone}`}>{member.status}</span>
        </h2>
        <p>{status.note}</p>
        <p className="muted">
          {(member.tierId && tierNames[member.tierId]) || "No tier"} · joined {date(member.joinedAtUtc)}
        </p>
        <div className="row">
          {(member.status === "Active" || member.status === "GracePeriod") && (
            <button
              className="secondary"
              disabled={busy}
              onClick={() =>
                run(async () => {
                  await memberApi(settings, `/me/${member.doNotRenew ? "resume" : "opt-out"}-renewal`, { method: "POST" });
                  await load();
                })
              }
            >
              {member.doNotRenew ? "Resume renewal" : "Stop renewing"}
            </button>
          )}
          <button className="secondary" onClick={() => run(() => userManager(settings).signoutRedirect())}>
            Sign out
          </button>
        </div>
      </div>

      {message && (
        <p className={`notice ${message.ok ? "ok" : "error"}`} role="status">
          {message.text}
        </p>
      )}

      <div className="card">
        <h2>Invoices</h2>
        {invoices.length === 0 ? (
          <p className="muted">No open or paid invoices.</p>
        ) : (
          <div className="table">
            <table>
              <thead>
                <tr>
                  <th>Amount</th>
                  <th>Status</th>
                  <th>Due</th>
                  <th>Paid</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {invoices.map((invoice) => (
                  <tr key={invoice.invoiceId}>
                    <td>{money(invoice.amountCents, invoice.currencyCode)}</td>
                    <td>{invoice.status}</td>
                    <td>{date(invoice.dueAtUtc)}</td>
                    <td>{invoice.paidAtUtc ? date(invoice.paidAtUtc) : "—"}</td>
                    <td>
                      {invoice.status === "Open" && status.canPay && (
                        <button
                          disabled={busy || !!checkout}
                          onClick={() =>
                            run(async () => {
                              const info = await memberApi<CheckoutInfo>(
                                settings,
                                `/invoices/${invoice.invoiceId}/checkout`,
                                { method: "POST" },
                              );
                              setCheckout(info);
                              sessionStorage.setItem("boreal:paying", invoice.invoiceId);
                            })
                          }
                        >
                          Pay
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {checkout && (
        <Checkout
          key={checkout.paymentIntentId}
          checkout={checkout}
          onDone={(submitted) => paymentFinished(sessionStorage.getItem("boreal:paying") ?? undefined, submitted)}
        />
      )}

      <form
        className="card stack"
        key={JSON.stringify(member)}
        onSubmit={(event) => {
          event.preventDefault();
          void save(new FormData(event.currentTarget));
        }}
      >
        <h2>Your profile</h2>
        <fieldset className="stack" disabled={!status.canEdit || busy} style={{ border: 0, padding: 0, margin: 0 }}>
          <div className="row">
            <label>
              First name
              <input name="firstName" defaultValue={member.firstName} maxLength={100} required />
            </label>
            <label>
              Last name
              <input name="lastName" defaultValue={member.lastName} maxLength={100} required />
            </label>
          </div>
          <label>
            Email
            <input name="email" type="email" defaultValue={member.email} maxLength={254} required />
          </label>
          {fields.map((field) => (
            <CustomFieldInput key={field.fieldId} field={field} name={`cf:${field.fieldId}`} value={values.get(field.fieldId)} />
          ))}
          <button>Save profile</button>
        </fieldset>
      </form>
    </>
  );
}
