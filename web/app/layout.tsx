import type { Metadata } from "next";
import Link from "next/link";
import { cms } from "@/src/cms/env";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Boreal Cloudspotters & Tea Enthusiasts Society", template: "%s · Boreal Cloudspotters" },
  description: "A fictional hobbyist society that demonstrates a Membership Core integration.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <header>
          <Link href="/" className="brand">
            ☁ Boreal Cloudspotters
          </Link>
          <nav>
            {cms && (
              <>
                <Link href="/posts">Posts</Link>
                <Link href="/faq">FAQ</Link>
              </>
            )}
            <Link href="/join">Join</Link>
            <Link href="/portal">Member portal</Link>
            <Link href="/lab">Integration Lab</Link>
          </nav>
        </header>
        <main>{children}</main>
        <footer>
          The Boreal Cloudspotters &amp; Tea Enthusiasts Society is fictional. This site demonstrates{" "}
          <a href="https://www.membershipcore.com/docs">Membership Core</a>.
        </footer>
      </body>
    </html>
  );
}
