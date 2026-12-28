import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../../../../', import.meta.url))
const base = process.argv[2] ?? 'main'
const git = (...args) => execFileSync('git', ['-C', root, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1e8 })
const lines = (text) => text.split('\n').filter(Boolean)

try {
  git('rev-parse', '--verify', '--quiet', `${base}^{commit}`)
} catch {
  console.error(`usage: node wiring.mjs [branch or commit to compare with], "${base}" was not found`)
  process.exit(1)
}

const kinds = [
  ['link', /\b(?:to|href)=(?:"([^"]+)"|\{([^{}]+)\})/g],
  ['link to a section', /\bhash=(?:"([^"]+)"|\{([^{}]+)\})/g],
  ['action', /\b(on(?:Click|Submit|Change|CheckedChange|Select|Retry|Ended|Error|OpenChange)=\{.{1,80})/g],
  ['field', /\bname="([^"]+)"/g],
  ['screen reader label', /\baria-label=(?:"([^"]+)"|\{([^{}]*(?:\{[^{}]*\}[^{}]*)*)\})/g],
  ['id', /\bid="([^"]+)"/g],
  ['API call', /(['"`]\/api\/[^'"`]+['"`])/g],
  ['page', /createFileRoute\('([^']+)'\)/g],
]

const isSource = (path) => /\.tsx?$/.test(path) && !/\.(?:test|gen)\./.test(path)
const collect = (texts) => {
  const counts = new Map()
  for (const text of texts) {
    for (const [kind, pattern] of kinds) {
      for (const match of text.matchAll(pattern)) {
        const key = `${kind}: ${(match[1] ?? match[2]).replace(/\s+/g, ' ').trim()}`
        counts.set(key, (counts.get(key) ?? 0) + 1)
      }
    }
  }
  return counts
}

const src = 'frontend/src'
const before = lines(git('diff', '--name-only', '--no-renames', '--diff-filter=MD', base, '--', src)).filter(isSource)
const changed = lines(git('diff', '--name-only', '--no-renames', base, '--', src))
const created = lines(git('ls-files', '--others', '--exclude-standard', '--', src))
const after = [...changed, ...created].filter((path) => isSource(path) && existsSync(join(root, path)))

const was = collect(before.map((path) => git('show', `${base}:${path}`)))
const is = collect(after.map((path) => readFileSync(join(root, path), 'utf8')))
const missing = [...was].filter(([key, count]) => (is.get(key) ?? 0) < count)

console.log(`${new Set([...before, ...after]).size} changed files compared with ${base}`)
for (const [key, count] of missing) console.log(`  ! ${key} (${count} before, ${is.get(key) ?? 0} now)`)
console.log(missing.length === 0 ? 'Nothing went missing' : `${missing.length} to explain or restore`)
