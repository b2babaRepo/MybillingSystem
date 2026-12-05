import { describe, expect, it } from 'vitest'
import { showCode } from './PortalHelpers'

describe('showCode', () => {
  it('splits an 8-letter code in two halves', () => expect(showCode('ABCD2345')).toBe('ABCD-2345'))
  it('leaves anything else as it is', () => expect(showCode('ABC')).toBe('ABC'))
})
