import { defineBlueprint, defineDocumentFunction } from "@sanity/blueprints";

export default defineBlueprint({
  resources: [
    // SITE_URL and SANITY_REVALIDATE_SECRET are set with `sanity functions env add`, never here.
    defineDocumentFunction({
      name: "revalidate-content",
      event: {
        on: ["create", "update", "delete"],
        filter: `_type in ["post", "page", "faq"]`,
        projection: "{_type}",
        resource: { type: "dataset", id: "ortdrr9q.production" },
      },
    }),
  ],
})
