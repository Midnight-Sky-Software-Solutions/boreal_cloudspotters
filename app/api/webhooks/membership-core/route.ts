import { config } from "@/lib/config";
import { sendNotice } from "@/lib/email";
import { handleEvent, type Recipient, type WebhookEvent } from "@/lib/events";
import { mc } from "@/lib/mc";
import { store } from "@/lib/store";
import type { Member } from "@/lib/types";
import { verifyWebhook } from "@/lib/webhook";

export const runtime = "nodejs";

const MAX_BYTES = 256 * 1024;

async function lookupRecipient(data: WebhookEvent["data"]): Promise<Recipient | null> {
  let memberId = data.memberId;
  if (!memberId && data.invoiceId) {
    const invoice = await mc<{ memberId: string }>(`/api/v1/management/invoices/${encodeURIComponent(data.invoiceId)}`);
    if (invoice.ok) memberId = invoice.body.memberId;
  }
  if (!memberId) return null;
  const member = await mc<Member>(`/api/v1/management/members/${encodeURIComponent(memberId)}`);
  if (member.status === 404) return null;
  if (!member.ok) throw new Error(`Member lookup failed with ${member.status}`);
  return { email: member.body.email, firstName: member.body.firstName };
}

export async function POST(request: Request) {
  const secret = config.webhookSecret;
  if (!secret) return Response.json({ error: "Webhook receiver is not configured" }, { status: 503 });
  if (Number(request.headers.get("content-length")) > MAX_BYTES) return new Response(null, { status: 413 });

  const raw = Buffer.from(await request.arrayBuffer());
  if (raw.length > MAX_BYTES) return new Response(null, { status: 413 });

  const header = (name: string) => request.headers.get(`x-memberplus-${name}`);
  const receivedAt = new Date().toISOString();

  if (!verifyWebhook(secret, raw, header("timestamp"), header("signature"))) {
    // Unauthenticated input: keep only the fact of the rejection.
    await store.push("webhooks:rejected", { receivedAt }, 10);
    return Response.json({ error: "Invalid signature or timestamp" }, { status: 401 });
  }

  let event: WebhookEvent;
  try {
    event = JSON.parse(raw.toString("utf8"));
    if (!event.id || !event.type || typeof event.data !== "object") throw new Error("Missing fields");
  } catch {
    return Response.json({ error: "Malformed event" }, { status: 400 });
  }

  let outcome: string;
  let status = 200;
  try {
    if (event.livemode === false && !config.sandbox) outcome = "ignored: sandbox event";
    else {
      outcome = await handleEvent(event, {
        claim: store.claim,
        release: store.release,
        lookupRecipient,
        send: sendNotice,
      });
    }
  } catch (error) {
    console.error(`Webhook ${event.id} failed:`, (error as Error).message);
    outcome = `failed, will be retried: ${(error as Error).message}`;
    status = 500;
  }

  try {
    await store.push("webhooks:log", { receivedAt, deliveryId: header("delivery-id"), outcome, status, event });
  } catch (error) {
    console.error("Could not record webhook delivery:", (error as Error).message);
  }
  return Response.json({ outcome }, { status });
}
