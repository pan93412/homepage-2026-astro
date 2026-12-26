import { defineCollection } from "astro:content"
import { glob } from "astro/loaders"
import { z } from "astro/zod"

// One folder per post: src/content/blog/<slug>/index.md, with its images beside it.
const blog = defineCollection({
  loader: glob({
    base: "./src/content/blog",
    pattern: "*/index.md",
    generateId: ({ entry }) => entry.replace(/\/index\.md$/, ""),
  }),
  schema: z.object({
    title: z.string(),
    /** Shown on the post's card, in search results and in the feed. */
    description: z.string(),
    pubDate: z.coerce.date(),
    updatedDate: z.coerce.date().optional(),
    lang: z.enum(["zh-TW", "en"]).default("zh-TW"),
    tags: z.array(z.string()).default([]),
    /** Left out of production builds; shown by `astro dev`. */
    draft: z.boolean().default(false),
    /** Published, but kept out of search engines and the sitemap. */
    noindex: z.boolean().default(false),
  }),
})

export const collections = { blog }
