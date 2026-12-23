/// <reference types="node" />
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it } from 'vitest'

const read = (path: string) => readFileSync(path, 'utf8').replace(/\r\n/g, '\n')
const css = read('src/index.css')
const screens = (readdirSync('src', { recursive: true }) as string[]).filter((f) => f.endsWith('.tsx')).map((f) => read(join('src', f)))
const start = css.indexOf('@media screen and (prefers-color-scheme: dark)')
const dark = css.slice(start, css.indexOf('\n}\n', start))

/** Light on purpose in dark mode too: paper (print), and the category tiles, whose letters are always dark. */
const KEPT = /^print:|^bg-\[#(fde7d3|e3f1df|e6ecfb|f6e5e0|fbe2e2|e2f3f6|fdf1d8|f3eeee)\]$/

const light = (colour: string) => {
  if (!colour.startsWith('[')) return true
  const hex = colour.slice(2, 8)
  return [0, 2, 4].reduce((sum, i) => sum + parseInt(hex.slice(i, i + 2), 16), 0) / 3 >= 200
}

it('gives every light background a dark one, on hover as well', () => {
  const missed = new Set<string>()
  const used = /(?<![\w-])(?:[a-z-]+:)*bg-(\[#[0-9a-fA-F]{6}\]|white|(?:gray|slate|red|green|emerald|teal|amber|orange|blue|sky|indigo|violet|pink|rose|cyan|lime)-(?:50|100|200))(?:\/(\d+))?(?![\w/-])/g
  for (const text of screens) {
    for (const [name, colour, strength] of text.matchAll(used)) {
      // A faint white wash (up to 30%) is meant for coloured and dark grounds.
      if (KEPT.test(name) || (colour === 'white' && Number(strength ?? 100) <= 30) || !light(colour)) continue
      const selector = '.' + name.replace(/[:[\]#/]/g, '\\$&')
      // The state may stand before or after the part that leaves printed paper light.
      const state = /(?:hover|active|focus|disabled):/.exec(name)?.[0].slice(0, -1) ?? (name.includes('even:') ? 'nth-child(even)' : '')
      const rules = dark.split(selector).slice(1).map((rest) => /^[^,{]*(?:, \[data-light\] \*\))?[^,{]*/.exec(rest)![0]).filter((rest) => rest.startsWith(':'))
      if (!rules.some((rest) => !state || rest.includes(`:${state}`))) missed.add(name)
    }
  }
  expect([...missed]).toEqual([])
})

it('writes :hover as a state, not as part of the class name', () => {
  expect(dark).toContain('.bg-white:not(')
  expect(css).not.toMatch(/\\:(?:hover|active|focus|disabled)(?=[:\s,{])/)
})
