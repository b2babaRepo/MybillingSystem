import { describe, expect, it } from 'vitest'
import { blockedReasons } from './PortalSettings'

describe('blockedReasons', () => {
  it('counts each reason once per bill, most common first', () => {
    expect(blockedReasons([{ problems: ['notLinked', 'noUnit'] }, { problems: ['noUnit'] }, { problems: ['noParty', 'noCode', 'noUnit'] }]))
      .toEqual([['noUnit', 3], ['notLinked', 1], ['noParty', 1], ['noCode', 1]])
  })

  it('is empty when nothing is held up', () => {
    expect(blockedReasons([])).toEqual([])
  })
})
