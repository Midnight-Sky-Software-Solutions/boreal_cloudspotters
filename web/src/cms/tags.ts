export const CMS_TYPES = ["post", "page", "faq"] as const;

export type CmsType = (typeof CMS_TYPES)[number];

export const cmsTag = (type: CmsType) => `sanity:${type}`;
