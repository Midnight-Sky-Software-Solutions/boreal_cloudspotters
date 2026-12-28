import { defineEnableDraftMode } from "next-sanity/draft-mode";
import { draftMode } from "next/headers";
import { redirect } from "next/navigation";
import { client } from "./client";
import { cms } from "./env";

// Only a request carrying a secret that the Studio stored in the dataset can turn Draft Mode on.
const handler = client && cms?.readToken ? defineEnableDraftMode({ client }) : null;

export async function enableDraftMode(request: Request) {
  if (!handler) return new Response("Preview is not configured.", { status: 503 });
  return handler.GET(request);
}

export async function disableDraftMode(): Promise<never> {
  (await draftMode()).disable();
  redirect("/posts");
}
