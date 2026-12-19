import { describe, expect, it } from 'vitest'
import { keyboardAllowed } from './tapKeyboard'

describe('keyboardAllowed', () => {
  it('opens for the box that was tapped, not for one the screen chose', () => {
    expect(keyboardAllowed('qty', { kind: 'tap', box: 'qty' }, false)).toBe(true)
    expect(keyboardAllowed('search', { kind: 'tap', box: null }, false)).toBe(false) // a button was tapped
    expect(keyboardAllowed('search', { kind: 'tap', box: 'qty' }, true)).toBe(false)
    expect(keyboardAllowed('search', { kind: null, box: null }, false)).toBe(false) // the page just opened
  })
  it('stays open when typing moves on to the next box', () => {
    expect(keyboardAllowed('digit2', { kind: 'type', box: 'digit1' }, true)).toBe(true)
    expect(keyboardAllowed('search', { kind: 'type', box: 'name' }, false)).toBe(false) // its form closed
  })
})
