import { Body, Container, Head, Heading, Hr, Html, Preview, Text } from "react-email";
import type { EmailKind } from "../lib/events";

export const EMAIL_COPY: Record<EmailKind, { subject: string; heading: string; body: string }> = {
  received: {
    subject: "We received your Boreal Cloudspotters application",
    heading: "Your application is drifting our way",
    body: "A volunteer will look it over. We will write again once you are approved.",
  },
  welcome: {
    subject: "Welcome to the Boreal Cloudspotters",
    heading: "Welcome to the Boreal Cloudspotters",
    body: "Your membership is ready. Put the kettle on, look up, and sign in to the member portal when you like.",
  },
  receipt: {
    subject: "Your Boreal Cloudspotters payment receipt",
    heading: "Payment received",
    body: "Thank you for keeping the kettle warm. Your payment has been recorded.",
  },
  lapsed: {
    subject: "Come back to the clouds",
    heading: "The sky misses you",
    body: "Your membership has lapsed. Sign in to the member portal to see any open invoice and rejoin the watch.",
  },
};

export function Notice({ kind, firstName, amount }: { kind: EmailKind; firstName: string; amount?: string }) {
  const copy = EMAIL_COPY[kind];
  return (
    <Html lang="en">
      <Head />
      <Preview>{copy.heading}</Preview>
      <Body style={{ backgroundColor: "#eef3f8", fontFamily: "Georgia, serif", color: "#1d2b3a" }}>
        <Container style={{ backgroundColor: "#ffffff", padding: 32, borderRadius: 12 }}>
          <Heading style={{ fontSize: 22 }}>{copy.heading}</Heading>
          <Text>Hello {firstName},</Text>
          <Text>{copy.body}</Text>
          {amount && <Text>Amount: {amount}</Text>}
          <Hr />
          <Text style={{ fontSize: 12, color: "#5b6b7c" }}>
            Boreal Cloudspotters &amp; Tea Enthusiasts Society is fictional and exists only to demonstrate an integration.
          </Text>
        </Container>
      </Body>
    </Html>
  );
}
