import type { Category, Department } from './categoryTree'

/** A name as it is compared: case, spaces and signs aside ("Atta & Flours" is "atta flours"). */
const plain = (name: string) => name.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim()

export type Look = Pick<Category, 'icon' | 'tint' | 'ink' | 'picture'>

/**
 * How the platform draws each category, by its name in any language and by the item categories it stands for. A shop's own
 * group of the same name then shows the platform's picture. A category's name counts before a department's, and both before
 * the item categories, as several platform categories may share one of those.
 */
export function platformLooks(trees: Department[][]): (name: string) => Look | undefined {
  const looks = new Map<string, Look>()
  const put = (name: string | undefined, look: Look) => {
    const key = plain(name ?? '')
    // The first keeps its place, unless only a later one has a picture.
    if (key && (!looks.has(key) || (!looks.get(key)!.picture && look.picture))) looks.set(key, look)
  }
  const departments = trees.flat()
  const categories = departments.flatMap((d) => d.categories)
  const own = (c: Category): Look => ({ icon: c.icon, tint: c.tint, ink: c.ink, picture: c.picture })
  for (const c of categories) for (const name of [c.en, c.hi, c.gu]) put(name, own(c))
  for (const d of departments) for (const name of [d.en, d.hi, d.gu]) if (!looks.has(plain(name))) put(name, { icon: d.icon, tint: '#eef1f0', ink: '#4a5654', picture: d.picture })
  for (const c of categories) for (const name of c.cats ?? []) if (!looks.has(plain(name))) put(name, own(c))
  return (name) => looks.get(plain(name))
}
