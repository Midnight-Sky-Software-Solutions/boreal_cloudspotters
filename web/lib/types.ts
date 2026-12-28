// Shapes from /api/openapi/{member,management}.json
export type MemberStatus = "Pending" | "Active" | "GracePeriod" | "Lapsed" | "Suspended" | "Cancelled";

export type CustomValue = { fieldId: string; value: string | null };

export type Member = {
  memberId: string;
  tierId: string | null;
  email: string;
  firstName: string;
  lastName: string;
  status: MemberStatus;
  joinedAtUtc: string;
  doNotRenew: boolean;
  customValues: CustomValue[];
};

export type MemberInvoice = {
  invoiceId: string;
  amountCents: number;
  currencyCode: string;
  status: "Open" | "Paid" | "Void" | "Uncollectible";
  dueAtUtc: string;
  paidAtUtc: string | null;
};

export type Checkout = {
  clientSecret: string;
  paymentIntentId: string;
  publishableKey: string;
  stripeAccountId: string;
  amountCents: number;
  currencyCode: string;
};

export type Tier = {
  tierId: string | null;
  name: string;
  description: string | null;
  priceCents: number;
  currencyCode: string;
  durationMonths: number | null;
  isActive: boolean;
  renewalMode: "Rolling" | "FixedDate";
  fixedRenewalMonth: number | null;
  fixedRenewalDay: number | null;
};

export type CustomField = {
  fieldId: string;
  name: string;
  dataType: "Text" | "Number" | "Date" | "Boolean";
  isRequired: boolean;
  isMemberEditable: boolean;
  displayOrder: number;
};

export type ProblemDetails = {
  type?: string | null;
  title?: string | null;
  status?: number | null;
  detail?: string | null;
  traceId?: string;
  errors?: Record<string, string[]>;
};
