import type { Metadata } from "next";
import { getCustomFields, getTiers } from "@/lib/catalog";
import { JoinForm } from "./JoinForm";

export const metadata: Metadata = { title: "Join" };

export default async function JoinPage({ searchParams }: { searchParams: Promise<{ tier?: string }> }) {
  const [{ tier }, { tiers, live }, fields] = await Promise.all([searchParams, getTiers(), getCustomFields()]);

  return (
    <section className="narrow">
      <h1>Join the society</h1>
      {live && fields && tiers.length ? (
        <JoinForm tiers={tiers} fields={fields} selected={tier} />
      ) : (
        <p className="notice">
          Signup is not open yet: this site cannot read the tiers and custom fields from Membership Core. Check the
          server configuration and the tenant seed.
        </p>
      )}
    </section>
  );
}
