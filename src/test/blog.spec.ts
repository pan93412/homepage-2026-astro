import { readdirSync, readFileSync } from "node:fs"
import { expect, fontsLoaded, test } from "./helpers"

const folder = "src/content/blog"
const all = readdirSync(folder)
const has = (slug: string, line: string) =>
  readFileSync(`${folder}/${slug}/index.md`, "utf8").split("\n---\n")[0].includes(`\n${line}`)
const drafts = all.filter((slug) => has(slug, "draft: true"))
const posts = all.filter((slug) => !drafts.includes(slug))

test("the index links to every post and to no draft", async ({ page }) => {
  await page.goto("/blog/")
  const links = await page
    .locator("main a")
    .evaluateAll((as) => as.map((a) => a.getAttribute("href")))
  expect(links.sort()).toEqual(posts.map((slug) => `/blog/${slug}/`).sort())
})

test("drafts have no page", async ({ request }) => {
  for (const slug of drafts) expect((await request.get(`/blog/${slug}/`)).status(), slug).toBe(404)
})

test("internal links, anchors and media in the posts resolve", async ({ page, request }) => {
  test.slow()
  const paths = new Set<string>()
  for (const slug of posts) {
    await page.goto(`/blog/${slug}/`)
    const { missing, urls } = await page.evaluate(() => {
      const anchors = [...document.querySelectorAll<HTMLAnchorElement>('a[href^="#"]')]
      const media = [...document.querySelectorAll("img, video")].map((el) =>
        el.getAttribute("src")!,
      )
      const internal = [...document.querySelectorAll('a[href^="/"]')].map((el) =>
        el.getAttribute("href")!,
      )
      return {
        missing: anchors
          .map((a) => decodeURIComponent(a.hash.slice(1)))
          .filter((id) => !document.getElementById(id)),
        urls: [...media, ...internal],
      }
    })
    expect(missing, `anchors in ${slug}`).toEqual([])
    for (const url of urls) {
      expect(url, `media or link in ${slug}`).toMatch(/^\//)
      paths.add(url)
    }
  }
  for (const path of paths) expect((await request.get(path)).status(), path).toBe(200)
})

test("the feed lists every post", async ({ request }) => {
  const xml = await (await request.get("/blog/rss.xml")).text()
  for (const slug of posts) expect(xml).toContain(`<link>https://pan93.com/blog/${slug}/</link>`)
  expect(xml.match(/<item>/g)).toHaveLength(posts.length)
})

test("noindex posts stay out of the sitemap", async ({ page, request }) => {
  const sitemap = await (await request.get("/sitemap-0.xml")).text()
  for (const slug of posts) {
    const hidden = has(slug, "noindex: true")
    expect(sitemap.includes(`/blog/${slug}/<`), slug).toBe(!hidden)
    if (!hidden) continue
    await page.goto(`/blog/${slug}/`)
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex")
  }
})

test("the contents mark the section being read", async ({ page }) => {
  await page.goto("/blog/what-is-rust-async/")
  await fontsLoaded(page)
  const link = page.locator(".toc--side .toc__link").nth(3)
  await link.click()
  await expect(link).toHaveAttribute("aria-current", "true")
})

test("code follows the chosen theme", async ({ page }) => {
  await page.goto("/blog/what-is-rust-async/")
  const token = page.locator(".prose pre span[style]").first()
  const color = () => token.evaluate((el) => getComputedStyle(el).color)
  await page.locator("label:has(#theme-light)").click()
  const light = await color()
  await page.locator("label:has(#theme-dark)").click()
  expect(await color()).not.toBe(light)
})

for (const width of [320, 390, 800, 1300])
  test(`no blog page scrolls sideways at ${width}px`, async ({ page }) => {
    test.slow()
    await page.setViewportSize({ width, height: 800 })
    for (const path of ["/blog/", ...posts.map((slug) => `/blog/${slug}/`)]) {
      await page.goto(path)
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      )
      expect(overflow, path).toBeLessThanOrEqual(0)
    }
  })

test("code is monospaced", async ({ page }) => {
  await page.goto("/blog/what-is-rust-async/")
  const font = await page
    .locator(".prose pre span[style]")
    .first()
    .evaluate((el) => getComputedStyle(el).fontFamily)
  expect(font).toContain("monospace")
})

test("the Simplified Chinese post redirects to the Traditional one", async ({ page }) => {
  await page.goto("/blog/what-is-rust-async-cn/")
  await page.waitForURL("**/blog/what-is-rust-async/")
})
