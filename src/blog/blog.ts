import { getCollection, type CollectionEntry } from "astro:content"

export type Post = CollectionEntry<"blog">

export const blogTitle = "Pan in the Nutshell"
export const blogDescription = "分享一些軟體工程和開發的想法 🥰"

/** The posts this build has a page for, newest first. */
export async function getPosts(): Promise<Post[]> {
  const posts = await getCollection("blog", (post) => import.meta.env.DEV || !post.data.draft)
  return posts.sort((a, b) => b.data.pubDate.valueOf() - a.data.pubDate.valueOf())
}

export const postUrl = (post: Post) => `/blog/${post.id}/`

/** "SITCON 2025" -> "sitcon-2025", as the old blog did, so its tag links can redirect here. */
export const tagSlug = (tag: string) => tag.toLowerCase().replace(/\s+/g, "-")
export const tagUrl = (tag: string) => `/blog/tags/${tagSlug(tag)}/`

const taipei = { timeZone: "Asia/Taipei" }
export const formatDate = (date: Date, dateStyle: "medium" | "long" = "long") =>
  new Intl.DateTimeFormat("zh-TW", { ...taipei, dateStyle }).format(date)
export const formatDay = (date: Date) =>
  new Intl.DateTimeFormat("zh-TW", { ...taipei, month: "2-digit", day: "2-digit" }).format(date)
export const yearOf = (date: Date) =>
  new Intl.DateTimeFormat("en", { ...taipei, year: "numeric" }).format(date)
