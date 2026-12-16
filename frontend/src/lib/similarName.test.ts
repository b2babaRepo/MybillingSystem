import { describe, expect, it } from 'vitest'
import { similarNames } from './similarName'
describe('similarNames', () => {
  const have = ['paneer masala', 'Garam masala', 'Tata Salt 1kg', 'आटा (Aashirvaad)']
  it('finds a respelling', () => expect(similarNames('Panner Masala', have)).toEqual(['paneer masala']))
  it('ignores case and spaces', () => expect(similarNames('tata  salt 1KG', have)).toEqual(['Tata Salt 1kg']))
  it('works in Hindi', () => expect(similarNames('आटा (आशीर्वाद)', ['आटा (आशीर्वाद)'])).toHaveLength(1))
  it('leaves different items alone', () => expect(similarNames('Chaat masala', have)).toEqual([]))
  it('skips very short names', () => expect(similarNames('Dal', ['Dal'])).toEqual([]))
})
