import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'

// Headings do not wrap, so a filter left in the heading's line runs over the next column's heading.
it('stands a filter under its heading, not in the same line', () => {
  const css = readFileSync('src/components/FoldTable.css', 'utf8')
  expect(css).toMatch(/\.fold-table th > :is\(select, input:not\(\[type='checkbox'\]\)\) \{ display: block;/)
  // A phone still hides them: that rule must come later, as both weigh the same.
  expect(css.indexOf('.fold-table thead :is(select')).toBeGreaterThan(css.indexOf('.fold-table th > :is(select'))
})
