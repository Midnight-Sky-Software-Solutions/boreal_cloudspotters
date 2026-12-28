import { PageDetail } from "@/src/cms/views";

export default async function ContentPage({ params }: { params: Promise<{ slug: string }> }) {
  return <PageDetail slug={(await params).slug} />;
}
