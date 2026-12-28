import type { Metadata } from "next";
import { config } from "@/lib/config";
import { emailMode } from "@/lib/email";
import { hasLabAccess } from "@/lib/lab-auth";
import { OPERATIONS } from "@/lib/lab-ops";
import { store } from "@/lib/store";
import { lock } from "./actions";
import { Inspector, Refresh, Unlock } from "./Lab";

export const metadata: Metadata = { title: "Integration Lab" };
export const dynamic = "force-dynamic";

type Delivery = {
  receivedAt: string;
  deliveryId: string | null;
  outcome: string;
  status: number;
  event: { id: string; type: string; livemode: boolean };
};

async function readLog() {
  try {
    const [deliveries, rejected] = await Promise.all([
      store.list<Delivery>("webhooks:log"),
      store.list<{ receivedAt: string }>("webhooks:rejected"),
    ]);
    return { deliveries, rejected };
  } catch (error) {
    console.error("Delivery log unavailable:", (error as Error).message);
    return null;
  }
}

export default async function LabPage() {
  if (!config.labAccessCode) {
    return (
      <p className="notice">
        The Lab is closed. Set <code>LAB_ACCESS_CODE</code> to enable it.
      </p>
    );
  }
  if (!(await hasLabAccess())) return <Unlock />;

  const log = await readLog();

  return (
    <>
      <div className="row" style={{ justifyContent: "space-between", alignItems: "center" }}>
        <h1>Integration Lab</h1>
        <form action={lock}>
          <button className="secondary">Lock</button>
        </form>
      </div>

      <h2>API Inspector</h2>
      <p className="muted">
        Management API calls run on the server. The key never reaches this browser.
        {!config.apiKey && " MEMBERSHIP_CORE_API_KEY is not configured."}
      </p>
      <Inspector operations={OPERATIONS.map(({ id, title, group, expect, param }) => ({ id, title, group, expect, param }))} />

      <div className="row" style={{ justifyContent: "space-between", alignItems: "center" }}>
        <h2>Webhook deliveries received</h2>
        <Refresh />
      </div>
      <p className="muted">
        Email: {emailMode()} · Log: {store.persistent() ? "Redis" : "in memory (this server instance only)"} · Receiver:{" "}
        <code>/api/webhooks/membership-core</code>
        {!config.webhookSecret && " (signing secret not configured)"}
      </p>
      {!log ? (
        <p className="notice error">The delivery log store could not be read.</p>
      ) : (
        <div className="card">
          {log.rejected.length > 0 && (
            <p className="notice">
              {log.rejected.length} recent request(s) rejected for a bad signature or stale timestamp, last at{" "}
              {log.rejected[0].receivedAt}.
            </p>
          )}
          {log.deliveries.length === 0 && <p className="muted">No verified deliveries yet.</p>}
          {log.deliveries.map((delivery, index) => (
            <details key={index}>
              <summary>
                <span className={`badge ${delivery.status === 200 ? "good" : "bad"}`}>{delivery.status}</span>{" "}
                <strong>{delivery.event.type}</strong> · {delivery.outcome}{" "}
                <span className="muted">
                  {delivery.receivedAt}
                  {delivery.event.livemode === false && " · sandbox"}
                </span>
              </summary>
              <pre>{JSON.stringify({ deliveryId: delivery.deliveryId, event: delivery.event }, null, 2)}</pre>
            </details>
          ))}
        </div>
      )}
    </>
  );
}
