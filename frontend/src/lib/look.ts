// The app's look (theme), kept on this device: 'teal' is the original one, 'collection' is collection.css, the others
// reset shared tokens in looks.css. 'now' was written by itself on every device before, so it counts as nothing picked.
export const looks = ['collection', 'teal', 'pro', 'unslop', 'midnight'] as const
export type Look = (typeof looks)[number]

/** The look picked on this device, if any. */
export function getLook(): Look | null {
  const v = localStorage.getItem('gk-look')
  return (looks as readonly string[]).includes(v ?? '') ? (v as Look) : null
}

const root = () => document.documentElement
/** The Collection look, its colours fetched the first time. */
export function showGold(on: boolean) {
  if (on) void import('../collection.css')
  root().toggleAttribute('data-gold', on)
}

export function showLook(look: Look | null) {
  // These two are light looks: data-light keeps the dark mode rules off them on a phone set to dark.
  root().toggleAttribute('data-light', look === 'pro' || look === 'unslop')
  showGold(look === 'collection')
  if (!look || look === 'teal' || look === 'collection') delete root().dataset.look
  else root().dataset.look = look
}

export function setLook(look: Look) {
  localStorage.setItem('gk-look', look)
  showLook(look)
}
