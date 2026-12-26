"use server";

import { getCustomFields, getTiers } from "@/lib/catalog";
import { config } from "@/lib/config";
import { toCustomValues } from "@/lib/fields";
import { mc } from "@/lib/mc";
import { rateLimited } from "@/lib/request";
import type { Member, ProblemDetails } from "@/lib/types";

export type JoinState = { errors?: string[]; done?: { requiresApproval: boolean; paid: boolean } };

export async function join(_: JoinState, form: FormData): Promise<JoinState> {
  const read = (name: string) => String(form.get(name) ?? "").trim();
  const requiresApproval = config.signupRequiresApproval;

  try {
    if (await rateLimited("join", 5, 600)) return { errors: ["Too many attempts. Please try again in a few minutes."] };

    const [{ tiers, live }, fields] = await Promise.all([getTiers(), getCustomFields()]);
    if (!live || !fields) return { errors: ["Signup is not available right now."] };

    const tier = tiers.find((t) => t.tierId === read("tierId"));
    const email = read("email");
    const firstName = read("firstName");
    const lastName = read("lastName");
    const { values, errors } = toCustomValues(fields, (id) => read(`cf:${id}`));
    if (!tier) errors.push("Choose a membership tier.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) errors.push("Enter a valid email address.");
    if (!firstName || firstName.length > 100) errors.push("Enter your first name.");
    if (!lastName || lastName.length > 100) errors.push("Enter your last name.");
    if (errors.length || !tier) return { errors };

    const done = { requiresApproval, paid: tier.priceCents > 0 };
    // Bots fill the hidden field; answer as if it worked.
    if (read("website")) return { done };

    const created = await mc("/api/v1/management/members", {
      method: "POST",
      body: {
        tierId: tier.tierId,
        email,
        firstName,
        lastName,
        status: requiresApproval ? "Pending" : "Active",
        customValues: values,
      },
    });
    // Same answer for an existing address, so the form cannot be used to discover members.
    if (created.status === 409) return { done };
    if (created.status === 400) return { errors: Object.values((created.body as ProblemDetails).errors ?? {}).flat() };
    if (!created.ok) throw new Error(`Member creation returned ${created.status}`);

    const { memberId } = created.body as Member;
    const followUps = [mc(`/api/v1/management/members/${memberId}/invite`, { method: "POST" })];
    if (done.paid) {
      followUps.push(
        mc("/api/v1/management/invoices", {
          method: "POST",
          body: { memberId, kind: "Renewal", amountCents: null, currencyCode: null, description: null, dueAtUtc: null },
        }),
      );
    }
    for (const result of await Promise.allSettled(followUps)) {
      if (result.status === "rejected" || !result.value.ok)
        console.error(
          `Signup follow-up failed for member ${memberId}:`,
          result.status === "rejected" ? result.reason.message : result.value.status,
        );
    }
    return { done };
  } catch (error) {
    console.error("Signup failed:", (error as Error).message);
    return { errors: ["We could not complete your signup. Please try again later."] };
  }
}
