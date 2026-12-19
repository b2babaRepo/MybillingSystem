/**
 * On a phone or tablet the on-screen keyboard opens only for the box the shopkeeper tapped. Many screens put the cursor
 * in a box by themselves (the counter's search after each item, a form's first box): good on a computer, but on a phone
 * the keyboard jumps up and hides half the bill. The box still gets the cursor, so a Bluetooth scanner goes on working.
 */

/** What the last touch or key was, and the box it was in. */
export interface LastAction { kind: 'tap' | 'type' | null; box: unknown }

/**
 * May the keyboard show for a box that just got the cursor? Yes when it was tapped, or when the typing simply moved on
 * from another box (Enter or Next, the digits of a code), where the keyboard is already open.
 */
export function keyboardAllowed(box: unknown, last: LastAction, fromBox: boolean) {
  return last.kind === 'tap' ? last.box === box : last.kind === 'type' && fromBox
}

type Box = HTMLInputElement | HTMLTextAreaElement
const NO_KEYBOARD = new Set(['checkbox', 'radio', 'button', 'submit', 'reset', 'file', 'range', 'color', 'image', 'hidden'])
const asBox = (el: unknown): Box | null =>
  el instanceof HTMLTextAreaElement || (el instanceof HTMLInputElement && !NO_KEYBOARD.has(el.type)) ? el : null

export function installTapKeyboard() {
  const touch = window.matchMedia?.('(pointer: coarse)')
  if (!touch) return
  let last: LastAction = { kind: null, box: null }
  // The box whose keyboard is held back, with the inputmode it had.
  let held: { box: Box; mode: string | null } | null = null
  // The box just left, when its keyboard was held back: a scanner's code there doesn't open the next box's keyboard.
  let leftHeld: unknown = null

  const release = () => {
    if (!held) return
    if (held.mode === null) held.box.removeAttribute('inputmode')
    else held.box.setAttribute('inputmode', held.mode)
    held = null
  }
  const hold = (box: Box) => {
    release()
    held = { box, mode: box.getAttribute('inputmode') }
    box.setAttribute('inputmode', 'none')
  }

  document.addEventListener('pointerdown', (e) => {
    const el = e.target instanceof Element ? e.target : null
    const box = asBox(el) ?? asBox(el?.closest('label')?.control)
    last = { kind: 'tap', box }
    if (held && held.box === box) {
      // It has the cursor already: let go, so this tap puts the cursor back and opens the keyboard as usual.
      release()
      box.blur()
    }
  }, true)
  const typed = (e: Event) => { last = { kind: 'type', box: e.target } }
  document.addEventListener('keydown', typed, true)
  document.addEventListener('input', typed, true)
  document.addEventListener('focusin', (e) => {
    const box = asBox(e.target)
    if (box && touch.matches && !keyboardAllowed(box, last, asBox(e.relatedTarget) !== null && e.relatedTarget !== leftHeld)) hold(box)
  }, true)
  document.addEventListener('focusout', (e) => {
    leftHeld = held?.box === e.target ? e.target : null
    if (leftHeld) release()
  }, true)

  // A box that took the cursor while the page was opening.
  const now = asBox(document.activeElement)
  if (now && touch.matches) hold(now)
}
