import { createHmac } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { handleEvent, type EventDeps, type WebhookEvent } from "../lib/events";
import { toCustomValues } from "../lib/fields";
import type { CustomField } from "../lib/types";
import { verifyWebhook } from "../lib/webhook";

const now = 1_800_000_000;
const body = Buffer.from('{"id":"e1","data":{"firstName":"Zoë"}}');
const sign = (raw: Buffer) => `v1=${createHmac("sha256", "s").update(`${now}.`).update(raw).digest("hex")}`;

describe("webhook signature", () => {
  it("accepts only an untouched, recent, correctly keyed body", () => {
    const check = (raw = body, secret = "s", at = now, signature: string | null = sign(body)) =>
      verifyWebhook(secret, raw, String(now), signature, at);
    expect(check()).toBe(true);
    expect(check(Buffer.concat([body, Buffer.from(" ")]))).toBe(false);
    expect(check(body, "other")).toBe(false);
    expect(check(body, "s", now + 301)).toBe(false);
    expect(check(body, "s", now, null)).toBe(false);
  });
});

function setup() {
  const claimed = new Set<string>();
  const deps = {
    claim: async (key: string) => !claimed.has(key) && !!claimed.add(key),
    release: async (key: string) => void claimed.delete(key),
    lookupRecipient: vi.fn(async () => ({ email: "alex@example.test", firstName: "Alex" })),
    send: vi.fn<EventDeps["send"]>(async (kind) => kind),
  };
  return deps;
}

const event = (id: string, type: string, data: WebhookEvent["data"] = {}): WebhookEvent => ({
  id,
  type,
  createdAt: "2026-01-01T00:00:00Z",
  livemode: true,
  data: { memberId: "m1", ...data },
});

describe("webhook events", () => {
  it("sends one receipt for a renewal and ignores redelivery", async () => {
    const deps = setup();
    expect(await handleEvent(event("1", "invoice.paid"), deps)).toBe("receipt");
    expect(await handleEvent(event("1", "invoice.paid"), deps)).toBe("duplicate ignored");
    await handleEvent(event("2", "member.renewed"), deps);
    expect(deps.send).toHaveBeenCalledTimes(1);
  });

  it("acknowledges a pending signup, then welcomes on approval only", async () => {
    const deps = setup();
    expect(await handleEvent(event("1", "member.created", { status: "Pending" }), deps)).toBe("received");
    await handleEvent(event("2", "member.status_changed", { previousStatus: "Suspended", status: "Active" }), deps);
    expect(deps.send).toHaveBeenCalledTimes(1);
    const approval = event("3", "member.status_changed", { previousStatus: "Pending", status: "Active" });
    expect(await handleEvent(approval, deps)).toBe("welcome");
  });

  it("can be retried after a failed send", async () => {
    const deps = setup();
    deps.send.mockRejectedValueOnce(new Error("down"));
    await expect(handleEvent(event("1", "member.lapsed"), deps)).rejects.toThrow("down");
    expect(await handleEvent(event("1", "member.lapsed"), deps)).toBe("lapsed");
  });
});

describe("custom fields", () => {
  const field = (name: string, dataType: CustomField["dataType"], extra: Partial<CustomField> = {}) => ({
    fieldId: name,
    name,
    dataType,
    isRequired: false,
    isMemberEditable: true,
    displayOrder: 0,
    ...extra,
  });

  it("drops admin-only fields and rejects bad values", () => {
    const fields = [
      field("favorite_cloud_type", "Text"),
      field("kettle_capacity_liters", "Number"),
      field("waiver_signed", "Boolean", { isRequired: true }),
      field("admin_note", "Text", { isMemberEditable: false }),
    ];
    const input: Record<string, string> = {
      favorite_cloud_type: "Porridge",
      kettle_capacity_liters: "-1",
      admin_note: "sneaky",
    };
    const result = toCustomValues(fields, (id) => input[id] ?? "");
    expect(result.errors).toHaveLength(3);
    expect(result.values).toEqual([]);
  });
});
