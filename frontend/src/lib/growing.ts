import { useEffect, useRef, useState } from 'react'

const STEP = 60

/** How much of a long list to draw: a first part, then more as its end (`more`) comes near. `key` changing starts it again. */
export function useGrowing(key: string, total: number) {
  const [part, setPart] = useState({ key, count: STEP })
  const more = useRef<HTMLDivElement>(null)
  const count = part.key === key ? part.count : STEP
  useEffect(() => {
    const end = more.current
    if (!end || count >= total) return
    // Watched afresh after each part, so a tall screen keeps filling until the end is out of sight.
    const seen = new IntersectionObserver((entries) => { if (entries.some((e) => e.isIntersecting)) setPart({ key, count: count + STEP }) }, { rootMargin: '1200px' })
    seen.observe(end)
    return () => seen.disconnect()
  }, [key, count, total])
  return { count, more }
}
