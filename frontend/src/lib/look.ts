// The app's look (theme), kept on this device. 'now' is the original teal; the others reset shared tokens in looks.css.
export const looks = ['now', 'pro', 'unslop', 'midnight'] as const
export type Look = (typeof looks)[number]

export function getLook(): Look {
  const v = localStorage.getItem('gk-look')
  return (looks as readonly string[]).includes(v ?? '') ? (v as Look) : 'now'
}

export function setLook(look: Look) {
  localStorage.setItem('gk-look', look)
  // These two are light looks: data-light keeps the dark mode rules off them on a phone set to dark.
  document.documentElement.toggleAttribute('data-light', look === 'pro' || look === 'unslop')
  if (look === 'now') delete document.documentElement.dataset.look
  else document.documentElement.dataset.look = look
}
