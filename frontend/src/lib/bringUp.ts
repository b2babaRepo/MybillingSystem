/** For a `ref` on what a table row opened: below the fold it is brought into view, so the tap is seen to work. */
export function bringUp(el: HTMLElement | null) {
  if (el && el.getBoundingClientRect().top > window.innerHeight * 0.7) el.scrollIntoView({ block: 'center', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
}
