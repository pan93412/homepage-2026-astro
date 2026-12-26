import type { AstroIntegration } from "astro"
import { execFile } from "node:child_process"
import { createReadStream } from "node:fs"
import { mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises"
import { availableParallelism } from "node:os"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import { promisify } from "node:util"

const run = promisify(execFile)

/** The full LINE Seed TW faces, about 3.5 MB each. Only the build output ships, cut down. */
const faces: Record<string, string> = {
  "400": "LINESeedTW-Regular.woff2",
  "700": "LINESeedTW-Bold.woff2",
}

/** A font URL from Fonts.astro: the name of the cut, then its weight. */
const fontUrl = /\/fonts\/([\w/-]+)-(400|700)\.woff2/

/** The redirect from /index.zh-TW.html builds a directory with that name, so skip directories. */
const files = async (dir: string): Promise<string[]> =>
  (await readdir(dir, { recursive: true, withFileTypes: true }))
    .filter((e) => e.isFile())
    .map((e) => join(e.parentPath, e.name))

const nonAscii = (text: string) => [...text].filter((c) => c.codePointAt(0)! > 0x7f)

/**
 * Serves the full faces in development. After a build, writes each cut the pages link to, with
 * only the non-ASCII characters of those pages and of the stylesheets. Geist covers ASCII.
 */
export default function subsetFonts(): AstroIntegration {
  let root: URL
  return {
    name: "subset-fonts",
    hooks: {
      "astro:config:setup": ({ config }) => {
        root = new URL("fonts/", config.root)
      },
      "astro:server:setup": ({ server }) => {
        server.middlewares.use((req, res, next) => {
          const weight = fontUrl.exec(req.url ?? "")?.[2]
          if (!weight) return next()
          res.setHeader("Content-Type", "font/woff2")
          createReadStream(new URL(faces[weight], root)).pipe(res)
        })
      },
      "astro:build:done": async ({ dir, logger }) => {
        const out = fileURLToPath(dir)
        const cuts = new Map<string, Set<string>>()
        const shared: string[] = []
        for (const file of await files(out)) {
          if (!/\.(html|css)$/.test(file)) continue
          const text = await readFile(file, "utf8")
          const name = fontUrl.exec(text)?.[1]
          if (file.endsWith(".css")) shared.push(...nonAscii(text))
          else if (name) cuts.set(name, new Set([...(cuts.get(name) ?? []), ...nonAscii(text)]))
        }

        const jobs = [...cuts].flatMap(([name, chars]) =>
          Object.entries(faces).map(([weight, face]) => async () => {
            const target = join(out, "fonts", `${name}-${weight}.woff2`)
            const list = `${target}.txt`
            await mkdir(dirname(target), { recursive: true })
            await writeFile(list, [...new Set([...chars, ...shared])].sort().join(""))
            await run("pyftsubset", [
              fileURLToPath(new URL(face, root)),
              `--text-file=${list}`,
              "--flavor=woff2",
              "--layout-features=*",
              `--output-file=${target}`,
            ])
            await rm(list)
          }),
        )
        const total = jobs.length
        await Promise.all(
          Array.from({ length: availableParallelism() }, async () => {
            for (let job = jobs.shift(); job; job = jobs.shift()) await job()
          }),
        )
        logger.info(`cut LINE Seed TW into ${total} files for ${cuts.size} sets of pages`)
      },
    },
  }
}
