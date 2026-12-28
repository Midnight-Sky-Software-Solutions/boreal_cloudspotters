import Link from "next/link";
import { getTiers } from "@/lib/catalog";
import { money } from "@/lib/format";
import type { Tier } from "@/lib/types";

export const revalidate = 300;

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function renewal(tier: Tier) {
  if (tier.renewalMode === "FixedDate" && tier.fixedRenewalMonth)
    return `Renews every ${MONTHS[tier.fixedRenewalMonth - 1]} ${tier.fixedRenewalDay}`;
  return tier.durationMonths ? `Renews every ${tier.durationMonths} months` : "";
}

export default async function Home() {
  const { tiers, live } = await getTiers();

  return (
    <>
      <section className="hero">
        <h1>Boreal Cloudspotters &amp; Tea Enthusiasts Society</h1>
        <p>We look up. We identify. We steep for four to six minutes. Join fellow watchers of the northern sky.</p>
        <Link className="button" href="/join">
          Become a member
        </Link>
      </section>
      <section>
        <h2 className="section-title">Membership tiers</h2>
        {!live && <p className="notice">Preview tiers: the live tier list is not available.</p>}
        <div className="grid">
          {tiers.map((tier) => (
            <article className="card tier" key={tier.name}>
              <h3>{tier.name}</h3>
              <p className="price">{tier.priceCents ? money(tier.priceCents, tier.currencyCode) : "Free"}</p>
              <p>{tier.description}</p>
              <p className="muted">{renewal(tier)}</p>
              <Link className="button secondary" href={tier.tierId ? `/join?tier=${tier.tierId}` : "/join"}>
                Choose {tier.name}
              </Link>
            </article>
          ))}
        </div>
      </section>
    </>
  );
}
