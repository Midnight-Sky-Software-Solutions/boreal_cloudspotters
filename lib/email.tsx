import "server-only";
import { render, toPlainText } from "react-email";
import { Resend } from "resend";
import { EMAIL_COPY, Notice } from "@/emails/Notice";
import type { EmailKind, Recipient, WebhookEvent } from "./events";
import { money } from "./format";

export function emailMode() {
  if (!process.env.RESEND_API_KEY) return "dry-run (RESEND_API_KEY not set)";
  return process.env.EMAIL_SEND_TO_MEMBERS === "true" ? "live: member addresses" : "test: demo recipient";
}

export async function sendNotice(kind: EmailKind, to: Recipient, event: WebhookEvent): Promise<string> {
  const { amountCents, currencyCode } = event.data;
  const amount = typeof amountCents === "number" && currencyCode ? money(amountCents, currencyCode) : undefined;
  const html = await render(<Notice kind={kind} firstName={to.firstName} amount={amount} />);
  const text = toPlainText(html);
  const { subject } = EMAIL_COPY[kind];
  const recipient =
    process.env.EMAIL_SEND_TO_MEMBERS === "true" ? to.email : process.env.EMAIL_DEMO_RECIPIENT || "delivered@resend.dev";

  if (!process.env.RESEND_API_KEY) {
    console.info(`[email dry-run] "${subject}" for event ${event.id}\n${text}`);
    return `dry-run: ${kind} email logged`;
  }

  const sending = new Resend(process.env.RESEND_API_KEY).emails.send(
    {
      from: process.env.EMAIL_FROM || "Boreal Cloudspotters <onboarding@resend.dev>",
      to: recipient,
      subject,
      html,
      text,
    },
    { idempotencyKey: `${kind}/${event.id}` },
  );
  // Membership Core waits 10 seconds for an acknowledgement.
  const timeout = new Promise<never>((_, reject) => setTimeout(() => reject(new Error("Resend timed out")), 6000).unref());
  const { error } = await Promise.race([sending, timeout]);
  if (error) throw new Error(`Resend rejected the message: ${error.name}`);
  return `sent: ${kind} email`;
}
