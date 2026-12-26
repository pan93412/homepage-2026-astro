import rss from "@astrojs/rss"
import type { APIRoute } from "astro"
import { blogDescription, blogTitle, getPosts, postUrl } from "../../blog/blog"

export const GET: APIRoute = async ({ site }) =>
  rss({
    title: blogTitle,
    description: blogDescription,
    site: site!,
    customData: "<language>zh-TW</language>",
    items: (await getPosts()).map((post) => ({
      title: post.data.title,
      description: post.data.description,
      pubDate: post.data.pubDate,
      categories: post.data.tags,
      link: postUrl(post),
    })),
  })
