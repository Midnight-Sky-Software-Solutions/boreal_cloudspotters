// Editorial content only. Member status, tiers, dues and entitlements belong to
// Membership Core (OIDC claims and /v1/member/*) and must never be modelled here.
import { faq } from "./faq";
import { page } from "./page";
import { post } from "./post";

export const schemaTypes = [post, page, faq];
