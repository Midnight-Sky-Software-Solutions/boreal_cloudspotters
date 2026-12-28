import { PortableText } from "next-sanity";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cmsFetch } from "./client";
import { cms } from "./env";
import { FAQS_QUERY, PAGE_QUERY, POSTS_QUERY, POST_QUERY } from "./queries";

function NotConfigured() {
  return <p className="notice">Content is not available yet: Sanity is not configured.</p>;
}

const date = (value: string) => new Date(value).toLocaleDateString("en-US", { dateStyle: "long", timeZone: "UTC" });

export async function PostList() {
  const posts = await cmsFetch("post", POSTS_QUERY);
  return (
    <>
      <h1>Posts</h1>
      {!cms && <NotConfigured />}
      {posts?.length === 0 && <p className="muted">No posts yet.</p>}
      {posts?.map((post) => (
        <article className="card" key={post._id}>
          <h2>
            <Link href={`/posts/${post.slug}`}>{post.title}</Link>
          </h2>
          {post.publishedAt && <p className="muted">{date(post.publishedAt)}</p>}
          {post.excerpt && <p>{post.excerpt}</p>}
        </article>
      ))}
    </>
  );
}

export async function PostDetail({ slug }: { slug: string }) {
  const post = await cmsFetch("post", POST_QUERY, { slug });
  if (!post) notFound();
  return (
    <article>
      <h1>{post.title}</h1>
      {post.publishedAt && <p className="muted">{date(post.publishedAt)}</p>}
      {post.body && <PortableText value={post.body} />}
    </article>
  );
}

export async function PageDetail({ slug }: { slug: string }) {
  const page = await cmsFetch("page", PAGE_QUERY, { slug });
  if (!page) notFound();
  return (
    <article>
      <h1>{page.title}</h1>
      {page.body && <PortableText value={page.body} />}
    </article>
  );
}

export async function FaqList() {
  const faqs = await cmsFetch("faq", FAQS_QUERY);
  return (
    <>
      <h1>Frequently asked questions</h1>
      {!cms && <NotConfigured />}
      {faqs?.length === 0 && <p className="muted">No questions yet.</p>}
      {faqs?.map((faq) => (
        <section className="card" key={faq._id}>
          <h2>{faq.question}</h2>
          {faq.answer && <PortableText value={faq.answer} />}
        </section>
      ))}
    </>
  );
}
