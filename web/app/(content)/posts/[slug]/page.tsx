import { PostDetail } from "@/src/cms/views";

export default async function PostPage({ params }: { params: Promise<{ slug: string }> }) {
  return <PostDetail slug={(await params).slug} />;
}
