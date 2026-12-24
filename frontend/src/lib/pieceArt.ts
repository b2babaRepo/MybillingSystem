import { api } from './api'
import type { JewelleryPiece, Metal } from './jewellery'

// Drawings for pieces with no photo yet: the kind of ornament in its own metal. Each is made once, as an image address,
// so a tile is an ordinary <img> and one drawing's colours never reach another's.

export const pieceKinds = ['ring', 'band', 'earring', 'necklace', 'chain', 'mangalsutra', 'bangle', 'payal', 'coin', 'other'] as const
export type PieceKind = (typeof pieceKinds)[number]

/** Words in a piece's name or group that say what it is, the more exact first: "mangalsutra chain" is a mangalsutra, "earring" is not a ring. */
const words: [PieceKind, RegExp][] = [
  ['mangalsutra', /mangal|मंगल|મંગળ/i],
  ['earring', /ear ?-?ring|jhumk|stud\b|studs|\btops?\b|bali\b|kaan|झुम|बाली|कान|टॉप|બુટ્ટી|ઝુમ/i],
  ['payal', /payal|anklet|pajeb|jhanjh?ar|पायल|પાયલ|ઝાંઝર/i],
  ['coin', /coin|sikka|biscuit|\bbar\b|सिक्क|સિક્ક/i],
  ['bangle', /bangle|kada\b|kadaa?|bracelet|chudi|choodi|कंगन|चूड़ी|कड़ा|બંગડી|કડું/i],
  ['necklace', /neck|haar\b|\bhar\b|\bset\b|choker|rani|नेकलेस|हार|सेट|હાર|સેટ/i],
  ['chain', /chain|pendant|locket|चेन|लॉकेट|ચેઇન|ચેન/i],
  ['band', /band\b|gents ring|challa|छल्ला/i],
  ['ring', /ring|anguth|अंगूठी|વીંટી/i],
]
/** The kinds in the order their words are tried, and one kind's words. */
export const kindOrder: PieceKind[] = words.map(([kind]) => kind)
export const kindWords = (kind: PieceKind) => words.find(([k]) => k === kind)?.[1]
const find = (text: string) => words.find(([, test]) => test.test(text))?.[0]

/** What the piece is: its own name says it best, then the shop's group for it. */
export const kindOf = (p: { name: string; category: string | null }): PieceKind => find(p.name) ?? find(p.category ?? '') ?? 'other'

