import type { Metadata } from "next";
import { Fraunces, Inter } from "next/font/google";
import Link from "next/link";
import { cms } from "@/src/cms/env";
import "./globals.css";

const body = Inter({ subsets: ["latin"], variable: "--font-body" });
const display = Fraunces({ subsets: ["latin"], variable: "--font-display" });

export const metadata: Metadata = {
  title: { default: "Boreal Cloudspotters & Tea Enthusiasts Society", template: "%s · Boreal Cloudspotters" },
  description: "A fictional hobbyist society that demonstrates a Membership Core integration.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${body.variable} ${display.variable}`}>
      <body>
        <header>
          <Link href="/" className="brand">
            <svg viewBox="0 0 32 20" aria-hidden="true">
              <path d="M8 20a7 7 0 0 1-.8-13.95A9 9 0 0 1 23.6 7.1 6.5 6.5 0 0 1 25 20z" />
            </svg>
            Boreal Cloudspotters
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
