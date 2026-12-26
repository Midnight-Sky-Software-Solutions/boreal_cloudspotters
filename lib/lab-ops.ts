// The only requests the Lab can make. Callers pick an id and supply validated parameters, never a path.
import type { McRequest } from "./mc";

export type Operation = {
  id: string;
  title: string;
  group: "Explore" | "Boundaries and errors";
  expect?: string;
  param?: "memberId" | "memberSearch" | "invoiceStatus";
  build(value: string): { path: string; request?: McRequest };
};

const M = "/api/v1/management";
const NOBODY = "00000000-0000-0000-0000-000000000000";
const GUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

function guid(value: string) {
  if (!GUID.test(value)) throw new Error("Enter a member id (GUID). List members to find one.");
  return value;
}

export const OPERATIONS: Operation[] = [
  {
    id: "members",
    title: "List / search members",
    group: "Explore",
    param: "memberSearch",
    build: (search) => ({
      path: `${M}/members?${new URLSearchParams({ search: search.slice(0, 100), page: "1", pageSize: "10" })}`,
    }),
  },
  { id: "member", title: "Get a member", group: "Explore", param: "memberId", build: (id) => ({ path: `${M}/members/${guid(id)}` }) },
  {
    id: "membership",
    title: "Get a member's membership periods",
    group: "Explore",
    param: "memberId",
    build: (id) => ({ path: `${M}/members/${guid(id)}/membership` }),
  },
  { id: "tiers", title: "List tiers", group: "Explore", build: () => ({ path: `${M}/tiers` }) },
  { id: "fields", title: "List custom fields", group: "Explore", build: () => ({ path: `${M}/custom-fields` }) },
  {
    id: "invoices",
    title: "List invoices",
    group: "Explore",
    param: "invoiceStatus",
    build: (status) => {
      const query = new URLSearchParams({ page: "1", pageSize: "10" });
      if (["Open", "Paid", "Void", "Uncollectible"].includes(status)) query.set("status", status);
      return { path: `${M}/invoices?${query}` };
    },
  },
  { id: "audit", title: "Read the audit log", group: "Explore", build: () => ({ path: `${M}/audit-logs?page=1&pageSize=10` }) },

  {
    id: "no-key",
    title: "Call without a credential",
    group: "Boundaries and errors",
    expect: "401",
    build: () => ({ path: `${M}/tiers`, request: { apiKey: null } }),
  },
  {
    id: "bad-key",
    title: "Call with an invalid key",
    group: "Boundaries and errors",
    expect: "401",
    build: () => ({ path: `${M}/tiers`, request: { apiKey: "mp_test_not-a-real-key" } }),
  },
  {
    id: "wrong-surface",
    title: "Send the API key to the Member API",
    group: "Boundaries and errors",
    expect: "401",
    build: () => ({ path: "/api/v1/member/me" }),
  },
  {
    id: "export",
    title: "Export the tenant without tenant:export",
    group: "Boundaries and errors",
    expect: "403",
    build: () => ({ path: `${M}/export` }),
  },
  {
    id: "approve",
    title: "Approve a member without members:write",
    group: "Boundaries and errors",
    expect: "403",
    build: () => ({ path: `${M}/members/${NOBODY}/approve`, request: { method: "POST" } }),
  },
  {
    id: "deliveries",
    title: "Read webhook deliveries (admin-only)",
    group: "Boundaries and errors",
    expect: "403",
    build: () => ({ path: `${M}/webhooks/deliveries?page=1&pageSize=10` }),
  },
  {
    id: "missing",
    title: "Get a member that does not exist",
    group: "Boundaries and errors",
    expect: "404",
    build: () => ({ path: `${M}/members/${NOBODY}` }),
  },
  {
    id: "invalid",
    title: "Create a member with an empty body",
    group: "Boundaries and errors",
    expect: "400",
    build: () => ({ path: `${M}/members`, request: { method: "POST", body: {} } }),
  },
];
