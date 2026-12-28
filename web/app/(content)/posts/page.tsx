import type { Metadata } from "next";
import { PostList } from "@/src/cms/views";

export const metadata: Metadata = { title: "Posts" };

export default function PostsPage() {
  return <PostList />;
}
