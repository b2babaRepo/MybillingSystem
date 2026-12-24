// Writes src/midnight.css, the Midnight look, from the dark mode rules in src/index.css, so both dark themes always match.
// Run `npm run midnight` after changing those rules; darkMode.test.ts fails if it was forgotten.
import { readFileSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

const SCOPE = 'html[data-look="midnight"]'

/** The text between the braces that open at `from`, and where it ends. */
function block(css, from) {
  let depth = 0
  for (let i = css.indexOf('{', from); i < css.length; i++) {
    if (css[i] === '{') depth++
    else if (css[i] === '}' && --depth === 0) return [css.slice(css.indexOf('{', from) + 1, i), i + 1]
  }
  throw new Error('index.css: a dark mode rule is not closed')
}

/** Selectors apart at the commas, but not the commas inside :not(…). */
const selectors = (text) => text.split(/,(?![^(]*\))/).map((s) => s.trim())

function scoped(css, indent = '  ') {
  let out = ''
  for (let at = 0; ;) {
    const open = css.indexOf('{', at)
    if (open < 0) return out
    const head = css.slice(at, open).trim()
    const [body, end] = block(css, at)
    out += head.startsWith('@')
      ? `${indent}${head} {\n${scoped(body, `${indent}  `)}${indent}}\n`
      : `${indent}${selectors(head).map((s) => (s === ':root' ? SCOPE : `${SCOPE} ${s}`)).join(', ')} { ${body.trim().replace(/\s+/g, ' ')} }\n`
    at = end
  }
}

export function midnight(indexCss) {
  const css = indexCss.replace(/\r\n/g, '\n').replace(/\/\*[\s\S]*?\*\//g, '')
  const start = css.indexOf('@media screen and (prefers-color-scheme: dark) {')
  if (start < 0) throw new Error('index.css: the dark mode rules were not found')
  return `/* Made by scripts/midnight.mjs from the dark mode rules in index.css. Change those and run: npm run midnight */
@media screen {
${scoped(block(css, start)[0])}  ${SCOPE} body { background: var(--color-ground); }
}
`
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  writeFileSync('src/midnight.css', midnight(readFileSync('src/index.css', 'utf8')))
}
