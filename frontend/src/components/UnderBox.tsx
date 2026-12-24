import { useLayoutEffect, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

/**
 * A list of matches under the box being typed in, drawn over the page: the entry grid scrolls inside its own frame, which
 * would cut off a list drawn inside it. It opens upwards when there is no room below.
 */
export function UnderBox({ anchor, width = 440, children }: { anchor: string; width?: number; children: ReactNode }) {
  const [place, setPlace] = useState<React.CSSProperties | null>(null)
  useLayoutEffect(() => {
    const put = () => {
      const box = document.getElementById(anchor)?.getBoundingClientRect()
      if (!box) return
      const wide = Math.min(Math.max(box.width, width), window.innerWidth - 16)
      const below = window.innerHeight - box.bottom - 10
      const up = below < 220 && box.top > below
      const next = {
        left: Math.max(8, Math.min(box.left, window.innerWidth - wide - 8)), width: wide, maxHeight: Math.min(340, up ? box.top - 10 : below),
        ...(up ? { bottom: window.innerHeight - box.top + 2 } : { top: box.bottom + 2 }),
      }
      setPlace((now) => (JSON.stringify(now) === JSON.stringify(next) ? now : next))
    }
    put()
    window.addEventListener('scroll', put, true)
    window.addEventListener('resize', put)
    return () => { window.removeEventListener('scroll', put, true); window.removeEventListener('resize', put) }
  })
  return createPortal(// Pressing the list or its scrollbar keeps the cursor in the box: leaving the box would close the list.
    <div className="eg-list" onMouseDown={(e) => e.preventDefault()} style={place ?? { visibility: 'hidden' }}>{children}</div>, document.body)
}
