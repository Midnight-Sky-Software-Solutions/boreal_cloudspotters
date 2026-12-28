import { defineConfig } from "sanity";
import { defineDocuments, defineLocations, presentationTool } from "sanity/presentation";
import { structureTool } from "sanity/structure";
import { schemaTypes } from "./schemaTypes";

// SANITY_STUDIO_* values are bundled into the browser, so never put secrets in them.
const previewOrigin = process.env.SANITY_STUDIO_PREVIEW_URL || "http://localhost:3000";

const bySlug = (base: string) =>
  defineLocations({
    select: { title: "title", slug: "slug.current" },
    resolve: (doc) => ({
      locations: doc?.slug ? [{ title: doc.title || "Untitled", href: `${base}/${doc.slug}` }] : [],
    }),
  });

export default defineConfig({
  name: "default",
  title: "Boreal Cloudspotters",
  projectId: "ortdrr9q",
  dataset: "production",
  plugins: [
    structureTool(),
    presentationTool({
      previewUrl: {
        initial: `${previewOrigin}/posts`,
        previewMode: { enable: "/api/draft-mode/enable" },
      },
      resolve: {
        mainDocuments: defineDocuments([
          { route: "/posts/:slug", filter: `_type == "post" && slug.current == $slug` },
          { route: "/pages/:slug", filter: `_type == "page" && slug.current == $slug` },
        ]),
        locations: {
          post: bySlug("/posts"),
          page: bySlug("/pages"),
          faq: defineLocations({ locations: [{ title: "FAQ", href: "/faq" }] }),
        },
      },
    }),
  ],
  schema: { types: schemaTypes },
});
