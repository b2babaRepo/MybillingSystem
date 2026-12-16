// A line icon for a shop group, picked from words in its name (Hindi or English), like the bento mockup.
// Names with no match keep the letter tile.
const P: Record<string, string> = {
  wheat: 'M2 22 16 8M3.47 12.53 5 11l1.53 1.53a3.5 3.5 0 0 1 0 4.94L5 19l-1.53-1.53a3.5 3.5 0 0 1 0-4.94ZM7.47 8.53 9 7l1.53 1.53a3.5 3.5 0 0 1 0 4.94L9 15l-1.53-1.53a3.5 3.5 0 0 1 0-4.94ZM11.47 4.53 13 3l1.53 1.53a3.5 3.5 0 0 1 0 4.94L13 11l-1.53-1.53a3.5 3.5 0 0 1 0-4.94Z',
  jar: 'M8 2h8M9 2v2.8a4 4 0 0 1-.6 2.1L6.6 9.6A4 4 0 0 0 6 11.7V20a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2v-8.3a4 4 0 0 0-.6-2.1l-1.8-2.7a4 4 0 0 1-.6-2.1V2',
  drop: 'M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5s-3.5-4-4-6.5c-.5 2.5-2 4.9-4 6.5C6 11.1 5 13 5 15a7 7 0 0 0 7 7z',
  cookie: 'M12 2a10 10 0 1 0 10 10 4 4 0 0 1-5-5 4 4 0 0 1-5-5M8.5 8.5v.01M16 15.5v.01M12 12v.01',
  cup: 'M16 8a1 1 0 0 1 1 1v8a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V9a1 1 0 0 1 1-1h14a4 4 0 1 1 0 8h-1',
  flame: 'M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.07-2.14-.22-4.05 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.15.43-2.29 1-3a2.5 2.5 0 0 0 2.5 2.5z',
  sparkle: 'M12 3l1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2z',
  home: 'M3 10a2 2 0 0 1 .71-1.53l7-6a2 2 0 0 1 2.58 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z',
  apple: 'M12 6.5c1-2 2.5-3 4-3M12 7c-3-2-8-1-8 5 0 4 3 9 6 9 1 0 1.5-.5 2-.5s1 .5 2 .5c3 0 6-5 6-9 0-6-5-7-8-5z',
  milk: 'M8 2h8M9 2v3l-2 3v12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2V8l-2-3V2M7 12h10',
}
const RULES: [RegExp, string][] = [
  [/आटा|चावल|दाल|atta|wheat|multigrain|rice|dal|flour|grain|गेहूँ/i, 'wheat'],
  [/चीनी|नमक|गुड़|sugar|salt|jaggery/i, 'jar'],
  [/तेल|घी|oil|ghee/i, 'drop'],
  [/बिस्कुट|नमकीन|biscuit|namkeen|snack/i, 'cookie'],
  [/चाय|कॉफ़ी|coffee|tea/i, 'cup'],
  [/दूध|dairy|milk/i, 'milk'],
  [/मसाल|masala|spice/i, 'flame'],
  [/साफ़|साबुन|soap|clean|deterg/i, 'sparkle'],
  [/घर|home|house/i, 'home'],
  [/फल|सब्ज़ी|fruit|veg/i, 'apple'],
]
export function groupIconOf(name: string): string | null {
  const hit = RULES.find(([re]) => re.test(name))
  return hit ? hit[1] : null
}
export function GroupIcon({ name, className = 'h-5 w-5' }: { name: string; className?: string }) {
  const key = groupIconOf(name)
  if (!key) return <>{name.trim().charAt(0).toUpperCase()}</>
  return <svg aria-hidden viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className={className}><path d={P[key]} /></svg>
}