const metals = { gold: ['#f7d774', '#d9a02c', '#a86f12'], silver: ['#f4f6f8', '#b9c2ca', '#7f8a94'] }
type Draw = (fill: string, light: string, dark: string) => string
const oval = (x: number | string, y: number | string, a: number, b: number, f: string) => `<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="${f}"/>`
const shape = (d: string, f: string) => `<path d="${d}" fill="${f}"/>`
const line = (d: string, c: string, w: number) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`
const many = (n: number, draw: (i: number) => string) => Array.from({ length: n }, (_, i) => draw(i)).join('')
const octagon = (x: number, y: number, r: number, f: string) =>
  `<polygon points="${Array.from({ length: 8 }, (_, i) => `${(x + r * Math.cos(i * 0.785 + 0.39)).toFixed(1)},${(y + r * Math.sin(i * 0.785 + 0.39)).toFixed(1)}`).join(' ')}" fill="${f}"/>`
const gem = (x: number, y: number, r: number, c: string) => octagon(x, y, r, c) + octagon(x, y, r * 0.55, '#ffffff59')

const drawings: Record<PieceKind, (stone: string) => Draw> = {
  ring: (c) => (g) => `<circle cx="100" cy="118" r="54" fill="none" stroke="${g}" stroke-width="13"/>` + shape('M80 66l8-20h24l8 20-20 14z', g) + gem(100, 46, 24, c),
  band: () => (g, _l, d) => `<circle cx="100" cy="104" r="60" fill="none" stroke="${g}" stroke-width="24"/>`
    + many(24, (i) => oval((100 + 60 * Math.cos(i * 0.262)).toFixed(1), (104 + 60 * Math.sin(i * 0.262)).toFixed(1), 3.2, 3.2, d)),
  earring: (c) => (g, _l, d) => [58, 142].map((x) => oval(x, 46, 17, 17, g) + gem(x, 46, 9, c) + line(`M${x} 62v18`, d, 4) + shape(`M${x - 32} 122q2-42 32-44 30 2 32 44z`, g)
    + line(`M${x - 26} 108q26-10 52 0`, d, 2.5) + [-26, -13, 0, 13, 26].map((k) => line(`M${x + k} 122v12`, d, 2) + oval(x + k, 140, 5, 6, '#fdf6ea')).join('')).join(''),
  necklace: (c) => (g) => line('M30 24Q34 128 100 138 166 128 170 24', g, 8) + many(11, (i) => {
    const t = i / 10
    const x = Math.round((1 - t) ** 3 * 30 + 3 * (1 - t) ** 2 * t * 36 + 3 * (1 - t) * t * t * 164 + t ** 3 * 170)
    const y = Math.round(62 + 72 * (1 - (2 * t - 1) ** 2))
    return shape(`M${x - 8} ${y}q8-8 16 0l-8 ${Math.round(18 + 16 * (1 - Math.abs(2 * t - 1)))}z`, g) + oval(x, y + 8, 3.4, 4.4, c)
  }) + oval(100, 176, 8, 10, c),
  chain: (c) => (g) => `<path d="M44 16Q40 120 100 140 160 120 156 16" fill="none" stroke="${g}" stroke-width="8" stroke-dasharray="9 5"/>` + shape('M76 146q24-22 48 0-4 34-24 42-20-8-24-42z', g) + gem(100, 160, 13, c),
  mangalsutra: () => (g, _l, d) => '<path d="M40 16Q38 116 100 138 162 116 160 16" fill="none" stroke="#1d1418" stroke-width="10" stroke-linecap="round" stroke-dasharray="0 12"/>'
    + oval(80, 152, 16, 13, g) + oval(120, 152, 16, 13, g) + oval(80, 152, 8, 6, d) + oval(120, 152, 8, 6, d) + oval(100, 140, 7, 7, g),
  bangle: () => (g, _l, d) => many(2, (i) => {
    const [x, y] = [100 + (i - 0.5) * 14, 100 + (i - 0.5) * 18]
    return `<ellipse cx="${x}" cy="${y}" rx="66" ry="56" fill="none" stroke="${g}" stroke-width="13"/><ellipse cx="${x}" cy="${y}" rx="66" ry="56" fill="none" stroke="${d}" stroke-width="3" stroke-dasharray="3 9"/>`
  }),
  payal: () => (g, _l, d) => `<ellipse cx="100" cy="88" rx="74" ry="46" fill="none" stroke="${g}" stroke-width="10" stroke-dasharray="12 4"/>` + many(9, (i) => {
    const t = 0.35 + i * 0.305
    const [x, y] = [Math.round(100 + 74 * Math.cos(t)), Math.round(88 + 46 * Math.sin(t))]
    return line(`M${x} ${y}v14`, d, 2.5) + oval(x, y + 20, 6.5, 7, g)
  }),
  coin: () => (g, _l, d) => oval(100, 102, 66, 66, g) + `<circle cx="100" cy="102" r="56" fill="none" stroke="${d}" stroke-width="2.5" stroke-dasharray="2 5"/>`
    + shape('M100 62q12 14 0 28-12-14 0-28zM72 78q18 4 22 22-20-2-22-22zM128 78q-18 4-22 22 20-2 22-22zM64 106q18-6 30 4-14 12-30-4zM136 106q-18-6-30 4 14 12 30-4z', d) + line('M74 130h52M82 140h36', d, 4),
  // Any other ornament: a pair of studs in the shape of a flower.
  other: (c) => (g) => many(8, (i) => oval((100 + 40 * Math.cos(i * 0.785)).toFixed(1), (100 + 40 * Math.sin(i * 0.785)).toFixed(1), 21, 21, g)) + gem(100, 100, 30, c),
}

const made = new Map<string, string>()
/** The drawing of a kind of piece in gold or silver, as an image address. */
export function kindArt(kind: PieceKind, metal: Metal, stone = '#b3123f'): string {
  const key = `${kind}|${metal}|${stone}`
  const known = made.get(key)
  if (known) return known
  const [light, mid, dark] = metals[metal]
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><defs><linearGradient id="m" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${light}"/><stop offset=".45" stop-color="${mid}"/><stop offset=".6" stop-color="${light}"/><stop offset="1" stop-color="${dark}"/></linearGradient></defs>${drawings[kind](stone)('url(#m)', light, dark)}</svg>`
  const url = `data:image/svg+xml,${encodeURIComponent(svg)}`
  made.set(key, url)
  return url
}

/** The stone's colour as the name tells it; ruby red when it does not. */
function stoneOf(name: string) {
  if (/diamond|solitaire|\bcz\b|zircon|हीर|હીર/i.test(name)) return '#dff1fb'
  if (/emerald|panna|green|पन्ना|પન્ન/i.test(name)) return '#0f8a5f'
  if (/sapphire|neelam|blue|नीलम|નીલમ/i.test(name)) return '#2453c4'
  if (/pearl|moti|मोती|મોતી/i.test(name)) return '#fdf6ea'
  return '#b3123f'
}
export const pieceArt = (p: Pick<JewelleryPiece, 'name' | 'category' | 'metal'>) => kindArt(kindOf(p), p.metal, stoneOf(p.name))

/** Where a piece's own photo is served. Its time is in the address, so a new photo is a new address. */
export const piecePhoto = (shopId: string, p: { id: string; photoAt?: string | null }, size: 'full' | 'thumb' = 'full') =>
  p.photoAt ? `/api/v1/images/${shopId}/pieces/${p.id}?v=${Date.parse(p.photoAt)}${size === 'thumb' ? '&size=thumb' : ''}` : null

/** Sends a piece's photo, made small on this device first. */
export async function savePiecePhoto(pieceId: string, file: File) {
  const { itemPhotos } = await import('./images')
  await api(`/v1/jewellery/pieces/${pieceId}/photo`, 'PUT', await itemPhotos(file))
}
