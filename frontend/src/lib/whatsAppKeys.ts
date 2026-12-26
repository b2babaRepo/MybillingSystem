export interface MetaKeys { wabaId: string; phoneNumberId: string; token: string }

/** Keys as pasted often carry spaces or line breaks from Meta's page: none belongs in them. */
export const cleanKeys = (k: MetaKeys): MetaKeys => ({
  wabaId: k.wabaId.replace(/\s/g, ''), phoneNumberId: k.phoneNumberId.replace(/\s/g, ''), token: k.token.replace(/\s/g, ''),
})

/** Both ids are digits and there is a token: worth asking Meta. */
export function keysReady(k: MetaKeys): boolean {
  const c = cleanKeys(k)
  return /^\d+$/.test(c.wabaId) && /^\d+$/.test(c.phoneNumberId) && c.token.length > 0
}
