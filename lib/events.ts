export type WebhookEvent = {
  id: string;
  type: string;
  createdAt: string;
  tenantId?: string;
  livemode: boolean;
  // Membership Core publishes no per-event schemas, so every field is treated as optional.
  data: {
    memberId?: string;
    invoiceId?: string;
    email?: string;
    firstName?: string;
    status?: string;
    previousStatus?: string;
    amountCents?: number;
    currencyCode?: string;
  };
};

export type EmailKind = "received" | "welcome" | "receipt" | "lapsed";

export type Recipient = { email: string; firstName: string };

const DAY = 24 * 60 * 60;

/** Which message an event calls for, and how long to suppress a repeat for the same member. */
export function planEmail(event: WebhookEvent): { kind: EmailKind; ttlSeconds: number } | null {
  const { status, previousStatus } = event.data;
  switch (event.type) {
    case "member.created":
      return { kind: status === "Pending" ? "received" : "welcome", ttlSeconds: 30 * DAY };
    case "member.status_changed":
      // Approval: the catalogue has no member.approved event.
      return previousStatus === "Pending" && status === "Active" ? { kind: "welcome", ttlSeconds: 30 * DAY } : null;
    case "invoice.paid":
    case "member.renewed":
      // A renewal payment emits both; one receipt is enough.
      return { kind: "receipt", ttlSeconds: 10 * 60 };
    case "member.lapsed":
      return { kind: "lapsed", ttlSeconds: DAY };
    default:
      return null;
  }
}

export type EventDeps = {
  claim(key: string, ttlSeconds: number): Promise<boolean>;
  release(key: string): Promise<void>;
  lookupRecipient(data: WebhookEvent["data"]): Promise<Recipient | null>;
  send(kind: EmailKind, to: Recipient, event: WebhookEvent): Promise<string>;
};

/** Processes a verified event once. Throws (after releasing its claims) so that the delivery is retried. */
export async function handleEvent(event: WebhookEvent, deps: EventDeps): Promise<string> {
  const eventKey = `event:${event.id}`;
  if (!(await deps.claim(eventKey, 3 * DAY))) return "duplicate ignored";

  let mailKey: string | undefined;
  try {
    const plan = planEmail(event);
    if (!plan) return "logged; no email for this event";

    const { data } = event;
    const recipient =
      data.email && data.firstName ? { email: data.email, firstName: data.firstName } : await deps.lookupRecipient(data);
    if (!recipient) return "logged; recipient not found";

    const key = `mail:${plan.kind}:${data.memberId ?? recipient.email}`;
    if (!(await deps.claim(key, plan.ttlSeconds))) return `logged; ${plan.kind} email already sent`;
    mailKey = key;
    return await deps.send(plan.kind, recipient, event);
  } catch (error) {
    if (mailKey) await deps.release(mailKey);
    await deps.release(eventKey);
    throw error;
  }
}
