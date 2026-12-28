import type { Metadata } from "next";
import { FaqList } from "@/src/cms/views";

export const metadata: Metadata = { title: "FAQ" };

export default function FaqPage() {
  return <FaqList />;
}
