# Boreal Cloudspotters & Tea Enthusiasts Society

A public site and member portal for a **fictional** association, built with Next.js (App Router) on [Membership Core](https://www.membershipcore.com/docs). It deploys to Vercel as a single app with no proxy or extra backend.

| Route | What it does |
| --- | --- |
| `/`, `/join` | Tiers and signup (server action using the Management API) |
| `/portal`, `/portal/callback` | Two sign-in paths to compare (hosted page with authorization code + PKCE, or an emailed code on this site), profile and custom fields, invoices, Stripe Connect checkout |
| `/lab` | Passcode-gated API Inspector and webhook delivery log |
| `/api/webhooks/membership-core` | Signed webhook receiver with Resend email |

## Run locally

```powershell
npm install
Copy-Item .env.example .env.local   # then fill it in
npm run dev
```

`npm test`, `npm run typecheck` and `npm run build` check the project. Without configuration the site still renders, with preview tiers and signup, sign-in and the Lab disabled.

## Set up the tenant

1. Create the organization with slug `boreal-cloudspotters` ([quickstart](https://www.membershipcore.com/docs/quickstart); needs an invite code).
2. Create a temporary key with `tiers:read tiers:write custom-fields:read custom-fields:write`, run the seed, then revoke the key:
   ```powershell
   $env:MEMBERSHIP_CORE_SEED_KEY="<API_KEY>"; npm run seed
   ```
3. Create the site's key with only: `tiers:read custom-fields:read members:read members:create members:invite invoices:read invoices:write audit-logs:read`.
4. **OIDC clients:** add a `Public` client. For every address (`http://localhost:3000`, production, any preview you use) register:
   - Redirect URI: `<ORIGIN>/portal/callback` (this also allows the origin through CORS)
   - Post-logout redirect URI: `<ORIGIN>/portal`

   For the emailed-code path, also turn on **Allow emailed-code sign-in** for that client.
5. **Online payments:** connect a Stripe account.
6. **Webhooks:** add `https://<YOUR_SITE>/api/webhooks/membership-core` and copy the `mpwhsec_` secret.

The sandbox (`boreal-cloudspotters-sandbox`, `mp_test_` keys, `MEMBERSHIP_CORE_SANDBOX=true`) works for everything except Stripe. Membership Core has no Stripe test mode yet, so check what kind of Stripe account you connect before making a payment.

## Deploy to Vercel

Import the repository and set the variables from [.env.example](.env.example). None use `NEXT_PUBLIC_`.

Add **Upstash Redis** from the Vercel Marketplace (`KV_REST_API_URL`, `KV_REST_API_TOKEN`) for a real deployment. Without it, the delivery log, webhook de-duplication and rate limits live in one function instance's memory, so the Lab may not show deliveries handled by another instance.

## Where this differs from the original handoff

The Membership Core documentation and OpenAPI files take precedence.

| Handoff | Actual behaviour here |
| --- | --- |
| Signup through `/v1/public/{slug}/signup` | That endpoint cannot take a tier, so a server action uses `POST /v1/management/members`, then invites the member and, for paid tiers, creates a `Renewal` invoice |
| Select custom field | Field types are Text, Number, Date, Boolean; `favorite_cloud_type` is Text with a dropdown in this UI |
| Optional approval on Daydreamer | Approval is per tenant; this site's signup follows `SIGNUP_REQUIRES_APPROVAL` for all tiers |
| `member.approved` event | Not in the catalogue; approval is `member.status_changed` from `Pending` to `Active` |
| Inspect webhook deliveries through the API | `webhooks:*` cannot be granted to an API key (shown as a 403); the Lab lists what this receiver got |

## Design notes

- **Two sign-in paths:** Membership Core advises one per site; this demo shows both so they can be compared. Both use the same client, session handling and member endpoints.
- **Tokens:** the access token stays in memory. The rotating refresh token (and ID token, when issued on sign-in or refresh) is in `sessionStorage`, so it is exposed to any script injection on this origin. Each new tab signs in separately.
- **Duplicated tabs:** refresh and sign-out run under a Web Lock, and `localStorage` holds hashes of used refresh tokens. A duplicated tab is signed out locally instead of replaying a used token. Browsers without Web Locks lose the cross-tab serialisation.
- **Sign-out:** the tab is always cleared, and a failed revocation is shown to the member. Only hosted-page sessions also go through the hosted logout.
- **Status rules in the portal** (for example no payment while `Pending`) guide the interface only; Membership Core is what enforces access.
- **Payments:** only Membership Core marks an invoice paid; the portal polls after Stripe confirms.
- **Signup abuse:** there is a honeypot and a per-address limit, but no CAPTCHA or email verification before the member record is created.
- **Webhooks:** email is sent before the `200`, with a 6-second limit, so that a failure returns `500` and Membership Core retries. The docs advise doing slow work after responding; move sending to `after()` or a queue if it becomes slow.
- **Email:** without `RESEND_API_KEY` messages are logged. With it, they go to `EMAIL_DEMO_RECIPIENT` unless `EMAIL_SEND_TO_MEMBERS=true`. Sending to real addresses needs a verified Resend domain.
- **Event payloads:** no per-event schemas are published. The receiver treats fields as optional and looks the member up if needed.
- **Dependencies:** `npm audit` reports high-severity denial-of-service advisories in `domutils`, reached through `react-email`'s HTML-to-text step. It only processes this project's own templates.
