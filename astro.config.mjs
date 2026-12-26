// @ts-check
import { readdirSync, readFileSync } from "node:fs"
import { satteri } from "@astrojs/markdown-satteri"
import { defineConfig } from "astro/config"
import sitemap from "@astrojs/sitemap"
import icon from "astro-icon"
import subsetFonts from "./src/integrations/subset-fonts.ts"

const posts = new URL("./src/content/blog/", import.meta.url)
const unlisted = readdirSync(posts).filter((slug) =>
  /^noindex: true$/m.test(readFileSync(new URL(`${slug}/index.md`, posts), "utf8")),
)

export default defineConfig({
  output: "static",
  site: "https://pan93.com",
  trailingSlash: "always",
  redirects: {
    "/index.zh-TW.html": "/zh/",
    "/blog/what-is-rust-async-cn/": "/blog/what-is-rust-async/",
  },
  // Lets a component style the root of a child component it passes a class to.
  scopedStyleStrategy: "class",
  image: {
    remotePatterns: [
      { protocol: "https", hostname: "assets.blog.pan93.com", pathname: "/friends/**" },
    ],
  },
  markdown: {
    processor: satteri({
      features: {
        smartPunctuation: false,
        gfm: { footnotes: { label: "註腳", backLabel: "回到引用處 {reference}" } },
      },
    }),
    shikiConfig: {
      themes: { light: "github-light", dark: "github-dark" },
      defaultColor: "light-dark()",
    },
  },
  integrations: [
    icon(),
    subsetFonts(),
    sitemap({
      filter: (url) =>
        !url.includes("/blog/tags/") && !unlisted.some((slug) => url.endsWith(`/blog/${slug}/`)),
      i18n: { defaultLocale: "en", locales: { en: "en", zh: "zh-TW" } },
    }),
  ],
  i18n: {
    defaultLocale: "en",
    locales: ["en", { path: "zh", codes: ["zh-TW", "zh"] }],
    routing: {
      prefixDefaultLocale: false,
    },
  },
})
