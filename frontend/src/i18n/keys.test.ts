import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { adminText } from './admin'
import { agentText } from './agent'
import { en } from './en'
import { enMore } from './enMore'
import { hi } from './hi'
import { hiMore } from './hiMore'
import { kharchaText } from './kharcha'
import { notifyText } from './notify'
import { subsidyFarmersText } from './subsidyFarmers'
import { teamText } from './team'

// Every t('a.b') a screen writes must have wording, in English and in Hindi: Hindi has no English fallback, so a
// missing key shows as raw text ("catMenu.rx") on the shopkeeper's screen.
type Tree = Record<string, unknown>
const merge = (...parts: Tree[]): Tree => {
  const into = (a: Tree, b: Tree): Tree => {
    for (const [k, v] of Object.entries(b)) a[k] = v && typeof v === 'object' && !Array.isArray(v) ? into((a[k] as Tree) ?? {}, v as Tree) : v
    return a
  }
  return parts.reduce((out, p) => into(out, p), {} as Tree)
}
const extras = [adminText, agentText, kharchaText, notifyText, subsidyFarmersText, teamText] as unknown as { en: Tree; hi: Tree }[]
const english = merge(en as Tree, enMore as Tree, ...extras.map((x) => x.en))
const hindi = merge(hi as Tree, hiMore as Tree, ...extras.map((x) => x.hi))
const has = (tree: Tree, key: string) => ['', '_one', '_other'].some((end) => {
  let at: unknown = tree
  for (const part of (key + end).split('.')) {
    if (!at || typeof at !== 'object' || !(part in (at as Tree))) return false
    at = (at as Tree)[part]
  }
  return at !== undefined
})

function keysInCode() {
  const found: { key: string; file: string }[] = []
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const path = join(dir, name)
      if (statSync(path).isDirectory()) { if (name !== 'i18n') walk(path); continue }
      if (!/\.tsx?$/.test(name) || name.includes('.test.')) continue
      const source = readFileSync(path, 'utf8')
      // A screen that brings its own text (addText) is checked by its own tests.
      if (source.includes('addText(')) continue
      for (const line of source.split('\n')) {
        if (/^\s*(\/\/|\*)/.test(line)) continue // examples in comments
        for (const m of line.matchAll(/\bt\('([a-zA-Z0-9_]+\.[a-zA-Z0-9_.]+)'/g)) found.push({ key: m[1], file: path })
      }
    }
  }
  walk('src')
  return found
}

describe('screen text', () => {
  const used = keysInCode()
  it('finds the keys screens use', () => expect(used.length).toBeGreaterThan(1000))
  it('has English wording for every key a screen uses', () => {
    expect(used.filter((u) => !has(english, u.key)).map((u) => `${u.key} (${u.file})`)).toEqual([])
  })
  it('has Hindi wording for every key a screen uses', () => {
    expect(used.filter((u) => has(english, u.key) && !has(hindi, u.key)).map((u) => `${u.key} (${u.file})`)).toEqual([])
  })
})
