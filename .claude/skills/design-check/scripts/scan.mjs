import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../../../../', import.meta.url))
const target = process.argv[2] ?? join(root, 'frontend/src')

const palette =
  'slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose'

const signs = [
  ['color outside the tokens', new RegExp(`\\b(?:bg|text|border|ring|fill|stroke|from|via|to)-(?:(?:${palette})-\\d+|\\[#)`)],
  ['gradient', /\bbg-(?:linear|gradient|radial|conic)-/],
  ['gradient text', /\bbg-clip-text\b/],
  ['glow or blur', /\bblur-(?:2xl|3xl)\b|shadow-\[0_0_/],
  ['one-off spacing', /(?<![\w-])-?(?:[mp][trblxyse]?|gap(?:-[xy])?|space-[xy])-\[\d/],
  ['uppercase or wide tracking', /\buppercase\b|\btracking-(?:wider|widest|\[0?\.[1-9])/],
  ['italic', /(?<![\w-])italic\b/],
  ['weight David Libre lacks', /font-heading[^"'`]*font-(?:semibold|extrabold|black)|font-(?:semibold|extrabold|black)[^"'`]*font-heading/],
  ['looping motion', /\banimate-(?:pulse|ping|bounce|spin)\b/],
  ['grows on hover', /\bhover:scale-/],
  ['transition-all', /\btransition-all\b/],
  ['emoji', /\p{Extended_Pictographic}/u],
  ['hype', /\b(?:seamless|elevate|unleash|unforgettable|culinary journey|supercharge|game-chang)/i],
  ['not an arrow function', /^\s*(?:export\s+(?:default\s+)?)?(?:async\s+)?function\b/],
]

const filesIn = (path) => {
  if (!statSync(path).isDirectory()) return [path]
  return readdirSync(path).flatMap((name) => filesIn(join(path, name)))
}

const isSource = (path) => /\.(?:tsx?|css)$/.test(path) && !/\.(?:test|gen)\./.test(path)

const found = filesIn(target)
  .filter(isSource)
  .flatMap((path) =>
    readFileSync(path, 'utf8')
      .split('\n')
      .flatMap((line, index) =>
        signs.flatMap(([name, pattern]) => {
          const match = pattern.exec(line)
          return match ? [{ name, place: `${relative(root, path)}:${index + 1}`, text: match[0].trim().slice(0, 60) }] : []
        }),
      ),
  )

for (const [name, places] of Map.groupBy(found, (sign) => sign.name)) {
  console.log(`\n${name} (${places.length})`)
  for (const { place, text } of places) console.log(`  ${place}  ${text}`)
}
console.log(`\n${found.length} places to look at`)
