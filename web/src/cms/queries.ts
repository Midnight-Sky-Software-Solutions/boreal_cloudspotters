import { defineQuery } from "next-sanity";

export const POSTS_QUERY = defineQuery(
  `*[_type == "post" && defined(slug.current)] | order(coalesce(publishedAt, _createdAt) desc)[0...50]{
    _id, title, "slug": slug.current, publishedAt, excerpt
  }`,
);

export const POST_QUERY = defineQuery(
  `*[_type == "post" && slug.current == $slug][0]{ title, publishedAt, excerpt, body }`,
);

export const PAGE_QUERY = defineQuery(`*[_type == "page" && slug.current == $slug][0]{ title, body }`);

export const FAQS_QUERY = defineQuery(
  `*[_type == "faq"] | order(coalesce(order, 9999) asc, _createdAt asc){ _id, question, answer }`,
);
