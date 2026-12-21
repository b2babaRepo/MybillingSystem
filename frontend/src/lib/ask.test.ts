import { afterEach, describe, expect, it } from 'vitest'
import { confirmAsk, setAskHost, type Question } from './ask'

describe('a question asked before the box has loaded', () => {
  afterEach(() => setAskHost(null))

  it('waits for the box instead of counting as a no', async () => {
    const answer = confirmAsk('Delete it?')
    const shown: Question[] = []
    setAskHost((q) => shown.push(q))
    expect(shown.map((q) => q.message)).toEqual(['Delete it?'])
    shown[0].done('yes')
    expect(await answer).toBe(true)
  })

  it('is asked once, not again when the box comes back', async () => {
    const answer = confirmAsk('Delete it?')
    setAskHost((q) => q.done(null))
    expect(await answer).toBe(false)
    const again: Question[] = []
    setAskHost((q) => again.push(q))
    expect(again).toEqual([])
  })
})
